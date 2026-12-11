# Qualification M01 — 11 décembre 2026

Verdict **PASS M01** sur `main`. Référence M00 `f16eedf8f58e97176b0b31582753ea5a6103918b`. La mission M01 tranche les bornes, le saut et les phases courtes que la spécification initiale laissait ouverts. [Mission](../missions/M01.md) · [Contrat v1](m01-contrat-temporel.md)

## Environnement et contrôles

Ubuntu WSL2 x86-64, noyau 6.18.33.2, Node 24.24.0, npm 11.21.3 et Vite 8.4.2. Android debug avec Temurin 21.0.13.1+2, Gradle 9.9.4, AGP 9.4.1, Capacitor 9.1.1, SDK 37.0 et Build Tools 36.0.0.

| Commande ou contrôle | Résultat observé |
|---|---|
| `npm ci` | 218 paquets ajoutés, 0 vulnérabilité signalée par npm. Lockfile au SHA-256 M00 `41522f1f22bf3ed934f0f9dce6da32700e749e40b2225db76a91c7062366ffb7`. |
| `npm run typecheck` et `npm run lint` | Codes 0, aucune erreur ni alerte ESLint. |
| `npm test` | 58/58. Le test de démarrage M00, les 19 scénarios JSON et les 38 tests directs M01 passent. |
| `npm run build` | 472 modules, 7 fichiers dans `dist/`. Les 7 fichiers sont identiques octet pour octet au build du commit M00 extrait via `git archive`, installé avec `npm ci` et reconstruit dans le même environnement. |
| Chromium headless 159.0.8154.6 sur l'aperçu Vite | 2/2 avec animation normale et réduite. Titre, carte et styles rendus, opacité 1, 0 exception JavaScript et 0 ressource d'une autre origine observée. |
| `npm run android:sync` | Code 0, assets Web copiés dans les ressources Capacitor. |
| `(cd android && ./gradlew :app:assembleDebug --console=plain --no-daemon --warning-mode all --rerun-tasks)` | Code 0, compilation Kotlin réussie et 52 tâches exécutées. Les alertes M00 sur `Configuration.setVisible(boolean)` et les conversions Java Capacitor réapparaissent. |
| `aapt dump badging`, `apksigner verify --verbose` et lecture ZIP | APK debug `android/app/build/outputs/apk/debug/app-debug.apk` signé v2, `org.example.intervaltimer.dev`, API minimale 26, cible 37. Les 7 fichiers de `dist/` sont présents et identiques. |

APK mesuré à 4 701 733 octets. SHA-256 `060fc27644607d9a9c8e92974f213cc99ac5019bcf00b645e992fbf9e76c497a`, égal à celui de l'APK construit dans l'archive M00. [Qualification M00](m00-qualification.md)

## Scénarios obligatoires

**57/57 tests de qualification métier** et **1/1 test de socle**. Le banc JSON compare intégralement les 128 opérations et les 88 signaux attendus des 19 scénarios. Les tests directs couvrent les entrées hors JSON, l'horloge, l'isolation et les invariants. [Fixtures v1](../test/fixtures/temporal-v1.json) · [Banc de lecture](../test/timer-fixtures.test.mjs) · [Tests directs](../test/timer.test.mjs)

| Axe M01 | Cas vérifiés |
|---|---|
| Domaine | Une et plusieurs séries, 8 × 180 s + 7 × 60 s + 5 s = 31:05, zéros séparés et combinés, 1/2/3 s, heures, 99 séries, 24 h incluses, dépassement et 25 configurations invalides. Le dernier élément des plans est un effort, quel que soit le repos saisi. |
| Précision | Frontières exactes, callbacks tardifs et traversées multiples, pauses répétées, pause et saut aux échéances, commande tardive, changement de l'horloge système, 4 h et maximums virtuels. |
| Commandes | Sauts depuis préparation, effort et repos actifs ou en pause, rejet en dernier effort, en terminal et en `idle`, duplicatas, ancien identifiant, arrêt confirmé, reprise après pause, nouveau démarrage après fin ou arrêt, publications et révisions. |
| Signaux | Nombre, ordre, type final, absence en phase nulle, collisions 1/2/3 s, fenêtre inclusive à 250 ms et expiration à 251 ms, silence en pause ou à l'arrêt, reprise et rattrapage sans rafale, déduplication. |
| Invariants | 256 configurations, graine `0x4d3031` et 25 344 opérations après démarrage. Totaux et progression exacts, temps non négatifs, saut vers la série attendue, immobilité des états terminaux, signaux uniques et sorties isolées de l'état interne. |

