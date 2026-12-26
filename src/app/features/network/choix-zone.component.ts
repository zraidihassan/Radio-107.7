import { ChangeDetectionStrategy, Component, computed, inject, output, signal } from '@angular/core';
import { AuthService, FiltreMode } from '../../core/services/auth.service';
import { NetworkService } from '../../core/services/network.service';
import { PositionService } from '../../core/services/position.service';
import { ConcessionZone } from '../../core/models/network.models';
import { IconeComponent } from '../../shared/icone.component';

/**
 * Choix de la zone de diffusion du compte : l'antenne dont il suit le trafic.
 *
 * <p>Le même panneau sert deux fois — à la première connexion, quand le compte
 * n'a encore rien choisi, et plus tard depuis l'écran principal, parce qu'un
 * changement de secteur ne doit pas obliger à passer par la configuration DATEX.
 *
 * <p>Les zones proposées sont celles du périmètre du compte. Pour DIT, le
 * découpage est départemental : le référentiel ne porte donc pas de réseau à son
 * nom, et l'on présente toutes les zones. La liste vide n'est pas une erreur —
 * c'est un compte dont l'exploitant n'a pas encore défini d'antenne, et « tout le
 * réseau » reste alors une réponse valable.
 */
@Component({
  selector: 'woody-choix-zone',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconeComponent],
  template: `
    <div class="backdrop" (click)="fermer()"></div>
    <div class="modal" role="dialog" aria-label="Choisir une zone">
      <header class="head">
        <span class="title"><woody-icone name="map" [size]="18" /> Zone de diffusion</span>
        <button type="button" class="icon" (click)="fermer()" aria-label="Fermer">
          <woody-icone name="close" [size]="16" />
        </button>
      </header>

      <div class="body">
        <p class="hint">
          Les flashs et la recherche sont restreints à ce périmètre. Choisissez
          « tout le réseau » pour suivre l'intégralité de votre zone.
        </p>

        <fieldset class="mode">
          <legend>Filtre</legend>
          <label>
            <input type="radio" name="mode" value="zone"
                   [checked]="mode() === 'ZONE'" (change)="mode.set('ZONE')" />
            Ma zone de diffusion
          </label>
          <label>
            <input type="radio" name="mode" value="position"
                   [checked]="mode() === 'POSITION'" (change)="mode.set('POSITION')" />
            {{ professionnel() ? 'Autour de ma position, dans ma zone' : 'Autour de ma position' }}
          </label>
        </fieldset>

        @if (mode() === 'ZONE') {
          <label class="full">Zone
            <select [value]="selection()" (change)="selection.set($any($event.target).value)">
              <option value="">— tout le réseau —</option>
              @for (z of zones(); track z) {
                <option [value]="z" [selected]="z === selection()">{{ z }}</option>
              }
            </select>
          </label>

          @if (!zones().length) {
            <p class="hint">
              Aucune zone n'est définie pour votre réseau. « Tout le réseau » reste
              le choix par défaut.
            </p>
          }
        } @else {
          <div class="full">Rayon
            <div class="rayons">
              @for (km of rayons(); track km) {
                <button type="button" class="puce" [class.actif]="km === rayon()"
                        (click)="rayon.set(km)">{{ km }} km</button>
              }
            </div>
          </div>
          @if (professionnel()) {
            <p class="hint">
              Votre zone reste appliquée : seuls les événements à la fois proches et
              dans votre secteur sont retenus. Le rayon affine votre périmètre, il ne
              l'élargit pas.
            </p>
          } @else {
            <p class="hint">
              Le rayon remplace votre zone : vous verrez ce qui est proche, y compris
              sur un autre réseau.
            </p>
          }
          <p class="hint">
            Votre position est demandée à chaque flash, puis oubliée. Sans elle, le
            flash est refusé : le rayon ne s'applique pas autrement.
          </p>
          <div class="full">
            <button type="button" class="ghost" [disabled]="essaiPosition()"
                    (click)="testerPosition()">
              {{ essaiPosition() ? 'Recherche de votre position…' : 'Tester ma localisation' }}
            </button>
          </div>
          @if (resultatPosition(); as r) {
            <p class="hint" role="status">{{ r }}</p>
          }
        }

        @if (erreur(); as e) {
          <p class="err" role="alert">{{ e }}</p>
        }
      </div>

      <footer class="foot">
        <button type="button" class="ghost" [disabled]="busy()" (click)="fermer()">Annuler</button>
        <button type="button" [disabled]="busy()" (click)="enregistrer()">
          {{ busy() ? 'Enregistrement…' : 'Enregistrer' }}
        </button>
      </footer>
    </div>
  `,
  styles: [`
    .backdrop { position: fixed; inset: 0; background: rgba(0,0,0,.45); z-index: 1100; }
    .modal { position: fixed; z-index: 1101; left: 50%; top: 50%; transform: translate(-50%,-50%);
             width: min(460px, calc(100vw - 32px)); max-height: calc(100dvh - 32px);
             display: flex; flex-direction: column; background: var(--woody-bg);
             color: var(--woody-text); border-radius: 14px; overflow: hidden;
             box-shadow: 0 12px 40px rgba(0,0,0,.35); }
    .head { display: flex; align-items: center; gap: 8px; padding: 12px 14px;
            background: var(--woody-accent); color: #fff; }
    .title { display: flex; align-items: center; gap: 8px; font-weight: 600; flex: 1; }
    .icon { background: transparent; border: 0; color: #fff; cursor: pointer;
            display: inline-flex; padding: 4px; }
    .body { padding: 16px; display: flex; flex-direction: column; gap: 10px; overflow: auto; }
    .hint { margin: 0; font-size: 13px; color: var(--woody-muted); line-height: 1.5; }
    .full { display: flex; flex-direction: column; gap: 6px; font-size: 13px; }
    .mode { border: 1px solid var(--woody-border); border-radius: 8px; padding: 10px 12px;
            margin: 0; display: flex; flex-direction: column; gap: 8px; font-size: 14px; }
    .mode legend { padding: 0 4px; font-size: 13px; color: var(--woody-muted); }
    .mode label { display: flex; align-items: center; gap: 8px; cursor: pointer; }
    .mode input { accent-color: var(--woody-accent); margin: 0; }
    .rayons { display: flex; flex-wrap: wrap; gap: 8px; }
    .puce { padding: 8px 14px; border-radius: 999px; border: 1px solid var(--woody-border);
            background: var(--woody-surface); color: var(--woody-text); font-size: 14px;
            cursor: pointer; }
    .puce.actif { background: var(--woody-accent); border-color: var(--woody-accent); color: #fff;
                  font-weight: 600; }
    select { padding: 9px 10px; border-radius: 7px; border: 1px solid var(--woody-border);
             background: var(--woody-surface); color: var(--woody-text); font-size: 14px; }
    .err { margin: 0; color: var(--woody-error); font-size: 13px; }
    .foot { display: flex; gap: 8px; justify-content: flex-end; padding: 12px 14px;
            border-top: 1px solid var(--woody-border); }
    .foot button { padding: 9px 16px; border: 0; border-radius: 7px; background: var(--woody-accent);
                   color: #fff; font-size: 14px; font-weight: 600; cursor: pointer; }
    .foot button:disabled { opacity: .6; cursor: default; }
    .foot .ghost { background: transparent; color: var(--woody-muted); }
    /* Téléphone : la saisie passe à 16 px, faute de quoi iOS zoome sur le champ. */
    @media (max-width: 640px) {
      select { font-size: 16px; padding: 12px; }
      .foot button { font-size: 16px; padding: 12px 18px; }
    }
  `],
})
export class ChoixZoneComponent {
  private readonly auth = inject(AuthService);
  private readonly network = inject(NetworkService);

