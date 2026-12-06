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

L'onglet DATEX est réservé aux comptes dont le métier est l'exploitation
autoroutière, et fermé aux autres **quel que soit l'appareil** — navigateur ou
application installée. La règle est portée par le serveur, dans l'attribut
`professionnelAutoroute` du compte, puis lue par `core/services/droits.service.ts`.

L'assistant documentaire ajoute une seconde condition : **dans l'application
installée, il reste réservé à l'administrateur**. La base commune n'est pas
consultable depuis un téléphone, où l'usage est de suivre le trafic.

| Compte | DATEX (partout) | RAG sur le web | RAG dans l'application |
|---|---|---|---|
| Administrateur | oui | oui | oui |
| VINCI, SANEF, DIT | oui | oui | non |
| Client AUTRES | non | non | non |
| Compte sans périmètre | non | non | non |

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

L'APK s'installe sur **Android 7.0 (API 24)** et plus récent. Ce plancher vient de
Capacitor 8 : la version 7 acceptait API 23, mais c'est elle qui plafonne à API 35
et empêche désormais toute publication sur le Play Store.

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

Le Play Store n'accepte **que des AAB** (`.aab`) depuis août 2021 : un APK y est
refusé à l'envoi, quelle que soit sa signature. L'APK de `assembleDebug` reste
utile pour installer directement sur un téléphone, pas pour publier.

Le projet cible **API 36**, comme l'exige Google depuis le 31 août 2026 pour
toute nouvelle application et toute mise à jour. C'est Capacitor 8 qui apporte
cette cible ; Capacitor 7 plafonne à 35.

#### 1. Créer le keystore — une seule fois, puis le sauvegarder

```bash
keytool -genkeypair -v -keystore ~/keystores/radio1077.jks -alias radio1077 \
  -keyalg RSA -keysize 2048 -validity 10000
```

Ce fichier est **irremplaçable**. Perdu, l'application ne peut plus recevoir de
mise à jour : il faudrait republier sous un nouvel identifiant, en perdant les
installations existantes. Conservez-le hors du dépôt, avec sa sauvegarde et ses
mots de passe dans un gestionnaire de secrets.

#### 2. Renseigner la signature

```bash
cp android/keystore.properties.example android/keystore.properties
```

Puis remplir les quatre valeurs. Ce fichier et le keystore sont ignorés par git
(`android/.gitignore`) : ils ne doivent jamais être commités, sous peine de
permettre à quiconque d'écrire des mises à jour en votre nom.

Sans `keystore.properties`, le build fonctionne toujours : la variante release
sort simplement non signée, ce qui permet à un clone neuf ou à une intégration
continue de compiler sans détenir le secret.

#### 3. Construire l'AAB

```bash
cd android && ./gradlew bundleRelease
```

Résultat : `android/app/build/outputs/bundle/release/app-release.aab`.

Vérifier avant d'envoyer :

```bash
# La signature doit être la vôtre, pas « Android Debug »
keytool -printcert -jarfile app-release.aab

# La cible doit être 36
grep -o 'android:targetSdkVersion="[0-9]*"' \
  app/build/intermediates/merged_manifest/release/processReleaseMainManifest/AndroidManifest.xml
```

`versionCode` et `versionName` se trouvent dans `android/app/build.gradle`. Le
`versionCode` doit augmenter à **chaque** envoi : un numéro déjà utilisé est
refusé, même pour corriger un rejet.

#### 4. Créer l'application dans Play Console

1. Créer l'application, langue par défaut et catégorie.
2. Accepter **Play App Signing** : Google conserve la clé de signature finale,
   votre keystore devient la clé d'*upload*. C'est obligatoire avec un AAB.
3. Remplir la fiche : description, captures, icône 512 × 512 (déjà présente dans
   `public/icons/icon-512x512.png`), bannière 1024 × 500.
4. Renseigner **Sécurité des données** : l'application collecte l'identifiant et
   l'adresse de connexion, les messages et images envoyés au formulaire de
   contact, et les flashs rédigés. Aucun SDK d'analyse n'est embarqué.
5. Fournir une **URL de politique de confidentialité** publique — obligatoire dès
   qu'un compte peut être créé.

#### 5. Passer par une piste de test

Pour un **compte développeur personnel créé après le 13 novembre 2023**, Google
impose un test fermé avec **12 testeurs inscrits pendant 14 jours consécutifs**
avant d'autoriser la production. Ce délai ne se contourne pas : il faut prévoir
au moins deux semaines entre l'upload et la publication réelle. Les comptes
« organisation » en sont dispensés.

#### Ce qui reste à faire côté produit

- **Politique de confidentialité** : aucune page n'existe dans l'application.
  `https://info-trafic.woody-ai.cloud/confidentialite` renvoie bien 200, mais
  sert la coquille de l'application (`<title>Radio 107.7</title>`) : le serveur
  répond `index.html` à tout chemin. Aucun texte de politique n'existe donc, et
  Google refusera l'URL. Il faut héberger une vraie page.
- **Suppression de compte** : le parcours existe dans l'application
  (`features/auth/supprimer-compte.component.ts`) et satisfait Apple comme
  Google. Google exige **en plus** une URL publique de suppression, à déclarer
  dans la fiche.
- **Fonctionnalité minimale** : une WebView qui n'affiche qu'un site est un motif
  de rejet. Décrire dans les notes de revue ce qui est proprement applicatif —
  carte, onglet DATEX, assistant documentaire, file de flashs — et vérifier que
  ces fonctions restent utilisables sans réseau.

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
