import { NATIF } from '../app/core/platform';

/** Hôte qui sert à la fois l'IHM et l'API (même origine derrière l'ingress). */
const SERVEUR = 'https://info-trafic.woody-ai.cloud';

/**
 * Dans une WebView Capacitor, le bundle embarqué est servi depuis
 * `capacitor://localhost` (iOS) ou `http://localhost` (Android), et le site distant
 * depuis son propre hôte. Dans les deux cas l'API n'est PAS sur la même origine que
 * la page : un chemin relatif partirait vers la WebView, qui répondrait `index.html`
 * en 200 — d'où une authentification qui échoue sans message d'erreur. On vise donc
 * l'hôte du serveur en absolu.
 *
 * <p>Hors WebView (navigateur, y compris le site de production), le relatif reste
 * préférable : rien à configurer, et l'ingress fait le lien.
 *
 * <p>Le développement sur `localhost:4200` garde donc le relatif : c'est le port qui
 * l'exclut, la WebView Android servant `localhost` sans port. Sans cette distinction,
 * `ng serve` appellerait la production.
 *
 * <p>La règle elle-même est dans `core/platform.ts` : la dupliquer ici ferait diverger
 * l'URL de l'API et le calcul des droits, qui doivent pourtant s'accorder sur ce que
 * « mobile » veut dire.
 */
export const environment = {
  production: true,
  apiBaseUrl: NATIF ? `${SERVEUR}/api/v1` : '/api/v1',
};
