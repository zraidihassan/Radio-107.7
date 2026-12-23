import { ChangeDetectionStrategy, Component, EventEmitter, OnDestroy, OnInit, Output, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { SyncService } from '../../core/services/sync.service';
import { SyncConfig } from '../../core/models/sync.models';

/**
 * Indicateur de synchronisation DATEX affiché sur l'écran principal.
 *
 * <p>Il répond d'abord à une question : <b>mes informations datent de quand ?</b> D'où
 * l'âge de la dernière donnée REÇUE en premier, et en relatif (« il y a 4 minutes ») :
 * c'est la forme qu'on lit d'un coup d'œil, et la seule qui dise si la synchro
 * automatique fonctionne. La date absolue suit, en infobulle et en seconde ligne.
 *
 * <p>« Donnée reçue » et « dernier contrôle » sont distingués à dessein. La plupart des
 * contrôles ne trouvent rien de neuf : afficher leur horodatage comme une mise à jour
 * laissait croire à des données fraîches alors qu'elles pouvaient dater de la veille.
 */
@Component({
  selector: 'woody-sync-status',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe],
  template: `
    <button type="button" class="sync" [class.ok]="state() === 'ok'" [class.ko]="state() === 'ko'"
            [class.vieux]="peri()"
            (click)="open.emit()" [title]="infobulle()">
      <span class="dot"></span>
      <span class="txt">
        <b>{{ label() }}</b>
        <small>
          @if (cfg(); as c) {
            Données : <b class="age">{{ age() }}</b>
            @if (c.lastDataAt) { ({{ c.lastDataAt | date: 'dd/MM HH:mm' }}) }
            @if (c.lastFile) { · {{ c.lastFile }} }
            · contrôle {{ c.lastSyncAt ? (c.lastSyncAt | date: 'HH:mm:ss') : '—' }}
          } @else {
            Synchronisation non configurée
          }
        </small>
      </span>
    </button>
  `,
  styles: [
    `
      :host { display: block; margin: 18px 0 6px; }
      .sync {
        display: inline-flex; align-items: center; gap: 10px; margin: 0 auto;
        padding: 8px 14px; border-radius: 999px; cursor: pointer; text-align: left;
        background: var(--woody-surface); color: var(--woody-text);
        border: 1px solid var(--woody-border);
      }
      .dot { width: 11px; height: 11px; border-radius: 50%; background: #94a3b8; flex: none; }
      .sync.ok .dot { background: #22c55e; box-shadow: 0 0 0 3px rgba(34,197,94,0.18); }
      .sync.ko .dot { background: #ef4444; box-shadow: 0 0 0 3px rgba(239,68,68,0.18); }
      .txt { display: flex; flex-direction: column; line-height: 1.25; }
      .txt b { font-size: 0.85rem; }
      .txt small { font-size: 0.72rem; color: var(--woody-muted); }
      .txt small .age { color: var(--woody-text); }
      /* Information périmée : l'âge passe à l'orange même si le dernier contrôle est
         techniquement « OK ». Une synchro qui réussit sans rien rapporter depuis des
         heures est un succès qui n'informe personne. */
      .sync.vieux .age { color: #b45309; }
      .sync.vieux .dot { background: #f59e0b; box-shadow: 0 0 0 3px rgba(245,158,11,0.18); }
      .sync.ok b { color: #15803d; }
      .sync.ko b { color: #b91c1c; }
    `,
  ],
})
export class SyncStatusComponent implements OnInit, OnDestroy {
  private readonly sync = inject(SyncService);
  @Output() open = new EventEmitter<void>();

  readonly cfg = signal<SyncConfig | null>(null);

  /** 'ok' | 'ko' | 'idle' (jamais synchronisé). */
  readonly state = computed<'ok' | 'ko' | 'idle'>(() => {
    const c = this.cfg();
    if (!c || !c.lastSyncAt) return 'idle';
    return c.lastOk ? 'ok' : 'ko';
  });

