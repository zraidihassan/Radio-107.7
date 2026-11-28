import { DestroyRef, Injectable, computed, effect, inject, signal } from '@angular/core';

/**
 * Plafond de génération de flashs sur la version gratuite.
 *
 * <p>Trois flashs par heure et par compte. Le décompte est tenu par ce service
 * plutôt que par le panneau : la fenêtre peut se fermer et se rouvrir, la règle
 * doit survivre, et le même plafond devra s'appliquer partout où un flash se
 * génère.
 *
 * <p>L'horodatage est conservé dans le stockage local, par compte : sans cela un
 * simple rechargement de page aurait remis le compteur à zéro, ce qui rendait la
 * limite décorative. Le stockage local n'est pas une garantie — un utilisateur
 * déterminé peut l'effacer — mais l'API reste le juge, et elle seule peut refuser
 * un quatrième flash. Ce plafond-ci sert à informer AVANT l'effort, pas à protéger.
 */
@Injectable({ providedIn: 'root' })
export class QuotaFlashService {
  /** Nombre de flashs autorisés par fenêtre. */
  static readonly PLAFOND = 3;
  /** Durée de la fenêtre glissante. */
  static readonly FENETRE_MS = 60 * 60 * 1000;

  /** Horodatages des générations retenues pour le compte courant, du plus ancien au plus récent. */
  private readonly _horodatages = signal<number[]>([]);
  /** Compte observé, pour changer de compteur en même temps que de session. */
  private compte: string | null = null;

  /**
   * Battement régulier.
   *
   * <p>Sans lui, les grandeurs ci-dessous ne se recalculeraient qu'au prochain
   * flash généré : la fenêtre d'une heure s'écoulerait sans que le bouton grisé ne
   * se rallume, et l'utilisateur devrait recharger la page pour repartir.
   */
  private readonly battement = signal(0);
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.arreter());
    effect(() => {
      const actif = this._horodatages().length > 0;
      this.battement();
      if (actif && this.timer === null) {
        this.timer = setInterval(() => this.battement.update((n) => n + 1), 30_000);
      } else if (!actif) {
        this.arreter();
      }
    });
  }

  private arreter(): void {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  readonly utilisees = computed(() => {
    this.battement();
    return this.dansLaFenetre(this._horodatages()).length;
  });

  /** Vrai tant qu'il reste une génération possible. */
  readonly disponible = computed(() => this.utilisees() < QuotaFlashService.PLAFOND);

  /** Instant où la prochaine génération redevient possible ; null si elle l'est déjà. */
  readonly prochaineDisponibilite = computed(() => {
    this.battement();
    const retenus = this.dansLaFenetre(this._horodatages());
    if (retenus.length < QuotaFlashService.PLAFOND) {
      return null;
    }
    return retenus[retenus.length - QuotaFlashService.PLAFOND] + QuotaFlashService.FENETRE_MS;
  });

  /**
   * Bascule le compteur sur un compte.
   *
   * <p>À appeler à chaque changement de session : sans cela, un utilisateur qui se
   * déconnecte puis laisse entrer un collègue hériterait du compteur du précédent.
   */
  basculerSur(username: string | null): void {
    if (this.compte === username) {
      return;
    }
    this.compte = username;
    this._horodatages.set(username === null ? [] : this.lire(username));
  }

  /**
   * Enregistre une génération qui vient d'aboutir.
   *
   * <p>Appelée APRÈS le succès, jamais avant : un échec réseau ne doit pas coûter
   * un flash sur les trois.
   */
  enregistrer(): void {
    const maintenant = Date.now();
    const liste = [...this.dansLaFenetre(this._horodatages()), maintenant];
    this._horodatages.set(liste);
    if (this.compte !== null) {
      this.ecrire(this.compte, liste);
    }
  }

  /** « 23 min » — délai avant la prochaine génération, pour le message à l'écran. */
  delai(): string {
    const cible = this.prochaineDisponibilite();
    if (cible === null) {
      return '';
    }
    const minutes = Math.max(1, Math.ceil((cible - Date.now()) / 60000));
    return minutes < 60 ? `${minutes} min` : `${Math.ceil(minutes / 60)} h`;
  }

  private dansLaFenetre(liste: number[], maintenant = Date.now()): number[] {
    const debut = maintenant - QuotaFlashService.FENETRE_MS;
    return liste.filter((t) => t > debut);
  }

  private cle(username: string): string {
    return `woody.flash.quota.${username}`;
  }

  private lire(username: string): number[] {
    try {
      const brut = localStorage.getItem(this.cle(username));
      if (brut === null) {
        return [];
      }
      const liste: unknown = JSON.parse(brut);
      return Array.isArray(liste)
        ? this.dansLaFenetre(liste.filter((t): t is number => typeof t === 'number'))
        : [];
    } catch {
      // Stockage indisponible ou contenu illisible : on repart d'un compteur vide.
      return [];
    }
  }

  private ecrire(username: string, liste: number[]): void {
    try {
      localStorage.setItem(this.cle(username), JSON.stringify(liste));
    } catch {
      /* navigation privée, quota plein : le décompte reste en mémoire */
    }
  }
}
