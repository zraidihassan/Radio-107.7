import { ChangeDetectionStrategy, Component, EventEmitter, OnInit, Output, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Observable } from 'rxjs';
import { SyncService } from '../../core/services/sync.service';
import { SyncConfig, SyncResult } from '../../core/models/sync.models';

interface SyncForm {
  name: string;
  host: string;
  port: number;
  user: string;
  password: string;
  remoteDir: string;
  startSequence: number;
  enabled: boolean;
  pollSeconds: number;
}

/**
 * Panneau « Tools » : configuration de la synchronisation des fichiers DATEX d'entrée
 * depuis un host distant (rsync). Plateforme, host, identifiants, dossier distant,
 * séquence de démarrage ; affiche la dernière séquence consommée et l'état.
 */
@Component({
  selector: 'woody-tools-panel',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe],
  template: `
    <div class="backdrop" (click)="close.emit()"></div>
    <div class="modal" role="dialog" aria-label="Synchronisation DATEX">
      <header class="head">
        <span class="title">🛠️ Synchronisation des données DATEX</span>
        <button type="button" class="icon" (click)="close.emit()" aria-label="Fermer">✕</button>
      </header>

      <div class="body">
        <div class="grid">
          <label>Plateforme
            <select [value]="f().name" (change)="patch('name', $any($event.target).value)">
              <option value="rec">rec</option>
              <option value="dev">dev</option>
              <option value="prod">prod</option>
            </select>
          </label>
          <label class="sw">
            <input type="checkbox" [checked]="f().enabled"
                   (change)="patch('enabled', $any($event.target).checked)" />
            Synchro activée
          </label>

          <label>Host
            <input [value]="f().host" (input)="patch('host', $any($event.target).value)"
                   placeholder="datex.exemple.fr" />
          </label>
          <label>Port SSH
            <input type="number" [value]="f().port" (input)="patch('port', +$any($event.target).value)" />
          </label>

          <label>Utilisateur
            <input [value]="f().user" (input)="patch('user', $any($event.target).value)" />
          </label>
          <label>Mot de passe
            <input type="password" [value]="f().password"
                   (input)="patch('password', $any($event.target).value)"
                   [placeholder]="passwordSet() ? '•••••• (enregistré)' : '(clé SSH si vide)'" />
          </label>

          <label class="full">Dossier distant
            <input [value]="f().remoteDir" (input)="patch('remoteDir', $any($event.target).value)"
                   placeholder="/data/datex/out" />
          </label>

          <label>Séquence de démarrage
            <input type="number" [value]="f().startSequence"
                   (input)="patch('startSequence', +$any($event.target).value)" />
          </label>
          <label>Période (s)
            <input type="number" [value]="f().pollSeconds"
                   (input)="patch('pollSeconds', +$any($event.target).value)" />
          </label>
        </div>

        <p class="note">
          Les fichiers <code>NNNN.xml</code> (ex. <code>1000.xml</code>) sont consommés dans l'ordre ;
          <code>content.xml</code> = snapshot de resynchronisation, <code>KeepAlive.xml</code> = signal de vie.
        </p>

        @if (state(); as s) {
          <div class="status">
            <div><span>Dernière séquence consommée</span><b>{{ s.lastSequence ?? '—' }}</b></div>
            <div><span>Dernière synchro</span><b>{{ s.lastSyncAt ? (s.lastSyncAt | date: 'short') : '—' }}</b></div>
            <div><span>Dernier KeepAlive</span><b>{{ s.lastKeepAliveAt ? (s.lastKeepAliveAt | date: 'short') : '—' }}</b></div>
            @if (s.lastStatus) { <div class="full"><span>État</span><b>{{ s.lastStatus }}</b></div> }
          </div>
        }

        @if (message(); as m) {
          <p class="msg" [class.ko]="!ok()">{{ m }}</p>
        }
      </div>

      <footer class="foot">
        <button type="button" class="ghost" (click)="test()" [disabled]="busy()">Tester</button>
        <button type="button" class="ghost" (click)="run()" [disabled]="busy()">Synchroniser maintenant</button>
        <button type="button" (click)="save()" [disabled]="busy()">{{ busy() ? '…' : 'Enregistrer' }}</button>
      </footer>
    </div>
  `,
  styles: [
    `
      :host { position: fixed; inset: 0; z-index: 50; display: flex; align-items: center; justify-content: center; }
      .backdrop { position: absolute; inset: 0; background: rgba(15, 23, 42, 0.45); }
      .modal {
        position: relative; width: min(620px, 94vw); max-height: 88vh; display: flex; flex-direction: column;
        background: var(--woody-bg); color: var(--woody-text); border-radius: 14px; overflow: hidden;
        box-shadow: 0 20px 60px rgba(0,0,0,0.3);
      }
      .head { display: flex; align-items: center; justify-content: space-between; padding: 12px 16px;
        background: var(--woody-accent); color: #fff; font-weight: 600; }
      .icon { background: rgba(255,255,255,0.15); border: none; color: #fff; border-radius: 8px;
        padding: 4px 8px; cursor: pointer; }
      .body { padding: 16px; overflow-y: auto; }
      .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 14px; }
      label { display: flex; flex-direction: column; gap: 4px; font-size: 0.8rem; color: var(--woody-muted); }
      label.full { grid-column: 1 / -1; }
      label.sw { flex-direction: row; align-items: center; gap: 8px; align-self: end; color: var(--woody-text); }
      input, select { padding: 8px 10px; border-radius: 8px; border: 1px solid var(--woody-border);
        background: var(--woody-surface); color: var(--woody-text); font-family: inherit; font-size: 0.9rem; }
      label.sw input { width: auto; }
      .note { font-size: 0.75rem; color: var(--woody-muted); margin: 12px 0 0; line-height: 1.5; }
      .note code { background: var(--woody-surface); padding: 1px 5px; border-radius: 4px; }
      .status { margin-top: 14px; display: grid; grid-template-columns: 1fr 1fr; gap: 6px 14px;
        border-top: 1px solid var(--woody-border); padding-top: 12px; }
      .status div { display: flex; flex-direction: column; font-size: 0.78rem; }
      .status .full { grid-column: 1 / -1; }
      .status span { color: var(--woody-muted); }
      .msg { margin-top: 12px; padding: 8px 12px; border-radius: 8px; font-size: 0.85rem;
        background: #d8f5e3; color: #08361c; }
      .msg.ko { background: var(--woody-error-soft); color: var(--woody-error); }
      .foot { display: flex; gap: 8px; justify-content: flex-end; padding: 12px 16px;
        border-top: 1px solid var(--woody-border); }
      button { border: none; background: var(--woody-accent); color: #fff; border-radius: 8px;
        padding: 8px 14px; cursor: pointer; font-size: 0.85rem; }
      button.ghost { background: transparent; color: var(--woody-accent); border: 1px solid var(--woody-accent); }
      button:disabled { opacity: 0.5; cursor: not-allowed; }
    `,
  ],
})
export class ToolsPanelComponent implements OnInit {
  private readonly sync = inject(SyncService);
  @Output() close = new EventEmitter<void>();

