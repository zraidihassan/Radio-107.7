import { readFileSync, writeFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
if (!pkg.version) {
  console.error('package.json ne porte pas de version');
  process.exit(1);
}

const contenu = `// Généré par scripts/version.mjs depuis package.json — ne pas modifier à la main.
export const APP_VERSION = '${pkg.version}';
`;

writeFileSync(new URL('../src/environments/version.ts', import.meta.url), contenu);
