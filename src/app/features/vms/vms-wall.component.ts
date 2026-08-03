import {
  ChangeDetectionStrategy, Component, EventEmitter, OnInit, Output, computed, inject, signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { interval } from 'rxjs';
import { Vms, VmsMessage } from '../../core/models/mapping.models';
import { VmsService } from '../../core/services/vms.service';

/**
 * « Mur PMV » : affiche l'état courant des panneaux à message variable façon panneau réel
 * (fond noir, texte LED jaune, pictogrammes). Consomme uniquement le modèle pivot `Vms`
 * (issu de la couche de mapping) via `VmsService` — aucune connaissance de la source.
 * Un panneau qui porte plusieurs messages les affiche en alternance (comme un vrai PMV).
 */
@Component({
  selector: 'woody-vms-wall',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="backdrop" (click)="close.emit()"></div>
    <section class="panel" role="dialog" aria-label="Mur des panneaux à message variable">
      <header>
        <h2>📟 Mur PMV <span class="count">{{ filtered().length }} / {{ panels().length }}</span></h2>
        <div class="actions">
          <button type="button" class="btn" (click)="reload()" [disabled]="loading()" title="Rafraîchir">↻</button>
          <button type="button" class="icon" (click)="close.emit()" aria-label="Fermer">✕</button>
        </div>
      </header>

      <input class="filter" type="text" [value]="query()" (input)="onQuery($event)"
             placeholder="Filtrer par identifiant ou localisation…" />

      @if (loading()) {
        <p class="hint">Chargement des panneaux…</p>
      } @else if (panels().length === 0) {
        <p class="hint">Aucun panneau disponible. Vérifiez l'ingestion PMV (seed ou source SAE).</p>
      } @else {
        <div class="grid">
          @for (p of filtered(); track p.id) {
            <article class="pmv" [class.fault]="p.fault">
              <div class="ident" [title]="p.location">
                <span class="pmv-id">{{ p.location || p.id }}</span>
                <span class="state" [class]="stateClass(p)">{{ p.operatingStatus || '—' }}</span>
              </div>
              <div class="face">
                @if (current(p); as m) {
                  @if (pictos(m).length) {
                    <div class="pictos">
                      @for (code of pictos(m); track code) {
                        <img [src]="'assets/pictos/' + code + '.png'" [alt]="code"
                             (error)="hide($event)" />
                      }
                    </div>
                  }
                  <pre class="text">{{ m.text }}</pre>
                } @else {
                  <pre class="text empty">— éteint —</pre>
                }
              </div>
              @if (p.messages.length > 1) {
                <div class="alt">alternat · {{ p.messages.length }} messages</div>
              }
            </article>
          }
        </div>
      }
    </section>
  `,
  styles: [
    `
      :host { position: fixed; inset: 0; z-index: 50; display: flex; align-items: center; justify-content: center; }
      .backdrop { position: absolute; inset: 0; background: rgba(15, 23, 42, 0.45); }
      .panel {
        position: relative; z-index: 1; width: min(1100px, 94vw); max-height: 88vh;
        display: flex; flex-direction: column; gap: 12px; padding: 18px;
        background: var(--woody-surface); color: var(--woody-text);
        border: 1px solid var(--woody-border); border-radius: 12px;
        box-shadow: 0 18px 48px rgba(0, 0, 0, 0.32);
      }
      header { display: flex; align-items: center; justify-content: space-between; }
      h2 { margin: 0; font-size: 1.2rem; display: flex; align-items: center; gap: 8px; }
      .count { font-size: 0.8rem; color: var(--woody-muted); font-weight: normal; }
      .actions { display: flex; gap: 6px; }
      .btn, .icon {
        border: 1px solid var(--woody-border); background: var(--woody-bg); color: var(--woody-text);
        border-radius: 8px; width: 34px; height: 34px; cursor: pointer; font-size: 1rem;
      }
      .btn:hover, .icon:hover { border-color: var(--woody-accent); }
      .filter {
        padding: 9px 12px; border: 1px solid var(--woody-border); border-radius: 8px;
        background: var(--woody-bg); color: var(--woody-text); font-size: 0.9rem;
      }
      .hint { color: var(--woody-muted); text-align: center; padding: 24px 0; }
      .grid {
        overflow: auto; display: grid; gap: 14px; align-content: start;
        grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
        grid-auto-rows: max-content;
      }
      .pmv {
        display: flex; flex-direction: column; align-self: start;
        border: 1px solid var(--woody-border); border-radius: 8px; background: #000;
      }
      .pmv > .ident { border-radius: 7px 7px 0 0; }
      .pmv > :last-child { border-radius: 0 0 7px 7px; }
      .pmv.fault { border-color: var(--woody-error); }
      .ident {
        display: flex; align-items: center; justify-content: space-between; gap: 6px;
        padding: 5px 8px; background: #a7a7a7; color: #000; font-size: 0.72rem; font-weight: 700;
      }
      .pmv-id { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .state { padding: 1px 6px; border-radius: 3px; font-size: 0.66rem; white-space: nowrap; }
      .state.allume { background: #14532d; color: #86efac; }
      .state.eteint { background: #7f1d1d; color: #fca5a5; }
      .state.neutre { background: #1e3a5f; color: #93c5fd; }
      .state.defaut { background: #78350f; color: #fcd34d; }
      .face {
        min-height: 118px; display: flex; align-items: center; gap: 10px;
        padding: 10px 12px; background: #000;
      }
      .pictos { display: flex; flex-direction: column; gap: 4px; }
      .pictos img { width: 44px; height: 44px; object-fit: contain; }
      .text {
        margin: 0; flex: 1; white-space: pre-line; font-family: 'Courier New', monospace;
        font-weight: 700; font-size: 1.05rem; line-height: 1.25; color: #ffd21e;
        letter-spacing: 0.5px;
      }
      .text.empty { color: #555; font-weight: 400; text-align: center; }
      .alt { padding: 3px 8px; font-size: 0.66rem; color: #93c5fd; background: #0b1220; text-align: right; }
    `,
  ],
})
export class VmsWallComponent implements OnInit {
  @Output() close = new EventEmitter<void>();

  private readonly vmsService = inject(VmsService);

  protected readonly panels = signal<Vms[]>([]);
  protected readonly loading = signal(true);
  protected readonly query = signal('');
  /** Tick d'alternance des messages (comme un vrai PMV à pages multiples). */
  private readonly tick = signal(0);

  protected readonly filtered = computed(() => {
    const q = this.query().trim().toLowerCase();
    const all = this.panels();
    if (!q) return all;
    return all.filter((p) =>
      p.id.toLowerCase().includes(q) || (p.location ?? '').toLowerCase().includes(q));
  });

  constructor() {
    interval(1500)
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.tick.update((t) => t + 1));
  }

  ngOnInit(): void {
    this.reload();
  }

  protected reload(): void {
    this.loading.set(true);
    this.vmsService.getAll().subscribe({
      next: (list) => {
        this.panels.set(list);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  protected onQuery(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
  }

  /** Message courant du panneau : alterne entre les messages si le PMV en porte plusieurs. */
  protected current(p: Vms): VmsMessage | null {
    if (p.messages.length === 0) return null;
    return p.messages[this.tick() % p.messages.length];
  }

  /** Pictogrammes non vides du message. */
  protected pictos(m: VmsMessage): string[] {
    return (m.pictograms ?? []).filter((c) => !!c && c.trim().length > 0);
  }

  protected stateClass(p: Vms): string {
    if (p.fault) return 'defaut';
    const s = (p.operatingStatus ?? '').toLowerCase();
    if (s.includes('éteint') || s.includes('eteint')) return 'eteint';
    if (s.includes('sans message')) return 'neutre';
    if (s.includes('allum')) return 'allume';
    return 'neutre';
  }

  protected hide(event: Event): void {
    (event.target as HTMLImageElement).style.display = 'none';
  }
}
