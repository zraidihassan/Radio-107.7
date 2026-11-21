# Compiler et installer l'application iOS

Ce dossier contient le projet Xcode de l'application « Radio 107.7 ». Il est
produit par Capacitor : il embarque le bundle web construit par `ng build` et
l'affiche dans une vue plein écran.

**Un binaire iOS ne peut être produit que sur macOS**, avec Xcode. La chaîne de
compilation et de signature d'Apple n'existe nulle part ailleurs. Depuis un
serveur Linux, le projet se génère et se synchronise, mais pas se compiler.

## Ce qui n'est pas dans le dépôt

Une partie de ce dossier est un **artefact de construction**, volontairement
exclu du dépôt (voir `.gitignore`). Après un `git clone`, ces éléments
manquent — c'est normal, les étapes ci-dessous les recréent :

| Absent du dépôt | Recréé par |
| --- | --- |
| `App/App/public/` (le bundle web) | `npm run build` puis `npx cap sync ios` |
| `App/App/capacitor.config.json` | `npx cap sync ios` |
| `App/App/config.xml` | `npx cap sync ios` |
| `App/Pods/` | `pod install` |
| `App/App.xcworkspace/contents.xcworkspacedata` | `pod install` |

Le reste — projet Xcode, `Info.plist`, icônes, écrans de démarrage — est
versionné.

## Prérequis

| Outil | Installation |
| --- | --- |
| Xcode | App Store, puis ouvrir une fois pour accepter la licence |
| Outils en ligne de commande | `xcode-select --install` |
| CocoaPods | `sudo gem install cocoapods` |
| Node.js 20+ et npm | <https://nodejs.org> |

Versions du projet : Angular 19, Capacitor 7, cible **iOS 14.0** minimum.
Tout iPhone récent convient.

## Procédure

### 1. Récupérer le code

```bash
git clone https://github.com/zraidihassan/Radio-107.7.git
cd Radio-107.7
npm ci
```

### 2. Construire, synchroniser, ouvrir

```bash
npm run cap:ios
```

Cette commande enchaîne les trois opérations :

1. `ng build` — construit le bundle web dans `dist/woody-ui/browser` ;
2. `cap sync ios` — copie le bundle dans `App/App/public`, régénère
   `capacitor.config.json` et lance `pod install` ;
3. `cap open ios` — ouvre le projet dans Xcode.

À la toute première exécution, `pod install` télécharge les dépendances
Capacitor : cela prend quelques minutes.

Pour dérouler les étapes à la main, ou en cas d'échec :

```bash
npm run build
npx cap sync ios
cd ios/App && pod install
open App.xcworkspace
```

### 3. Ouvrir le workspace, et non le projet

> **Piège.** Xcode doit ouvrir `App.xcworkspace`. Ouvrir `App.xcodeproj` donne
> l'erreur « no such module 'Capacitor' », car le pod n'est référencé que par le
> workspace.

### 4. Signer

Dans Xcode : projet **App** → onglet **Signing & Capabilities** → cocher
*Automatically manage signing* → choisir son équipe Apple.

Sans compte Apple Developer payant, Xcode signe pour un appareil personnel ; dans
ce cas l'application cesse de fonctionner au bout de **7 jours** et doit être
réinstallée.

### 5. Lancer

Brancher l'iPhone, le sélectionner comme destination, puis **⌘R**.

Au premier lancement, l'iPhone refuse une application signée par un développeur
non reconnu. Autoriser dans **Réglages → Général → VPN et gestion de
l'appareil**, puis relancer.

## Piège : l'application se lance mais ne fonctionne pas

C'est le point le plus important de cette procédure, et il n'apparaît pas à la
compilation.

L'application appelle l'API sur un chemin **relatif** :

```ts
// src/environments/environment.ts
apiBaseUrl: '/api/v1',
```

Ce réglage convient à la version web, servie derrière le même domaine que le
backend. Dans la coquille iOS, le bundle est servi **depuis le téléphone**
(`capacitor://localhost`) : un chemin relatif désigne donc le téléphone lui-même,
où aucun serveur ne répond. Symptôme : l'écran de connexion s'affiche, puis tous
les appels échouent.

Deux corrections possibles.

### Option A — URL absolue vers le backend (recommandée)

L'interface reste embarquée, donc disponible hors ligne. Il faut :

1. une configuration d'environnement avec l'URL absolue du backend, par exemple
   `https://woody.exemple.fr/api/v1`, sélectionnée par une configuration de
   build dédiée dans `angular.json` ;
2. autoriser l'origine `capacitor://localhost` côté serveur. Le backend
   n'accepte aujourd'hui que `http://localhost:4200` :

```yaml
# application.yml du backend (dépôt autoroute-copilot)
woody:
  cors:
    allowed-origins: ${CORS_ORIGINS:http://localhost:4200}
```

La variable d'environnement `CORS_ORIGINS` permet d'ajouter l'origine sans
modifier le fichier.

### Option B — la coquille charge le site déployé

Plus simple : dans `capacitor.config.ts`, ajouter le serveur distant.

```ts
const config: CapacitorConfig = {
  // …
  server: { url: 'https://woody.exemple.fr' },
};
```

Les chemins relatifs fonctionnent alors, et le CORS ne joue plus. En contrepartie
l'application dépend du réseau à chaque lancement et ne fonctionne plus hors
ligne.

## Installer sur d'autres iPhones

Pour faire installer l'application sans câble, la voie habituelle est
**TestFlight** : compte Apple Developer (99 $/an), puis dans Xcode
*Product → Archive* → *Distribute App* → *App Store Connect*. Les testeurs
reçoivent une invitation et installent depuis l'application TestFlight.

En variante, la distribution **Ad Hoc** : chaque appareil est déclaré dans le
profil de provisionnement, et le `.ipa` s'installe par Apple Configurator.

## Identité visuelle

Les icônes et les écrans de démarrage sont générés par le dépôt :

```bash
npm run icones      # icône iOS 1024, icônes du manifeste, écrans de démarrage
npx cap sync ios    # reporter dans le projet natif
```

Le script `scripts/generer-icones.py` remplace les images livrées par défaut par
Angular et Capacitor — le logo de ces frameworks, qui n'a pas sa place sur
l'écran d'accueil d'un téléphone.

## Dépannage

| Symptôme | Cause probable | Correction |
| --- | --- | --- |
| « no such module 'Capacitor' » | `App.xcodeproj` ouvert au lieu de `App.xcworkspace` | Fermer, ouvrir `App.xcworkspace` |
| `pod: command not found` | CocoaPods absent | `sudo gem install cocoapods` |
| `pod install` échoue sur la version de Ruby | CocoaPods système trop ancien | `brew install cocoapods` |
| Écran blanc au lancement | Bundle web non synchronisé | `npx cap sync ios` |
| Icône générique (logo du framework) | Icônes non générées | `npm run icones && npx cap sync ios` |
| « requires a development team » | Équipe de signature non choisie | Onglet *Signing & Capabilities* |
| Application refusée par l'iPhone | Développeur non approuvé | *Réglages → Général → VPN et gestion de l'appareil* |
| Connexion impossible, appels réseau en échec | Chemin relatif `/api/v1` | Voir « Piège » ci-dessus |

## Voir aussi

- [`docs/mobile.md`](https://github.com/zraidihassan/autoroute-copilot/blob/main/docs/mobile.md)
  — vue d'ensemble du mobile : PWA et coquille native, marges système, limites
  connues. Ce document vit dans le dépôt du projet complet, pas ici.
