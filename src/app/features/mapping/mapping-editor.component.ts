import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, output, signal } from '@angular/core';
import { IconeComponent } from '../../shared/icone.component';
import { MappingService } from '../../core/services/mapping.service';
import { FieldRule, MappingPreview, MappingProfile } from '../../core/models/mapping.models';
import { OverlayService } from '../../core/services/overlay.service';

/** Ligne de règle éditable (la valueMap est saisie en texte « a=b, c=d »). */
interface EditableRule {
  target: string;
  sourcePath: string;
  valueMapText: string;
  defaultValue: string;
}

const SAMPLE_DEFAULT = `{
  "vmsId": "PMV-A7-171",
  "location": "A7, PR 171, sens Lyon",
  "status": "ok",
  "fault": false,
  "message": { "type": "danger", "situationRef": "EVE-260601-1", "text": "BOUCHON 5 KM", "pictogram": "C1" }
}`;

/**
 * Éditeur visuel de mapping : on choisit/édite un profil (règles « chemin source →
 * champ canonique »), on colle un échantillon, et on prévisualise les panneaux (VMS)
 * produits avant d'enregistrer. Branché sur /api/v1/mapping.
 */
@Component({
  selector: 'woody-mapping-editor',
  standalone: true,
  imports: [IconeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="backdrop" (click)="close.emit()"></div>
    <section class="panel" role="dialog" aria-label="Éditeur de mapping">
      <header>
        <h3>Éditeur de mapping</h3>
        <button type="button" class="x" (click)="close.emit()" aria-label="Fermer"><woody-icone name="close" [size]="16" /></button>
      </header>

      <div class="row">
        <label class="field">
          <span>Profil</span>
          <select [value]="profileName()" (change)="selectProfile($any($event.target).value)">
            <option value="" disabled>— choisir —</option>
            @for (p of profiles(); track p.name) {
              <option [value]="p.name">{{ p.name }}</option>
            }
          </select>
        </label>
        <button type="button" class="ghost" (click)="newProfile()">Nouveau</button>
      </div>

      <div class="row">
        <label class="field grow">
          <span>Nom du profil</span>
          <input [value]="profileName()" (input)="profileName.set($any($event.target).value)"
                 placeholder="ex. flux-rec-vms" />
        </label>
        <label class="field grow">
          <span>recordsPath (optionnel)</span>
          <input [value]="recordsPath()" (input)="recordsPath.set($any($event.target).value)"
                 placeholder="vide = 1 message → 1 panneau ; sinon ex. panneaux" />
        </label>
      </div>

      <div class="cols">
        <div class="col">
          <label class="lbl">Échantillon JSON</label>
          <textarea rows="9" [value]="sample()" (input)="sample.set($any($event.target).value)"></textarea>
          <label class="lbl">Champs source détectés <small>(cliquer = ajouter une règle)</small></label>
          <div class="chips">
            @for (path of detectedPaths(); track path) {
              <button type="button" class="chip" (click)="addRule(path)">{{ path }}</button>
            }
            @if (!detectedPaths().length) { <span class="muted">échantillon JSON invalide ou vide</span> }
          </div>
        </div>

        <div class="col">
          <div class="rules-head">
            <label class="lbl">Règles ({{ rules().length }})</label>
            <button type="button" class="ghost sm" (click)="addRule('')">+ règle</button>
          </div>
          <div class="rules">
            @for (r of rules(); track $index) {
              <div class="rule">
                <select [value]="r.target" (change)="patch($index, { target: $any($event.target).value })">
                  @for (t of targets(); track t) { <option [value]="t">{{ t }}</option> }
                </select>
                <input class="src" [value]="r.sourcePath" placeholder="chemin source"
                       (input)="patch($index, { sourcePath: $any($event.target).value })" />
                <input class="vm" [value]="r.valueMapText" placeholder="valeurs a=b, c=d"
                       (input)="patch($index, { valueMapText: $any($event.target).value })" />
                <input class="def" [value]="r.defaultValue" placeholder="défaut"
                       (input)="patch($index, { defaultValue: $any($event.target).value })" />
                <button type="button" class="del" (click)="removeRule($index)" aria-label="Supprimer"><woody-icone name="close" [size]="14" /></button>
              </div>
            }
            @if (!rules().length) { <p class="muted">Aucune règle. Cliquez un champ source détecté ou « + règle ».</p> }
          </div>
        </div>
      </div>

      <div class="actions">
        <button type="button" (click)="runPreview()" [disabled]="loading()">Aperçu</button>
        <button type="button" class="ghost" (click)="save()" [disabled]="loading() || !profileName().trim()">Enregistrer</button>
        @if (savedMsg(); as m) { <span class="ok">{{ m }}</span> }
        @if (error(); as e) { <span class="err">{{ e }}</span> }
      </div>

      @if (preview(); as pv) {
        <div class="preview">
          @if (pv.errors.length) {
            <p class="err">Erreurs : {{ pv.errors.join(' · ') }}</p>
          }
          <label class="lbl">Panneaux produits ({{ pv.results.length }})</label>
          <pre>{{ prettyResults() }}</pre>
        </div>
      }
    </section>
  `,
  styles: [
    `
      .backdrop { position: fixed; inset: 0; background: rgba(0,0,0,0.45); z-index: 50; }
      .panel {
        position: fixed; top: 4vh; left: 50%; transform: translateX(-50%);
        width: min(960px, 94vw); max-height: 92vh; overflow: auto; z-index: 51;
        background: var(--woody-surface); color: var(--woody-text);
        border: 1px solid var(--woody-border); border-radius: 14px; padding: 18px 20px;
        box-shadow: 0 18px 50px rgba(0,0,0,0.3);
      }
      header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; }
      header h3 { margin: 0; color: var(--woody-accent); }
      .x { border: none; background: transparent; color: var(--woody-muted); font-size: 1.1rem; cursor: pointer; }
      .row { display: flex; gap: 12px; align-items: flex-end; margin-bottom: 10px; }
      .field { display: flex; flex-direction: column; gap: 4px; }
      .field.grow { flex: 1; }
      .field span { font-size: 0.78rem; color: var(--woody-muted); }
      .lbl { display: block; font-size: 0.78rem; color: var(--woody-muted); margin: 8px 0 4px; }
      .lbl small { color: var(--woody-muted); opacity: 0.8; }
      select, input, textarea {
        padding: 7px 9px; border-radius: 8px; border: 1px solid var(--woody-border);
        background: var(--woody-surface); color: var(--woody-text); font-family: inherit; font-size: 0.86rem;
      }
      textarea { width: 100%; resize: vertical; font-family: ui-monospace, monospace; }
      .cols { display: flex; gap: 16px; }
      .col { flex: 1; min-width: 0; }
      .chips { display: flex; flex-wrap: wrap; gap: 6px; }
      .chip { border: 1px solid var(--woody-border); background: transparent; color: var(--woody-accent);
        border-radius: 20px; padding: 3px 10px; font-size: 0.78rem; cursor: pointer; }
      .chip:hover { background: var(--woody-accent); color: #fff; }
      .rules-head { display: flex; align-items: center; justify-content: space-between; }
      .rule { display: grid; grid-template-columns: 1.3fr 1.2fr 1fr 0.8fr auto; gap: 6px; margin-bottom: 6px; }
      .rule input { min-width: 0; }
      .del { border: none; background: transparent; color: var(--woody-error); cursor: pointer; }
      .actions { display: flex; align-items: center; gap: 10px; margin-top: 14px; }
      button { border: none; background: var(--woody-accent); color: #fff; border-radius: 9px; padding: 8px 14px; cursor: pointer; }
      button:disabled { opacity: 0.5; cursor: not-allowed; }
      button.ghost { background: transparent; color: var(--woody-accent); border: 1px solid var(--woody-accent); }
      button.sm { padding: 4px 10px; font-size: 0.8rem; }
      .muted { color: var(--woody-muted); font-size: 0.82rem; }
      .ok { color: #2FA84F; font-size: 0.84rem; }
      .err { color: var(--woody-error); font-size: 0.84rem; }
      .preview pre {
        background: var(--woody-bg, rgba(0,0,0,0.06)); border: 1px solid var(--woody-border);
        border-radius: 8px; padding: 10px; overflow: auto; max-height: 240px; font-size: 0.8rem;
      }
    `,
  ],
})
export class MappingEditorComponent implements OnInit {
  private readonly overlay = inject(OverlayService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly api = inject(MappingService);

  readonly close = output<void>();

  readonly profiles = signal<MappingProfile[]>([]);
  readonly targets = signal<string[]>([]);
  readonly profileName = signal('');
  readonly recordsPath = signal('');
  readonly rules = signal<EditableRule[]>([]);
  readonly sample = signal(SAMPLE_DEFAULT);
  readonly preview = signal<MappingPreview | null>(null);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly savedMsg = signal<string | null>(null);

  readonly detectedPaths = computed(() => leafPaths(this.sample()));
  readonly prettyResults = computed(() => JSON.stringify(this.preview()?.results ?? [], null, 2));

  constructor() {
    // La bulle du chatbot est au-dessus de tout : on la masque tant que ce
    // panneau est affiché, sinon elle recouvre les boutons du pied sur un
    // écran étroit.
    this.overlay.registerOpen(this.destroyRef);
  }

  ngOnInit(): void {
    this.api.targetFields().subscribe({ next: (t) => this.targets.set(t) });
    this.reloadProfiles(true);
  }

  private reloadProfiles(loadFirst = false): void {
    this.api.listProfiles().subscribe({
      next: (list) => {
        this.profiles.set(list);
        if (loadFirst && list.length && !this.profileName()) {
          this.load(list[0]);
        }
      },
      error: () => this.error.set('Chargement des profils impossible'),
    });
  }

  selectProfile(name: string): void {
    const p = this.profiles().find((x) => x.name === name);
    if (p) {
      this.load(p);
    }
  }

  private load(p: MappingProfile): void {
    this.profileName.set(p.name);
    this.recordsPath.set(p.recordsPath ?? '');
    this.rules.set(p.fields.map((f) => ({
      target: f.target,
      sourcePath: f.sourcePath,
      valueMapText: formatValueMap(f.valueMap),
      defaultValue: f.defaultValue ?? '',
    })));
    this.preview.set(null);
    this.savedMsg.set(null);
    this.error.set(null);
  }

  newProfile(): void {
    this.profileName.set('');
    this.recordsPath.set('');
    this.rules.set([]);
    this.preview.set(null);
    this.savedMsg.set(null);
  }

  addRule(path: string): void {
    const target = this.targets()[0] ?? 'MESSAGE_TEXT';
    this.rules.update((arr) => [...arr, { target, sourcePath: path, valueMapText: '', defaultValue: '' }]);
  }

  removeRule(i: number): void {
    this.rules.update((arr) => arr.filter((_, idx) => idx !== i));
  }

  patch(i: number, change: Partial<EditableRule>): void {
    this.rules.update((arr) => arr.map((r, idx) => (idx === i ? { ...r, ...change } : r)));
  }

  private build(): MappingProfile {
    const fields: FieldRule[] = this.rules().map((r) => ({
      target: r.target,
      sourcePath: r.sourcePath.trim(),
      valueMap: parseValueMap(r.valueMapText),
      defaultValue: r.defaultValue.trim() ? r.defaultValue.trim() : null,
    }));
    return { name: this.profileName().trim(), recordsPath: this.recordsPath().trim() || null, fields };
  }

  runPreview(): void {
    this.loading.set(true);
    this.error.set(null);
    this.savedMsg.set(null);
    this.api.preview(this.build(), this.sample()).subscribe({
      next: (pv) => { this.preview.set(pv); this.loading.set(false); },
      error: () => { this.error.set('Aperçu impossible'); this.loading.set(false); },
    });
  }

  save(): void {
    const name = this.profileName().trim();
    if (!name) { return; }
    this.loading.set(true);
    this.error.set(null);
    this.api.saveProfile(name, this.build()).subscribe({
      next: () => { this.savedMsg.set('Profil enregistré'); this.loading.set(false); this.reloadProfiles(); },
      error: () => { this.error.set('Enregistrement impossible'); this.loading.set(false); },
    });
  }
}

// --- helpers ---

function parseValueMap(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of text.split(',')) {
    const eq = part.indexOf('=');
    if (eq > 0) {
      const k = part.slice(0, eq).trim();
      const v = part.slice(eq + 1).trim();
      if (k) { out[k] = v; }
    }
  }
  return out;
}

function formatValueMap(map: Record<string, string>): string {
  return Object.entries(map ?? {}).map(([k, v]) => `${k}=${v}`).join(', ');
}

/** Liste les chemins (notation pointée) vers les feuilles d'un échantillon JSON. */
function leafPaths(sample: string): string[] {
  let root: unknown;
  try { root = JSON.parse(sample); } catch { return []; }
  const out: string[] = [];
  const walk = (node: unknown, prefix: string) => {
    if (node !== null && typeof node === 'object' && !Array.isArray(node)) {
      for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
        walk(v, prefix ? `${prefix}.${k}` : k);
      }
    } else if (Array.isArray(node)) {
      if (node.length) { walk(node[0], `${prefix}[0]`); }
    } else if (prefix) {
      out.push(prefix);
    }
  };
  walk(root, '');
  return out;
}
