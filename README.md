# JHL

JHL est un minuteur d’intervalles pour les entraînements. Minuteur, Programmes et Paramètres sont accessibles depuis la barre inférieure. Le démarrage ouvre une séance immersive dont la vague suit la série en cours. Les programmes, la dernière configuration valide, la langue et le thème restent sur l’appareil. Le français est la langue initiale. L’anglais et l’espagnol se choisissent dans Paramètres. [Spécification](docs/specification.md) · [Qualification M04-BIS](docs/m04-bis-qualification.md) · [Captures](docs/proofs/m04-bis/screenshots/)

## Installer JHL

Ouvrir [JHL](https://jhl.amoni-pro01.workers.dev) dans Safari sur iPhone, puis choisir **Partager**, **Ajouter à l’écran d’accueil**, **Ouvrir comme app web** si l’option apparaît, et **Ajouter**. Ouvrir JHL depuis l’icône et attendre **Hors ligne prêt** dans Paramètres. Dans Chromium, utiliser la commande d’installation du navigateur ou le bouton dans Paramètres lorsqu’il apparaît. Une première visite connectée prépare les ressources. [Procédure et limites iPhone](docs/m05-qualification.md#installation-et-premier-plan-sur-iphone) · [Publication 1.0.1](docs/m07-bis-qualification.md#publication-cloudflare)

Sur Android, JHL 1.0.1 utilise `com.l0rdtek.jhl` et requiert Android 8 ou ultérieur. Le dossier `%LOCALAPPDATA%\JHL\Livraison\1.0.1` contient l’APK, son SHA-256 et la notice. Mettre à jour la version 1.0.0 avec `adb install -r JHL-1.0.1.apk` pour conserver les données locales. [Signature et mises à jour](docs/m07-android-release.md#installer-ou-mettre-à-jour) · [Recette M07-BIS](docs/m07-bis-qualification.md)

Le monogramme officiel est disponible en [SVG maître](public/identity/jhl.svg) et en [PNG transparent](public/identity/jhl-transparent.png). La planche montre les déclinaisons Web et Android. [Planche](docs/proofs/m07-bis/declinaisons.png)

Le code de la version candidate 1.0.2 ajoute les confettis à la fin naturelle d’une séance au premier plan. La préférence de mouvement réduit est respectée. L’essai du cri Grunt Birthday Party utilise une variante locale. La version publique reste 1.0.1 pendant la vérification des droits. [Mission M07-TER](missions/M07-TER.md) · [Recette et artefacts locaux](docs/m07-ter-qualification.md)

## Web local

Environnement de référence sous WSL2 avec Node.js 24.24.0 LTS et npm 11.21.3. Si le binaire du chantier M00 existe, l’activer avec `export PATH="$PWD/.m00-tools/node-v24.24.0-linux-x64/bin:$PATH"`.

```bash
node --version
npm --version
npm ci
npm run typecheck
npm run lint
npm test
npm run build
npx playwright install chromium
npm run cf:check
npm run test:e2e
```

Playwright démarre Wrangler et workerd sur le port 4173. Pour explorer le build avec les en-têtes de production, lancer `npm run cf:preview`. Pour développer, utiliser `npm run dev -- --host 127.0.0.1 --port 5173 --strictPort`. L’adaptateur Web charge le moteur TypeScript et les sept WAV locaux. Le déploiement est manuel et utilise le build qualifié. [Maintenance et retour arrière](docs/m07-deploiement.md)

## Android debug sous WSL2

Préparer un JDK Linux 21 et le SDK Android Linux avec `platforms;android-37.0`, `build-tools;36.0.0` et `platform-tools`. Adapter les chemins à l’installation locale. [Installation SDK 37](https://developer.android.com/about/versions/17/setup-sdk)

```bash
export JAVA_HOME="$HOME/.local/jdk21"
export ANDROID_HOME="$HOME/Android/Sdk"
"$JAVA_HOME/bin/java" -version
npm run android:sync
(cd android && ./gradlew :app:testDebugUnitTest :app:assembleDebug --console=plain)
```

La synchronisation reconstruit `dist/`, copie les assets et génère les réglages Capacitor. L’APK debug se trouve dans `android/app/build/outputs/apk/debug/app-debug.apk`. Ouvrir JHL après installation. Le package de développement est `org.example.intervaltimer.dev`.

```bash
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
adb shell am start -n org.example.intervaltimer.dev/.MainActivity
```

Sur Android, Kotlin gère les échéances et les signaux. Au premier démarrage pertinent, Android 13 ou ultérieur peut demander l’autorisation d’afficher les notifications. La séance reste utilisable après un refus. La recette M04-BIS utilise l’émulateur Windows Android 16, API 36. La CI exécute les parcours Web Chromium, la construction et les tests JVM Android. [Recette M04-BIS](docs/m04-bis-qualification.md) · [GitHub Actions](https://github.com/am0nipro01/timer-sport/actions/workflows/ci.yml)

## Diagnostic historique M02

Construire l’APK de diagnostic dans la variante `m02` et l’aperçu Web dans le mode Vite `m02`.

```bash
(cd android && ./gradlew :app:assembleM02)
(cd android && ./gradlew :app:testM02UnitTest --tests '*PrototypeTimelineTest')
npm run build -- --mode m02
```

L’APK historique se trouve dans `android/app/build/outputs/apk/m02/app-m02.apk` et garde le package `org.example.intervaltimer.dev.m02`. Le mode Web dédié rend disponible `/diagnostic-m02.html` dans l’aperçu. Faire `npm run android:sync` pour retrouver les assets applicatifs standards après les essais historiques. [Recette historique](docs/m02-recette.md) · [Preuves M02](docs/proofs/m02/)

## Références

- [État courant](docs/current-state.md), [jalons](docs/roadmap.md), [mission M04-BIS](missions/M04-BIS.md) et [journal](CHANGELOG.md).
- [Contrat temporel v1](docs/m01-contrat-temporel.md), [contrat du bridge](docs/m03-contrat-bridge.md) et [direction artistique](docs/design-direction.md).
- [Qualification M06](docs/m06-qualification.md), [mesures de performance](docs/m06-performance.md) et [comparaisons visuelles](docs/proofs/m06/).
- [Mission M07](missions/M07.md), [qualification](docs/m07-qualification.md) et [preuves](docs/proofs/m07/).
- [Mission M07-BIS](missions/M07-BIS.md), [qualification](docs/m07-bis-qualification.md) et [preuves](docs/proofs/m07-bis/).
- [Mission M07-TER](missions/M07-TER.md) et [qualification de la célébration](docs/m07-ter-qualification.md).