  readonly close = output<void>();
  /** Émis une fois la zone enregistrée, pour que l'appelant poursuive son parcours. */
  readonly choisi = output<string | null>();

  /** Un professionnel garde sa zone : le rayon s'y ajoute au lieu de la remplacer. */
  protected readonly professionnel = this.auth.estProfessionnelAutoroute;

  private readonly position = inject(PositionService);

  protected readonly busy = signal(false);
  protected readonly erreur = signal('');
  protected readonly essaiPosition = signal(false);
  protected readonly resultatPosition = signal<string | null>(null);
  protected readonly selection = signal<string>(this.auth.me()?.zone ?? '');
  protected readonly mode = signal<FiltreMode>(this.auth.me()?.filtreMode ?? 'ZONE');
  protected readonly rayon = signal<number>(this.auth.me()?.rayonKm ?? RAYON_DEFAUT);

  private readonly toutes = signal<ConcessionZone[]>([]);

  /**
   * Rayons proposés, en kilomètres. Un rayon venu du serveur mais absent de la
   * liste y est ajouté : sinon le choix mémorisé s'afficherait sans être
   * sélectionnable.
   */
  protected readonly rayons = computed(() =>
    [...new Set([...RAYONS, this.rayon()])].sort((a, b) => a - b));

  /**
   * Zones du périmètre du compte, par nom.
   *
   * <p>Les deux côtés sont normalisés — majuscules, espaces retirés — parce qu'ils
   * viennent de sources différentes : le périmètre du compte et le référentiel des
   * zones. Une comparaison stricte écartait les zones d'un compte dont le réseau
   * s'écrit « Vinci » ou porte une espace de trop dans une livraison.
   *
   * <p>La règle reprend celle du serveur (`Perimeter.accepts`) plutôt que de la
   * réinventer : `AUTRES` n'est pas un réseau mais le complément — tout ce qui n'est
   * couvert ni par VINCI ni par SANEF —, `DIT` et `TOUT` ne restreignent pas par
   * société, et `AUCUN` ne laisse rien passer.
   */
  protected readonly zones = computed(() => {
    const perimetre = normaliser(this.auth.me()?.perimeter);
    const retenues = this.toutes().filter((z) => accepte(perimetre, normaliser(z.network)));
    return [...new Set(retenues.map((z) => z.name))].sort();
  });

