import { ChangeDetectionStrategy, Component, EventEmitter, OnDestroy, OnInit, Output, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { SyncService } from '../../core/services/sync.service';
import { SyncConfig } from '../../core/models/sync.models';

/**
 * Indicateur de synchronisation DATEX affiché sur l'écran principal : pastille verte
 * (dernier check OK) ou rouge (échec), nom du dernier fichier consommé, date/heure du
 * dernier check. Cliquable pour ouvrir le panneau de configuration (Tools).
 */
@Component({
  selector: 'woody-sync-status',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe],
  template: `
    <button type="button" class="sync" [class.ok]="state() === 'ok'" [class.ko]="state() === 'ko'"
            (click)="open.emit()" title="Configurer la synchronisation des données DATEX">
      <span class="dot"></span>
      <span class="txt">
        <b>{{ label() }}</b>
        <small>
          @if (cfg(); as c) {
            @if (c.lastFile) { Fichier : {{ c.lastFile }} · } @else { Aucun fichier · }
            Dernier check : {{ c.lastSyncAt ? (c.lastSyncAt | date: 'dd/MM HH:mm:ss') : '—' }}
          } @else {
            Synchronisation non configurée
          }
        </small>
      </span>
    </button>
  `,
  styles: [
    `
      :host { display: block; margin: 18px 0 6px; }
      .sync {
        display: inline-flex; align-items: center; gap: 10px; margin: 0 auto;
        padding: 8px 14px; border-radius: 999px; cursor: pointer; text-align: left;
        background: var(--woody-surface); color: var(--woody-text);
        border: 1px solid var(--woody-border);
      }
      .dot { width: 11px; height: 11px; border-radius: 50%; background: #94a3b8; flex: none; }
      .sync.ok .dot { background: #22c55e; box-shadow: 0 0 0 3px rgba(34,197,94,0.18); }
      .sync.ko .dot { background: #ef4444; box-shadow: 0 0 0 3px rgba(239,68,68,0.18); }
      .txt { display: flex; flex-direction: column; line-height: 1.25; }
      .txt b { font-size: 0.85rem; }
      .txt small { font-size: 0.72rem; color: var(--woody-muted); }
      .sync.ok b { color: #15803d; }
      .sync.ko b { color: #b91c1c; }
    `,
  ],
})
export class SyncStatusComponent implements OnInit, OnDestroy {
  private readonly sync = inject(SyncService);
  @Output() open = new EventEmitter<void>();

  readonly cfg = signal<SyncConfig | null>(null);

  /** 'ok' | 'ko' | 'idle' (jamais synchronisé). */
  readonly state = computed<'ok' | 'ko' | 'idle'>(() => {
    const c = this.cfg();
    if (!c || !c.lastSyncAt) return 'idle';
    return c.lastOk ? 'ok' : 'ko';
  });

  readonly label = computed(() => {
    switch (this.state()) {
      case 'ok': return 'Synchro DATEX OK';
      case 'ko': return 'Échec de synchro DATEX';
      default: return 'Synchro DATEX';
    }
  });

  private timer?: ReturnType<typeof setInterval>;
  private static readonly POLL_MS = 20000;

  ngOnInit(): void {
    this.refresh();
    this.timer = setInterval(() => this.refresh(), SyncStatusComponent.POLL_MS);
  }

  ngOnDestroy(): void {
    clearInterval(this.timer);
  }

  private refresh(): void {
    this.sync.getConfig().subscribe({
      next: (c) => this.cfg.set(c),
      error: () => { /* backend indisponible : on garde le dernier état connu */ },
    });
  }
}
