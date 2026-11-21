import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  Output,
  ViewChild,
  computed,
  signal,
} from '@angular/core';
import { IconeComponent } from '../../shared/icone.component';

interface Command {
  cmd: string;
  desc: string;
}

@Component({
  selector: 'woody-chat-input',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconeComponent],
  template: `
    <form class="input" [class.compact]="compact" (submit)="submit($event)">
      @if (matches().length) {
        <ul class="palette" role="listbox">
          @for (c of matches(); track c.cmd) {
            <li (mousedown)="pick($event, c.cmd)">
              <span class="cmd">{{ c.cmd }}</span>
              <span class="desc">{{ c.desc }}</span>
            </li>
          }
        </ul>
      }
      <textarea
        #ta
        rows="1"
        [disabled]="disabled"
        placeholder="Écrivez votre message…  (tapez / pour les commandes)"
        (input)="onInput(ta)"
        (keydown.enter)="onEnter($event)"
      ></textarea>
      <button type="submit" [disabled]="disabled" aria-label="Envoyer"><woody-icone name="send" [size]="18" /></button>
    </form>
  `,
  styles: [
    `
      .input {
        position: relative;
        display: flex; align-items: flex-end; gap: 8px; padding: 10px 12px;
        border-top: 1px solid var(--woody-border); background: var(--woody-bg);
      }
      textarea {
        flex: 1; resize: none; max-height: 120px; padding: 10px 12px;
        border: 1px solid var(--woody-border); border-radius: 12px;
        background: var(--woody-surface); color: var(--woody-text);
        font-family: inherit; font-size: 0.92rem; line-height: 1.4;
      }
      textarea:focus { outline: none; border-color: var(--woody-accent); }
      button {
        width: 40px; height: 40px; border: none; border-radius: 50%;
        background: var(--woody-accent); color: #fff; cursor: pointer; font-size: 1rem;
      }
      button:disabled { opacity: 0.5; cursor: not-allowed; }
      /* Palette de commandes, au-dessus de la saisie */
      .palette {
        position: absolute; left: 12px; right: 12px; bottom: calc(100% - 4px);
        margin: 0; padding: 4px; list-style: none; z-index: 5;
        background: var(--woody-surface); border: 1px solid var(--woody-border);
        border-radius: 12px; box-shadow: 0 8px 24px rgba(0, 0, 0, 0.18);
        max-height: 180px; overflow-y: auto;
      }
      .palette li {
        display: flex; flex-direction: column; gap: 2px;
        padding: 8px 10px; border-radius: 8px; cursor: pointer;
      }
      .palette li:hover { background: var(--woody-accent-soft); }
      .palette .cmd { font-weight: 700; color: var(--woody-accent); font-size: 0.9rem; }
      .palette .desc { font-size: 0.78rem; color: var(--woody-muted); }

      /* Mobile : la saisie doit faire au moins 16 px, sinon iOS zoome sur le
         champ au focus et l'utilisateur se retrouve avec une page décalée. */
      .input.compact { padding: 8px 10px; }
      .input.compact textarea { font-size: 16px; max-height: 96px; }
      .input.compact button { width: 44px; height: 44px; }
    `,
  ],
})
export class ChatInputComponent {
  @Input() disabled = false;
  /** Feuille mobile : cibles tactiles élargies, saisie à 16 px. */
  @Input() compact = false;
  @Output() send = new EventEmitter<string>();
  @ViewChild('ta') private textarea!: ElementRef<HTMLTextAreaElement>;

  /** Commandes proposées quand la saisie commence par « / ». */
  private readonly commands: Command[] = [
    { cmd: '/rapport', desc: 'Générer un rapport PDF des situations en cours' },
    { cmd: '/event', desc: 'Rapport détaillé d’un événement (cycle de vie + voies) — /event <ID>' },
    { cmd: '/purge', desc: 'Vider tous les événements en cours' },
    { cmd: '/purge-docs', desc: 'Vider la base documentaire RAG (documents indexés)' },
  ];

  private readonly value = signal('');

  /** Commandes correspondant à la saisie courante (vide si ce n'est pas une commande). */
  readonly matches = computed<Command[]>(() => {
    const v = this.value().trimStart().toLowerCase();
    if (!v.startsWith('/')) {
      return [];
    }
    const token = v.split(/\s+/)[0];
    return this.commands.filter((c) => c.cmd.startsWith(token));
  });

  submit(event: Event): void {
    event.preventDefault();
    this.emit();
  }

  onInput(ta: HTMLTextAreaElement): void {
    this.value.set(ta.value);
    this.autoGrow(ta);
  }

  onEnter(event: Event): void {
    const ke = event as KeyboardEvent;
    if (ke.shiftKey) {
      return;
    }
    event.preventDefault();
    // La palette n'auto-complète que si on tape ENCORE le nom de la commande :
    // pas d'argument saisi (aucune espace) et le texte n'est pas déjà une commande complète.
    // Sinon on envoie le texte tel quel (ex. « /event <ID> » avec son argument).
    const value = this.textarea.nativeElement.value.trim();
    const hasArg = /\s/.test(value);
    const m = this.matches();
    if (m.length && !hasArg && m[0].cmd !== value.toLowerCase()) {
      this.run(m[0].cmd);
      return;
    }
    this.emit();
  }

  /** Clic sur une commande de la palette. */
  pick(event: Event, cmd: string): void {
    event.preventDefault(); // garde le focus sur la zone de saisie
    this.run(cmd);
  }

  autoGrow(ta: HTMLTextAreaElement): void {
    ta.style.height = 'auto';
    ta.style.height = `${ta.scrollHeight}px`;
  }

  private run(text: string): void {
    if (this.disabled) {
      return;
    }
    this.send.emit(text);
    this.reset();
  }

  private emit(): void {
    const value = this.textarea.nativeElement.value.trim();
    if (value && !this.disabled) {
      this.send.emit(value);
      this.reset();
    }
  }

  private reset(): void {
    const ta = this.textarea.nativeElement;
    ta.value = '';
    ta.style.height = 'auto';
    this.value.set('');
  }
}
