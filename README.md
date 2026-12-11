# Interval Timer

Interval Timer est un minuteur sportif en développement. M03 intègre le moteur temporel Kotlin et le service Android dans l’application Capacitor. Le build normal ouvre une interface React de qualification pour les commandes, les snapshots et la reconnexion. [État courant](docs/current-state.md) · [Qualification M03](docs/m03-qualification.md) · [Contrat du bridge](docs/m03-contrat-bridge.md)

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
npm run preview -- --host 127.0.0.1 --port 4173 --strictPort
```

Ouvrir l’adresse locale annoncée. Pour développer, utiliser `npm run dev -- --host 127.0.0.1 --port 5173 --strictPort`. Le moteur TypeScript, son planificateur et les sept WAV locaux sont chargés par l’adaptateur Web.

## Android debug sous WSL2

Préparer un JDK Linux 21 et le SDK Android Linux avec `platforms;android-37.0`, `build-tools;36.0.0` et `platform-tools`. Adapter les chemins à l’installation locale. [Installation SDK 37](https://developer.android.com/about/versions/17/setup-sdk)

```bash
export JAVA_HOME="$HOME/.local/jdk21"
export ANDROID_HOME="$HOME/Android/Sdk"
"$JAVA_HOME/bin/java" -version
npm run android:sync
(cd android && ./gradlew :app:testDebugUnitTest :app:assembleDebug --console=plain)
```

La synchronisation reconstruit `dist/`, copie les assets et génère les réglages Capacitor. L’APK debug se trouve dans `android/app/build/outputs/apk/debug/app-debug.apk`. Installer sur l’appareil de recette via ADB puis ouvrir Interval Timer. Package provisoire `org.example.intervaltimer.dev`, activité de lancement `.MainActivity`.

```bash
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
adb shell am start -n org.example.intervaltimer.dev/.MainActivity
```

Le parcours court et les commandes de notification figurent dans la recette M03. La CI exécute deux jobs, Web et Android. [Recette M03](docs/m03-qualification.md#recette-sur-xiaomi) · [GitHub Actions](https://github.com/am0nipro01/timer-sport/actions/workflows/ci.yml)

## Diagnostic historique M02

Le build applicatif standard exclut le diagnostic Web et le diagnostic Kotlin. Construire expressément son APK depuis la variante `m02` et l’aperçu Web depuis le mode Vite `m02`.

```bash
(cd android && ./gradlew :app:assembleM02)
(cd android && ./gradlew :app:testM02UnitTest --tests '*PrototypeTimelineTest')
npm run build -- --mode m02
```

L’APK historique se trouve dans `android/app/build/outputs/apk/m02/app-m02.apk` et garde le package `org.example.intervaltimer.dev.m02`. Le mode Web dédié rend disponible `/diagnostic-m02.html` dans l’aperçu. Faire `npm run android:sync` pour retrouver les assets applicatifs standards après des essais historiques. [Recette historique](docs/m02-recette.md) · [Preuves M02](docs/proofs/m02/)

## Références

- [Spécification V1](docs/specification.md), [jalons et recette](docs/roadmap.md), [mission M03](missions/M03.md) et [journal](CHANGELOG.md).
- [Contrat temporel v1](docs/m01-contrat-temporel.md), [direction artistique](docs/design-direction.md) et [règles d’exécution](AGENTS.md).
