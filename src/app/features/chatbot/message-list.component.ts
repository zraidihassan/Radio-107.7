import {
  AfterViewChecked,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Input,
  ViewChild,
} from '@angular/core';
import { ChatMessage } from '../../core/models/chat.models';
import { MessageItemComponent } from './message-item.component';
import { TypingIndicatorComponent } from './typing-indicator.component';

@Component({
  selector: 'woody-message-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MessageItemComponent, TypingIndicatorComponent],
  template: `
    <div #scroll class="list">
      @if (!messages.length) {
        <div class="empty">
          <p>👋 Bonjour, je suis l'assistant <strong>Vinci Autoroutes</strong>.</p>
          <p>Posez-moi une question sur le trafic ou vos documents.</p>
        </div>
      }
      @for (m of messages; track m.timestamp) {
        <woody-message-item [message]="m" />
      }
      @if (loading) {
        <woody-typing-indicator />
      }
    </div>
  `,
  styles: [
    `
      /* L'hôte est le flex-item qui grandit ; min-height:0 autorise le scroll interne. */
      :host { flex: 1 1 auto; min-height: 0; display: block; }
      .list { height: 100%; overflow-y: auto; padding: 8px 0; }
      .empty { text-align: center; color: var(--woody-muted); padding: 32px 16px; }
      .empty p { margin: 4px 0; }
    `,
  ],
})
export class MessageListComponent implements AfterViewChecked {
  @Input() messages: ChatMessage[] = [];
  @Input() loading = false;
  @ViewChild('scroll') private scroll?: ElementRef<HTMLDivElement>;

  ngAfterViewChecked(): void {
    const el = this.scroll?.nativeElement;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }
}
