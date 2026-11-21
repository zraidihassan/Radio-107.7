import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, output, signal } from '@angular/core';
import { IconeComponent } from '../../shared/icone.component';
import { NetworkService } from '../../core/services/network.service';
import { ConcessionSegment, emptySegment } from '../../core/models/network.models';
import { OverlayService } from '../../core/services/overlay.service';

/**
 * Marqueur de zone pour « tronçons sans zone affectée ».
 *
 * <p>Une chaîne vide ne convient pas : elle ne se distingue pas de « aucun filtre ».
 * Le sentinelle doit rester du texte imprimable — il finit dans l'attribut `value`
 * d'une `<option>` — et ne peut entrer en collision avec un nom de zone réel
 * (« Paris-Normandie », « Ouest-Centre »…).
 */
const NO_ZONE = '__aucune__';

/**
 * Référentiel des concessions autoroutières : sélection en cascade réseau → zone,
 * puis édition des tronçons « axe + plage de PR → société ».
 *
 * Le couple axe + PR est nécessaire parce qu'un même numéro d'autoroute change de
 * concessionnaire en cours de route (A10 = Cofiroute puis ASF, A8 = ASF puis ESCOTA).
 * Branché sur /api/v1/network.
 */
@Component({
  selector: 'woody-zone-editor',
  standalone: true,
  imports: [IconeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="backdrop" (click)="close.emit()"></div>
    <section class="panel" role="dialog" aria-label="Référentiel des concessions">
      <header>
        <h3>Concessions &amp; zones radio</h3>
        <button type="button" class="x" (click)="close.emit()" aria-label="Fermer"><woody-icone name="close" [size]="16" /></button>
      </header>

      <div class="row">
        <label class="field">
          <span>Société / réseau</span>
          <select [value]="network()" (change)="selectNetwork($any($event.target).value)">
            <option value="">— toutes —</option>
            @for (n of networks(); track n) { <option [value]="n">{{ n }}</option> }
          </select>
        </label>
        <label class="field">
          <span>Zone radio</span>
          <select [value]="zone()" (change)="zone.set($any($event.target).value)"
                  [disabled]="!network()">
            <option value="">— toutes —</option>
            @for (z of zones(); track z) { <option [value]="z">{{ z }}</option> }
            <option [value]="noZone">— sans zone affectée —</option>
          </select>
        </label>
        <span class="count">{{ filtered().length }} tronçon(s)</span>
        <button type="button" class="ghost sm" (click)="addRow()">+ tronçon</button>
      </div>

      <div class="grid-head">
        <span>Axe</span><span>PR min</span><span>PR max</span>
        <span>Société</span><span>Réseau</span><span>Zone radio</span><span></span>
      </div>

      <div class="rows">
        @for (s of filtered(); track s.id ?? -$index) {
          <div class="seg" [class.dirty]="isDirty(s)">
            <input [value]="s.route" placeholder="A0010"
                   (input)="patch(s, { route: $any($event.target).value })" />
            <input type="number" [value]="s.prMin" placeholder="PR min" title="PR min"
                   (input)="patch(s, { prMin: +$any($event.target).value })" />
            <input type="number" [value]="s.prMax" placeholder="PR max" title="PR max"
                   (input)="patch(s, { prMax: +$any($event.target).value })" />
            <input [value]="s.sca" placeholder="COFIROUTE"
                   (input)="patch(s, { sca: $any($event.target).value })" />
            <input [value]="s.network" placeholder="VINCI"
                   (input)="patch(s, { network: $any($event.target).value })" />
            <input [value]="s.radioZone ?? ''" placeholder="non affectée"
                   (input)="patch(s, { radioZone: $any($event.target).value || null })" />
            <span class="ops">
              <button type="button" class="save sm" (click)="saveRow(s)"
                      [disabled]="loading()" aria-label="Enregistrer"><woody-icone name="save" [size]="16" /></button>
              <button type="button" class="del" (click)="removeRow(s)" aria-label="Supprimer"><woody-icone name="close" [size]="14" /></button>
            </span>
          </div>
        }
        @if (!filtered().length) {
          <p class="muted">Aucun tronçon pour ce filtre.</p>
        }
      </div>

      <div class="actions">
        @if (savedMsg(); as m) { <span class="ok">{{ m }}</span> }
        @if (error(); as e) { <span class="err">{{ e }}</span> }
        <span class="muted hint">
          Un axe partagé entre deux sociétés se saisit en plusieurs lignes, une par plage de PR.
        </span>
      </div>
    </section>
  `,
  styles: [
    `
      .backdrop { position: fixed; inset: 0; background: rgba(0,0,0,0.45); z-index: 50; }
      .panel {
        position: fixed; top: 4vh; left: 50%; transform: translateX(-50%);
        width: min(1040px, 96vw); max-height: 92vh; overflow: auto; z-index: 51;
        background: var(--woody-surface); color: var(--woody-text);
        border: 1px solid var(--woody-border); border-radius: 14px; padding: 18px 20px;
        box-shadow: 0 18px 50px rgba(0,0,0,0.3);
      }
      header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; }
      header h3 { margin: 0; color: var(--woody-accent); }
      .x { border: none; background: transparent; color: var(--woody-muted); font-size: 1.1rem; cursor: pointer; }
      .row { display: flex; gap: 12px; align-items: flex-end; margin-bottom: 12px; }
      .field { display: flex; flex-direction: column; gap: 4px; }
      .field span { font-size: 0.78rem; color: var(--woody-muted); }
      .count { font-size: 0.8rem; color: var(--woody-muted); margin-left: auto; }
      select, input {
        padding: 7px 9px; border-radius: 8px; border: 1px solid var(--woody-border);
        background: var(--woody-surface); color: var(--woody-text); font-family: inherit; font-size: 0.86rem;
      }
      select:disabled { opacity: 0.5; }
      .grid-head, .seg {
        display: grid; gap: 6px;
        grid-template-columns: 0.9fr 0.7fr 0.7fr 1.1fr 0.9fr 1.4fr auto;
      }
      .grid-head { font-size: 0.74rem; color: var(--woody-muted); margin-bottom: 4px; padding: 0 2px; }
      .seg { margin-bottom: 6px; }
      .seg input { min-width: 0; }
      .seg.dirty input { border-color: var(--woody-accent); }
      .rows { max-height: 54vh; overflow: auto; }
      .ops { display: flex; align-items: center; gap: 2px; }
      .save { background: transparent; font-size: 0.9rem; padding: 4px 6px; }
      .del { border: none; background: transparent; color: var(--woody-error); cursor: pointer; }
      .actions { display: flex; align-items: center; gap: 10px; margin-top: 14px; flex-wrap: wrap; }
      button { border: none; background: var(--woody-accent); color: #fff; border-radius: 9px; padding: 8px 14px; cursor: pointer; }
      button:disabled { opacity: 0.5; cursor: not-allowed; }
      button.ghost { background: transparent; color: var(--woody-accent); border: 1px solid var(--woody-accent); }
      button.sm { padding: 4px 10px; font-size: 0.8rem; }
      .muted { color: var(--woody-muted); font-size: 0.82rem; }
      .hint { margin-left: auto; }
      .ok { color: #2FA84F; font-size: 0.84rem; }
      .err { color: var(--woody-error); font-size: 0.84rem; }

      /* Sous ~760px, 7 colonnes réduisent chaque champ à quelques pixels : on
         empile chaque tronçon en fiche, avec le libellé porté par le placeholder. */
      @media (max-width: 760px) {
        .grid-head { display: none; }
        .seg {
          grid-template-columns: 1fr 1fr;
          border: 1px solid var(--woody-border); border-radius: 10px;
          padding: 8px; margin-bottom: 10px;
        }
        .seg input:first-child { grid-column: 1 / -1; }
        .ops { grid-column: 1 / -1; justify-content: flex-end; }
        .row { flex-wrap: wrap; }
        .hint { margin-left: 0; }
      }
    `,
  ],
})
export class ZoneEditorComponent implements OnInit {
  private readonly overlay = inject(OverlayService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly api = inject(NetworkService);

  readonly close = output<void>();
  readonly noZone = NO_ZONE;

  readonly segments = signal<ConcessionSegment[]>([]);
  readonly network = signal('');
  readonly zone = signal('');
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly savedMsg = signal<string | null>(null);

  /** Lignes modifiées mais pas encore enregistrées, repérées par id. */
  private readonly dirty = signal<Set<number>>(new Set());

  readonly networks = computed(() =>
    [...new Set(this.segments().map((s) => s.network).filter(Boolean))].sort());

  readonly zones = computed(() => {
    const net = this.network();
    return [...new Set(this.segments()
      .filter((s) => !net || s.network === net)
      .map((s) => s.radioZone)
      .filter((z): z is string => !!z))].sort();
  });

  readonly filtered = computed(() => {
    const net = this.network();
    const z = this.zone();
    return this.segments().filter((s) => {
      if (net && s.network !== net) return false;
      if (z === NO_ZONE) return !s.radioZone;
      if (z && s.radioZone !== z) return false;
      return true;
    });
  });

  constructor() {
    // La bulle du chatbot est au-dessus de tout : on la masque tant que ce
    // panneau est affiché, sinon elle recouvre les boutons du pied sur un
    // écran étroit.
    this.overlay.registerOpen(this.destroyRef);
  }

  ngOnInit(): void {
    this.reload();
  }

  private reload(): void {
    this.api.listSegments().subscribe({
      next: (s) => {
        this.segments.set(s);
        this.dirty.set(new Set());
      },
      error: () => this.error.set('Chargement du référentiel impossible'),
    });
  }

  selectNetwork(value: string): void {
    this.network.set(value);
    // La zone courante n'a plus de sens si elle n'appartient pas au nouveau réseau.
    if (this.zone() !== NO_ZONE && !this.zones().includes(this.zone())) {
      this.zone.set('');
    }
  }

  isDirty(s: ConcessionSegment): boolean {
    return s.id !== null && this.dirty().has(s.id);
  }

  patch(target: ConcessionSegment, change: Partial<ConcessionSegment>): void {
    this.segments.update((list) => list.map((s) => (s === target ? { ...s, ...change } : s)));
    if (target.id !== null) {
      this.dirty.update((d) => new Set(d).add(target.id!));
    }
  }

  addRow(): void {
    const z = this.zone() === NO_ZONE ? null : this.zone() || null;
    this.segments.update((list) => [emptySegment(this.network(), z), ...list]);
  }

  saveRow(target: ConcessionSegment): void {
    // `target` peut être une copie périmée : on relit la ligne courante par identité.
    const current = this.segments().find((s) => s === target) ?? target;
    if (!current.route.trim()) {
      this.error.set('Le numéro d’axe est obligatoire');
      return;
    }
    this.loading.set(true);
    this.error.set(null);
    const done = (saved: ConcessionSegment) => {
      this.segments.update((list) => list.map((s) => (s === current ? saved : s)));
      if (saved.id !== null) {
        this.dirty.update((d) => {
          const next = new Set(d);
          next.delete(saved.id!);
          return next;
        });
      }
      this.loading.set(false);
      this.savedMsg.set(`${saved.route} PR ${saved.prMin}→${saved.prMax} enregistré`);
      setTimeout(() => this.savedMsg.set(null), 2500);
    };
    const fail = () => {
      this.loading.set(false);
      this.error.set('Enregistrement impossible');
    };
    if (current.id === null) {
      this.api.create(current).subscribe({ next: done, error: fail });
    } else {
      this.api.update(current.id, current).subscribe({ next: done, error: fail });
    }
  }

  removeRow(target: ConcessionSegment): void {
    if (target.id === null) {
      // Ligne jamais persistée : rien à supprimer côté serveur.
      this.segments.update((list) => list.filter((s) => s !== target));
      return;
    }
    this.api.remove(target.id).subscribe({
      next: () => this.segments.update((list) => list.filter((s) => s !== target)),
      error: () => this.error.set('Suppression impossible'),
    });
  }
}
