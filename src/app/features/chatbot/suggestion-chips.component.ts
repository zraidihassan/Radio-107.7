import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';

@Component({
  selector: 'woody-suggestion-chips',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="suggest">
      <span class="label">Suggestions</span>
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
    `,
  ],
})
export class SuggestionChipsComponent {
  @Input() suggestions: string[] = [];
  @Output() pick = new EventEmitter<string>();
}
