import { ChangeDetectionStrategy, Component, HostListener, signal } from '@angular/core';
import { ChatWindowComponent } from './chat-window.component';

@Component({
  selector: 'woody-chatbot-widget',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ChatWindowComponent],
  template: `
    @if (open()) {
      <div class="panel" [style.right.px]="offsetX()" [style.bottom.px]="offsetY()">
        <woody-chat-window (close)="open.set(false)" (dragStart)="startDrag($event)" />
      </div>
    } @else {
      <button type="button" class="fab" (click)="open.set(true)" aria-label="Ouvrir l'assistant Vinci Autoroutes">
        💬
      </button>
    }
  `,
  styles: [
    `
      .fab {
        position: fixed; right: 24px; bottom: 24px; z-index: 1000;
        width: 56px; height: 56px; border-radius: 50%; border: none;
        background: var(--woody-accent); color: #fff; font-size: 1.5rem;
        cursor: pointer; box-shadow: 0 6px 20px rgba(0, 0, 0, 0.25);
        transition: transform 0.15s;
      }
      .fab:hover { transform: scale(1.06); }
      .panel {
        position: fixed; z-index: 1000;
        width: 380px; height: 560px; max-width: calc(100vw - 32px); max-height: calc(100vh - 32px);
        box-shadow: 0 12px 40px rgba(0, 0, 0, 0.3); border-radius: 16px;
      }
      @media (max-width: 480px) {
        .panel { width: calc(100vw - 16px); height: calc(100vh - 16px); right: 8px; bottom: 8px; }
      }
    `,
  ],
})
export class ChatbotWidgetComponent {
  readonly open = signal(false);
  readonly offsetX = signal(24);
  readonly offsetY = signal(24);

  private dragging = false;
  private startPx = 0;
  private startPy = 0;
  private startOx = 0;
  private startOy = 0;

  startDrag(event: PointerEvent): void {
    // Ne pas démarrer un drag si l'utilisateur clique un bouton de l'en-tête.
    if ((event.target as HTMLElement).closest('button')) {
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
