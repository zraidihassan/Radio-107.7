import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import { APP_VERSION } from '../../../environments/version';

/**
 * Écran de connexion et d'inscription. Seul élément affiché tant que la session
 * n'est pas ouverte.
 *
 * <p>Deux modes cohabitent dans la même carte : la connexion (identifiant et mot de
 * passe) et l'inscription libre-service attendue par l'application mobile. Les
 * boutons de réseau social n'apparaissent que si le déploiement les a configurés —
 * comme le bouton « Microsoft », qui menait sinon à une page 404.
 */
@Component({
  selector: 'woody-login',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule],
  template: `
    <div class="wrap">
      <form class="card" (ngSubmit)="submit()">
        <h1>Radio 107.7</h1>
        <p class="sub">
          @if (mode() === 'connexion') {
            Assistant d'information trafic — accédez à votre compte.
          } @else {
            Assistant d'information trafic — créez votre compte gratuit.
          }
        </p>

        <label for="u">Identifiant</label>
        <input id="u" name="username" [(ngModel)]="username" autocomplete="username"
               autocapitalize="none" autocorrect="off" spellcheck="false" required />

        <!-- Les deux parcours ne mènent pas au même endroit : un titulaire de compte
             entre et travaille ; une inscription crée un compte, puis choisit son
             réseau. Le dire évite qu'un nouvel arrivant cherche un mot de passe qu'il
             n'a pas, ou qu'un titulaire de compte le recrée par erreur. -->
        @if (mode() === 'inscription') {
          <p class="note">
            Nouveau compte : identifiant et mot de passe suffisent. Votre réseau vous
            sera demandé juste après.
          </p>
          <label for="e">Adresse e-mail <span class="opt">(facultatif)</span></label>
          <input id="e" name="email" type="email" [(ngModel)]="email" autocomplete="email" />
        } @else {
          <p class="note">
            Compte existant : saisissez vos identifiants. Pour créer un compte,
            utilisez « Créer un compte » ci-dessous.
          </p>
        }

        <label for="p">Mot de passe</label>
        <input id="p" name="password" type="password" [(ngModel)]="password"
               [attr.autocomplete]="mode() === 'inscription' ? 'new-password' : 'current-password'"
               required />

        @if (error()) {
          <p class="err" role="alert">{{ error() }}</p>
        }

        <button type="submit" [disabled]="busy()">
          {{ busy()
              ? (mode() === 'inscription' ? 'Création…' : 'Connexion…')
              : (mode() === 'inscription' ? 'Créer mon compte' : 'Se connecter') }}
        </button>

        <p class="bascule">
          @if (mode() === 'connexion') {
            Pas encore de compte ?
            <a href="#" (click)="basculer('inscription', $event)">Créer un compte</a>
          } @else {
            Déjà un compte ?
            <a href="#" (click)="basculer('connexion', $event)">Se connecter</a>
          }
        </p>

        <!-- Entrée par un fournisseur d'identité. Le parcours est mené par le
             serveur : on quitte l'application, le fournisseur authentifie, Spring
             écrit la MÊME session et nous ramène ici. D'où une vraie navigation et
             non un appel XHR — une redirection vers le fournisseur ne se suit pas
             depuis du code. -->
        @if (annuaire() || google() || facebook()) {
          <div class="ou"><span>ou</span></div>
          @if (google()) {
            <button type="button" class="federation google" (click)="connexionFournisseur('google')">
              Continuer avec Google
            </button>
          }
          @if (facebook()) {
            <button type="button" class="federation facebook" (click)="connexionFournisseur('facebook')">
              Continuer avec Facebook
            </button>
          }
          @if (annuaire()) {
            <button type="button" class="federation ms" (click)="connexionFournisseur('entra')">
              Se connecter avec Microsoft
            </button>
          }
        }

        <p class="version">v{{ version }}</p>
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
    .opt { color: #64748b; }
    .note { margin: 10px 0 0; padding: 8px 10px; border-radius: 7px;
            background: #0d1932; border: 1px solid #23375e;
            color: #8fa3c7; font-size: 12px; line-height: 1.5; }
    .ou { display: flex; align-items: center; gap: 10px; margin: 14px 0 10px;
          color: #8fa3c7; }
    .ou::before, .ou::after { content: ''; flex: 1; height: 1px; background: #23375e; }
    .ou span { color: #8fa3c7; font-size: 12px; }
    .federation { margin-top: 8px; }
    .ms, .google { background: #ffffff; color: #1b1b1b; border: 1px solid #23375e; }
    .facebook { background: #1877f2; color: #ffffff; }
    .ms:hover, .google:hover, .facebook:hover { filter: brightness(0.94); }
    input { padding: 9px 10px; border-radius: 7px; border: 1px solid #2b4370;
            background: #0d1932; color: #e8eefc; font-size: 14px; }
    input:focus { outline: 2px solid #4f86d6; outline-offset: 1px; }
    button { margin-top: 18px; padding: 10px; border: 0; border-radius: 7px;
             background: #4f86d6; color: #fff; font-size: 14px; font-weight: 600;
             cursor: pointer; }
    button:disabled { opacity: .6; cursor: default; }
    .err { margin: 10px 0 0; color: #fca5a5; font-size: 13px; }
    .bascule { margin: 14px 0 0; color: #8fa3c7; font-size: 13px; text-align: center; }
    .bascule a { color: #7fb0ff; }
    .version { margin: 18px 0 0; text-align: center; color: #64748b; font-size: 12px; }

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
export class LoginComponent implements OnInit {
  private readonly auth = inject(AuthService);

  protected readonly version = APP_VERSION;
  protected username = '';
  protected password = '';
  protected email = '';
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly mode = signal<'connexion' | 'inscription'>('connexion');
  /** Fournisseurs d'identité réellement proposés par ce déploiement. */
  protected readonly annuaire = signal(false);
  protected readonly google = signal(false);
  protected readonly facebook = signal(false);

  /**
   * Messages des refus renvoyés par le serveur au retour d'un fournisseur
   * (« /?auth=<code> »). Un code inconnu reçoit le message générique.
   */
  private static readonly REFUS: Record<string, string> = {
    compte_inconnu: 'Ce compte n\'est rattaché à aucun compte Woody. '
      + 'Demandez à l\'exploitant de vous en attribuer un.',
    compte_admin: 'Le compte administrateur se connecte par identifiant et mot de passe.',
    compte_deja_lie: 'Ce compte Woody est déjà lié à une autre identité.',
    identite_incomplete: 'Le fournisseur n\'a pas transmis d\'identifiant exploitable.',
    access_denied: 'Connexion annulée.',
  };

  ngOnInit(): void {
    this.lireRefusFournisseur();
    this.auth.methods()
      .then((m) => {
        this.annuaire.set(m?.entra === true);
        this.google.set(m?.google === true);
        this.facebook.set(m?.facebook === true);
      })
      .catch(() => {
        this.annuaire.set(false);
        this.google.set(false);
        this.facebook.set(false);
      });
  }

  /**
   * Affiche le motif d'un refus d'un fournisseur, puis le retire de l'adresse :
   * sans cela, l'utilisateur revenait sur l'écran de connexion sans aucune
   * explication, et un rechargement réafficherait un refus déjà lu.
   */
  private lireRefusFournisseur(): void {
    const code = new URLSearchParams(window.location.search).get('auth');
    if (!code) {
      return;
    }
    this.error.set(LoginComponent.REFUS[code] ?? 'Connexion refusée.');
    history.replaceState(null, '', window.location.pathname + window.location.hash);
  }

  protected basculer(mode: 'connexion' | 'inscription', e: Event): void {
    e.preventDefault();
    this.error.set('');
    this.mode.set(mode);
  }

  /**
   * Départ vers un fournisseur d'identité.
   *
   * <p>Une navigation réelle, et non un appel XHR : la réponse est une redirection
   * vers le fournisseur, qu'aucun code ne peut suivre à la place du navigateur. Au
   * retour, Spring aura écrit la session et l'application repartira de /auth/me
   * comme après une connexion par mot de passe.
   */
  protected connexionFournisseur(id: string): void {
    window.location.href = `/oauth2/authorization/${id}`;
  }

  protected async submit(): Promise<void> {
    if (!this.username || !this.password || this.busy()) {
      return;
    }
    this.busy.set(true);
    this.error.set('');
    try {
      if (this.mode() === 'inscription') {
        await this.auth.register(this.username, this.password, this.email || null);
      } else {
        await this.auth.login(this.username, this.password);
      }
    } catch (e: unknown) {
      this.error.set(this.messageDErreur(e));
    } finally {
      this.busy.set(false);
    }
  }

  /**
   * Traduit un refus en message lisible.
   *
   * <p>On ne distingue PAS compte inconnu et mot de passe faux à la connexion —
   * cela indiquerait quels identifiants existent. À l'inscription, en revanche, le
   * conflit se dit : c'est l'utilisateur qui a choisi un identifiant déjà pris, et
   * lui cacher la raison l'obligerait à deviner.
   */
  private messageDErreur(e: unknown): string {
    const err = e as { status?: number; error?: { error?: string } };
    if (err?.status === 409) {
      return err.error?.error ?? 'Ce compte existe déjà.';
    }
    if (err?.status === 400) {
      return err.error?.error ?? 'Vérifiez les informations saisies.';
    }
    if (err?.status === 401) {
      return 'Identifiant ou mot de passe incorrect.';
    }
    // Un échec technique doit se dire : afficher « mot de passe incorrect » sur un
    // problème de session enverrait l'utilisateur ressaisir des identifiants valides.
    return 'Connexion impossible pour le moment. Réessayez.';
  }
}
