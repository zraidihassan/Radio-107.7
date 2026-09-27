import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { Flash } from '../../core/models/flash.models';
import { FlashService } from '../../core/services/flash.service';
import { FlashTextComponent } from '../../shared/flash-text.component';

/**
 * File d'attente « régie » : liste les flashs READY (GET /flash/pending),
 * permet de jouer chacun et de l'acquitter une fois passé à l'antenne.
 */
@Component({
  selector: 'woody-flash-queue',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, DecimalPipe, FlashTextComponent],
  template: `
    <section class="queue">
      <header>
        <h3>File d'attente — antenne</h3>
        <button type="button" class="ghost" (click)="refresh()" [disabled]="loading()">Rafraîchir</button>
      </header>

      @if (error(); as e) {
        <p class="err">{{ e }}</p>
      }

      @if (pending().length === 0) {
        <p class="empty">Aucun flash en attente.</p>
      } @else {
        <ul>
          @for (f of pending(); track f.id) {
            <li [class.playing]="currentId() === f.id">
              <div class="info">
                <p class="text"><woody-flash-text [text]="f.text" [segments]="f.segments" /></p>
                <span class="meta">{{ f.durationMs / 1000 | number: '1.0-1' }}s · {{ f.createdAt | date: 'short' }}</span>
              </div>
              <div class="row-actions">
                <button type="button" (click)="play(f)">Jouer</button>
                <button type="button" class="ghost" (click)="markBroadcast(f)">Diffusé</button>
              </div>
            </li>
          }
        </ul>
      }

      <audio #player [src]="audioSrc()" controls preload="none" [hidden]="!currentId()"></audio>
    </section>
  `,
  styles: [
    `
      .queue { max-width: 560px; margin: 24px auto 0; text-align: left; }
      header { display: flex; align-items: center; justify-content: space-between; }
      ul { list-style: none; padding: 0; margin: 8px 0 0; }
      li {
        display: flex; gap: 12px; align-items: center; justify-content: space-between;
        padding: 10px 12px; border: 1px solid var(--woody-border);
        border-radius: 10px; margin-bottom: 8px; background: var(--woody-surface);
      }
      li.playing { border-color: var(--woody-accent); }
      .info { min-width: 0; }
      /* Voir flash-panel : l'interligne couvre la hauteur du pictogramme. */
      .text { margin: 0; line-height: 1.9; }
      .meta { font-size: 0.78rem; color: var(--woody-muted); }
      .row-actions { display: flex; gap: 6px; flex-shrink: 0; }
      button {
        border: none; background: var(--woody-accent); color: #fff;
        border-radius: 8px; padding: 6px 12px; cursor: pointer; font-size: 0.85rem;
      }
      button:disabled { opacity: 0.5; cursor: not-allowed; }
      button.ghost { background: transparent; color: var(--woody-accent); border: 1px solid var(--woody-accent); }
      audio { width: 100%; margin-top: 10px; }
      .empty { color: var(--woody-muted); }
      .err { color: var(--woody-error); }

      /* Téléphone : la bulle du chatbot occupe en permanence le coin bas-droit.
         Un bouton aligné à droite finit dessous dès qu'on fait défiler jusqu'à
         lui. Les rangées d'actions passent donc à gauche — leur abscisse ne
         croise plus jamais celle de la bulle, quel que soit le défilement. */
      @media (max-width: 640px) {
        header { flex-direction: column; align-items: flex-start; gap: 6px; }
        li { flex-direction: column; align-items: stretch; }
        .row-actions { justify-content: flex-start; }
      }
    `,
  ],
})
export class FlashQueueComponent {
  private readonly flashService = inject(FlashService);
  private readonly player = viewChild<ElementRef<HTMLAudioElement>>('player');

  readonly pending = signal<Flash[]>([]);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly currentId = signal<string | null>(null);

  readonly audioSrc = computed(() => {
    const id = this.currentId();
    return id ? this.flashService.audioUrl(id) : '';
  });

  constructor() {
    this.refresh();
  }

  refresh(): void {
    this.loading.set(true);
    this.error.set(null);
    this.flashService.pending().subscribe({
      next: (list) => {
        this.pending.set(list);
        this.loading.set(false);
      },
      error: (e) => {
        this.error.set(e?.error?.detail ?? 'Chargement impossible');
        this.loading.set(false);
      },
    });
  }

  play(f: Flash): void {
    this.currentId.set(f.id);
    queueMicrotask(() => {
      const el = this.player()?.nativeElement;
      if (el) {
        el.load();
        el.play().catch(() => {});
      }
    });
  }

  markBroadcast(f: Flash): void {
    this.flashService.markBroadcast(f.id).subscribe({
      next: () => {
        if (this.currentId() === f.id) {
          this.currentId.set(null);
        }
        this.refresh();
      },
    });
  }
}
