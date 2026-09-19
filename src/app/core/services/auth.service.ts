import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';

/** Identité du compte connecté, telle que la renvoie l'API. */
export interface Me {
  username: string;
  role: string;
  perimeter: string;
  zone: string | null;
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
    this._me.set(me);
  }

  async logout(): Promise<void> {
    try {
      await firstValueFrom(this.http.post(`${this.base}/logout`, {}));
    } finally {
      this._me.set(null);
      // Spring SUPPRIME le cookie CSRF à la déconnexion : sans ce rappel, la
      // connexion suivante part sans jeton et l'API la rejette en 403 — que
      // l'utilisateur lirait comme un mot de passe refusé.
      await this.restore();
    }
  }

  /** Appelé par l'intercepteur lorsque l'API répond 401 : la session a expiré. */
  clear(): void {
    this._me.set(null);
  }
}
