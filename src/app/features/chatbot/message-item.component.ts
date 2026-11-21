import { DatePipe } from '@angular/common';
import { EventIconComponent } from '../../shared/event-icon.component';
import { IconeComponent } from '../../shared/icone.component';
import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { ChatMessage } from '../../core/models/chat.models';

@Component({
  selector: 'woody-message-item',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, EventIconComponent, IconeComponent],
  template: `
    <div class="row" [class.user]="message.role === 'user'">
      <div class="bubble">
        <p class="content">{{ message.content }}</p>

        @if (message.sources?.length) {
          <div class="sources">
            <span class="sources-title">Sources</span>
            @for (s of message.sources; track s.index) {
              <span class="source" [title]="s.text">
                <woody-event-icon [name]="s.icon ?? null" [color]="s.color ?? null" [size]="12" />[{{ s.index }}]
              </span>
            }
          </div>
        }

        <div class="actions">
          <time>{{ message.timestamp | date: 'shortTime' }}</time>
          @if (message.role === 'assistant') {
            <button type="button" (click)="feedback = 'up'" [class.on]="feedback === 'up'" aria-label="Utile"><woody-icone name="thumb-up" [size]="14" /></button>
            <button type="button" (click)="feedback = 'down'" [class.on]="feedback === 'down'" aria-label="Pas utile"><woody-icone name="thumb-down" [size]="14" /></button>
          }
        </div>
      </div>
    </div>
  `,
  styles: [
    `
      .row { display: flex; margin: 8px 12px; }
      .row.user { justify-content: flex-end; }
      .bubble {
        max-width: 82%; min-width: 0; padding: 10px 14px; border-radius: 14px;
        background: var(--woody-surface); color: var(--woody-text);
        border: 1px solid var(--woody-border);
      }
      .row.user .bubble { background: var(--woody-accent); color: #fff; border-color: transparent; }
      .content { margin: 0; white-space: pre-wrap; line-height: 1.45; overflow-wrap: anywhere; }
      .source { display: inline-flex; align-items: center; gap: 3px; }
      .sources { margin-top: 6px; display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
      .sources-title { font-size: 0.7rem; text-transform: uppercase; color: var(--woody-muted); }
      .source { font-size: 0.75rem; color: var(--woody-accent); cursor: help; }
      .actions { display: flex; align-items: center; gap: 8px; margin-top: 6px; }
      .actions time { font-size: 0.7rem; color: var(--woody-muted); }
      .actions button { background: none; border: none; cursor: pointer; opacity: 0.5; font-size: 0.85rem; }
      .actions button.on, .actions button:hover { opacity: 1; }
    `,
  ],
})
export class MessageItemComponent {
  @Input({ required: true }) message!: ChatMessage;
  feedback: 'up' | 'down' | null = null;
}
