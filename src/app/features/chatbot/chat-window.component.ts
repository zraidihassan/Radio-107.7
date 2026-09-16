import { ChangeDetectionStrategy, Component, EventEmitter, Output, inject, signal } from '@angular/core';
import { ChatStateService } from '../../core/services/chat-state.service';
import { ReportService } from '../../core/services/report.service';
import { ThemeService } from '../../core/services/theme.service';
import { ChatInputComponent } from './chat-input.component';
import { MessageListComponent } from './message-list.component';
import { SuggestionChipsComponent } from './suggestion-chips.component';
import { DocumentsPanelComponent } from '../documents/documents-panel.component';

@Component({
  selector: 'woody-chat-window',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MessageListComponent, ChatInputComponent, SuggestionChipsComponent, DocumentsPanelComponent],
  template: `
    <div class="window">
      <header class="head" (pointerdown)="dragStart.emit($event)">
        <div class="title">
          <span class="dot"></span> Radio 107.7
        </div>
        <div class="head-actions">
          <button type="button" class="toggle" [class.on]="state.useRag()" (click)="state.toggleRag()"
                  title="Utiliser la base documentaire (RAG)">RAG</button>
          <button type="button" (click)="docsOpen.set(true)"
                  title="Gérer la base documentaire" aria-label="Base documentaire">📚</button>
          <button type="button" (click)="downloadReport()" [disabled]="reportLoading()"
                  title="Télécharger le rapport trafic PDF" aria-label="Rapport PDF">
            {{ reportLoading() ? '⏳' : '📄' }}
          </button>
          <button type="button" (click)="theme.toggle()" aria-label="Thème">
            {{ theme.theme() === 'dark' ? '☀️' : '🌙' }}
          </button>
          <button type="button" (click)="state.clear()" aria-label="Effacer">🗑️</button>
          <button type="button" (click)="close.emit()" aria-label="Fermer">✕</button>
        </div>
      </header>

      <woody-message-list [messages]="state.messages()" [loading]="state.isLoading()" />

      @if (state.error(); as err) {
        <div class="error">{{ err }}</div>
      }

      <!-- Suggestions toujours visibles (zone fixe, ne défile pas avec les messages) -->
      <woody-suggestion-chips [suggestions]="suggestions" (pick)="state.send($event)" />

      <woody-chat-input [disabled]="state.isLoading()" (send)="state.send($event)" />

      @if (docsOpen()) {
        <woody-documents-panel (close)="docsOpen.set(false)" />
      }
    </div>
  `,
  styles: [
    `
      :host { display: block; height: 100%; }
      .window {
        position: relative;
        display: flex; flex-direction: column; height: 100%; min-height: 0;
        background: var(--woody-bg); color: var(--woody-text);
        border-radius: 16px; overflow: hidden;
      }
      .head {
        display: flex; align-items: center; justify-content: space-between;
        padding: 12px 14px; background: var(--woody-accent); color: #fff;
        cursor: move; user-select: none;
      }
      .title { display: flex; align-items: center; gap: 8px; font-weight: 600; }
      .dot { width: 9px; height: 9px; border-radius: 50%; background: #5ee68a; }
      .head-actions { display: flex; gap: 6px; }
      .head-actions button {
        background: rgba(255, 255, 255, 0.15); border: none; color: #fff;
        border-radius: 8px; padding: 4px 8px; cursor: pointer; font-size: 0.8rem;
      }
      .head-actions .toggle.on { background: #5ee68a; color: #08361c; font-weight: 700; }
      .error {
        margin: 8px 12px; padding: 8px 12px; border-radius: 8px;
        background: var(--woody-error-soft); color: var(--woody-error); font-size: 0.85rem;
      }
    `,
  ],
})
export class ChatWindowComponent {
  protected readonly state = inject(ChatStateService);
  protected readonly theme = inject(ThemeService);
  private readonly report = inject(ReportService);
  @Output() close = new EventEmitter<void>();
  @Output() dragStart = new EventEmitter<PointerEvent>();

  protected readonly reportLoading = signal(false);
  protected readonly docsOpen = signal(false);

  downloadReport(): void {
    this.reportLoading.set(true);
    this.report.trafficReport().subscribe({
      next: (blob) => {
        this.report.download(blob, 'rapport-trafic.pdf');
        this.reportLoading.set(false);
      },
      error: () => this.reportLoading.set(false),
    });
  }

  /** Suggestions volontairement neutres : aucun axe nommé, l'antenne pouvant être VINCI ou SANEF. */
  protected readonly suggestions = [
    'Quels axes sont perturbés ce matin ?',
    'Résume les incidents en cours',
    'Quels travaux sont prévus cette semaine ?',
  ];
}
