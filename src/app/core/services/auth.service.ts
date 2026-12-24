import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ChatStateService } from './chat-state.service';

/** Identité du compte connecté, telle que la renvoie l'API. */
export interface Me {
  username: string;
  role: string;
  perimeter: string;
  zone: string | null;
  /** Langue du bulletin mémorisée sur le compte ; « fr » par défaut. */
  lang: string;
  admin: boolean;
  /**
   * Faux tant que le compte n'a pas choisi son réseau. Un compte créé en
   * libre-service naît sans périmètre : l'application présente alors l'écran de
   * choix avant tout autre écran.
   */
  perimeterChosen: boolean;
  /**
   * Vrai pour un compte dont le métier est l'exploitation autoroutière :
   * administrateur, SANEF, VINCI, DIT. Renseigné par le serveur à l'inscription.
   *
   * <p>Facultatif : une instance dont l'API n'a pas encore été mise à jour
   * l'omet, d'où le repli dans `estProfessionnelAutoroute`.
   */
  professionnelAutoroute?: boolean;
  /**
   * Filtre géographique du compte : par zone de diffusion, ou par rayon autour
   * de sa position. Facultatif — une API antérieure à la fonctionnalité l'omet,
   * et l'on retombe alors sur le filtre par zone, qui est le comportement d'avant.
   */
  filtreMode?: FiltreMode;
  /** Rayon en kilomètres, retenu avec le mode position. Défaut serveur : 10. */
  rayonKm?: number;
}

/** Modes de filtrage proposés par le serveur. */
export type FiltreMode = 'ZONE' | 'POSITION';

/** Modes de connexion réellement proposés par ce déploiement. */
export interface AuthMethods {
  password: boolean;
  entra: boolean;
  google: boolean;
  facebook: boolean;
}

