# Interval Timer

Interval Timer est un minuteur sportif en développement. M01 fournit le moteur temporel TypeScript et son contrat multiplateforme. La page React du socle M00 reste le point d'entrée de l'aperçu Web et de l'APK debug Capacitor.

## Web local

Environnement vérifié sous WSL2, avec Node.js 24.24.0 LTS et npm 11.21.3. Ce dossier utilise un binaire Node local dans `.m00-tools/`. S’il est présent, l’activer dans le terminal courant avec `export PATH="$PWD/.m00-tools/node-v24.24.0-linux-x64/bin:$PATH"`.

```bash
node --version
npm --version
npm ci
npm run typecheck
npm run lint
npm test
npm run build
```

`npm test` exécute le démarrage M00, les fixtures JSON partagées et les tests du moteur. Les mêmes contrôles Web s'exécutent sur [GitHub Actions](https://github.com/am0nipro01/timer-sport/actions/workflows/ci.yml) pour `main`.

Le build écrit dans `dist/`. Pour développer ou ouvrir le build, démarrer l’un des deux serveurs ci-dessous et ouvrir son adresse locale.

```bash
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
npm run preview -- --host 127.0.0.1 --port 4173 --strictPort
```

## Android debug sous WSL2

Préparer un JDK Linux 21 et un SDK Android Linux avec `platforms;android-37.0`, `build-tools;36.0.0` et `platform-tools`. Le SDK et le JDK déjà présents ont servi à M00. Adapter les chemins ci-dessous si nécessaire. Sur un autre poste, les composants s’installent depuis le SDK Manager en sélectionnant les versions ci-dessus, sous réserve d’acceptation des licences Android. [Installation SDK 37](https://developer.android.com/about/versions/17/setup-sdk)

```bash
export JAVA_HOME="$HOME/.local/jdk21"
export ANDROID_HOME="$HOME/Android/Sdk"
"$JAVA_HOME/bin/java" -version
npm run android:sync
(cd android && ./gradlew :app:assembleDebug --console=plain --no-daemon)
```

La synchronisation reconstruit `dist/` puis génère les assets et réglages Capacitor. Le wrapper Gradle sélectionne et vérifie sa distribution. APK debug généré dans `android/app/build/outputs/apk/debug/app-debug.apk`. `org.example.intervaltimer.dev` est réservé au développement et devra être remplacé avant la première publication.

## Références

- [État courant](docs/current-state.md), [qualification M01](docs/m01-qualification.md), [preuves et versions M00](docs/m00-qualification.md) et [journal](CHANGELOG.md).
- [Spécification V1](docs/specification.md), [jalons et recette](docs/roadmap.md), [mission M00](missions/M00.md), [mission M01](missions/M01.md) et [contrat temporel v1](docs/m01-contrat-temporel.md).
- [Règles d’exécution](AGENTS.md) et [instructions du projet ChatGPT de suivi](CHATGPT-INSTRUCTIONS.md).
