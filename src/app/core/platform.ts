import { Capacitor } from '@capacitor/core';
import { InjectionToken } from '@angular/core';

/** Ce que la règle de repli a besoin de lire de l'origine courante. */
export type Origine = Pick<Location, 'protocol' | 'hostname' | 'port'>;

/**
 * Origine d'exécution : WebView native (Capacitor) ou navigateur.
 *
 * <p>Le pont Capacitor répond à la question sans ambiguïté : il n'existe que dans
 * l'application installée, où il est injecté avant le bundle. C'est le signal qu'on
 * interroge en premier.
 *
 * <p>Le repli sur l'origine ne sert qu'aux cas où le pont est absent. Il reposait
 * seul auparavant, et se trompait : un `http://localhost` sans port — serveur de
 * développement sur le port 80, conteneur, prévisualisation — était pris pour du
 * natif, avec les droits restreints de l'application installée. La distinction
 * garde son intérêt : c'est elle qui choisit l'URL absolue de l'API et décide de
 * l'accès à la base documentaire.
 */
export function detecterNatif(origine: Origine | null = origineCourante()): boolean {
  try {
    if (typeof Capacitor?.isNativePlatform === 'function') {
      const reponse = Capacitor.isNativePlatform();
      if (typeof reponse === 'boolean') {
        return reponse;
      }
    }
  } catch {
    // Pont présent mais inutilisable : on ne conclut pas, le repli tranchera.
  }
  return natureOrigine(origine);
}

/** Repli quand le pont est absent : le protocole et la forme de l'hôte. */
export function natureOrigine(origine: Origine | null): boolean {
  if (origine === null) {
    return false;
  }
  return origine.protocol === 'capacitor:'
    || (origine.hostname === 'localhost' && !origine.port);
}

function origineCourante(): Origine | null {
  return typeof window === 'undefined' ? null : window.location;
}

export const NATIF = detecterNatif();

/**
 * Le mode d'exécution, rendu injectable.
 *
 * <p>Les règles de droits le lisent au lieu d'importer `NATIF` directement : c'est
 * ce qui permet à un test de simuler l'application installée en fournissant cette
 * valeur, par le même chemin que la production, plutôt qu'en réécrivant une
 * propriété du service après coup.
 */
export const MODE_NATIF = new InjectionToken<boolean>('MODE_NATIF', {
  providedIn: 'root',
  factory: () => NATIF,
});