/**
 * Session applicative.
 *
 * <p>L'état tient dans un signal : tous les écrans s'y abonnent, et la bascule
 * connecté/déconnecté se propage sans routeur — l'application est mono-page et
 * n'en utilise pas.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly chat = inject(ChatStateService);
  private readonly base = `${environment.apiBaseUrl}/auth`;

  private readonly _me = signal<Me | null>(null);
  /** null = déconnecté. Non défini tant que la première vérification n'a pas eu lieu. */
  readonly me = this._me.asReadonly();
  readonly isAuthenticated = computed(() => this._me() !== null);
  readonly isAdmin = computed(() => this._me()?.admin === true);
  /**
   * Vrai quand le compte exerce un métier de l'autoroute, au sens où le serveur
   * l'entend : il porte l'attribut `professionnelAutoroute`.
   *
   * <p>Le repli sur le périmètre ne sert qu'aux sessions ouvertes avant que le
   * serveur ne renvoie cet attribut — il reprend alors l'ancienne règle, qui
   * accordait les mêmes droits à l'administrateur et aux trois réseaux. Sans
   * lui, un déploiement de l'IHM en avance sur l'API retirerait l'onglet à des
   * comptes qui y ont droit.
   */
  readonly estProfessionnelAutoroute = computed(() => {
    const me = this._me();
    if (me === null) {
      return false;
    }
    if (me.professionnelAutoroute !== undefined && me.professionnelAutoroute !== null) {
      return me.professionnelAutoroute === true;
    }
    return me.admin === true
      || ['SANEF', 'VINCI', 'DIT'].includes((me.perimeter ?? '').toUpperCase());
  });
  /**
   * Vrai quand un compte connecté n'a pas encore choisi son réseau. L'application
   * affiche alors l'écran de choix, à la place de tout le reste : un compte sans
   * périmètre ne verrait de toute façon aucun événement.
   */
  readonly perimeterAPreciser = computed(
    () => this._me() !== null && !this._me()!.perimeterChosen);
  readonly checked = signal(false);

  /**
   * Vérifie la session au démarrage. L'appel sert aussi à obtenir le cookie CSRF :
   * sans lui, la toute première requête de connexion serait rejetée en 403.
   */
  async restore(): Promise<void> {
    try {
      this._me.set(await firstValueFrom(this.http.get<Me>(`${this.base}/me`)));
    } catch {
      this._me.set(null);
    } finally {
      this.checked.set(true);
    }
  }

  async login(username: string, password: string): Promise<void> {
    const me = await firstValueFrom(
      this.http.post<Me>(`${this.base}/login`, { username, password }));
    // Conversation effacée AVANT d'exposer la session : les écrans se montent dès
    // que « me » est renseigné.
    this.wipePreviousSession();
    this._me.set(me);
  }

  /**
   * Inscription libre-service, ouverte depuis l'application mobile.
   *
   * <p>Le compte naît sans périmètre ; l'application enchaîne sur l'écran de choix,
   * que {@link perimeterAPreciser} déclenche. Le serveur ouvre la session dans la
   * foulée, d'où le même traitement que la connexion.
   */
  async register(username: string, password: string, email: string | null): Promise<void> {
    const me = await firstValueFrom(
      this.http.post<Me>(`${this.base}/register`, { username, password, email }));
    this.wipePreviousSession();
    this._me.set(me);
  }

  /** Modes de connexion proposés par ce déploiement (annuaire, Google, Facebook). */
  async methods(): Promise<AuthMethods> {
    return firstValueFrom(this.http.get<AuthMethods>(`${this.base}/methods`));
  }

  /**
   * Choix du réseau, juste après la création du compte.
   *
   * <p>Le périmètre n'est plus modifiable une fois choisi par le client : c'est
   * l'exploitant qui le corrige ensuite. On ne l'expose donc ici qu'au moment du
   * parcours d'inscription.
   */
  async setPerimeter(perimeter: string): Promise<void> {
    this._me.set(await firstValueFrom(
      this.http.put<Me>(`${this.base}/me/perimeter`, { perimeter })));
  }

  /**
   * Efface la conversation du chatbot laissée par le compte précédent.
   *
   * <p>La file des flashs n'est plus vidée ici : l'API la cloisonne par antenne,
   * chaque compte ne voit que les flashs rédigés pour la sienne. La vider à la
   * connexion supprimerait au contraire les flashs en attente du compte qui entre.
   */
  private wipePreviousSession(): void {
    this.chat.reset();
  }

  async logout(): Promise<void> {
    try {
      await firstValueFrom(this.http.post(`${this.base}/logout`, {}));
    } finally {
      this._me.set(null);
      // La conversation part avec la session ; les flashs, eux, sont purgés à la
      // connexion suivante, quand on sait qu'un autre compte prend la main.
      this.chat.reset();
      // Spring SUPPRIME le cookie CSRF à la déconnexion : sans ce rappel, la
      // connexion suivante part sans jeton et l'API la rejette en 403 — que
      // l'utilisateur lirait comme un mot de passe refusé.
      await this.restore();
    }
  }

  /**
   * Efface le compte du titulaire connecté.
   *
   * <p>Exigé par l'App Store (règle 5.1.1) : l'inscription étant ouverte depuis
   * l'application, la suppression doit l'être aussi. Le serveur ferme la session
   * dans la foulée ; on remet donc l'état local à zéro, comme après une
   * déconnexion.
   */
  async supprimerCompte(): Promise<void> {
    await firstValueFrom(this.http.delete(`${this.base}/me`));
    this._me.set(null);
    this.chat.reset();
  }

  /**
   * Choisit la zone de diffusion du compte connecté ; null = tout son périmètre.
   *
   * <p>La zone était rangée dans la configuration DATEX, unique pour toute
   * l'instance : la société qui enregistrait la sienne écrasait celle de la
   * précédente, et voyait sa liste. Elle appartient au compte.
   */
  async setZone(zone: string | null): Promise<void> {
    this._me.set(await firstValueFrom(
      this.http.put<Me>(`${this.base}/me/zone`, { zone })));
  }

  /**
   * Choisit le filtre géographique du compte : par zone, ou par rayon.
   *
   * <p>Le rayon est mémorisé même en mode zone : repasser en position retrouve
   * celui qu'on avait choisi, au lieu de revenir au défaut.
   */
  async setFiltre(mode: FiltreMode, rayonKm: number): Promise<void> {
    this._me.set(await firstValueFrom(
      this.http.put<Me>(`${this.base}/me/filtre`, { mode, rayonKm })));
  }

  /**
   * Choisit la langue du bulletin pour le compte connecté, et la mémorise.
   *
   * <p>Enregistrée aussitôt, sans bouton « Enregistrer » : c'est une préférence
   * d'utilisateur, pas une configuration à valider. On la retrouve à la prochaine
   * connexion, depuis n'importe quel poste.
   */
  async setLang(lang: string): Promise<void> {
    this._me.set(await firstValueFrom(
      this.http.put<Me>(`${this.base}/me/lang`, { lang })));
  }

  /** Appelé par l'intercepteur lorsque l'API répond 401 : la session a expiré. */
  clear(): void {
    this._me.set(null);
  }

  /**
   * Vérifie que la session tient encore, après un 403 dont la cause est ambiguë.
   *
   * <p>Session morte ⇒ retour à l'écran de connexion. Session vivante ⇒ le refus
   * portait sur le droit, et rien ne change. L'appel renouvelle aussi le cookie
   * CSRF, sans lequel la connexion suivante repartirait en 403.
   *
   * <p>Le garde d'unicité compte : une page qui enchaîne plusieurs écritures
   * déclencherait autant d'inspections pour une seule et même session perdue.
   */
  private revalidating = false;

  async revalidate(): Promise<void> {
    if (this.revalidating) {
      return;
    }
    this.revalidating = true;
    try {
      this._me.set(await firstValueFrom(this.http.get<Me>(`${this.base}/me`)));
    } catch {
      this._me.set(null);
    } finally {
      this.revalidating = false;
    }
  }
}
