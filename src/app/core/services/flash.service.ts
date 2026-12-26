import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from './auth.service';
import { PositionService } from './position.service';
import { Flash, FlashModel, FlashRequest, FlashStreamEvent } from '../models/flash.models';
import { lireJetonCsrf } from '../interceptors/csrf-token';

/** Appels HTTP aux endpoints de flash info radio. */
@Injectable({ providedIn: 'root' })
export class FlashService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly position = inject(PositionService);
  private readonly base = environment.apiBaseUrl;

  /**
   * Génère un flash en publiant ses jalons au fil de l'eau (NDJSON, un objet par ligne).
   *
   * <p>{@code fetch} plutôt que {@code HttpClient} : celui-ci ne rend le corps qu'une
   * fois la réponse terminée. Or une génération dure vingt à trente secondes sans
   * émettre un octet, et le proxy ferme alors la connexion muette — le flash était
   * bel et bien produit, mais la réponse était perdue. Ici on lit les octets au fur
   * et à mesure.
   *
   * <p>Ce chemin contourne les intercepteurs, donc rien n'est fait pour lui : ni les
   * cookies, ni le jeton CSRF, ni le retour à l'écran de connexion sur 401/403. Tout
   * est reproduit à la main ci-dessous. L'API étant sur une origine absolue (voir
   * `environment`), il faut {@code credentials: 'include'} et non {@code same-origin}.
   */
  generateStream(request: FlashRequest): Observable<FlashStreamEvent> {
    return new Observable<FlashStreamEvent>((observer) => {
      const controleur = new AbortController();

      void (async () => {
        try {
          const jeton = this.jetonCsrf();
          const entetes: Record<string, string> = { 'Content-Type': 'application/json' };
          // En-tête vide = jeton qui ne correspond à rien : Spring refuserait en 403.
          // Mieux vaut l'omettre et laisser le cookie parler, quand il est lisible.
          if (jeton) {
            entetes['X-XSRF-TOKEN'] = jeton;
          }

          // La position n'est demandée qu'en mode rayon : hors de ce mode, aucun
          // point de suspension, et la requête part dans le même tour.
          let demande = request;
          if (this.auth.me()?.filtreMode === 'POSITION') {
            const p = await this.position.actuelle();
            if (p.etat !== 'ok') {
              // Sans position, le serveur retomberait sur la seule zone : un compte
              // réglé à cinq kilomètres recevrait alors des événements à quatre cents.
              observer.error(new Error(this.position.message(p)
                + ' Le rayon ne peut pas s’appliquer : autorisez la localisation, '
                + 'ou repassez en filtre par zone.'));
              return;
            }
            demande = { ...request, lat: p.lat, lon: p.lon };
          }
          const corpsDemande = JSON.stringify(demande);
          const reponse = await fetch(`${this.base}/flash/stream`, {
            method: 'POST',
            credentials: 'include',
            headers: entetes,
            body: corpsDemande,
            signal: controleur.signal,
          });

          if (!reponse.ok || !reponse.body) {
            if (reponse.status === 401) {
              this.auth.clear();
            } else if (reponse.status === 403) {
              void this.auth.revalidate();
            }
            const corps = await this.lireCorpsErreur(reponse);
            observer.error(new Error(this.messageErreur(reponse, corps)));
            return;
          }

          const lecteur = reponse.body.getReader();
          const decodeur = new TextDecoder();
          let tampon = '';

          for (;;) {
            const { done, value } = await lecteur.read();
            if (done) {
              break;
            }
            tampon += decodeur.decode(value, { stream: true });
            // Une ligne peut arriver coupée en deux : on ne traite que les lignes
            // complètes et on garde le reliquat pour le tour suivant.
            let fin: number;
            while ((fin = tampon.indexOf('\n')) >= 0) {
              const ligne = tampon.slice(0, fin).trim();
              tampon = tampon.slice(fin + 1);
              const evenement = this.lireLigne(ligne);
              if (evenement) {
                observer.next(evenement);
              }
            }
          }
          observer.complete();
        } catch (e) {
          // Annulation volontaire : ce n'est pas une erreur à remonter à l'écran.
          if ((e as Error)?.name === 'AbortError') {
            return;
          }
          observer.error(e);
        }
      })();

      return () => controleur.abort();
    });
  }

  /** Une ligne NDJSON -> un événement typé, ou {@code null} si elle est vide/illisible. */
  private lireLigne(ligne: string): FlashStreamEvent | null {
    if (!ligne) {
      return null;
    }
    try {
      const o = JSON.parse(ligne) as {
        libelle?: string; flash?: Flash; erreur?: string;
      };
      if (o.erreur) {
        return { kind: 'erreur', message: o.erreur };
      }
      if (o.flash) {
        return { kind: 'flash', flash: o.flash };
      }
      if (o.libelle) {
        return { kind: 'etape', libelle: o.libelle };
      }
    } catch {
      /* ligne tronquée ou bruit : on l'ignore plutôt que de rompre le flux */
    }
    return null;
  }

  /**
   * Corps d'erreur du serveur, ou {@code null} s'il est vide ou illisible.
   *
   * <p>Les erreurs Spring sont des {@code ProblemDetail} : {@code detail} porte le message
   * métier, {@code reprendreDans} le délai en secondes. Une réponse sans corps — coupure
   * réseau, page d'erreur d'un proxy — ne doit pas faire échouer le message.
   */
  private async lireCorpsErreur(
    reponse: Response): Promise<{ detail?: string; reprendreDans?: number } | null> {
    try {
      return (await reponse.json()) as { detail?: string; reprendreDans?: number };
    } catch {
      return null;
    }
  }

  /**
   * Message affichable pour une réponse en échec.
   *
   * <p>Le serveur rédige déjà le message utile — « Prochaine génération possible dans
   * 12 min » — et fournit l'instant de reprise. Afficher le code HTTP à la place oblige
   * l'utilisateur à deviner s'il doit patienter ou signaler une panne. Le code ne sert
   * plus que de repli, quand aucun message n'est disponible.
   */
  private messageErreur(
    reponse: Response,
    corps: { detail?: string; reprendreDans?: number } | null): string {
    if (corps?.detail?.trim()) {
      return corps.detail.trim();
    }

    const attente = this.attenteEnMinutes(reponse, corps);

    switch (reponse.status) {
      case 429:
        return attente === null
          ? 'Le nombre de flashs autorisé par heure est atteint. Réessayez plus tard.'
          : `Le nombre de flashs autorisé par heure est atteint. Prochaine génération `
            + `possible dans ${attente} min.`;
      case 401:
        return 'Votre session a expiré. Reconnectez-vous pour générer un flash.';
      case 403:
        return "Votre session n'est plus valide. Reconnectez-vous pour continuer.";
      case 503:
        return 'Le service de génération est momentanément indisponible. Réessayez dans '
          + 'quelques instants.';
      default:
        return reponse.status >= 500
          ? 'Le service de génération a rencontré une erreur. Réessayez dans quelques instants.'
          : `La génération n'a pas pu démarrer (erreur ${reponse.status}).`;
    }
  }

  /** Délai avant reprise, en minutes : en-tête {@code Retry-After}, sinon corps. */
  private attenteEnMinutes(
    reponse: Response,
    corps: { reprendreDans?: number } | null): number | null {
    const entete = Number(reponse.headers.get('Retry-After'));
    const secondes = Number.isFinite(entete) && entete > 0
      ? entete
      : corps?.reprendreDans;
    return typeof secondes === 'number' && Number.isFinite(secondes) && secondes > 0
      ? Math.max(1, Math.ceil(secondes / 60))
      : null;
  }

  /**
   * Jeton anti-CSRF à joindre à la requête.
   *
   * <p>Le jeton mémorisé par l'intercepteur fait foi : c'est celui que le serveur a
   * émis en dernier. Le cookie ne sert que de repli, et seulement quand il est lisible
   * — en navigateur. En WebView Capacitor il appartient à une autre origine et reste
   * invisible ; s'y fier seul enverrait un jeton périmé après un redémarrage serveur.
   */
  private jetonCsrf(): string {
    const memorise = lireJetonCsrf();
    if (memorise) {
      return memorise;
    }
    const brut = document.cookie
      .split('; ')
      .find((c) => c.startsWith('XSRF-TOKEN='));
    return brut ? decodeURIComponent(brut.slice('XSRF-TOKEN='.length)) : '';
  }

  /** Modèles de style disponibles (liste déroulante). */
  models(): Observable<FlashModel[]> {
    return this.http.get<FlashModel[]>(`${this.base}/flash/models`);
  }

  /** Flashs prêts à passer à l'antenne. */
  pending(): Observable<Flash[]> {
    return this.http.get<Flash[]>(`${this.base}/flash/pending`);
  }

  /** URL de l'audio WAV broadcast-ready, à mettre dans un <audio src>. */
  audioUrl(id: string): string {
    return `${this.base}/flash/${id}/audio`;
  }

  /** Acquittement : marque le flash comme diffusé. */
  /** Vide la file d'attente côté serveur (changement de compte). */
  discardPending(): Observable<{ discarded: number }> {
    return this.http.delete<{ discarded: number }>(`${this.base}/flash/pending`);
  }

  markBroadcast(id: string): Observable<void> {
    return this.http.post<void>(`${this.base}/flash/${id}/broadcast`, {});
  }
}
