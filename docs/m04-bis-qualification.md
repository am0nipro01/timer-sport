# Qualification M04-BIS · JHL

Référence de départ `97903b91d8979ecdd76eec04261b1885cd2bb81d`. La recette couvre l’interface Web et l’APK debug sur l’AVD. L’approbation du rendu appartient au porteur. [Mission archivée](../missions/M04-BIS.md) · [Direction artistique](design-direction.md) · [Inventaire et provenance](m04-bis-component-inventory.md)

## Contrôles techniques

| Contrôle | Résultat et conditions |
| --- | --- |
| `npm ci`, `typecheck`, `lint`, `test`, `build`, `android:sync` | Réussis sous Ubuntu WSL2, Node 24.24.0, npm 11.21.3. Les 86 tests Node sont préservés. |
| `npm run test:e2e` | 21 parcours sous Playwright 1.65.2 et Chromium 159.0.8154.6, dont les 17 parcours M04 adaptés et quatre nouveaux. Largeurs 320, 360, 390, 430, 768 et 1440 px. |
| `./gradlew :app:testDebugUnitTest` et `./gradlew :app:assembleDebug` | 49 tests JVM réussis et APK debug installé. Gradle 9.9.4, Temurin 21.0.13.1+2, SDK 37.0 et Build Tools 36.0.0 sous WSL2. |
| `./gradlew :app:testM02UnitTest --tests '*PrototypeTimelineTest'` | 10 tests historiques réussis. |
| Contrat et signaux | Les 19 fixtures communes et les sept WAV sont conservés. Le SHA-256 du fichier de fixtures est `fbba7d14bcf8d9739d0226d6a51ebc41514e237228faf9fe4855ba3b3813f911`. |
| CI distante | Les jobs Web et Android du workflow existant qualifient le HEAD d’intégration. [Exécutions sur main](https://github.com/am0nipro01/timer-sport/actions/workflows/ci.yml?query=branch%3Amain) |

Les parcours préservent les règles de préparation, le total de 31:05, le plafond de 24 h, le saut en pause, l’arrêt confirmé lié à la séance, l’absence de repos final, les 13 lectures Web du parcours court hors réseau après départ, la persistance et la résilience aux erreurs audio et IndexedDB. Les nouveaux contrôles testent la navigation Retour, l’exclusivité des réglages dans Paramètres, les niveaux et les couleurs, la pause, la visibilité, le mouvement réduit et le Duration Picker au toucher. Le dialogue piège le focus et le rend au déclencheur. Les cibles mesurées font au moins 44 px. [Parcours](../e2e/) · [Arbre d’accessibilité Chromium](proofs/m04-bis/accessibilite-chromium.yml)

## Recette Android

APK debug exécuté sur `jhl_m04_api36`, Android 16, API 36 Google APIs x86_64, WHPX sous Windows, émulateur 37.2.12.0, ADB Windows 37.0.1, 1080 × 2400 pixels, densité 420 et WebView 133.0.6943.137. Le script de parcours CDP utilise Node Windows 24.19.0. [Synthèse mesurée](proofs/m04-bis/android.json) · [Recette reproductible](../scripts/qualify-android-m04-bis.mjs)

- Configuration, Programmes, Paramètres, Entraînement, français, anglais, espagnol, clair et sombre observés. Retour Android depuis Paramètres contrôlé. L’activité transmet Retour à l’historique de la WebView quand il existe hors séance. Android réserve ses barres système au-dessus et au-dessous de la WebView 133. Les essais de retrait de ces barres ont déclenché l’aide système plein écran devant la demande de notification au premier départ. La séance occupe toute la surface WebView et les barres système restent visibles sur cet AVD. [Zones sûres Android dans Capacitor](https://capacitorjs.com/docs/apis/system-bars#android-note)
- Le sélecteur SmoothUI répond à un glissement horizontal injecté par ADB. Un mouvement vertical conserve la valeur. Toucher le segment ouvre le clavier numérique natif, la saisie de `07` modifie le segment et Retour ferme le clavier en laissant le dialogue ouvert. [Clavier numérique](proofs/m04-bis/screenshots/android-clavier-duree.png)
- Préparation 5 s, effort, repos, pause, reprise, saut, confirmation ou annulation d’arrêt et fin naturelle observés. Au retour de l’écran d’accueil Android, la même séance et la vague se réaffichent. Aucune instanciation Web Audio et aucun chargement du module du minuteur Web ou des WAV dans la WebView.
- La demande de permission est apparue au premier départ sur les données de recette fraîches. La notification affiche les chaînes espagnoles de phase et d’action. Les essais Bluetooth, l’énergie sur batterie et les appareils physiques relèvent des jalons dédiés.
- TalkBack a été chargé sur l’AVD et Paramètres a été ouvert pendant cet essai. Les annonces vocales n’ont pas fait l’objet d’un parcours d’écoute complet. Le dialogue de durée et les noms de ses trois segments ont été contrôlés dans l’arbre Chromium. [Arbre d’accessibilité Chromium](proofs/m04-bis/accessibilite-chromium.yml)

## Comparaison visuelle

Les captures JHL à 390 × 768 px sont comparées aux deux zones utiles recadrées à 290 × 572 et 292 × 572 px. Le visuel joint et les comparaisons successives restent dans `.reports/m04-bis/reference/`. Pour l’effort, les deux images affichent `5/8`, `00:07` et `01:37`. La capture JHL utilise huit séries de 20 s et 10 s de repos, avec les échéances du vrai moteur sous l’horloge Playwright. [Configuration comparative JHL](proofs/m04-bis/screenshots/web-configuration-comparaison.png) · [Effort comparatif JHL](proofs/m04-bis/screenshots/vague-625.png)

| Sujet | Évaluation |
| --- | --- |
| Configuration | Les blocs blancs, les chiffres centrés et le démarrage bas se rapprochent de la référence. Les trois onglets, les libellés de phase et l’absence de sélecteur de repos final sont propres à JHL. Le total de 03:55 inclut les cinq secondes de préparation. |
| Chronomètre | La comparaison initiale montrait des chiffres trop étroits. Le réglage est passé de 24,7 à 28 % de la largeur avec un plafond pour les grandes fenêtres. Les pixels blancs de `00:07` occupent 69,7 % de la largeur sur la capture JHL et 72,6 % dans la référence. Inter 700 et les chiffres tabulaires conservent une lecture stable. Les contours ont été retirés à la demande du porteur. |
| Entraînement | Les deux verts sont identiques aux aplats relevés. À 5/8, la vague échantillonnée occupe 62,5 % de la hauteur. La ligne de la capture d’origine remplit visuellement environ les trois quarts. La progression validée détermine sa position dans JHL. Le bouton Pause est plus large et les temps secondaires sont placés près des commandes. |
| Contraste | Les paires de texte contrôlées dans les thèmes clair et sombre atteignent toutes 4,5:1. Le blanc sur les parties supérieures préparation, effort et repos atteint respectivement 7,04:1, 3,70:1 et 5,72:1. Sur les parties inférieures, il descend à 2,99:1, 2,29:1 et 2,24:1. Le retrait des contours conserve les aplats et laisse cette limite de lisibilité, y compris au seuil WCAG AA des grands caractères. [Contraste minimal WCAG](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) |

## Mesures et corrections

La preuve vidéo dure 27,36 s à 25 images par seconde. Elle montre l’effort, le repos, le changement de couleur, la montée vers la série suivante, la pause, la reprise et la fin. Le fichier `.reports/m04-bis/video/jhl-m04-bis-vague.webm` reste local. Un relevé de 120 intervalles `requestAnimationFrame` sur Chromium à 390 × 768 px donne une médiane de 16,7 ms, un p95 de 16,8 ms et un maximum de 16,8 ms. Il s’agit d’un échantillon de cadence logicielle, sans référence M04 comparable ni mesure d’énergie. La formule équivaut à 0,065 par image à 60 Hz et conserve la même progression par seconde à 120 Hz. Appareil physique à 120 Hz non mesuré. [Cadence observée](proofs/m04-bis/fluidite.json) · [Chronologie de la vidéo](proofs/m04-bis/video-chronologie.json)

La première recette du geste horizontal s’arrêtait au premier incrément. La prise du pointeur par l’enveloppe libérait la prise implicite du champ, et l’événement remontait au parent. Le filtrage de `lostpointercapture` sur le parent corrige le défaut, avec essais tactiles Chromium et ADB. Sous Android, Retour quittait l’activité depuis Paramètres avant raccordement à l’historique WebView. La recette vérifie désormais cette navigation et le retour depuis l’IME. [Sélecteur](../src/components/smoothui/duration-picker/index.tsx) · [Activité](../android/app/src/main/kotlin/org/example/intervaltimer/dev/MainActivity.kt)

## Preuves

| Sujet | Captures de l’application |
| --- | --- |
| Configuration | [Clair](proofs/m04-bis/screenshots/web-configuration-clair.png) · [Sombre](proofs/m04-bis/screenshots/web-configuration-sombre.png) · [Durées](proofs/m04-bis/screenshots/web-selecteur-duree.png) |
| Entraînement | [Préparation](proofs/m04-bis/screenshots/web-preparation.png) · [Effort 5/8](proofs/m04-bis/screenshots/vague-625.png) · [Repos](proofs/m04-bis/screenshots/web-repos.png) · [Pause](proofs/m04-bis/screenshots/web-pause.png) · [Arrêt](proofs/m04-bis/screenshots/web-confirmation-arret.png) · [Fin](proofs/m04-bis/screenshots/web-fin.png) · [320 px](proofs/m04-bis/screenshots/web-entrainement-320.png) |
| Niveaux | [12,5 %](proofs/m04-bis/screenshots/vague-125.png) · [25 %](proofs/m04-bis/screenshots/vague-250.png) · [50 %](proofs/m04-bis/screenshots/vague-500.png) · [62,5 %](proofs/m04-bis/screenshots/vague-625.png) · [87,5 %](proofs/m04-bis/screenshots/vague-875.png) · [100 %](proofs/m04-bis/screenshots/vague-1000.png) |
| Programmes et Paramètres | [Programmes](proofs/m04-bis/screenshots/web-programmes.png) · [Paramètres](proofs/m04-bis/screenshots/web-parametres.png) · [Langues](proofs/m04-bis/screenshots/web-langues.png) |
| Émulateur | [Configuration](proofs/m04-bis/screenshots/android-configuration.png) · [Programmes](proofs/m04-bis/screenshots/android-programmes.png) · [Paramètres](proofs/m04-bis/screenshots/android-parametres.png) · [Effort](proofs/m04-bis/screenshots/android-effort.png) · [Repos](proofs/m04-bis/screenshots/android-repos.png) · [Fin](proofs/m04-bis/screenshots/android-fin.png) |

Les tests et la recette émulateur qualifient les fonctionnalités de M04-BIS. Le contraste reste une réserve graphique. L’approbation visuelle du porteur conditionne M05.
