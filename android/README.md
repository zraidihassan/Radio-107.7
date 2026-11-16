# Application Android — Radio 107.7

Construire et installer l'APK. Le projet natif vit dans `woody-ui/android/` ; il
embarque la même application web que celle servie par l'ingress.

## Prérequis

| Outil | Version | Remarque |
|---|---|---|
| JDK | 21 | `JAVA_HOME` doit pointer dessus |
| SDK Android | plateforme 35, build-tools 35.0.0 | `ANDROID_HOME` doit pointer dessus |
| Node | 20 ou plus | pour `ng build` et `cap sync` |

Le dépôt ne versionne ni le JDK ni le SDK : ce sont des installations de poste.

## Construire l'APK

```bash
cd woody-ui
npm ci
npm run apk
```

Le résultat est ici :

```
woody-ui/android/app/build/outputs/apk/debug/app-debug.apk
```

`npm run apk` enchaîne trois étapes : `ng build` produit le bundle web,
`cap sync android` le copie dans le projet natif, puis Gradle assemble l'APK.

## Deux modes de coquille

Le choix se fait à la synchronisation, et il détermine ce que la WebView charge.

### Coquille distante — recommandée

La WebView charge le site en production. La page et l'API partagent alors la même
origine : ni CORS, ni cookie inter-domaines. C'est le mode qui fonctionne **sans
rien modifier au serveur**, et une correction côté web profite au mobile sans
republier l'APK.

```bash
cd woody-ui
CAP_SERVER_URL=https://info-trafic.woody-ai.cloud npm run apk:dist
```

### Bundle embarqué

La WebView charge les fichiers de `dist/woody-ui/browser`, d'origine
`https://localhost`. L'application démarre donc **hors ligne**, mais l'API n'est
joignable que si le serveur l'autorise :

- `CORS_ORIGINS` doit contenir `https://localhost` — sinon le préflight échoue
  en 403 et tous les appels sont refusés ;
- le cookie de session doit être `SameSite=None; Secure`, faute de quoi le
  navigateur le retient et l'authentification échoue **silencieusement**.

Ce mode n'est utile que pour une démonstration hors réseau.

## Installer sur un téléphone

```bash
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

Ou copier l'APK sur l'appareil et l'ouvrir ; Android demandera d'autoriser
l'installation depuis cette source.

L'APK de débogage est signé avec la clé de débogage : il s'installe, mais ne peut
pas être publié sur le Play Store.

## Publier sur le Play Store

Il faut un APK ou un AAB **signé en release**, avec un keystore qui t'appartient.

1. Créer un keystore — à conserver précieusement, il est irremplaçable :

   ```bash
   keytool -genkey -v -keystore radio1077.jks -alias radio1077 \
     -keyalg RSA -keysize 2048 -validity 10000
   ```

2. Renseigner `woody-ui/android/keystore.properties` (non versionné) :

   ```
   storeFile=../../radio1077.jks
   storePassword=...
   keyAlias=radio1077
   keyPassword=...
   ```

3. Déclarer la signature dans `app/build.gradle`, puis :

   ```bash
   ./gradlew bundleRelease   # AAB, format attendu par le Play Store
   ./gradlew assembleRelease # APK signé, pour une distribution directe
   ```

Le keystore et ses mots de passe ne doivent **jamais** entrer dans le dépôt.

## Pièges connus

- **`local.properties` est ignoré par git** et contient le chemin du SDK. Sur une
  nouvelle machine, il faut le recréer (`sdk.dir=/chemin/vers/android-sdk`) ou
  définir `ANDROID_HOME`.
- **`app/src/main/assets/public` et `capacitor.config.json` sont des artefacts**
  non versionnés : ils sont recréés par `cap sync`. Un `git clone` seul ne
  compile donc pas — il faut `npm run apk`.
- **Le mode de coquille se fige dans l'APK.** `capacitor.config.json` est copié
  dans les assets au moment du `cap sync` : changer `CAP_SERVER_URL` après coup
  n'a aucun effet tant qu'on n'a pas resynchronisé et reconstruit.
- **`cleartext: false`** interdit le HTTP en clair. Un backend en `http://` exige
  de basculer ce réglage, ce qui exposerait le trafic : préférer HTTPS.
- L'APK de débogage affiche l'application sous le nom « Radio 107.7 », paquet
  `net.woody.radio1077`.
