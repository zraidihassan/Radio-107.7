import type { CapacitorConfig } from '@capacitor/cli';

/**
 * Coquille native : elle installe l'application sur l'écran d'accueil et
 * l'affiche en plein écran, sans barre d'adresse.
 *
 * Deux modes, choisis au moment de la synchronisation :
 *
 * - **Coquille distante** (`CAP_SERVER_URL` définie) : la WebView charge le site
 *   en production. La page et l'API partagent alors la même origine, donc ni
 *   CORS ni cookie inter-domaines n'entrent en jeu : c'est le mode qui
 *   fonctionne sans rien modifier au serveur, et une correction côté web
 *   profite au mobile sans republier l'APK.
 * - **Bundle embarqué** (défaut) : la WebView charge les fichiers de `webDir`,
 *   d'origine `https://localhost`. Il faut alors que le serveur autorise cette
 *   origine en CORS **et** que le cookie de session soit `SameSite=None;
 *   Secure`, faute de quoi l'authentification échoue silencieusement.
 */
const serveurDistant = process.env.CAP_SERVER_URL;

const config: CapacitorConfig = {
  appId: 'net.woody.radio1077',
  appName: 'Radio 107.7',
  webDir: 'dist/woody-ui/browser',
  ...(serveurDistant ? { server: { url: serveurDistant, cleartext: false } } : {}),
  ios: {
    contentInset: 'always',
  },
  android: {
    // La barre d'état est transparente : l'application gère elle-même ses
    // marges via les variables safe-area (voir src/styles.css).
    backgroundColor: '#2e5496',
  },
};

export default config;
