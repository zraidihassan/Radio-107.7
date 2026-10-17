import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';

/** Écran de connexion. Seul élément affiché tant que la session n'est pas ouverte. */
@Component({
  selector: 'woody-login',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule],
  template: `
    <div class="wrap">
      <form class="card" (ngSubmit)="submit()">
        <h1>Radio 107.7</h1>
        <p class="sub">Assistant d'information trafic</p>

        <label for="u">Identifiant</label>
        <input id="u" name="username" [(ngModel)]="username" autocomplete="username" required />

        <label for="p">Mot de passe</label>
        <input id="p" name="password" type="password" [(ngModel)]="password"
               autocomplete="current-password" required />

        @if (error()) {
          <p class="err" role="alert">{{ error() }}</p>
        }

        <button type="submit" [disabled]="busy()">
          {{ busy() ? 'Connexion…' : 'Se connecter' }}
        </button>

        <!-- Entrée par annuaire. Le parcours est mené par le serveur : on quitte
             l'application, Entra authentifie, Spring écrit la MÊME session et nous
             ramène ici. D'où une vraie navigation et non un appel XHR — une redirection
             vers login.microsoftonline.com ne se suit pas depuis du code. -->
        <div class="ou"><span>ou</span></div>
        <button type="button" class="ms" (click)="connexionAnnuaire()">
          Se connecter avec Microsoft
        </button>
      </form>
    </div>
  `,
  styles: [`
    .wrap { min-height: 100vh; display: grid; place-items: center; padding: 16px; }
    .card { width: min(360px, 100%); display: flex; flex-direction: column; gap: 6px;
            background: #12203a; border: 1px solid #23375e; border-radius: 12px;
            padding: 28px 24px; }
    h1 { margin: 0; font-size: 22px; color: #e8eefc; }
    .sub { margin: 0 0 14px; color: #8fa3c7; font-size: 13px; }
    label { font-size: 12px; color: #8fa3c7; margin-top: 8px; }
    .ou { display: flex; align-items: center; gap: 10px; margin: 14px 0 10px;
          color: #8fa3c7; }
    .ou::before, .ou::after { content: ''; flex: 1; height: 1px; background: #23375e; }
    .ou span { color: #8fa3c7; font-size: 12px; }
    .ms { background: #ffffff; color: #1b1b1b; border: 1px solid #23375e; }
    .ms:hover { filter: brightness(0.94); }
    input { padding: 9px 10px; border-radius: 7px; border: 1px solid #2b4370;
            background: #0d1932; color: #e8eefc; font-size: 14px; }
    input:focus { outline: 2px solid #4f86d6; outline-offset: 1px; }
    button { margin-top: 18px; padding: 10px; border: 0; border-radius: 7px;
             background: #4f86d6; color: #fff; font-size: 14px; font-weight: 600;
             cursor: pointer; }
    button:disabled { opacity: .6; cursor: default; }
    .err { margin: 10px 0 0; color: #fca5a5; font-size: 13px; }

    /* Téléphone : 100dvh et non 100vh — la barre d'URL rognerait la carte. La
       saisie passe à 16 px, faute de quoi iOS zoome sur le champ au focus et
       décale toute la page ; les cibles tactiles montent à 44 px. */
    @media (max-width: 640px) {
      .wrap { min-height: 100dvh; padding: 16px; }
      .card { padding: 24px 18px; }
      input { font-size: 16px; padding: 12px; }
      button { font-size: 16px; padding: 13px; }
    }
  `],
})
export class LoginComponent {
  private readonly auth = inject(AuthService);

  protected username = '';
  protected password = '';
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  /**
   * Départ vers l'annuaire.
   *
   * <p>Une navigation réelle, et non un appel XHR : la réponse est une redirection
   * vers login.microsoftonline.com, qu'aucun code ne peut suivre à la place du
   * navigateur. Au retour, Spring aura écrit la session et l'application repartira
   * de /auth/me comme après une connexion par mot de passe.
   */
  protected connexionAnnuaire(): void {
    window.location.href = '/oauth2/authorization/entra';
  }

  protected async submit(): Promise<void> {
    if (!this.username || !this.password || this.busy()) {
      return;
    }
    this.busy.set(true);
    this.error.set('');
    try {
      await this.auth.login(this.username, this.password);
    } catch (e: unknown) {
      // On ne distingue PAS compte inconnu et mot de passe faux — cela indiquerait
      // quels identifiants existent. En revanche un échec technique doit se dire :
      // afficher « mot de passe incorrect » sur un problème de session enverrait
      // l'utilisateur ressaisir indéfiniment des identifiants pourtant valides.
      const status = (e as { status?: number })?.status;
      this.error.set(status === 401
        ? 'Identifiant ou mot de passe incorrect.'
        : 'Connexion impossible pour le moment. Réessayez.');
    } finally {
      this.busy.set(false);
    }
  }
}