  readonly f = signal<SyncForm>({
    name: 'rec', host: '', port: 22, user: '', password: '',
    remoteDir: '', startSequence: 1000, enabled: false, pollSeconds: 60,
  });
  readonly state = signal<SyncConfig | null>(null);
  readonly passwordSet = signal(false);
  readonly busy = signal(false);
  readonly message = signal<string | null>(null);
  readonly ok = signal(true);

  ngOnInit(): void {
    this.sync.getConfig().subscribe({
      next: (c) => this.applyConfig(c),
      error: () => this.fail('Impossible de charger la configuration.'),
    });
  }

  patch(key: keyof SyncForm, value: unknown): void {
    this.f.update((v) => ({ ...v, [key]: value }) as SyncForm);
  }

  save(): void {
    this.busy.set(true);
    this.message.set(null);
    this.sync.saveConfig({ ...this.f() }).subscribe({
      next: (c) => { this.applyConfig(c); this.succeed('Configuration enregistrée.'); },
      error: () => this.fail('Échec de l\'enregistrement.'),
    });
  }

  test(): void {
    this.runAction(() => this.sync.test());
  }

  run(): void {
    this.runAction(() => this.sync.run());
  }

  private runAction(call: () => Observable<SyncResult>): void {
    this.busy.set(true);
    this.message.set(null);
    call().subscribe({
      next: (r) => {
        this.ok.set(r.ok);
        this.message.set(r.message);
        this.busy.set(false);
        // Rafraîchit l'état (séquence/horodatages) après une synchro.
        this.sync.getConfig().subscribe({ next: (c) => this.applyConfig(c) });
      },
      error: () => this.fail('Action impossible (backend injoignable ?).'),
    });
  }

  private applyConfig(c: SyncConfig): void {
    this.state.set(c);
    this.passwordSet.set(c.passwordSet);
    this.f.set({
      name: c.name || 'rec', host: c.host || '', port: c.port || 22, user: c.user || '',
      password: '', remoteDir: c.remoteDir || '', startSequence: c.startSequence || 1000,
      enabled: c.enabled, pollSeconds: c.pollSeconds || 60,
    });
  }

  private succeed(m: string): void { this.ok.set(true); this.message.set(m); this.busy.set(false); }
  private fail(m: string): void { this.ok.set(false); this.message.set(m); this.busy.set(false); }
}
