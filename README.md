# Interval Timer

Nom de travail. Le socle M00 affiche une page de démarrage React et embarque cette page dans un APK debug Capacitor. Le code métier commence en M01, après validation du contrat proposé.

## Web local

Environnement vérifié sous WSL2, avec Node.js 24.24.0 LTS et npm 11.21.3. Ce dossier utilise un binaire Node local dans `.m00-tools/`. S’il est présent, l’activer dans le terminal courant avec `export PATH="$PWD/.m00-tools/node-v24.24.0-linux-x64/bin:$PATH"`.

```bash
node --version
npm --version
npm ci --strict-peer-deps --no-fund --registry=https://registry.npmjs.org
npm run typecheck
npm run lint
npm test
npm run build
```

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

- [État courant](docs/current-state.md), [preuves et versions M00](docs/m00-qualification.md) et [journal](CHANGELOG.md).
- [Spécification V1](docs/specification.md), [jalons et recette](docs/roadmap.md), [mission M00](missions/M00.md) et [contrat proposé pour M01](docs/m01-contrat-propose.md).
- [Règles d’exécution](AGENTS.md) et [instructions du projet ChatGPT de suivi](CHATGPT-INSTRUCTIONS.md).
