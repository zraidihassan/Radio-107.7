import type { CapacitorConfig } from '@capacitor/cli';

/**
 * Coquille native : elle embarque la même application web que celle servie par
 * l'ingress, dans une vue plein écran, et l'installe sur l'écran d'accueil.
 *
 * Le bundle est produit par `ng build` (voir `webDir`). La coquille ne contient
 * donc aucune logique métier : une correction côté web profite au mobile sans
 * qu'il faille republier sur l'App Store, sauf changement de version.
 */
const config: CapacitorConfig = {
  appId: 'net.woody.radio1077',
  appName: 'Radio 107.7',
  webDir: 'dist/woody-ui/browser',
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
