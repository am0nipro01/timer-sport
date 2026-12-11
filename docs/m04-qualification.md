# Qualification M04 · JHL

Référence de départ `2a0c32fb6f360e9ea071ff841d8aac54e6a8de28`, avec 83 tests Web, 57 tests Kotlin et 19 scénarios partagés. M04 qualifie l’application JHL en Chromium et sur un émulateur Windows Android 36. Les recettes M05 à M07 sont décrites en fin de document. [Mission archivée](../missions/M04.md) · [Direction artistique](design-direction.md)

## Contrôles automatisés

| Contrôle | Résultat |
| --- | --- |
| `npm ci`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` et `npm run android:sync` | Réussis. 86 tests Node, dont les 83 de référence et 3 nouveaux tests JHL. |
| `npm run test:e2e` | 17 parcours Chromium réussis. Configuration, contrôles et échéances, programmes, rechargement, langues, thèmes, accessibilité, erreur IndexedDB, refus, délai et annulation audio. |
| `./gradlew :app:testDebugUnitTest` et `./gradlew :app:assembleDebug` | 49 tests JVM réussis, dont 47 de référence. Création de l’APK debug. |
| `./gradlew :app:testM02UnitTest --tests '*PrototypeTimelineTest'` | 10 tests historiques réussis. 59 tests Kotlin distincts en comptant la variante M02. |
| Contrat M01 et sons | 19/19 scénarios sur chaque moteur, mêmes attentes. Les sept WAV sont conservés. Le SHA-256 de la fixture est `fbba7d14bcf8d9739d0226d6a51ebc41514e237228faf9fe4855ba3b3813f911`. |
| APK | `org.example.intervaltimer.dev`, min. API 26, cible API 37. Le label Android est **JHL**. Les permissions déclarées sont celles de M03. |

Environnement de build Ubuntu WSL2 x86-64, Node 24.24.0, npm 11.21.3, Capacitor 9.1.1, Gradle 9.9.4, AGP 9.4.1, Temurin 21.0.13.1+2, plateforme Android 37.0 et Build Tools 36.0.0. Parcours Web sous Playwright 1.65.2 et Chromium 159.0.8154.6. [Synthèse des contrôles](proofs/m04/automated.json) · [Banc Web](../e2e/) · [Recette Android reproductible](../scripts/qualify-android-m04.mjs) · [CI Web et Android](https://github.com/am0nipro01/timer-sport/actions/workflows/ci.yml?query=branch%3Amain)

## Recette Web

| Axe | Preuve |
| --- | --- |
| Configuration | Total `31:05` pour 8 × 3 min et 7 × 1 min avec préparation. Segments clavier, effort nul refusé, repos nul accepté, bornes 1 et 99, plafond accepté exactement à `24:00:00` et erreur au-delà. Défilement à la molette sans modification des segments. |
| Entraînement | Préparation de `00:05`, effort, repos, pause figée, reprise et saut en pause vers le dernier effort. Après le saut, `00:09` de temps actif et `00:04` restants dans le scénario de 16 s. Annulation de l’arrêt avec la séance qui continue, confirmation et nouveau départ. |
| Accessibilité | 320, 360, 390, 430, 768 et 1440 px. Contrôles visibles, cibles d’au moins 44 px, chronomètre long lisible, aucun débordement horizontal constaté. Focus piégé dans le dialogue d’arrêt et rendu au bouton d’origine après Échap. Les 20 paires de couleurs vérifiées en clair/sombre atteignent au moins 5,7:1. |
| Données et langues | Le nom saisi reste identique après changement de langue. Création, modification, renommage, chargement, suppression avec confirmation. Données invalides isolées, dernière configuration valide après saisie incomplète et rechargement. Conflit de révision rejeté entre deux onglets. Français initial sur un navigateur configuré en anglais. Choix de langue et de thème restaurés. |
| Audio | 13 démarrages de sources dans le parcours nominal à deux séries, préparé en ligne puis poursuivi avec le réseau coupé, y compris après pause. Refus et attente bloquée traités avec état visible et nouvelle tentative. Annulation d’une requête de son testée. |

Les états d’entraînement sont capturés sur le build exécuté avec une horloge Playwright contrôlée. Les chiffres ci-dessus décrivent des vérifications logicielles. La latence acoustique reste non mesurée. [Captures exécutées](proofs/m04/screenshots/) · [Scénarios Web](../e2e/)

## Recette Android sur émulateur

L’AVD dédié utilise **Android 16, API 36 Google APIs x86_64**, 1080 × 2400 pixels, densité 420 et WebView 133.0.6943.137. Le lancement s’effectue depuis le SDK Windows existant avec l’émulateur 37.2.12.0 et l’accélération **WHPX**, sans téléchargement d’image supplémentaire. L’inventaire WSL a trouvé les images 30 et 35, un accès KVM absent pour l’utilisateur courant et une dépendance PulseAudio manquante. ADB Windows 37.0.1 a installé et piloté l’APK de recette. [Synthèse Android](proofs/m04/android.json)

| Axe | Observation |
| --- | --- |
| Identité et interface | L’icône du lanceur indique JHL. Les trois écrans et les deux thèmes s’affichent. Les durées segmentées et le total 31:05 sont visibles sur l’APK. Le clavier numérique est déclenché en touchant un segment. |
| Permission | Sur une installation de recette fraîche, le premier démarrage affiche la demande native. Le refus autorise toujours la pause et l’arrêt. Le départ suivant ne redemande pas la permission. Une seconde installation logique permet de choisir Autoriser et de vérifier le volet. |
| Notification | Les actions **Pausa** en ES et **Resume** en EN ont commandé la même séance Kotlin. La notification française de préparation a été vérifiée. Le dialogue de permission reprend la langue du système. |
| Autorité et reconnexion | Sur le plan natif de 145 s, le premier segment vaut 5 000 ms. La recréation forcée de la WebView conserve l’autorité, la séance, la révision et les millisecondes restantes en pause. Le restant observé avant et après est de 58 144 ms. L’instrumentation trouve zéro contexte Web Audio et zéro chargement du module du planificateur Web ou de WAV par la WebView. |
| Commandes et signaux | Pause, reprise, saut en pause, saut indisponible au dernier effort, annulation et confirmation d’arrêt sont observés. La séance de 6 s suit les phases préparation, effort puis fin. SoundPool accepte trois bips de préparation, le signal d’effort et le signal final. |
| Persistance | Le force-stop d’une séance en pause conduit à un nouvel état inactif. Après réouverture, `02:25`, thème sombre, English et le programme renommé reviennent. L’édition et la suppression sont ensuite réalisées dans le même APK. |

Relancer la recette avec Windows ADB, l’APK debug installé sur l’AVD dédié `jhl_m04_api36`, puis le script ci-dessous. Le script réinitialise uniquement les données de JHL dans cet AVD de recette. Les captures non destinées au dépôt sont écrites dans `.reports/m04/`.

```powershell
$env:JHL_ADB = "$env:USERPROFILE\Android\Sdk\platform-tools\adb.exe"
& $env:JHL_ADB -s emulator-5584 install -r android/app/build/outputs/apk/debug/app-debug.apk
node scripts/qualify-android-m04.mjs emulator-5584
```

## Captures

| Parcours | Vues |
| --- | --- |
| Configuration | [Clair](proofs/m04/screenshots/web-configuration-clair.png) · [Sombre](proofs/m04/screenshots/web-configuration-sombre.png) · [Saisie des durées](proofs/m04/screenshots/web-selecteur-duree.png) · [Bureau](proofs/m04/screenshots/web-configuration-bureau.png) |
| Entraînement | [Préparation](proofs/m04/screenshots/web-preparation.png) · [Effort](proofs/m04/screenshots/web-effort.png) · [Repos](proofs/m04/screenshots/web-repos.png) · [Pause](proofs/m04/screenshots/web-pause.png) · [Arrêt](proofs/m04/screenshots/web-confirmation-arret.png) · [Fin](proofs/m04/screenshots/web-fin.png) · [Sombre](proofs/m04/screenshots/web-entrainement-sombre.png) |
| Programmes | [Liste](proofs/m04/screenshots/web-programmes.png) · [État vide](proofs/m04/screenshots/web-programmes-vides.png) · [Sombre](proofs/m04/screenshots/web-programmes-sombre.png) |
| Langues | [Français](proofs/m04/screenshots/web-configuration-clair.png) · [English](proofs/m04/screenshots/web-configuration-en.png) · [Español](proofs/m04/screenshots/web-configuration-es.png) · [Sélecteur](proofs/m04/screenshots/web-langues.png) |
| Android | [Nom et icône](proofs/m04/screenshots/android-icone.png) · [Clavier numérique](proofs/m04/screenshots/android-clavier-duree.png) · [Permission](proofs/m04/screenshots/android-permission.png) · [Notification ES](proofs/m04/screenshots/android-notification-es.png) · [Notification EN](proofs/m04/screenshots/android-notification-en.png) · [Programmes](proofs/m04/screenshots/android-programmes.png) |
| Identité | [Logo et tailles d’icône](proofs/m04/screenshots/identite.png) · [Comparaison des polices](proofs/m04/screenshots/typographie.png) |

## Conception et persistance

Les variantes de shadcn/ui, les sources et leurs licences sont détaillées dans la direction artistique. Les 5 s sont ajoutées par l’adaptateur applicatif au moment de construire le plan et de demander le démarrage. React interpole le texte affiché à partir du snapshot reçu et de sa propre horloge locale de réception. Les changements de phase, les échéances et les signaux sont traités dans les autorités déjà établies. [Configuration JHL](../src/jhl/configuration.ts) · [Affichage de séance](../src/jhl/ui/workout-screen.tsx)

Le dictionnaire de l’interface contient 85 clés par langue. Les ressources Android disposent également des mêmes clés de notification et de message dans les trois langues. IndexedDB version 1 dispose de deux magasins, `settings` et `programs`. Les données sont validées à l’ouverture. Chaque réglage est écrit séparément avec un instant d’intention monotone dans la fenêtre. La comparaison et l’écriture ont lieu dans la même transaction. Une mise à jour ou une suppression de programme compare sa révision observée dans la transaction avant d’écrire. Les erreurs sont signalées dans l’interface et le minuteur fonctionne en mémoire. Sur Android, la préférence linguistique minimale est également enregistrée dans les préférences natives, lues par le service. [Stockage](../src/jhl/local-storage.ts) · [Préférences Android](../android/app/src/main/kotlin/org/example/intervaltimer/dev/runtime/JhlPreferences.kt)

Sur Web, le geste lance immédiatement le déverrouillage audio. Le chargement puis la reprise ont une attente bornée à 3 s au premier plan. Si le navigateur refuse ou si l’attente expire, la commande attend une nouvelle interaction et aucun départ silencieux n’est validé. L’annulation abandonne les lectures réseau en attente, libère le contexte et invalide l’ancienne initialisation. [Adaptateur Web](../src/app-timer/web-client.ts)

## Corrections observées et limites

- À 320 px sous mouvement réduit, une durée CSS globale de transition introduisait une transition de taille à la bascule vers le format long. La première mesure débordait de 1,3 px. La suppression des transitions CSS dans ce mode laisse la durée directement lisible. Vérification sur les six largeurs. Rétablir la règle globale reproduit le cas observé. [Recette responsive](../e2e/interface.e2e.mjs) · [Capture 320 px](proofs/m04/screenshots/web-entrainement-320.png)
- Sur WebView 133 en thème sombre, la première intégration a montré des icônes Android claires sur les marges système claires. L’activité applique désormais ensemble le fond et l’apparence de ces icônes. Le contrôle final montre des icônes claires sur fond sombre. Le rendu d’origine revient si l’activité ne reçoit plus le thème JHL. [Activité](../android/app/src/main/kotlin/org/example/intervaltimer/dev/MainActivity.kt) · [Capture sombre Android](proofs/m04/screenshots/android-entrenamiento-es.png)
- L’horloge active du volet empêchait UIAutomator d’atteindre son état de repos pendant la lecture du premier essai. La recette vérifie alors la notification publiée et touche son action compacte sur la géométrie connue de cet AVD. La reprise en pause passe par la hiérarchie native. [Notification ES](proofs/m04/screenshots/android-notification-es.png) · [Notification EN](proofs/m04/screenshots/android-notification-en.png)
- En CI, la première exécution Web a rechargé alors que l’aperçu du dialogue d’édition affichait déjà les nouveaux paramètres. Le test attend désormais que la transaction se termine, puis contrôle la ligne du programme avant rechargement. Dix répétitions locales du parcours corrigé ont réussi. L’attente précédente pouvait prendre l’aperçu pour la ligne enregistrée. [Scénario corrigé](../e2e/programs.e2e.mjs) · [Première exécution](https://github.com/am0nipro01/timer-sport/actions/runs/48863117682/job/150259105103)
- Lors du premier passage distant Android, Maven Central a renvoyé HTTP 429 au téléchargement des dépendances Gradle. La compilation et les tests JVM avaient réussi avec le SDK local. La relance du job a réussi avec les mêmes dépendances. [Première exécution](https://github.com/am0nipro01/timer-sport/actions/runs/48863117682/job/150259105724) · [Relance Android](https://github.com/am0nipro01/timer-sport/actions/runs/48863117682/job/150260166715)
- M05 couvre le Service Worker, l’installation, le cache initial et le Wake Lock Web. M06 couvre la vague, les animations avancées et leur coût graphique. M07 couvre le Xiaomi physique ou son remplaçant, les essais sur batterie, le maintien d’écran hors USB, le verrouillage prolongé, Bluetooth, audio/musique, latence acoustique et signature de livraison. [Jalons](roadmap.md)
