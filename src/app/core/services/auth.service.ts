import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { catchError, firstValueFrom, of } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ChatStateService } from './chat-state.service';
import { FlashService } from './flash.service';

/** Identité du compte connecté, telle que la renvoie l'API. */
export interface Me {
  username: string;
  role: string;
  perimeter: string;
  zone: string | null;
  /** Langue du bulletin mémorisée sur le compte ; « fr » par défaut. */
  lang: string;
  admin: boolean;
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
  private readonly flash = inject(FlashService);
  private readonly base = `${environment.apiBaseUrl}/auth`;

  private readonly _me = signal<Me | null>(null);
  /** null = déconnecté. Non défini tant que la première vérification n'a pas eu lieu. */
  readonly me = this._me.asReadonly();
  readonly isAuthenticated = computed(() => this._me() !== null);
  readonly isAdmin = computed(() => this._me()?.admin === true);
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
    // Purge AVANT d'exposer la session : les écrans se montent dès que « me » est
    // renseigné, et la file des flashs se recharge dans la foulée. L'ordre inverse
    // laisserait la société suivante apercevoir les flashs de la précédente.
    await this.wipePreviousSession();
    this._me.set(me);
  }

  /**
   * Efface ce que la société précédente a produit : conversation du chatbot et
   * flashs en attente d'antenne.
   *
   * <p>Un flash est rédigé pour le périmètre de celui qui l'a demandé : le laisser
   * dans la file de la suivante lui montrerait les incidents d'un réseau concurrent,
   * à l'endroit le plus visible de l'application.
   *
   * <p>L'échec de la purge ne bloque pas la connexion — mieux vaut une file non
   * vidée qu'un compte incapable d'entrer.
   */
  private async wipePreviousSession(): Promise<void> {
    this.chat.reset();
    await firstValueFrom(this.flash.discardPending().pipe(catchError(() => of(null))));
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
