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
 * limite décorative.
 *
 * <p><b>Ce plafond n'est pas une garantie, et il ne faut pas le lire comme telle.</b>
 * Il vit dans le navigateur : effacer le stockage, changer de navigateur ou appeler
 * l'API directement le contourne. Le seul plafond opposable serait celui du serveur,
 * et {@code POST /flash-bulletins} ne le vérifie pas aujourd'hui — le backend n'a
 * aucune notion de quota. Ce service-ci sert donc à informer avant l'effort : dire
 * « il vous reste un flash » plutôt que de laisser découvrir un refus.
 *
 * <p>Pour que la limite tienne réellement, elle doit être appliquée côté serveur,
 * par compte et par fenêtre glissante. C'est un changement d'API, pas d'IHM.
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
   * Réserve un flash, ou renvoie faux si le plafond est atteint.
   *
   * <p>À appeler AVANT la génération, et de façon synchrone : c'est cette
   * immédiateté qui rend la réservation atomique. Deux générations parties en
   * parallèle la même milliseconde verraient toutes deux un compteur libre et
   * consommeraient deux places pour un seul créneau — voire un quatrième flash.
   *
   * <p>Un échec doit rendre la place via {@link annuler}, faute de quoi une panne
   * réseau coûterait un flash sur les trois.
   *
   * <p>Ce compteur ne protège rien face à un utilisateur déterminé — effacer le
   * stockage le remet à zéro. Le seul plafond opposable est celui du serveur ; à ce
   * jour l'API ne l'applique pas, et cette réservation est donc une information,
   * pas une garantie.
   */
  reserver(): boolean {
    if (!this.disponible()) {
      return false;
    }
    const maintenant = Date.now();
    const liste = [...this.dansLaFenetre(this._horodatages()), maintenant];
    this._horodatages.set(liste);
    if (this.compte !== null) {
      this.ecrire(this.compte, liste);
    }
    return true;
  }

  /**
   * Rend le dernier créneau réservé, après un échec de génération.
   *
   * <p>Retire la réservation la plus récente plutôt que la dernière de la liste :
   * une réservation concurrente plus tardive doit rester valable.
   */
  annuler(): void {
    const liste = this._horodatages();
    if (liste.length === 0) {
      return;
    }
    const retenues = liste.slice(0, -1);
    this._horodatages.set(retenues);
    if (this.compte !== null) {
      this.ecrire(this.compte, retenues);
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

  /**
   * Écrit la fenêtre courante, et rien de plus.
   *
   * <p>Seuls les horodatages encore comptants sont conservés : le stockage est borné
   * à une heure d'usage, quelle que soit l'ancienneté de la clé. Sans cet élagage à
   * l'écriture, la liste ne se réduisait qu'à la lecture suivante — un compte très
   * actif pouvait accumuler des centaines d'entrées périmées avant de revenir.
   *
   * <p>Quand plus rien ne reste, la clé est supprimée : c'est ce qui empêche le
   * stockage de croître avec le nombre de comptes passés par ce navigateur.
   */
  private ecrire(username: string, liste: number[]): void {
    const retenues = this.dansLaFenetre(liste);
    const cle = this.cle(username);
    try {
      if (retenues.length === 0) {
        localStorage.removeItem(cle);
        return;
      }
      localStorage.setItem(cle, JSON.stringify(retenues));
    } catch {
      /* navigation privée, quota plein : le décompte reste en mémoire */
    }
  }
}
