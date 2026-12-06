import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output, inject, signal } from '@angular/core';
import { ChatStateService } from '../../core/services/chat-state.service';
import { ReportService } from '../../core/services/report.service';
import { ThemeService } from '../../core/services/theme.service';
import { DroitsService } from '../../core/services/droits.service';
import { ChatInputComponent } from './chat-input.component';
import { MessageListComponent } from './message-list.component';
import { SuggestionChipsComponent } from './suggestion-chips.component';
import { DocumentsPanelComponent } from '../documents/documents-panel.component';
import { IconeComponent } from '../../shared/icone.component';

@Component({
  selector: 'woody-chat-window',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MessageListComponent, ChatInputComponent, SuggestionChipsComponent, DocumentsPanelComponent,
    IconeComponent],
  template: `
    <div class="window">
      <header class="head" [class.compact]="compact" (pointerdown)="dragStart.emit($event)">
        <div class="title">
          <span class="dot"></span> <span class="name">Radio 107.7</span>
        </div>
        <!-- Actions secondaires : elles peuvent se comprimer, voire défiler sur un
             écran étroit. Le bouton fermer, lui, est volontairement hors de ce
             groupe et ne rétrécit jamais : il reste visible en toutes largeurs. -->
        <div class="head-actions">
          <!-- Base documentaire : ouverte à l'administrateur partout, et sur le web
               aux réseaux dont les documents sont indexés. Dans l'application
               installée, elle reste fermée aux autres comptes (DroitsService).
               Masquer ne suffit pas : le drapeau de la requête est forcé à faux
               par ChatStateService. -->
          @if (droits.rag()) {
            <button type="button" class="toggle" [class.on]="state.useRag()" (click)="state.toggleRag()"
                    title="Utiliser la base documentaire (RAG)">RAG</button>
            <button type="button" (click)="docsOpen.set(true)"
                    title="Gérer la base documentaire" aria-label="Base documentaire"><woody-icone name="books" [size]="16" /></button>
          }
          <button type="button" (click)="downloadReport()" [disabled]="reportLoading()"
                  title="Télécharger le rapport trafic PDF" aria-label="Rapport PDF">
            @if (reportLoading()) { <woody-icone name="hourglass" [size]="16" /> }
                  @else { <woody-icone name="file-text" [size]="16" /> }
          </button>
          <button type="button" (click)="theme.toggle()" aria-label="Thème">
            @if (theme.theme() === 'dark') { <woody-icone name="sun" [size]="16" /> }
                  @else { <woody-icone name="moon" [size]="16" /> }
          </button>
          <button type="button" (click)="state.clear()" aria-label="Effacer"><woody-icone name="trash" [size]="16" /></button>
        </div>
        <button type="button" class="close-btn" (click)="close.emit()" aria-label="Fermer"><woody-icone name="close" [size]="16" /></button>
      </header>

      <woody-message-list [messages]="state.messages()" [loading]="state.isLoading()" />

      @if (state.error(); as err) {
        <div class="error">{{ err }}</div>
      }

      <!-- Suggestions toujours visibles (zone fixe, ne défile pas avec les messages) -->
      <woody-suggestion-chips [compact]="compact" [suggestions]="suggestions" (pick)="state.send($event)" />

      <woody-chat-input [compact]="compact" [disabled]="state.isLoading()" (send)="state.send($event)" />

      @if (docsOpen() && droits.rag()) {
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
        display: flex; align-items: center; gap: 8px;
        padding: 12px 14px; background: var(--woody-accent); color: #fff;
        cursor: move; user-select: none;
      }
      .title {
        display: flex; align-items: center; gap: 8px; font-weight: 600;
        flex: 1 1 auto; min-width: 0;
      }
      .title .name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .dot { width: 9px; height: 9px; border-radius: 50%; background: #5ee68a; flex: 0 0 auto; }
      .head-actions { display: flex; gap: 6px; min-width: 0; overflow-x: auto; scrollbar-width: none; }
      .head-actions::-webkit-scrollbar { display: none; }
      .head-actions button, .close-btn {
        background: rgba(255, 255, 255, 0.15); border: none; color: #fff;
        border-radius: 8px; padding: 4px 8px; cursor: pointer; font-size: 0.8rem;
        flex: 0 0 auto;
      }
      .head-actions .toggle.on { background: #5ee68a; color: #08361c; font-weight: 700; }
      /* Priorité absolue à la sortie : jamais comprimé, jamais dans la zone qui défile. */
      .close-btn { flex: 0 0 auto; }

      /* Feuille mobile : pas de déplacement au doigt, coins arrondis en haut
         seulement, cibles tactiles élargies et titre réduit à la pastille + le
         nom tronqué si la place manque. */
      .head.compact { cursor: default; padding: 10px; }
      /* Ordre de sacrifice sur écran étroit : ce sont les icônes secondaires qui
         cèdent la place (elles défilent), pas le nom de l'antenne ni la sortie. */
      .head.compact .title { flex: 0 0 auto; }
      /* flex-start et non flex-end : si la rangée déborde, elle se prolonge vers
         la droite et le geste de défilement la ramène. Avec flex-end le début de
         la rangée devient inatteignable sur plusieurs moteurs. */
      .head.compact .head-actions { flex: 1 1 auto; justify-content: flex-start; gap: 4px; }
      .head.compact .head-actions button, .head.compact .close-btn {
        min-width: 34px; min-height: 34px; font-size: 0.95rem; padding: 4px 5px;
      }
      .head.compact .toggle { font-size: 0.72rem; }
      @media (max-width: 640px), (max-height: 480px) {
        .window { border-radius: 18px 18px 0 0; }
      }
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
  protected readonly droits = inject(DroitsService);
  private readonly report = inject(ReportService);
  /** Rendu « feuille mobile » : en-tête tactile, pas de déplacement. */
  @Input() compact = false;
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
