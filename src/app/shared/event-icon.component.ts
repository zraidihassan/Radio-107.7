import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Chemins SVG des icônes Tabler (licence MIT, https://tabler.io/icons), inlinés
 * plutôt que tirés d'un paquet npm : quinze icônes ne justifient pas une dépendance
 * de 6 000, et l'inline évite une requête réseau par pictogramme.
 *
 * Le nom est fourni par le backend (`EventIcon`), de sorte que le rapport PDF et
 * l'IHM montrent toujours le même symbole pour un type donné.
 */
const PATHS: Record<string, string> = {
  'car-crash': 'M7 17m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0M5 17h-2v-6l2-5h9l4 5h1a2 2 0 0 1 2 2v4h-2m-4 0h-6m6-11v5h5M3 9l4 0M17 17m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0',
  'traffic-lights': 'M12 3m-3 0a3 3 0 1 0 6 0a3 3 0 1 0 -6 0M9 3h6v18h-6zM12 7a1 1 0 1 0 0 2a1 1 0 0 0 0 -2M12 11a1 1 0 1 0 0 2a1 1 0 0 0 0 -2M12 15a1 1 0 1 0 0 2a1 1 0 0 0 0 -2',
  car: 'M7 17m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0M17 17m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0M5 17h-2v-6l2-5h9l4 5h1a2 2 0 0 1 2 2v4h-2m-4 0h-6m-3 -6h15',
  'hand-stop': 'M8 13v-8.5a1.5 1.5 0 0 1 3 0v7.5M11 11.5v-2a1.5 1.5 0 1 1 3 0v2.5M14 10.5a1.5 1.5 0 0 1 3 0v1.5M17 11.5a1.5 1.5 0 0 1 3 0v4.5a6 6 0 0 1 -6 6h-2h.208a6 6 0 0 1 -5.012 -2.7l-.196 -.3c-.312 -.479 -1.407 -2.388 -3.286 -5.728a1.5 1.5 0 0 1 .536 -2.022a1.867 1.867 0 0 1 2.28 .28l1.47 1.47',
  'car-suv': 'M7 17m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0M17 17m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0M5 17h-2v-5l2 -5h7l4 5h3a2 2 0 0 1 2 2v3h-2m-4 0h-6M3 12h13',
  'barrier-block': 'M4 10h16M4 14h16M4 6v12M20 6v12M8 10l-4 4M14 10l-4 4M20 10l-4 4',
  'traffic-cone': 'M4 20h16M9.4 10h5.2m-6.8 5h8.4M6 20l4 -16h4l4 16',
  'car-off': 'M7 17m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0M17 17m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0M5 17h-2v-6l2-5h4m4 0h1l4 5h1a2 2 0 0 1 2 2v4h-2m-4 0h-6M3 3l18 18',
  'road-off': 'M4 19v-6M20 19v-9M12 5v1M12 11v1M12 17v1M3 3l18 18',
  'layout-columns': 'M4 4m0 2a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2zM12 4v16',
  'arrow-fork': 'M16 3h5v5M8 3H3v5M21 3l-9 9v9M3 3l6 6',
  'alert-triangle': 'M12 9v4M10.363 3.591l-8.106 13.534a1.914 1.914 0 0 0 1.636 2.871h16.214a1.914 1.914 0 0 0 1.636 -2.87l-8.106 -13.536a1.914 1.914 0 0 0 -3.274 0zM12 16h.01',
  'cloud-rain': 'M7 18a4.6 4.4 0 0 1 0 -9a5 4.5 0 0 1 11 2h1a3.5 3.5 0 0 1 0 7M11 13v2M11 18v2M7 16v2M15 13v2M15 18v2',
  'alert-circle': 'M3 12a9 9 0 1 0 18 0a9 9 0 0 0 -18 0M12 8v4M12 16h.01',
  tool: 'M7 10h3v-3l-3.5 -3.5a6 6 0 0 1 8 8l6 6a2 2 0 0 1 -3 3l-6 -6a6 6 0 0 1 -8 -8l3.5 3.5',
};

/** Pictogramme d'un type d'événement de trafic. */
@Component({
  selector: 'woody-event-icon',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (path()) {
      <svg [attr.width]="size()" [attr.height]="size()" viewBox="0 0 24 24"
           fill="none" [attr.stroke]="color() ?? 'currentColor'" stroke-width="2"
           stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path [attr.d]="path()" />
      </svg>
    }
  `,
  styles: [`:host { display: inline-flex; vertical-align: -2px; }`],
})
export class EventIconComponent {
  /** Nom d'icône renvoyé par le backend (ex. `car-crash`). */
  readonly name = input<string | null>(null);
  readonly size = input(14);
  /** Couleur imposée (gravité) ; sans elle, l'icône suit la couleur du texte. */
  readonly color = input<string | null>(null);

  protected path(): string | null {
    const n = this.name();
    return n ? (PATHS[n] ?? PATHS['alert-circle']) : null;
  }
}