  readonly label = computed(() => {
    if (this.state() === 'ko') return 'Échec de synchro DATEX';
    // Le titre doit dire la même chose que la pastille. « Synchro OK » en vert
    // au-dessus d'une pastille orange laisserait croire que tout va bien alors que
    // l'information diffusée a trois heures.
    if (this.peri()) return 'Données DATEX vieillissantes';
    return this.state() === 'ok' ? 'Synchro DATEX OK' : 'Synchro DATEX';
  });

  /** Recalculé chaque seconde : sans cela l'âge affiché vieillit sans le dire. */
  private readonly maintenant = signal(Date.now());

  /**
   * Âge de la dernière donnée reçue, en relatif.
   *
   * <p>Volontairement grossier au-delà de l'heure : à l'échelle d'un bulletin,
   * « il y a 3 h » et « il y a 3 h 12 » appellent la même conclusion.
   */
  readonly age = computed(() => {
    const quand = this.cfg()?.lastDataAt;
    if (!quand) return 'jamais reçues';
    const s = Math.max(0, Math.round((this.maintenant() - Date.parse(quand)) / 1000));
    if (s < 60) return "à l'instant";
    const m = Math.floor(s / 60);
    if (m < 60) return `il y a ${m} min`;
    const h = Math.floor(m / 60);
    if (h < 24) return `il y a ${h} h`;
    return `il y a ${Math.floor(h / 24)} j`;
  });

  /** Au-delà d'une heure sans donnée neuve, l'information n'est plus diffusable. */
  readonly peri = computed(() => {
    const quand = this.cfg()?.lastDataAt;
    if (!quand) return false;
    return this.maintenant() - Date.parse(quand) > 3600_000;
  });

  readonly infobulle = computed(() => {
    const c = this.cfg();
    if (!c) return 'Configurer la synchronisation des données DATEX';
    const cadence = c.enabled
      ? `Synchro automatique toutes les ${c.pollSeconds} s`
      : 'Synchro automatique désactivée';
    const statut = c.lastStatus ? ` — ${c.lastStatus}` : '';
    return `${cadence}${statut}. Cliquez pour configurer.`;
  });

  private timer?: ReturnType<typeof setInterval>;

  /**
   * Cadence du sondage. Elle était de vingt secondes, soit 4 300 requêtes par jour et
   * par écran ouvert, pour un indicateur dont l'information change au mieux à la
   * cadence de la synchro elle-même (une minute, souvent beaucoup plus). Chacune de ces
   * requêtes lit la configuration en base : un écran oublié allumé suffisait à empêcher
   * la base de s'endormir.
   */
  private static readonly POLL_MS = 60000;

  private horloge?: ReturnType<typeof setInterval>;

  ngOnInit(): void {
    this.refresh();
    this.timer = setInterval(() => this.refresh(), SyncStatusComponent.POLL_MS);
    // L'âge se rafraîchit indépendamment de l'appel réseau : un « il y a 2 min » figé
    // pendant une minute est faux, et c'est justement ce chiffre qu'on regarde.
    this.horloge = setInterval(() => this.maintenant.set(Date.now()), 1000);
    document.addEventListener('visibilitychange', this.auRetour);
  }

  ngOnDestroy(): void {
    clearInterval(this.timer);
    clearInterval(this.horloge);
    document.removeEventListener('visibilitychange', this.auRetour);
  }

  /**
   * Retour sur l'écran : on rafraîchit tout de suite. Sans cela, suspendre le sondage
   * ferait lire un état vieux d'une minute au moment précis où quelqu'un revient le
   * consulter — le défaut serait pire que l'économie. Sur un téléphone c'est le cas
   * courant : l'application passe en arrière-plan, puis on la rouvre.
   */
  private readonly auRetour = (): void => {
    if (document.visibilityState === 'visible') {
      this.refresh();
    }
  };

  private refresh(): void {
    // Écran caché : personne ne lit l'indicateur. Le sondage ne réveillerait que la base.
    if (document.visibilityState === 'hidden') {
      return;
    }
    this.sync.getConfig().subscribe({
      next: (c) => this.cfg.set(c),
      error: () => { /* backend indisponible : on garde le dernier état connu */ },
    });
  }
}
