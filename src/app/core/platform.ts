/**
 * Origine d'exécution : WebView native (Capacitor) ou navigateur.
 *
 * <p>Le bundle embarqué et le site distant se distinguent par le protocole et par
 * l'hôte — `capacitor://localhost` sur iOS, `http://localhost` sans port sur
 * Android. C'est la même règle que celle qui choisit l'URL de l'API dans
 * `environments/environment.ts` : une seule définition, pour que « mobile » ne
 * puisse pas vouloir dire deux choses différentes selon l'endroit du code.
 */
export const NATIF = typeof window !== 'undefined'
  && (window.location.protocol === 'capacitor:'
    || (window.location.hostname === 'localhost' && !window.location.port));
