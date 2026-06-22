import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'woody-typing-indicator',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="typing" aria-label="L'assistant est en train d'écrire">
      <span></span><span></span><span></span>
    </div>
  `,
  styles: [
    `
      .typing { display: inline-flex; gap: 4px; padding: 10px 14px; }
      .typing span {
        width: 7px; height: 7px; border-radius: 50%;
        background: var(--woody-muted); animation: blink 1.2s infinite both;
      }
      .typing span:nth-child(2) { animation-delay: 0.2s; }
      .typing span:nth-child(3) { animation-delay: 0.4s; }
      @keyframes blink { 0%, 80%, 100% { opacity: 0.2; } 40% { opacity: 1; } }
    `,
  ],
})
export class TypingIndicatorComponent {}
