/** Hôte qui sert à la fois l'IHM et l'API (même origine derrière l'ingress). */
const SERVEUR = 'https://info-trafic.woody-ai.cloud';

/**
 * Origine d'exécution.
 *
 * <p>Dans une WebView Capacitor, le bundle embarqué est servi depuis
 * `capacitor://localhost` (iOS) ou `http://localhost` (Android), et le site
 * distant depuis son propre hôte. Dans les deux cas l'API n'est PAS sur la même
 * origine que la page : un chemin relatif partirait vers la WebView, qui
 * répondrait `index.html` en 200 — d'où une authentification qui échoue sans
 * message d'erreur. On vise donc l'hôte du serveur en absolu.
 *
 * <p>Hors WebView (navigateur, y compris le site de production), le relatif
 * reste préférable : rien à configurer, et l'ingress fait le lien.
 *
 * <p>Le développement sur `localhost:4200` garde donc le relatif : c'est le port
 * qui l'exclut, la WebView Android servant `localhost` sans port. Sans cette
 * distinction, `ng serve` appellerait la production.
 */
const natif = typeof window !== 'undefined'
  && (window.location.protocol === 'capacitor:'
    || (window.location.hostname === 'localhost' && !window.location.port));

export const environment = {
  production: true,
  apiBaseUrl: natif ? `${SERVEUR}/api/v1` : '/api/v1',
};
