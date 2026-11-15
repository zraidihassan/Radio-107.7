import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { AuthService } from '../../core/services/auth.service';

/**
 * Choix du périmètre, présenté juste après la création d'un compte.
 *
 * <p>Le ticket le demande explicitement : « après la création du compte, il peut
 * choisir un périmètre ». L'écran remplace TOUTE l'application tant que le compte
 * n'a pas choisi — un compte sans périmètre ne verrait de toute façon aucun
 * événement, et l'y laisser le ferait passer pour une panne.
 *
 * <p>Les quatre choix offerts sont les réseaux du référentiel. {@code TOUT} et
 * {@code AUCUN} n'y figurent pas : le premier lèverait toute restriction, le second
 * laisserait le compte sans rien voir. L'API les refuse de son côté — l'IHM ne
 * protège rien, elle propose.
 */
@Component({
  selector: 'woody-perimetre',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="wrap">
      <div class="card">
        <h1>Votre réseau</h1>
        <p class="sub">
          Choisissez la société dont vous suivez le trafic. Vous ne verrez que les
          événements de son réseau.
        </p>

        @for (p of choix; track p.code) {
          <button type="button" class="reseau" [disabled]="busy()"
                  (click)="choisir(p.code)">
            <span class="nom">{{ p.nom }}</span>
            <span class="detail">{{ p.detail }}</span>
          </button>
        }

        @if (error()) {
          <p class="err" role="alert">{{ error() }}</p>
        }

        <button type="button" class="quitter" (click)="auth.logout()">
          Se déconnecter
        </button>
      </div>
    </div>
  `,
  styles: [`
    .wrap { min-height: 100vh; display: grid; place-items: center; padding: 16px; }
    .card { width: min(420px, 100%); display: flex; flex-direction: column; gap: 10px;
            background: #12203a; border: 1px solid #23375e; border-radius: 12px;
            padding: 28px 24px; }
    h1 { margin: 0; font-size: 22px; color: #e8eefc; }
    .sub { margin: 0 0 8px; color: #8fa3c7; font-size: 13px; line-height: 1.5; }
    .reseau { display: flex; flex-direction: column; align-items: flex-start; gap: 2px;
              text-align: left; padding: 14px 16px; border-radius: 9px;
              border: 1px solid #2b4370; background: #0d1932; color: #e8eefc;
              cursor: pointer; font-size: 15px; }
    .reseau:hover { border-color: #4f86d6; background: #12213f; }
    .reseau:disabled { opacity: .6; cursor: default; }
    .nom { font-weight: 600; }
    .detail { color: #8fa3c7; font-size: 12px; }
    .err { margin: 4px 0 0; color: #fca5a5; font-size: 13px; }
    .quitter { margin-top: 8px; padding: 10px; border: 0; border-radius: 7px;
               background: transparent; color: #8fa3c7; font-size: 13px; cursor: pointer; }
    .quitter:hover { color: #e8eefc; }

    @media (max-width: 640px) {
      .wrap { min-height: 100dvh; }
      .card { padding: 24px 18px; }
      .reseau { padding: 16px; font-size: 16px; }
    }
  `],
})
export class PerimetreComponent {
  protected readonly auth = inject(AuthService);

  protected readonly busy = signal(false);
  protected readonly error = signal('');

  /** Les réseaux proposés, dans l'ordre du référentiel. */
  protected readonly choix = [
    { code: 'VINCI', nom: 'VINCI', detail: 'Autoroutes du réseau VINCI' },
    { code: 'SANEF', nom: 'SANEF', detail: 'Autoroutes du réseau SANEF' },
    { code: 'AUTRES', nom: 'Autres réseaux', detail: 'APRR, ASF, Escota, Cofiroute, réseau non concédé' },
    { code: 'DIT', nom: 'Réseau national', detail: 'Direction Interdépartementale des Routes' },
  ];

  protected async choisir(code: string): Promise<void> {
    if (this.busy()) {
      return;
    }
    this.busy.set(true);
    this.error.set('');
    try {
      await this.auth.setPerimeter(code);
    } catch {
      this.error.set('Choix impossible pour le moment. Réessayez.');
    } finally {
      this.busy.set(false);
    }
  }
}
