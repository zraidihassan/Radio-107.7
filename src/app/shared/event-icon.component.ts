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
  'car-crash': 'M10 17m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0M7 6l4 5h1a2 2 0 0 1 2 2v4h-2m-4 0h-5m0 -6h8m-6 0v-5m2 0h-4M14 8v-2M19 12h2M17.5 15.5l1.5 1.5M17.5 8.5l1.5 -1.5',
  'traffic-lights': 'M7 2m0 5a5 5 0 0 1 5 -5h0a5 5 0 0 1 5 5v10a5 5 0 0 1 -5 5h0a5 5 0 0 1 -5 -5zM12 7m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0M12 12m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0M12 17m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0',
  car: 'M7 17m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0M17 17m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0M5 17h-2v-6l2 -5h9l4 5h1a2 2 0 0 1 2 2v4h-2m-4 0h-6m-6 -6h15m-6 0v-5',
  'hand-stop': 'M8 13v-7.5a1.5 1.5 0 0 1 3 0v6.5M11 5.5v-2a1.5 1.5 0 1 1 3 0v8.5M14 5.5a1.5 1.5 0 0 1 3 0v6.5M17 7.5a1.5 1.5 0 0 1 3 0v8.5a6 6 0 0 1 -6 6h-2h.208a6 6 0 0 1 -5.012 -2.7a69.74 69.74 0 0 1 -.196 -.3c-.312 -.479 -1.407 -2.388 -3.286 -5.728a1.5 1.5 0 0 1 .536 -2.022a1.867 1.867 0 0 1 2.28 .28l1.47 1.47',
  'car-suv': 'M5 17a2 2 0 1 0 4 0a2 2 0 0 0 -4 0M16 17a2 2 0 1 0 4 0a2 2 0 0 0 -4 0M5 9l2 -4h7.438a2 2 0 0 1 1.94 1.515l.622 2.485h3a2 2 0 0 1 2 2v3M10 9v-4M2 7v4M22.001 14.001a4.992 4.992 0 0 0 -4.001 -2.001a4.992 4.992 0 0 0 -4 2h-3a4.998 4.998 0 0 0 -8.003 .003M5 12v-3h13',
  'barrier-block': 'M4 7m0 1a1 1 0 0 1 1 -1h14a1 1 0 0 1 1 1v7a1 1 0 0 1 -1 1h-14a1 1 0 0 1 -1 -1zM7 16v4M7.5 16l9 -9M13.5 16l6.5 -6.5M4 13.5l6.5 -6.5M17 16v4M5 20h4M15 20h4M17 7v-2M7 7v-2',
  'traffic-cone': 'M4 20l16 0M9.4 10l5.2 0M7.8 15l8.4 0M6 20l5 -15h2l5 15',
  'car-off': 'M7 17m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0M15.584 15.588a2 2 0 0 0 2.828 2.83M5 17h-2v-6l2 -5h1m4 0h4l4 5h1a2 2 0 0 1 2 2v4m-6 0h-6m-6 -6h8m4 0h3m-6 -3v-2M3 3l18 18',
  'road-off': 'M4 19l3.332 -11.661M16 5l2.806 9.823M12 8v-2M12 13v-1M12 18v-2M3 3l18 18',
  'layout-columns': 'M4 4m0 2a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2zM12 4l0 16',
  'arrow-fork': 'M16 3h5v5M8 3h-5v5M21 3l-7.536 7.536a5 5 0 0 0 -1.464 3.534v6.93M3 3l7.536 7.536a5 5 0 0 1 1.464 3.534v.93',
  'alert-triangle': 'M12 9v4M10.363 3.591l-8.106 13.534a1.914 1.914 0 0 0 1.636 2.871h16.214a1.914 1.914 0 0 0 1.636 -2.87l-8.106 -13.536a1.914 1.914 0 0 0 -3.274 0zM12 16h.01',
  'cloud-rain': 'M7 18a4.6 4.4 0 0 1 0 -9a5 4.5 0 0 1 11 2h1a3.5 3.5 0 0 1 0 7M11 13v2m0 3v2m4 -5v2m0 3v2',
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
