import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Langues pour lesquelles un drapeau est disponible dans `assets/drapeaux/`. */
const DISPONIBLES = new Set(['fr', 'en']);

/** Nom de la langue, pour l'infobulle et les lecteurs d'écran. */
const NOMS: Record<string, string> = { fr: 'français', en: 'anglais' };

/**
 * Drapeau de la langue du bulletin.
 *
 * <p>Un drapeau désigne un État et non une langue — l'anglais ne se parle pas
 * qu'au Royaume-Uni. On l'emploie tout de même, parce que c'est la convention de
 * la signalisation touristique européenne et que l'exploitant la lit d'un coup
 * d'œil. Le texte reste à côté : le drapeau accompagne, il ne remplace pas.
 *
 * <p>Une langue sans fichier n'affiche rien plutôt qu'une image brisée : ajouter
 * `de.svg` suffira à la faire apparaître.
 */
@Component({
  selector: 'woody-drapeau',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (fichier(); as f) {<img [src]="f" [height]="size()" [alt]="nom()" [title]="'Bulletin en ' + nom()" />}`,
  styles: [
    `
      :host { display: inline-flex; vertical-align: middle; }
      /* Un filet : les deux drapeaux ont du blanc sur les bords, qui se perdrait
         sur un fond clair. Le rayon adoucit l'angle sans arrondir le dessin. */
      img { width: auto; border-radius: 2px; box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.18); }
    `,
  ],
})
export class DrapeauComponent {
  /** Code de langue (« fr », « en »…). */
  readonly lang = input<string>('fr');
  /** Hauteur en pixels ; la largeur suit le rapport du drapeau. */
  readonly size = input(14);

  protected readonly code = computed(() => (this.lang() || 'fr').toLowerCase());
  protected readonly nom = computed(() => NOMS[this.code()] ?? this.code().toUpperCase());
  protected readonly fichier = computed(() =>
    DISPONIBLES.has(this.code()) ? `assets/drapeaux/${this.code()}.svg` : null);
}
