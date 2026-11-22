import { ChangeDetectionStrategy, Component, inject, output, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { AuthService } from '../../core/services/auth.service';

/**
 * Suppression du compte par son titulaire.
 *
 * <p>Exigée par l'App Store (règle 5.1.1) : l'inscription étant ouverte depuis
 * l'application, la suppression doit l'être aussi — sans passer par l'exploitant.
 * Apple refuse une application qui renvoie vers un site ou un courriel pour cette
 * seule opération.
 *
 * <p>La double confirmation n'est pas décorative : l'effacement est définitif, et
 * le compte est la seule clé d'accès aux flashs rédigés. Un bouton unique se
 * déclencherait par erreur sur un écran tactile.
 */
@Component({
  selector: 'woody-supprimer-compte',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="wrap" role="dialog" aria-modal="true" aria-labelledby="titre-suppr">
      <div class="card">
        <h1 id="titre-suppr">Supprimer votre compte</h1>
        <p class="sub">
          Cette action est définitive. Votre identifiant
          <strong>{{ auth.me()?.username }}</strong> et vos préférences seront
          effacés. Les flashs déjà rédigés pour votre réseau sont conservés.
        </p>

        @if (!confirme()) {
          <button type="button" class="danger" (click)="confirme.set(true)">
            Continuer
          </button>
          <button type="button" class="annuler" (click)="close.emit()">Annuler</button>
        } @else {
          <p class="avert" role="alert">
            Confirmez-vous la suppression définitive de ce compte ?
          </p>
          <button type="button" class="danger" [disabled]="busy()" (click)="supprimer()">
            {{ busy() ? 'Suppression…' : 'Supprimer définitivement' }}
          </button>
          <button type="button" class="annuler" [disabled]="busy()"
                  (click)="confirme.set(false)">Revenir</button>
        }

        @if (error()) {
          <p class="err" role="alert">{{ error() }}</p>
        }
      </div>
    </div>
  `,
  styles: [`
    .wrap { position: fixed; inset: 0; z-index: 60; display: grid; place-items: center;
            padding: 16px; background: rgba(6, 12, 24, .72); }
    .card { width: min(420px, 100%); display: flex; flex-direction: column; gap: 10px;
            background: #12203a; border: 1px solid #23375e; border-radius: 12px;
            padding: 24px; }
    h1 { margin: 0; font-size: 19px; color: #e8eefc; }
    .sub { margin: 0 0 6px; color: #8fa3c7; font-size: 13px; line-height: 1.55; }
    .avert { margin: 0 0 4px; color: #fcd34d; font-size: 13px; }
    .danger { padding: 12px 16px; border: 0; border-radius: 8px; background: #b91c1c;
              color: #fff; font-size: 15px; font-weight: 600; cursor: pointer; }
    .danger:hover { background: #dc2626; }
    .danger:disabled { opacity: .6; cursor: default; }
    .annuler { padding: 10px; border: 0; border-radius: 8px; background: transparent;
               color: #8fa3c7; font-size: 14px; cursor: pointer; }
    .annuler:hover { color: #e8eefc; }
    .err { margin: 4px 0 0; color: #fca5a5; font-size: 13px; }

    @media (max-width: 640px) {
      .danger { padding: 14px 16px; font-size: 16px; }
    }
  `],
})
export class SupprimerCompteComponent {
  protected readonly auth = inject(AuthService);

  protected readonly confirme = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  /** Émis à la fermeture ; l'appelant masque alors la boîte. */
  readonly close = output<void>();

  protected async supprimer(): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    try {
      await this.auth.supprimerCompte();
      this.close.emit();
    } catch (e) {
      // L'API refuse la suppression d'un compte administrateur : le message le dit,
      // sinon l'écran resterait muet sur un bouton qui ne fait rien.
      this.error.set(e instanceof HttpErrorResponse && e.status === 409
        ? 'Un compte administrateur ne peut pas être supprimé depuis l\'application.'
        : 'La suppression a échoué. Réessayez.');
    } finally {
      this.busy.set(false);
    }
  }
}
