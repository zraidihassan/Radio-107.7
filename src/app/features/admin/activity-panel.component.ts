import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, output, signal } from '@angular/core';
import { IconeComponent } from '../../shared/icone.component';
import { DatePipe } from '@angular/common';
import { ActivityService } from '../../core/services/activity.service';
import { UserActivity, libelle } from '../../core/models/activity.models';
import { OverlayService } from '../../core/services/overlay.service';

/**
 * Journal d'activité : qui a fait quoi, réservé à l'administrateur.
 *
 * <p>Seules les actions sont consignées, pas les consultations : l'IHM interroge
 * `/flash/pending` et `/events` en boucle, et les afficher ici enterrerait la
 * génération d'un flash sous le sondage. Un écran vide signifie donc « personne
 * n'a rien FAIT », pas « personne n'est venu ».
 *
 * <p>Pas de rafraîchissement automatique : on consulte un journal, on ne le
 * surveille pas en continu — et une liste qui se réordonne sous le curseur se lit
 * mal. Le bouton de rechargement suffit.
 */
@Component({
  selector: 'woody-activity-panel',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconeComponent, DatePipe],
  template: `
    <div class="backdrop" (click)="close.emit()"></div>
    <section class="panel" role="dialog" aria-label="Journal d'activité">
      <header>
        <h3>Journal d’activité</h3>
        <button type="button" class="x" (click)="close.emit()" aria-label="Fermer"><woody-icone name="close" [size]="16" /></button>
      </header>

      <div class="row">
        <label class="field">
          <span>Compte</span>
          <select [value]="compte()" (change)="filtrer($any($event.target).value)">
            <option value="">— tous —</option>
            @for (c of comptes(); track c) { <option [value]="c">{{ c }}</option> }
          </select>
        </label>
        <label class="field">
          <span>Lignes</span>
          <select [value]="limite()" (change)="changerLimite(+$any($event.target).value)">
            <option value="50">50</option>
            <option value="200">200</option>
            <option value="500">500</option>
          </select>
        </label>
        <span class="count">{{ lignes().length }} action(s)</span>
        <button type="button" class="ghost sm" (click)="recharger()" [disabled]="chargement()">
          @if (chargement()) { Chargement… } @else { <woody-icone name="refresh" [size]="15" /> Recharger }
        </button>
      </div>

      <div class="grid-head">
        <span>Quand</span><span>Compte</span><span>Périmètre</span>
        <span>Action</span><span>Résultat</span><span>Durée</span>
      </div>

      <div class="rows">
        @for (a of lignes(); track $index) {
          <div class="ligne">
            <span class="quand" [title]="a.timestamp">{{ a.timestamp | date: 'dd/MM HH:mm:ss' }}</span>
            <span class="compte">{{ a.username ?? '—' }}</span>
            <span class="muted">{{ a.perimeter ?? '—' }}</span>
            <!-- La requête brute reste en infobulle : le libellé est une commodité,
                 c'est elle qui a été réellement enregistrée. -->
            <span class="action" [title]="a.method + ' ' + a.path">{{ libelle(a) }}</span>
            <span class="statut" [class.ok]="a.status < 300"
                  [class.refus]="a.status >= 400 && a.status < 500"
                  [class.err]="a.status >= 500">{{ a.status }}</span>
            <span class="muted">{{ duree(a.durationMs) }}</span>
          </div>
        }
        @if (!lignes().length && !chargement()) {
          <p class="muted vide">
            Aucune action enregistrée.
            @if (compte()) { Ce compte ne s’est pas servi de l’application. }
          </p>
        }
      </div>

      <div class="actions">
        @if (erreur(); as e) { <span class="err-msg">{{ e }}</span> }
        <span class="muted hint">
          Les consultations ne sont pas tracées, et le contenu des questions n’est jamais
          conservé — seulement l’action, son auteur et son résultat.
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
      select {
        padding: 7px 9px; border-radius: 8px; border: 1px solid var(--woody-border);
        background: var(--woody-surface); color: var(--woody-text);
        font-family: inherit; font-size: 0.86rem;
      }
      .ghost {
        background: transparent; color: var(--woody-text); cursor: pointer;
        border: 1px solid var(--woody-border); border-radius: 8px; padding: 7px 12px;
        font-family: inherit; font-size: 0.82rem;
      }
      .ghost:disabled { opacity: 0.5; cursor: default; }
      .grid-head, .ligne {
        display: grid; gap: 8px; align-items: center;
        grid-template-columns: 110px 110px 90px 1fr 64px 72px;
      }
      .grid-head {
        font-size: 0.72rem; color: var(--woody-muted); text-transform: uppercase;
        letter-spacing: 0.04em; padding: 0 4px 6px; border-bottom: 1px solid var(--woody-border);
      }
      .rows { display: flex; flex-direction: column; }
      .ligne { padding: 7px 4px; border-bottom: 1px solid var(--woody-border); font-size: 0.84rem; }
      .quand { font-variant-numeric: tabular-nums; color: var(--woody-muted); }
      .compte { font-weight: 600; }
      .action { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .muted { color: var(--woody-muted); }
      .vide { padding: 18px 4px; }
      /* Le code HTTP est la seule colonne qu'on balaye des yeux : un refus doit
         sauter aux yeux sans être lu. */
      .statut {
        font-variant-numeric: tabular-nums; text-align: center; border-radius: 999px;
        padding: 2px 0; font-size: 0.78rem; background: var(--woody-border);
      }
      .statut.ok { background: rgba(34,197,94,0.16); color: #15803d; }
      .statut.refus { background: rgba(245,158,11,0.18); color: #b45309; }
      .statut.err { background: rgba(239,68,68,0.16); color: #b91c1c; }
      .actions { display: flex; align-items: center; gap: 12px; margin-top: 12px; }
      .err-msg { color: #b91c1c; font-size: 0.82rem; }
      .hint { font-size: 0.75rem; margin-left: auto; text-align: right; }

      /* Téléphone : périmètre et durée sautent, le reste tient en quatre colonnes. */
      @media (max-width: 640px) {
        .grid-head, .ligne { grid-template-columns: 84px 86px 1fr 50px; }
        .grid-head span:nth-child(3), .ligne > :nth-child(3),
        .grid-head span:nth-child(6), .ligne > :nth-child(6) { display: none; }
        .hint { display: none; }
      }
    `,
  ],
})
export class ActivityPanelComponent implements OnInit {
  private readonly api = inject(ActivityService);
  private readonly overlay = inject(OverlayService);
  private readonly destroyRef = inject(DestroyRef);

