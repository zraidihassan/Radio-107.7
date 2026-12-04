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

## Droits des onglets

Deux écrans donnent accès à des données communes à toutes les sociétés : l'onglet
**DATEX** du paramétrage (source distante, identifiants SFTP, lancement des
synchronisations) et l'**assistant documentaire** (RAG).

Ils sont réservés aux comptes dont le métier est l'exploitation autoroutière, et
fermés aux autres **quel que soit l'appareil** — navigateur ou application
installée. La règle est portée par le serveur, dans l'attribut
`professionnelAutoroute` du compte, puis lue par `core/services/droits.service.ts` :

| Compte | DATEX | RAG |
|---|---|---|
| Administrateur, VINCI, SANEF, DIT | oui | oui |
| Client AUTRES | non | non |
| Compte sans périmètre | non | non |

Une inscription libre-service naît avec l'attribut à faux : choisir un réseau dans
l'écran de périmètre n'ouvre pas ces onglets. L'IHM masque les boutons, et l'API
refuse de toute façon les appels correspondants — masquer ne protège rien.

## Prérequis

| | Version |
|---|---|
| Node.js | 20.11.1 ou plus, ou 22 et plus |
| JDK | 21 (pour Android) |
| SDK Android | plateforme 35, build-tools 35.0.0 |
| macOS + Xcode + CocoaPods | pour iOS uniquement |

## Démarrage rapide

```bash
npm ci
npm start          # http://localhost:4200
```

## Quel système et quel outil

| | Android | iOS |
|---|---|---|
| Système | Windows, macOS ou Linux | **macOS obligatoire** |
| IDE | Android Studio (ou VS Code) | Xcode |
| Compilation hors macOS | possible | **impossible** |

Android se compile partout où le JDK 21 et le SDK Android sont installés.
**Android Studio** est le plus simple : il installe le SDK et fournit l'émulateur.
**VS Code** suffit si tu préfères la ligne de commande.

iOS exige macOS, Xcode et CocoaPods — Apple interdit la compilation iOS
ailleurs. Sans Mac : machine macOS louée, ou intégration continue
(GitHub Actions, Codemagic, Bitrise).

## Construire l'application Android (APK)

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

L'APK s'installe sur **Android 6.0 (API 23)** et plus récent.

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

### Coquille distante (recommandé sur iOS)

```bash
CAP_SERVER_URL=https://info-trafic.woody-ai.cloud npm run ios:dist
```

Le bundle embarqué ne fonctionne pas sur iOS : la WebView sert la page depuis
`capacitor://localhost` et appelle l'API en absolu, donc en **cross-site**. iOS
bloque alors les cookies tiers — celui de session comme celui du jeton CSRF — et
toute connexion échoue en 403, sans que le client puisse rien y voir.

En coquille distante, la page vient du site lui-même : l'API est appelée en
relatif, les cookies sont first-party, et ni CORS ni `SameSite` n'entrent en jeu.
C'est le mode qui fonctionne sans rien changer au serveur.

## Installer sur un iPhone réel

Le simulateur n'exige aucune signature ; un iPhone, si. C'est la seule étape qui
change par rapport au simulateur.

### 1. Déclarer l'équipe de signature

Le projet n'a pas de `DEVELOPMENT_TEAM` : il faut la choisir une fois.

Dans `ios/App/App.xcworkspace` (et non `App.xcodeproj`), cible **App** puis
onglet **Signing & Capabilities** :

- cocher **Automatically manage signing** ;
- sélectionner votre **Team** dans le menu déroulant.

L'identifiant `net.woody.radio1077` et la signature automatique sont déjà en
place ; il ne manque que l'équipe.

### 2. Construire et installer

```bash
CAP_SERVER_URL=https://info-trafic.woody-ai.cloud npm run ios:dist
```

Puis, dans Xcode, choisir l'iPhone branché (et non un simulateur) et lancer avec
`⌘R`. Le câble n'est nécessaire que la première fois.

### 3. Faire confiance au certificat, sur l'iPhone

Réglages → Général → VPN et gestion de l'appareil → votre Apple ID → **Faire
confiance**. Sans cette étape, l'application refuse de se lancer.

### Durée de validité

| | Compte gratuit | Apple Developer (99 $/an) |
|---|---|---|
| Validité | **7 jours** | 1 an |
| Limite | 3 apps, 10 appareils | 100 appareils en Ad Hoc |
| TestFlight | non | oui |

Au-delà de la durée de validité, l'application cesse de s'ouvrir : il faut
reconstruire depuis Xcode.

### Réseau

L'iPhone n'utilise pas le réseau du Mac, contrairement au simulateur. L'adresse
de production étant publique, il n'y a rien à configurer.

`NSAppTransportSecurity` est absent d'`Info.plist`, donc ATS s'applique par
défaut : HTTPS et TLS 1.2 minimum sont exigés. Le certificat de production
satisfait ces contraintes.

### Publier sur TestFlight

Incrémenter la version avant l'envoi : `MARKETING_VERSION` et
`CURRENT_PROJECT_VERSION` valent respectivement `1.0` et `1` à ce jour. Apple
refuse un numéro de build déjà utilisé.

## Icônes

Les icônes et les écrans de démarrage des deux plateformes sont générés depuis
une seule source :

```bash
pip install Pillow
npm run icones
```

## Installation sans magasin

L'application web est aussi une **PWA** : depuis un navigateur, « Ajouter à
l'écran d'accueil » l'installe en plein écran. C'est la seule voie qui ne demande
ni Mac ni Xcode.

Sur iPhone, un identifiant Apple gratuit suffit pour installer l'application
depuis Xcode, mais pour **7 jours** seulement (voir « Installer sur un iPhone
réel »). La PWA, elle, reste installée sans limite.
