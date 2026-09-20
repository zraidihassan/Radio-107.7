import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';

@Component({
  selector: 'woody-suggestion-chips',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="suggest" [class.compact]="compact">
      @if (!compact) {
        <span class="label">Suggestions</span>
      }
      <div class="chips">
        @for (s of suggestions; track s) {
          <button type="button" class="chip" (click)="pick.emit(s)" [title]="s">{{ s }}</button>
        }
      </div>
    </div>
  `,
  styles: [
    `
      /* Zone fixe, toujours visible : toutes les suggestions affichées (multi-lignes). */
      :host { flex: 0 0 auto; }
      .suggest {
        border-top: 1px solid var(--woody-border);
        padding: 8px 12px 6px; background: var(--woody-bg);
      }
      .label {
        display: block; font-size: 0.7rem; text-transform: uppercase;
        letter-spacing: 0.04em; color: var(--woody-muted); margin-bottom: 6px;
      }
      /* Les chips passent à la ligne : on les voit toutes. max-height + scroll de sécurité. */
      .chips {
        display: flex; flex-wrap: wrap; gap: 6px;
        max-height: 120px; overflow-y: auto;
      }
      .chip {
        border: 1px solid var(--woody-border); background: var(--woody-surface);
        color: var(--woody-text); border-radius: 16px; padding: 6px 10px;
        font-size: 0.8rem; line-height: 1.2; text-align: left;
        cursor: pointer; transition: background 0.15s;
      }
      .chip:hover { background: var(--woody-accent-soft); border-color: var(--woody-accent); }

      /* Mobile : la hauteur est comptée. Les suggestions tiennent sur une seule
         ligne qui défile horizontalement, au lieu d'empiler trois rangées qui
         mangeraient la place des messages. */
      .suggest.compact { padding: 6px 10px; }
      .suggest.compact .chips {
        flex-wrap: nowrap; overflow-x: auto; max-height: none;
        scrollbar-width: none; -webkit-overflow-scrolling: touch;
      }
      .suggest.compact .chips::-webkit-scrollbar { display: none; }
      .suggest.compact .chip { white-space: nowrap; flex: 0 0 auto; }
    `,
  ],
})
export class SuggestionChipsComponent {
  @Input() suggestions: string[] = [];
  /** Feuille mobile : suggestions sur une ligne défilante, sans intitulé. */
  @Input() compact = false;
  @Output() pick = new EventEmitter<string>();
}