  readonly close = output<void>();

  readonly lignes = signal<UserActivity[]>([]);
  readonly compte = signal('');
  readonly limite = signal(50);
  readonly chargement = signal(false);
  readonly erreur = signal<string | null>(null);

  /**
   * Comptes proposés au filtre, découverts dans les lignes déjà chargées.
   *
   * <p>Un appel à la liste des comptes aurait donné les mêmes noms, plus ceux qui
   * n'ont jamais rien fait — ils n'auraient rien à montrer. L'ensemble ne fait que
   * grossir : filtrer sur « sanef » ne doit pas faire disparaître les autres choix
   * de la liste.
   */
  private readonly vus = signal<ReadonlySet<string>>(new Set());
  readonly comptes = computed(() => [...this.vus()].sort());

  protected readonly libelle = libelle;

  constructor() {
    this.overlay.registerOpen(this.destroyRef);
  }

  ngOnInit(): void {
    this.recharger();
  }

  filtrer(username: string): void {
    this.compte.set(username);
    this.recharger();
  }

  changerLimite(n: number): void {
    this.limite.set(n);
    this.recharger();
  }

  /** Durée lisible : la génération d'un flash dure une trentaine de secondes. */
  protected duree(ms: number): string {
    return ms >= 1000 ? `${(ms / 1000).toFixed(1)} s` : `${ms} ms`;
  }

  recharger(): void {
    this.chargement.set(true);
    this.erreur.set(null);
    this.api.recent(this.compte(), this.limite()).subscribe({
      next: (l) => {
        this.lignes.set(l);
        this.vus.update((connus) => {
          const suite = new Set(connus);
          l.forEach((a) => a.username && suite.add(a.username));
          return suite;
        });
        this.chargement.set(false);
      },
      error: () => {
        this.chargement.set(false);
        this.erreur.set('Lecture du journal impossible');
      },
    });
  }
}