  constructor() {
    this.network.listZones().subscribe({
      next: (z) => this.toutes.set(z),
      // Référentiel indisponible : « tout le réseau » reste enregistrable.
      error: () => this.toutes.set([]),
    });
  }

  /**
   * Demande la position pour de vrai et dit ce qui s'est passé.
   *
   * <p>C'est le seul moyen de vérifier l'autorisation avant le flash : le
   * navigateur ne l'expose autrement qu'en cas de refus déjà enregistré.
   */
  protected async testerPosition(): Promise<void> {
    if (this.essaiPosition()) {
      return;
    }
    this.essaiPosition.set(true);
    this.resultatPosition.set(null);
    try {
      this.resultatPosition.set(this.position.message(await this.position.actuelle()));
    } finally {
      this.essaiPosition.set(false);
    }
  }

  protected fermer(): void {
    this.close.emit();
  }

  protected async enregistrer(): Promise<void> {
    if (this.busy()) {
      return;
    }
    this.busy.set(true);
    this.erreur.set('');
    const avant = this.auth.me();
    const zone = this.selection() || null;
    const mode = this.mode();
    const rayon = this.rayon();
    try {
      if (zone !== (avant?.zone ?? null)) {
        await this.auth.setZone(zone);
      }
      if (mode !== (avant?.filtreMode ?? 'ZONE') || rayon !== (avant?.rayonKm ?? RAYON_DEFAUT)) {
        await this.auth.setFiltre(mode, rayon);
      }
      this.choisi.emit(zone);
    } catch {
      this.erreur.set('Enregistrement impossible pour le moment. Réessayez.');
    } finally {
      this.busy.set(false);
    }
  }
}

/** Rayons proposés au choix, en kilomètres — même liste fermée que le serveur. */
const RAYONS = [5, 10, 15, 20, 30, 50];

/** Rayon retenu quand le compte n'a jamais réglé le sien — même défaut que le serveur. */
const RAYON_DEFAUT = 10;

/** Réseau ou périmètre ramené à sa forme comparable : majuscules, sans espaces. */
function normaliser(valeur: string | null | undefined): string {
  return (valeur ?? '').trim().toUpperCase();
}

/** Réseaux explicitement nommés : le périmètre `AUTRES` en est le complément. */
const NOMMES = ['VINCI', 'SANEF'];

/**
 * Vrai si le périmètre du compte retient une zone de ce réseau.
 *
 * <p>Transcription de `Perimeter.accepts` du backend : une règle qui diverge de
 * celle du serveur propose des zones que le serveur écartera ensuite, ou en cache
 * qui étaient valables. Un réseau vide est retenu — c'est le sens sûr de l'erreur,
 * comme côté serveur.
 */
function accepte(perimetre: string, reseau: string): boolean {
  switch (perimetre) {
    case 'DIT':
    case 'TOUT':
      return true;
    case 'AUCUN':
      return false;
    case 'AUTRES':
      return reseau === '' || !NOMMES.includes(reseau);
    default:
      return reseau === '' || reseau === perimetre;
  }
}
