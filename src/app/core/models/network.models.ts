/**
 * Tronçon d'autoroute concédé : une plage de points de repère d'un axe, rattachée
 * à sa société concessionnaire, son réseau radio et sa zone de décrochage.
 *
 * `route` suit le format DATEX `roadNumber` (A0010), et non l'écriture usuelle (A10).
 */
export interface ConcessionSegment {
  id: number | null;
  route: string;
  prMin: number;
  prMax: number;
  sca: string;
  network: string;
  /** `null` tant que la zone n'a pas été affectée. */
  radioZone: string | null;
}

/** Tronçon vierge pour la saisie d'une nouvelle ligne. */
export function emptySegment(network = '', radioZone: string | null = null): ConcessionSegment {
  return { id: null, route: '', prMin: 0, prMax: 0, sca: '', network, radioZone };
}

/** Zone de diffusion radio : le périmètre sur lequel l'antenne diffuse. */
export interface ConcessionZone {
  id: number | null;
  network: string;
  name: string;
  /** Départements couverts (ex. `["44","49","85"]`). */
  departments: string[];
}
