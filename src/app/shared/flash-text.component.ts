import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { FlashSegment } from '../core/models/flash.models';

/**
 * Texte d'un flash, pictogrammes d'événement compris.
 *
 * <p>Le backend renvoie le texte d'antenne et, séparément, son découpage en fragments
 * porteurs de panneaux. Sans ce découpage — option coupée, réponse d'une version
 * antérieure — le texte d'antenne s'affiche tel quel : on y perd les panneaux, jamais
 * la lisibilité.
 *
 * <p>Les pictogrammes sont les panneaux de la signalisation française (AK31 accident,
 * AK30 bouchon, AK5 travaux…), servis depuis `assets/panneaux/`. Ce sont des images et
 * non des tracés inline : un panneau est en couleur, il ne se recolore pas, et le
 * garder en fichier évite d'enfler le bundle de quinze dessins complets.
 *
 * <p>Le chat garde, lui, les pictogrammes au trait : ses marques de source font 12 px,
 * taille à laquelle un panneau ne serait qu'une tache. Chaque surface prend le symbole
 * que sa taille rend lisible.
 *
 * <p>Ils sont décoratifs : le mot qu'ils accompagnent les précède immédiatement, un
 * lecteur d'écran n'a rien à y gagner.
 */
@Component({
  selector: 'woody-flash-text',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Tout sur une ligne : un retour dans le template insérerait un blanc avant la
  // ponctuation qui suit le pictogramme.
  template: `@for (r of runs(); track $index) {<span>{{ r.text }}</span>@if (r.icon; as i) {<img class="sym" [src]="'assets/panneaux/' + i + '.svg'" [height]="SIZE" alt="" />}}`,
  styles: [
    `
      :host { display: inline; }
      /* Pas d'opacité : un panneau routier se lit à ses couleurs pleines.
         « middle » plutôt qu'un décalage en pixels : le panneau fait le double
         de la hauteur du texte, le centrer sur la ligne se règle tout seul quel que
         soit le corps. L'interligne des paragraphes qui l'accueillent est élargi en
         conséquence (flash-panel, flash-queue), sinon une ligne portant un symbole
         serait plus haute que ses voisines. */
      /* La hauteur commande, mais la largeur est bornée : un panneau directionnel
         est un bandeau (4,5 fois plus large que haut) et il étirerait la ligne. Aucun
         panneau du jeu ne l'atteint ; c'est une assurance pour ceux qu'on ajoutera. */
      .sym { margin: 0 3px 0 4px; vertical-align: middle; width: auto;
             max-width: 44px; object-fit: contain; }
    `,
  ],
})
export class FlashTextComponent {
  /**
   * Hauteur du panneau, en pixels. Le double du corps du texte : à 15 px, sur un
   * téléphone, ni la forme ni la couleur ne se distinguaient — or c'est le panneau qui
   * porte la nature de l'événement.
   */
  protected readonly SIZE = 30;

  /** Texte d'antenne, affiché tel quel quand aucun découpage n'accompagne le flash. */
  readonly text = input<string>('');

  /** Découpage fourni par le backend ; vide = pas de panneaux. */
  readonly segments = input<FlashSegment[] | undefined>(undefined);

  protected readonly runs = computed<FlashSegment[]>(() => {
    const s = this.segments();
    return s && s.length ? s : [{ text: this.text() ?? '', icon: null }];
  });
}
