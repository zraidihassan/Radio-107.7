import { ChangeDetectionStrategy, Component, HostListener, inject, signal } from '@angular/core';
import { OverlayService } from '../../core/services/overlay.service';
import { ChatWindowComponent } from './chat-window.component';
import { IconeComponent } from '../../shared/icone.component';

/**
 * Bascule en feuille mobile : écran étroit, ou écran bas (téléphone en paysage,
 * où la fenêtre classique de 560 px ne tient pas). La même liste est reprise
 * telle quelle dans les @media ci-dessous et dans chat-window.
 */
const MOBILE_QUERY = '(max-width: 640px), (max-height: 480px)';

@Component({
  selector: 'woody-chatbot-widget',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ChatWindowComponent, IconeComponent],
  template: `
    @if (open()) {
      <!-- Sur mobile, aucun décalage inline : la feuille est positionnée par la
           feuille de style. Un style inline l'emporterait sur la media query et
           ferait sortir l'en-tête — donc le bouton fermer — hors de l'écran. -->
      <div class="panel" [class.sheet]="mobile()"
           [style.right.px]="mobile() ? null : offsetX()"
           [style.bottom.px]="mobile() ? null : offsetY()">
        <woody-chat-window [compact]="mobile()" (close)="open.set(false)" (dragStart)="startDrag($event)" />
      </div>
    } @else if (!overlay.any()) {
      <!-- Pas de bulle par-dessus une modale : elle en recouvrirait le pied,
           donc « Enregistrer », sur un écran étroit. -->
      <button type="button" class="fab" (click)="open.set(true)" aria-label="Ouvrir l'assistant Radio 107.7">
          <woody-icone name="chatbot" [size]="26" />
      </button>
    }
  `,
  styles: [
    `
      .fab {
        position: fixed; right: 24px; bottom: 24px; z-index: 1000;
        width: 56px; height: 56px; border-radius: 50%; border: none;
        background: var(--woody-accent); color: #fff;
        display: inline-flex; align-items: center; justify-content: center;
        cursor: pointer; box-shadow: 0 6px 20px rgba(0, 0, 0, 0.25);
        transition: transform 0.15s;
      }
      .fab:hover { transform: scale(1.06); }
      .panel {
        position: fixed; z-index: 1000;
        width: 380px; height: 560px; max-width: calc(100vw - 32px); max-height: calc(100dvh - 32px);
        box-shadow: 0 12px 40px rgba(0, 0, 0, 0.3); border-radius: 16px;
      }

      /* Téléphone : feuille ancrée en bas, jamais plein écran. La hauteur est
         plafonnée à 82% de la hauteur *visible* (dvh tient compte de la barre
         d'URL, contrairement à vh) : le haut de l'écran reste dégagé et
         l'en-tête du chat — avec le bouton ✕ — est toujours atteignable. */
      @media (max-width: 640px), (max-height: 480px) {
        .panel.sheet {
          left: 0; right: 0; bottom: 0; top: auto;
          width: 100%; max-width: none;
          height: min(560px, 82dvh); max-height: 82dvh;
          border-radius: 18px 18px 0 0;
          padding-bottom: env(safe-area-inset-bottom, 0px);
          background: var(--woody-bg);
        }
        .fab {
          right: 16px;
          bottom: calc(16px + env(safe-area-inset-bottom, 0px));
        }
      }
    `,
  ],
})
export class ChatbotWidgetComponent {
  protected readonly overlay = inject(OverlayService);
  readonly open = signal(false);
  readonly offsetX = signal(24);
  readonly offsetY = signal(24);
  /** Vrai sur les écrans étroits : la fenêtre devient une feuille non déplaçable. */
  readonly mobile = signal(matchMedia(MOBILE_QUERY).matches);

  private dragging = false;
  private startPx = 0;
  private startPy = 0;
  private startOx = 0;
  private startOy = 0;

  constructor() {
    // Rotation de l'écran ou redimensionnement : on repasse d'un mode à l'autre.
    matchMedia(MOBILE_QUERY).addEventListener('change', (e) => this.mobile.set(e.matches));
  }

  startDrag(event: PointerEvent): void {
    // Ne pas démarrer un drag si l'utilisateur clique un bouton de l'en-tête.
    if ((event.target as HTMLElement).closest('button')) {
      return;
    }
    // Sur mobile la feuille est fixe : un déplacement au doigt la sortirait de
    // l'écran et volerait le geste de défilement.
    if (this.mobile()) {
      return;
    }
    this.dragging = true;
    this.startPx = event.clientX;
    this.startPy = event.clientY;
    this.startOx = this.offsetX();
    this.startOy = this.offsetY();
    (event.target as HTMLElement).setPointerCapture(event.pointerId);
  }

  @HostListener('document:pointermove', ['$event'])
  onMove(event: PointerEvent): void {
    if (!this.dragging) {
      return;
    }
    // offset = distance depuis le coin bas-droit : on inverse le delta.
    this.offsetX.set(Math.max(8, this.startOx - (event.clientX - this.startPx)));
    this.offsetY.set(Math.max(8, this.startOy - (event.clientY - this.startPy)));
  }

  @HostListener('document:pointerup')
  onUp(): void {
    this.dragging = false;
  }
}
