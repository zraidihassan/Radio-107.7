# Radio 107.7 — application mobile

Application **Android** et **iOS** de Radio 107.7, écrite une seule fois en
**Angular 19** et empaquetée avec **Capacitor 7** pour chaque plateforme.

Ce dépôt ne contient que le code de l'application mobile. Le serveur (API REST,
base de données, déploiement) est un projet séparé.

## Contenu

```
src/                    application Angular (composants, pages, services)
public/                 icônes, manifeste PWA, ressources statiques
scripts/                génération des icônes et des écrans de démarrage
android/                projet Android natif (Gradle)
ios/                    projet iOS natif (Xcode)
capacitor.config.ts     configuration des deux plateformes
angular.json            configuration du build
```

## Démarrage rapide

```bash
npm install
npm start          # http://localhost:4200
```

## Construire l'application Android (APK)

Prérequis : **JDK 21** et le **SDK Android** (plateforme 35, build-tools 35).

```bash
export JAVA_HOME=/chemin/vers/jdk-21
export ANDROID_HOME=/chemin/vers/android-sdk

npm install
npm run apk        # bundle embarqué
```

Le fichier produit se trouve dans :

```
android/app/build/outputs/apk/debug/app-debug.apk
```

### Deux façons d'empaqueter

L'application peut fonctionner de deux manières, choisies à la synchronisation :

**Coquille distante** — la vue charge le site en production. La page et l'API
partagent alors la même origine, donc ni CORS ni cookie inter-domaines n'entrent
en jeu. Une correction côté site profite immédiatement au mobile, sans
reconstruire l'APK.

```bash
CAP_SERVER_URL=https://info-trafic.woody-ai.cloud npm run apk:dist
```

**Bundle embarqué** — la vue charge les fichiers produits par `ng build`,
d'origine `https://localhost`. C'est le mode par défaut (`npm run apk`). Il
suppose que le serveur autorise cette origine en CORS **et** que le cookie de
session soit `SameSite=None; Secure`, faute de quoi l'authentification échoue.

Après une modification de `capacitor.config.ts`, resynchroniser :

```bash
npx cap sync android
```

### Publier sur le Play Store

L'APK produit par `assembleDebug` est signé avec la clé de développement : il
s'installe sur un téléphone, mais ne peut pas être publié. Il faut un keystore
et un build de release (`bundleRelease`, format `.aab`).

## Construire l'application iOS

Prérequis : **macOS**, **Xcode** et **CocoaPods**. La compilation iOS n'est pas
possible depuis Linux.

```bash
npm install
npm run cap:ios      # build + synchronisation + ouverture de Xcode
```

Ouvrir ensuite `App.xcworkspace` — **pas** `App.xcodeproj`, qui échoue avec
« no such module Capacitor ».

## Icônes

Les icônes et les écrans de démarrage des deux plateformes sont générés depuis
une seule source :

```bash
pip install Pillow
npm run icones
```

## Installation sans magasin

L'application web est aussi une **PWA** : depuis un navigateur, « Ajouter à
l'écran d'accueil » l'installe en plein écran. Sur iPhone, c'est la seule voie
sans compte Apple Developer.
