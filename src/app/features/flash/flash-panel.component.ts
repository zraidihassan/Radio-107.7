import {
  ChangeDetectionStrategy,
  Component,
  effect,
  ElementRef,
  OnInit,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Flash, FlashModel } from '../../core/models/flash.models';
import { FlashService } from '../../core/services/flash.service';
import { AuthService } from '../../core/services/auth.service';
import { QuotaFlashService } from '../../core/services/quota-flash.service';
import { FlashTextComponent } from '../../shared/flash-text.component';

/**
 * Panneau « flash info radio » :
 *   1. POST /api/v1/flash/stream  -> génère le flash, jalons publiés au fil de l'eau
 *   2. lit l'audio via <audio src="/api/v1/flash/{id}/audio"> (lancé après le clic)
 *   3. POST /api/v1/flash/{id}/broadcast  -> acquitte la diffusion
 */
@Component({
  selector: 'woody-flash-panel',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FlashTextComponent],
  template: `
    <section class="flash">
      <h3>Flash info radio</h3>

      @if (models().length) {
        <label class="field">
          <span>Modèle</span>
          <select [value]="selectedModel()" (change)="selectedModel.set($any($event.target).value)">
            @for (m of models(); track m.id) {
              <option [value]="m.id">{{ m.label }}</option>
            }
          </select>
        </label>
        @if (selectedDescription(); as d) {
          <p class="hint">{{ d }}</p>
        }
      }


      <textarea
        rows="2"
        [value]="customText()"
        (input)="customText.set($any($event.target).value)"
        placeholder="Texte imposé (optionnel — sinon rédigé depuis les événements)"
      ></textarea>

      <!-- Le mode n'est pas un style : il gouverne la HIÉRARCHIE du bulletin, pas la
           manière de le dire. D'où un contrôle à part de la liste ci-dessus, qui
           porte déjà le ton et la langue.
           Les deux modes couvrent le même périmètre : « Mises à jour » ne tait rien,
           il développe le neuf et ramasse le reste en un rappel — comme un flash du
           107.7, qui repasse tous les quarts d'heure devant un auditoire renouvelé. -->
      <fieldset class="modes">
        <legend>Contenu</legend>
        <label class="rb">
          <input type="radio" name="mode" [checked]="mode() === 'COMPLET'"
                 (change)="mode.set('COMPLET')" />
          Complet — tout ce qui est en cours
        </label>
        <label class="rb">
          <input type="radio" name="mode" [checked]="mode() === 'DIFFERENTIEL'"
                 (change)="mode.set('DIFFERENTIEL')" />
          Mises à jour — le neuf développé, ce qui dure en rappel
        </label>

        <!-- Combien d'événements le bulletin couvre. C'était figé à 8 dans le code,
             sans rien à l'écran pour le dire : sur un périmètre qui en comptait 49,
             l'utilisateur recevait huit événements et en concluait que le filtrage
             perdait le reste. Un plafond qui tronque en silence est pire qu'un
             plafond bas. -->
        <label class="nb">
          Événements couverts
          <select (change)="maxEvents.set(+$any($event.target).value)">
            @for (n of PALIERS; track n) {
              <option [value]="n" [selected]="n === maxEvents()">{{ n }}</option>
            }
          </select>
          <small>{{ apercu() }}</small>
        </label>
      </fieldset>

      <div class="actions">
        <button type="button" (click)="generate()" [disabled]="loading() || plafondAtteint()">
          {{ loading() ? 'Génération…' : 'Générer le flash' }}
        </button>
        <!-- Le plafond est annoncé, pas seulement appliqué : un bouton qui grise
             sans explication se lit comme une panne. -->
        @if (!auth.isAdmin()) {
          <small class="quota">
            @if (!plafondAtteint()) {
              Version gratuite — {{ quota.utilisees() }}/{{ PLAFOND }} flashs sur la dernière heure.
            } @else {
              Version gratuite — plafond de {{ PLAFOND }} flashs par heure atteint.
              Nouvelle génération possible dans {{ quota.delai() }}.
            }
          </small>
        }
      </div>

      @if (loading() && etape(); as e) {
        <p class="etape" role="status">{{ e }}</p>
      }

      @if (error(); as e) {
        <p class="err">{{ e }}</p>
      }

      @if (flash(); as f) {
        <div class="result">
          <p class="text"><woody-flash-text [text]="f.text" [segments]="f.segments" /></p>
          <audio #player [src]="audioSrc()" controls preload="auto"></audio>
          <div class="actions">
            <button type="button" (click)="play()">Réécouter</button>
            <button type="button" class="ghost" (click)="markBroadcast()" [disabled]="f.status !== 'READY'">
              {{ f.status === 'READY' ? 'Marquer diffusé' : 'Diffusé' }}
            </button>
          </div>
        </div>
      }
    </section>
  `,
  styles: [
    `
      .flash { max-width: 560px; margin: 0 auto; text-align: left; }
      .field { display: flex; flex-direction: column; gap: 4px; margin-bottom: 8px; }
      .field span { font-size: 0.8rem; color: var(--woody-muted); }
      select {
        padding: 8px 10px; border-radius: 10px; border: 1px solid var(--woody-border);
        background: var(--woody-surface); color: var(--woody-text); font-family: inherit;
      }
      .hint { margin: 0 0 10px; font-size: 0.78rem; color: var(--woody-muted); line-height: 1.4; }
      textarea {
        width: 100%; resize: vertical; padding: 10px; border-radius: 10px;
        border: 1px solid var(--woody-border); background: var(--woody-surface);
        color: var(--woody-text); font-family: inherit;
      }
      .actions { display: flex; flex-wrap: wrap; align-items: center;
        gap: 8px; margin-top: 10px; }
      .quota { flex: 1 1 100%; color: var(--woody-muted); font-size: 12px; line-height: 1.4; }
      .modes { border: 1px solid var(--woody-border); border-radius: 10px;
        padding: 6px 12px 10px; margin: 10px 0 0; }
      .modes legend { font-size: 0.8rem; color: var(--woody-muted); padding: 0 4px; }
      .modes .rb { display: flex; flex-direction: row; align-items: center; gap: 8px;
        font-size: 0.85rem; padding: 2px 0; }
      .modes .rb input { width: auto; }
      .modes .nb { display: flex; flex-direction: row; align-items: center; gap: 8px;
                   margin-top: 6px; flex-wrap: wrap; }
      .modes .nb select { width: auto; }
      .modes .nb small { color: var(--woody-muted); font-size: 0.75rem; }
      button {
        border: none; background: var(--woody-accent); color: #fff;
        border-radius: 10px; padding: 8px 14px; cursor: pointer;
      }
      button:disabled { opacity: 0.5; cursor: not-allowed; }
      button.ghost { background: transparent; color: var(--woody-accent); border: 1px solid var(--woody-accent); }
      .result { margin-top: 16px; }
      /* 1.9 x 16 px = 30 px : la hauteur du pictogramme. En deçà, les lignes qui en
         portent un s'écartent des autres. */
      .text { line-height: 1.9; }
      audio { width: 100%; margin: 8px 0; }
      .err { color: var(--woody-error); }
      .etape { margin: 10px 0 0; color: var(--woody-muted); font-size: 0.85rem; }
    `,
  ],
})
export class FlashPanelComponent implements OnInit {
  private readonly flashService = inject(FlashService);
  /** Exposé au gabarit : le plafond de la version gratuite épargne l'administrateur. */
  protected readonly auth = inject(AuthService);
  private readonly player = viewChild<ElementRef<HTMLAudioElement>>('player');