## Mesures

| Mesure | Conditions | Résultat |
|---|---|---|
| Écart entre les échéances théoriques et les dates de transition du modèle | Horloge injectée. Séances de 4 h 00 min 07 s et 24 h avec 99 séries. Retards injectés de 0 à 425 ms. | N = 8 + 198 = 206, p95 = 0 ms, max = 0 ms. Zéro dérive cumulative constatée. |
| Signaux sémantiques nominaux | Six parcours JSON avec appels sur les repères, dont les phases courtes. | 53/53 attendus dans l'ordre, 0 manquant, 0 doublon. Le banc compare également les omissions voulues et rejets dans les autres cas. |
| Retard du callback dans le runtime Web | Un cycle Vite de 4 s sur Chromium headless WSL2. `setTimeout` est recalculé depuis chaque échéance et l'horloge Web est lue juste avant `refresh()`. | Quatre observations en ms `[0, 1, 0, 2]`, p95 et max de 2 ms sur cet essai. Les cinq signaux sémantiques et les quatre transitions arrivent dans l'ordre. |
| Latence audible et précision Android physique | Mesures instrumentées sur téléphone à établir lors des jalons dédiés. | Non mesurées. Veille, Bluetooth, focus et consommation restent à qualifier. |

Les résultats Chromium décrivent un seul cycle. La suspension de page, Safari/iPhone, l'audio et l'exécution sur téléphone restent à qualifier. Les budgets p95 ≤ 100 ms et max ≤ 250 ms du roadmap restent provisoires au premier plan.

## Écarts et corrections

- **Saut à la frontière.** La graine `0x4d3031` a révélé une commande portant un indice futur qui coïncidait avec la phase atteinte pendant le même traitement. La première exécution a reproduit la double transition à la configuration 68, opération 6634. Le rejet du saut dans l'opération qui franchit une échéance vers une autre phase est vérifié sur la même graine et par la fixture `skip-cannot-anticipate-a-deadline`. Une nouvelle commande après observation de la phase reste recevable. Zéro double transition involontaire après correction. Le retour à la garde par indice seul réintroduit le contre-exemple.
- **Lint du banc JSON.** Le premier contrôle a signalé `URL` sans déclaration dans la configuration ESLint des tests. L'import depuis `node:url` permet au contrôle de passer avec la configuration existante.

## CI et traçabilité Git

L'installation et les contrôles Web sont définis par le [workflow Web CI](../.github/workflows/ci.yml) pour `push` et `pull_request` sur `main`. Il vérifie Node et npm, puis lance `npm ci`, typecheck, lint, tests et build avec la permission `contents: read`. Les deux actions officielles sont verrouillées à leur SHA de publication. [Checkout v7.0.1](https://github.com/actions/checkout/releases/tag/v7.0.1) · [Setup Node v7.2.0](https://github.com/actions/setup-node/releases/tag/v7.2.0)

Le push de `984669e0c537335a0d7bb58b25af0be6ba56acfa` sur `main` a déclenché Web CI le 11 décembre 2026 à 03 h 26 (Europe/Paris). GitHub rapporte `completed/success` pour le run 48698176848 et le job `web`. Les étapes de vérification des versions, d'installation, de typecheck, de lint, de tests et de build ont toutes réussi. Le HEAD publié a été contrôlé par `git ls-remote`. [Commit du moteur](https://github.com/am0nipro01/timer-sport/commit/984669e0c537335a0d7bb58b25af0be6ba56acfa) · [Résultat GitHub Actions](https://github.com/am0nipro01/timer-sport/actions/runs/48698176848)
