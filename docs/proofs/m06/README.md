# Preuves M06

| Preuve versionnée | Contenu |
| --- | --- |
| [Profils Chromium](profils-chromium.json) | Fenêtres par état, rAF, temps CPU, tâches longues, rendu, mises à jour SVG et commits React. Deux passes, trois répétitions par version. |
| [Fréquences simulées](frequences-simulees.json) | 60 et 120 Hz, changement de cadence et intervalles retardés, avec mesures de la forme et du changement de couleur. |
| [Échéances Web](echeances-web.json) | Séances réelles 18 s et 31:05, surcharge synthétique, masquage simulé et soumissions au lecteur Web Audio. |
| [Mémoire et toucher](memoire-et-toucher.json) | Tas JS après GC, nœuds, écouteurs, libérations de ressources et latence par commande. |
| [Android](android.json) | AVD Windows et Xiaomi 17, cadence WebView, entrées ADB, restauration, isolation et chronologie Kotlin synthétique. |
| [Build et PWA](build-et-pwa.json) | Inventaires et contrôles HTTP, ventilation Rolldown, installation, transition réelle entre versions, Chromium hors ligne et port WebKit. |
| [Tests JVM](tests-jvm.json) | Totaux extraits des rapports Gradle XML. |
| [Comparaison](comparaison.json) | 68 paires comparées, écarts de pixels, positions et palettes. |

Les captures font 390 px de large par panneau. Chaque paire présente la référence M05 à gauche et M06 à droite.

| Configuration et navigation | Entraînement |
| --- | --- |
| [Configuration claire](captures/390-configuration-claire.png) | [Préparation](captures/390-preparation.png) |
| [Configuration sombre](captures/390-configuration-sombre.png) | [Effort 5/8](captures/390-effort-5-sur-8.png) |
| [Programmes](captures/390-programmes.png) | [Repos](captures/390-repos.png) |
| [Paramètres](captures/390-parametres.png) | [Pause](captures/390-pause.png) |
| [Duration Picker](captures/390-duration-picker.png) | [Dernière série](captures/390-derniere-serie.png) |
| | [Fin](captures/390-fin.png) |

## Traces locales

- `.reports/m06/baseline/` et `.reports/m06/candidate/` contiennent les builds Vite. `.reports/m06/baseline.apk` et `.reports/m06/candidate.apk` contiennent les APK debug de recette.
- `.reports/m06/before/` et `.reports/m06/after/` contiennent les chronologies `*.raw.json`, les traces CDP `trace-*.json`, les tas Chromium `jsheap-*.heapsnapshot` et la matrice `visual/` aux six largeurs.
- `.reports/m06/avd-baseline/`, `.reports/m06/avd-candidate/`, `.reports/m06/xiaomi-before/` et `.reports/m06/xiaomi-after/` contiennent les captures natives et les synthèses d’entrée par version. Les journaux filtrés `*-intervalm03.log` restent locaux.
- `.reports/m06/pwa/`, `.reports/m06/public.json` et `.reports/m06/candidate-http.json` contiennent les contrôles d’installation, de précache, de version et d’en-têtes. Les journaux de build, Gradle et Playwright se trouvent sous `.reports/m06/`.

## Rejouer

Construire séparément `ef0449ead609d3649c84b25b20a5d52e2c672ac0` et `7a1dccdc5821df99b6393cd92f69215a851802ef` avec Node 24.24.0 et npm 11.21.3. Copier les deux répertoires `dist` dans les emplacements ci-dessus. Lancer Wrangler en local pour chacun. Les scripts sont des outils de recette et utilisent le navigateur Playwright verrouillé par le dépôt.

```bash
npm run cf:preview -- --config wrangler.jsonc --port 8788 --assets .reports/m06/baseline --log-level error
npm run cf:preview -- --config wrangler.jsonc --port 8789 --assets .reports/m06/candidate --log-level error
```

Lancer les serveurs et les mesures dans des terminaux distincts. Rejouer les mêmes commandes sur chaque origine en adaptant les arguments et le répertoire de résultats. L’argument `short` effectue trois séances, `long` une séance au temps réel, `load` et `stall` des surcharges distinctes, `hidden` un changement de visibilité simulé.

```bash
xvfb-run -a node scripts/qualify-m06-profile.mjs http://127.0.0.1:8789 .reports/m06/after external
xvfb-run -a node scripts/qualify-m06-profile.mjs http://127.0.0.1:8789 .reports/m06/after instrumented
xvfb-run -a node scripts/qualify-m06-timing.mjs http://127.0.0.1:8789 .reports/m06/after long
xvfb-run -a node scripts/qualify-m06-cycles.mjs http://127.0.0.1:8789 .reports/m06/after/cycles.json
node scripts/qualify-m06-cadence.mjs http://127.0.0.1:8789 .reports/m06/after/cadence.json
node scripts/qualify-m06-visual.mjs http://127.0.0.1:8789 .reports/m06/after/visual
python3 scripts/compare-m06-visual.py .reports/m06/before/visual .reports/m06/after/visual .reports/m06/comparison
```

La comparaison d’images utilise Pillow 12.3.0. La recette APK utilise Node Windows avec `adb` dans le `PATH`, après un `adb install -r` sur la cible choisie. Elle attend un seul appareil physique avec `device` ou un seul AVD avec `emulator`. Sur le téléphone, déverrouiller le premier plan avant de lancer le script et partir d’un JHL en français, hors séance. Le script restaure la configuration sauvegardée et vérifie les autres valeurs lues. L’instrumentation Android et Web reste extérieure au build.

```powershell
node scripts/qualify-m06-android.mjs device .reports/m06/xiaomi-after
```

Avec le build M06 dans `dist/`, la recette compare le vrai build M05 au vrai build M06 sur une origine de test indépendante.

```bash
JHL_TEST_PREVIOUS_BUILD=.reports/m06/baseline JHL_PWA_PROOFS=.reports/m06/pwa npm run test:e2e -- e2e/pwa-update.e2e.mjs
```