  /** Complet par défaut : c'est le bulletin qui ne ment jamais par omission. */
  readonly mode = signal<'COMPLET' | 'DIFFERENTIEL'>('COMPLET');

  /**
   * Paliers proposés, et non un champ libre : au-delà d'une vingtaine d'événements
   * le bulletin dépasse les trois minutes et cesse d'être un flash. Les bornes sont
   * donc un garde-fou, pas une préférence.
   */
  readonly PALIERS = [5, 8, 12, 20, 30] as const;

  /**
   * Huit par défaut, la valeur qui était figée dans le code — on ne change pas ce
   * que reçoit quelqu'un qui ne touche à rien.
   */
  readonly maxEvents = signal(8);

  /** Durée d'antenne attendue : ~11 s par événement, mesuré sur les bulletins produits. */
  readonly apercu = computed(() => {
    const s = Math.round(this.maxEvents() * 11);
    return s < 60 ? `environ ${s} s d'antenne` : `environ ${Math.round(s / 60)} min d'antenne`;
  });
  readonly customText = signal('');
  readonly flash = signal<Flash | null>(null);
  /** Plafond de la version gratuite, exposé au gabarit pour le message. */
  protected readonly PLAFOND = QuotaFlashService.PLAFOND;
  protected readonly quota = inject(QuotaFlashService);
  /**
   * Le plafond s'applique aux comptes des sociétés, pas à l'administrateur : c'est
   * lui qui exploite l'instance et produit les bulletins de démonstration. Le
   * brider reviendrait à l'empêcher de travailler sur sa propre installation.
   */
  protected readonly plafondAtteint = computed(
    () => !this.auth.isAdmin() && !this.quota.disponible());
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  /** Jalon en cours, publié par le serveur pendant la génération. */
  readonly etape = signal<string | null>(null);

  readonly models = signal<FlashModel[]>([]);
  readonly selectedModel = signal<string>('');

  readonly audioSrc = computed(() => {
    const f = this.flash();
    return f ? this.flashService.audioUrl(f.id) : '';
  });

  readonly selectedDescription = computed(
    () => this.models().find((m) => m.id === this.selectedModel())?.description ?? '',
  );

  constructor() {
    // La langue peut changer pendant que ce panneau est à l'écran — la bascule est
    // dans le coin, au-dessus. Le style suit alors, sinon on viendrait de choisir
    // l'anglais et le bouton produirait encore un bulletin français.
    effect(() => {
      const langue = (this.auth.me()?.lang ?? 'fr').toLowerCase();
      const liste = this.models();
      if (liste.length) {
        this.selectedModel.set(this.styleDeLangue(liste, langue));
      }
    });
  }

  ngOnInit(): void {
    this.flashService.models().subscribe({
      next: (list) => {
        this.models.set(list);
        if (list.length && !this.selectedModel()) {
          this.selectedModel.set(
            this.styleDeLangue(list, (this.auth.me()?.lang ?? 'fr').toLowerCase()));
        }
      },
      error: () => {
        /* liste indisponible : la génération utilisera le style par défaut côté serveur */
      },
    });
  }

  /**
   * Style présélectionné : le premier qui parle la langue mémorisée sur le compte.
   *
   * <p>À défaut — langue sans style installé — on retombe sur le premier de la liste,
   * qui est le français. L'utilisateur garde la main : la liste reste ouverte, ce
   * choix n'est qu'un point de départ.
   */
  private styleDeLangue(list: FlashModel[], langue: string): string {
    const trouve = list.find((m) => (m.lang ?? 'fr').toLowerCase() === langue);
    return (trouve ?? list[0]).id;
  }

  generate(): void {
    // Le plafond est revérifié ici : le bouton peut être resté actif dans un
    // onglet ouvert avant que la fenêtre d'une heure ne se referme.
    if (this.plafondAtteint()) {
      this.error.set('Plafond de la version gratuite atteint : trois flashs par heure.');
      return;
    }
    this.loading.set(true);
    this.error.set(null);
    this.etape.set(null);
    // Place réservée AVANT l'appel, et de façon synchrone : c'est ce qui empêche
    // deux générations parties en parallèle de consommer la même dernière place.
    // Réservée après la vérification ci-dessus, sans quoi elle serait toujours
    // refusée quand le plafond est atteint.
    const reserve = this.auth.isAdmin() || this.quota.reserver();
    if (!reserve) {
      this.loading.set(false);
      this.error.set('Plafond de la version gratuite atteint : trois flashs par heure.');
      return;
    }
    const text = this.customText().trim();

    // Génération en flux : le serveur publie ses jalons au fil de l'eau. Le premier
    // part en quelques millisecondes, ce qui empêche un proxy de couper une connexion
    // restée muette trop longtemps — la cause exacte des échecs constatés derrière
    // InstaBox, où le flash était produit mais la réponse perdue.
    this.flashService
      .generateStream({
        text: text || undefined,
        maxEvents: this.maxEvents(),
        model: this.selectedModel() || undefined,
        mode: this.mode(),
      })
      .subscribe({
        next: (evenement) => {
          switch (evenement.kind) {
            case 'etape':
              this.etape.set(evenement.libelle);
              break;
            case 'flash':
              this.flash.set(evenement.flash);
              this.etape.set(null);
              this.loading.set(false);
              // Lecture immédiate : on est dans le geste utilisateur (clic), donc play() est autorisé.
              queueMicrotask(() => this.play());
              break;
            case 'erreur':
              // Le corps du flux a déjà commencé : l'échec arrive ici, pas en code HTTP.
              this.error.set(evenement.message);
              this.etape.set(null);
              this.loading.set(false);
              if (!this.auth.isAdmin()) {
                this.quota.annuler();
              }
              break;
          }
        },
        error: (e) => {
          // La place est rendue : un échec réseau ne doit pas coûter un flash.
          if (!this.auth.isAdmin()) {
            this.quota.annuler();
          }
          this.error.set(e?.message ?? 'Échec de la génération du flash');
          this.etape.set(null);
          this.loading.set(false);
        },
      });
  }

  play(): void {
    const el = this.player()?.nativeElement;
    if (el) {
      el.load();
      el.play().catch(() => {
        /* lecture auto bloquée : l'utilisateur a les contrôles <audio> */
      });
    }
  }

  markBroadcast(): void {
    const f = this.flash();
    if (!f) {
      return;
    }
    this.flashService.markBroadcast(f.id).subscribe({
      next: () => this.flash.set({ ...f, status: 'BROADCAST' }),
    });
  }
}
