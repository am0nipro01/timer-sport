# Qualification M02 — Audio et prototype Android

**PARTIAL — 11 décembre 2026.** Les essais montrent la faisabilité du prototype dans Chromium et sur le Xiaomi 17. Les séances longues ont été arrêtées à la demande du porteur. La recette Bluetooth a été reportée. La consommation sur batterie, les commandes depuis la notification et la robustesse audio restent à qualifier.

Référence M01 `ed7dcb2a17e11b82c94131766abe0e21fcbddf03`. Implémentation M02 `2fa593b697aad8801a903360528c943380172bf8`. La recette reprend le contrat temporel v1 et conserve la fenêtre de fraîcheur de **250 ms, borne incluse**. Les deux diagnostics sont réservés à M02. [Mission](../missions/M02.md) · [Contrat M01](m01-contrat-temporel.md) · [Protocole reproductible](m02-recette.md)

## Sons locaux

Les sept signaux sont des synthèses originales mono PCM 16 bits, 48 kHz, en conteneur WAV. Le script utilise la fondamentale et deux harmoniques pondérées à 0,19 et 0,07. L’enveloppe applique une attaque de 4 ms et un relâchement de 16 ms. Le pic par fichier est de 22 900 unités, soit −3,11 dBFS par rapport à 32 767. Le silence aux extrémités évite les discontinuités de coupe. Les fichiers sont distribués sous CC0 1.0 Universel. [Générateur](../scripts/generate-cues.py) · [Licence des sons](../public/sounds/LICENSE.txt) · [CC0](https://creativecommons.org/publicdomain/zero/1.0/)

| Signal | Motif et fondamentales | Durée | Fichier, octets |
|---|---|---:|---:|
| `prepCountdown` | Bip grave 446 Hz | 88 ms | 8 492 |
| `workStarted` | Deux notes montantes, de 550 à 830 Hz | 181 ms | 17 420 |
| `workCountdown` | Bip aigu bref à 1 050 Hz | 70 ms | 6 764 |
| `restStarted` | Deux notes descendantes, de 700 à 335 Hz | 200 ms | 19 244 |
| `restCountdown` | Deux notes brèves, de 490 à 740 Hz | 131 ms | 12 620 |
| `finalWorkCountdown` | Double accent à 1 160 + 520 Hz | 140 ms | 13 484 |
| `finished` | Trio ascendant à 523, 659 puis 784 + 1 047 Hz | 370 ms | 35 564 |

Le jeu représente 113 588 octets. La régénération avec Python 3.14.4 donne des fichiers identiques octet pour octet. Le build transmet les mêmes octets à Web Audio et à l’APK. Les WAV sont stockés sans compression dans l’APK et ouverts localement par descripteur de fichier. Remplacer un motif demande de régénérer son WAV et de mettre à jour la durée de possession du focus dans le prototype Kotlin. La signification et les délais du moteur résident dans le contrat M01. [WAV](../public/sounds) · [Correspondance Android](../android/app/src/debug/kotlin/org/example/intervaltimer/dev/diagnostic/PrototypeTimeline.kt)

## Intégration Web

Le préchargement local décode les sept WAV avant d’autoriser le démarrage. Un geste ouvre ou reprend l’`AudioContext`. Chaque signal valide reçoit un `AudioBufferSourceNode` à démarrage immédiat, connecté à la sortie du navigateur. La lecture vérifie `isSignalCurrent()` avec la dernière publication et l’horloge monotone, y compris juste avant `start()`. L’époque invalide les signaux en attente à la pause et à l’arrêt. L’identifiant assure la déduplication sur la séance. Un changement de phase ou une interruption coupe la source concernée. La pause, l’arrêt et la fin ferment le contexte. L’alarme de fin conserve sa source jusqu’à `onended` si la lecture aboutit. [Adaptateur Web Audio](../src/audio/web-audio.ts) · [Autoplay](https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Autoplay) · [AudioBufferSourceNode](https://developer.mozilla.org/en-US/docs/Web/API/AudioBufferSourceNode)

Le planificateur recalcule chaque délai depuis `nextWakeAtMs − performance.now()` et invalide chaque ancien callback. Il publie le snapshot avant la remise audio. Au retour visible, il relit immédiatement le moteur et remplace le callback précédent. La pause, la fin et l’arrêt retirent le réveil en attente et l’écouteur de visibilité. Le diagnostic utilise un point d’entrée Vite distinct de l’aperçu M00. [Planificateur](../src/timer/web-scheduler.ts) · [Diagnostic](../diagnostic-m02.html)

## Choix du prototype Android

- **Horloge et réveil.** Un seul service Kotlin traite les commandes et maintient les échéances sur `SystemClock.elapsedRealtime()`. La date du callback est mesurée séparément. `Handler.postDelayed` attend sur l’uptime. Sans CPU disponible, le traitement peut arriver tard même si l’horloge d’échéance avance. Le prototype compare `elapsedRealtime` et `uptimeMillis` et retient les dates du plan lors d’un rattrapage. [SystemClock](https://developer.android.com/reference/android/os/SystemClock)
- **Service.** Le chronomètre sportif lancé par l’utilisateur doit continuer hors écran avec des sons ponctuels. `specialUse` est le candidat Android 14+ avec la permission du type et une sous-catégorie déclarée. Le type `mediaPlayback` correspond à la lecture de média prolongée. `shortService` a une durée limitée et sort des types admis pour l’audio en arrière-plan sur Android 17. Le lancement par l’activité visible vise la capacité *while-in-use* exigée par l’audio sous SDK cible 37. Le contrôle par actions de notification cible uniquement la séance courante. Sur Android 13+, le refus masque le tiroir et ses actions, tandis que le gestionnaire de tâches reste le point système prévu. [Types FGS](https://developer.android.com/develop/background-work/services/fgs/service-types) · [Démarrage](https://developer.android.com/develop/background-work/services/fgs/restrictions-bg-start) · [Audio Android 17](https://developer.android.com/about/versions/17/changes/bg-audio) · [Permission de notification](https://developer.android.com/develop/ui/compose/notifications/notification-permission)
- **Écran et CPU.** `FLAG_KEEP_SCREEN_ON` est posé pendant une phase active et visible, puis retiré à la pause ou au départ de l’activité. Le verrou CPU partiel est une option expérimentale. Il est demandé avec une borne calculée à partir du restant et relâché à la pause, à l’arrêt, sur erreur ou après la courte fenêtre de fin. Le service reste disponible en pause pour permettre la reprise. La veille profonde et Doze doivent être observés séparément. [Maintien écran](https://developer.android.com/develop/background-work/background-tasks/awake/screen-on) · [Wake locks](https://developer.android.com/develop/background-work/background-tasks/awake/wakelock) · [Doze](https://developer.android.com/training/monitoring-device-state/doze-standby)
- **Lecteur natif.** `SoundPool` précharge en mémoire et permet l’arrêt immédiat d’un flux court. `MediaPlayer` exige une préparation et un cycle de vie par lecteur plus lourds pour ces clips. `AudioTrack` en mode statique permet de piloter le PCM et de relever des horodatages de rendu quand la plateforme les donne, avec une gestion supplémentaire du tampon et de la sortie. Le prototype utilise `USAGE_MEDIA`, le volume multimédia du téléphone et un seul flux à la fois. [SoundPool](https://developer.android.com/reference/android/media/SoundPool) · [MediaPlayer](https://developer.android.com/reference/android/media/MediaPlayer) · [AudioTrack](https://developer.android.com/reference/android/media/AudioTrack)
- **Focus et route.** `AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK` est demandé pour chaque signal. Un refus ou une perte rend le cue silencieux, sans rattrapage. La remise revérifie la même fenêtre après l’appel de focus. Le relâchement est programmé à la durée du clip plus 100 ms sur le Handler et une annulation l’anticipe. Android et l’application musicale arbitrent l’atténuation. Les événements de disponibilité de sorties enregistrent le type d’appareil et une sortie retirée annule le flux. Le routage effectif est du ressort du système. [Focus Android](https://developer.android.com/media/optimize/audio-focus) · [Player Kotlin](../android/app/src/debug/kotlin/org/example/intervaltimer/dev/diagnostic/NativeCuePlayer.kt)

Le manifeste debug ne déclare pas `INTERNET`. Il conserve les seules permissions nécessaires au service, à la notification et à l’option CPU, ainsi que la permission de signature AndroidX. L’activité de lancement debug est native. La durée bornée de deux scénarios, les commandes d’activité et de notification et les traces M02 forment un banc de faisabilité. [Manifeste debug](../android/app/src/debug/AndroidManifest.xml) · [Service Kotlin](../android/app/src/debug/kotlin/org/example/intervaltimer/dev/diagnostic/DiagnosticService.kt)

## Contrôles locaux

| Contrôle | Résultat |
|---|---|
| `npm ci` | Node 24.24.0, npm 11.21.3, 218 paquets ajoutés. Le lockfile M01 reste la référence. |
| `npm run typecheck` et `npm run lint` | Code 0 sur Ubuntu 26.04.1 LTS x86-64, WSL2 6.18.33.2. |
| `npm test` | 76/76, dont les 58 tests M01 inchangés et 18 tests M02. Les 19 fixtures portables gardent leur contenu. Les 256 configurations et 25 344 opérations de la non-régression M01 passent. |
| `npm run build` et `npm run android:sync` | Vite 8.4.2, Capacitor 9.1.1. Build et synchronisation réussis. |
| `:app:assembleDebug` et `:app:testDebugUnitTest` | Gradle 9.9.4 sur Temurin 21.0.13.1+2, AGP 9.4.1, SDK 37.0, Build Tools 36.0.0. APK compilé. Dix tests Kotlin sur horloge injectée réussis, avec 120 et 122 échéances nominales, ainsi que la borne 250/251 ms. |
| `aapt dump badging`, `apksigner verify --verbose`, inspection ZIP | APK debug signé v2, `org.example.intervaltimer.dev.m02`, min 26, cible 37, 4 911 182 octets. SHA-256 `059bbbeadc1694d9e48b6511d36739ea5efaa3fb48dcf5d161214e4f61184a46`. Les sept fichiers WAV décompressés sont identiques aux sources. |
| Reconstruction depuis une archive Git du commit M02 | `dist/` identique octet pour octet. Les 469 entrées décompressées des deux APK sont identiques, avec deux SHA binaires distincts. L’APK installé est celui du build de travail. |

Le SDK Windows ne contient que l’API 34 et ADB 37.0.1. Le SDK Linux fournit l’API 37.0, les images d’émulateur API 30/35 et le même ADB. Le compte courant ne peut toujours pas utiliser `/dev/kvm`. La qualification native utilise l’USB ADB Windows et un APK Linux, avec connexion sans fil prévue dans le protocole. [USB et WSL2](https://learn.microsoft.com/windows/wsl/connect-usb)

## Mesures et qualification

### Web dans Chromium

Chromium 159.0.8154.6 sur WSL2 et hôte Windows 10.0.26300 alimenté par secteur. L’aperçu Vite sert les fichiers locaux. Le réseau de l’onglet est coupé après le décodage. Pour les deux essais courts du build M02, le document reste visible dans une instance headless. Pour les commandes et le retour de visibilité, Chromium utilise une fenêtre Xvfb et deux onglets. [Mesures courtes](proofs/m02/web-short.json) · [Commandes et visibilité](proofs/m02/web-controls.json)

| Condition | Transitions à échéance | Callback p95 / max | Publication p95 / max | Signaux attendus / remis / soumis / fin de nœud | Manquants / doublons / expirés |
|---|---:|---:|---:|---:|---:|
| 1 s, 122 s, répétition 1 | 120 | 1 / 1 ms | 1 / 1 ms | 123 / 123 / 123 / 123 | 0 / 0 / 0 |
| 1 s, 122 s, répétition 2 | 120 | 1 / 1 ms | 1 / 1 ms | 123 / 123 / 123 / 123 | 0 / 0 / 0 |
| Scénario de 60 min 35 s arrêté après le relevé de 48 min 34,6 s, premier build | 97 | 1 / 1 ms | 1 / 1 ms | 391 / 391 / 391 / 391 | 0 / 0 / 0 |
| Même scénario arrêté après le relevé de 22 min 36,3 s, build final | 46 | 1 / 2 ms | 1 / 2 ms | 184 / 184 / 184 / 184 | 0 / 0 / 0 |

La dérive du modèle est de 0 ms sur les transitions observées. Les médianes de callback et de publication sont de 0 ms. Le délai entre échéance du signal et appel à `start()` vaut p95 1 ms, maximum 2 ms sur chacune des répétitions courtes. Le banc leur associe zéro requête pendant la séance et observe la fermeture du contexte après l’alarme de fin. Les deux essais longs en fenêtre graphique couvrent chacun les seuls repères atteints au moment du relevé. La fin à 60 min 35 s reste à exécuter. [Mesures courtes](proofs/m02/web-short.json) · [Relevés des essais longs](proofs/m02/web-long-prefixes.json)

Lors d’un blocage volontaire du thread principal, le premier callback de transition arrive 353 ms après l’échéance. Trois repères déjà trop anciens sont omis et le prochain repos émet un seul signal. Après changement réel d’onglet, le passage de visible à masqué puis visible déclenche la relecture immédiate et zéro duplication observée. La pause, le saut en pause, la reprise, l’annulation de la confirmation et l’arrêt confirmé ont répondu dans Chromium. Les tests injectés couvrent l’expiration à 251 ms, l’inclusion à 250 ms, les rejets audio et la fermeture du lecteur. [Commandes et visibilité](proofs/m02/web-controls.json) · [Tests Web Audio](../test/web-audio.test.mjs)

### Xiaomi 17 physique

Modèle matériel 25113PN0EG, Android 17 API 37, HyperOS 3.0.335.0.XPCEUXM et WebView 158.0.8127.92 recensée. Le diagnostic utilise les vues Android natives. Les premières mesures sont prises sur haut-parleur, sous alimentation USB, économiseur désactivé et avec le maintien système sur secteur détecté dans `dumpsys power`. Le délai de mise en veille configuré vaut 30 s. La valeur de veille de l’application est `active` et l’app-op d’arrière-plan est au mode par défaut `allow`. Aucune exemption d’énergie ajoutée.

| Condition | Transitions à échéance | Callback p95 / max | Publication p95 / max | Signaux remis / acceptés par SoundPool | Manquants / doublons / expirés |
|---|---:|---:|---:|---:|---:|
| Premier plan, notification révoquée, série menée à la fin | Contrôles de début et de fin | Non calculé | Non calculé | Six premières acceptations observées, total non mesuré | Non mesuré |
| Paramètres au premier plan, musique Spotify, arrêt confirmé | 64 | 1 / 5 ms | 2 / 6 ms | 67 / 67 | 0 / 0 / 0 jusqu’au dernier repère observé |
| Sans verrou CPU, série entière dont 6 transitions éteintes et verrouillées | 120 | 1 / 3 ms | 2 / 3 ms | 123 / 123 | 0 / 0 / 0 |
| Sous-échantillon éteint et verrouillé de la série précédente | 6 | 3 / 3 ms | Voir trace de la série | Voir série | Voir série |
| Début du scénario long avec verrou CPU, arrêt demandé après 2 min 05 s de plan observé | 5, dont 1 éteinte et verrouillée | 1 / 1 ms | 3 / 3 ms | 20 / 20 | 0 / 0 / 0 jusqu’au dernier repère observé |

La série complète sans verrou CPU présente une dérive de modèle de 0 ms. La remise audio vaut p95 2 ms, maximum 4 ms depuis l’échéance et l’appel `SoundPool.play()` p95 4 ms, maximum 6 ms. Les transitions éteintes et verrouillées sont observées après mise en veille volontaire. L’affichage se rallume ensuite pendant que le téléphone reste verrouillé. La cause du réveil reste indéterminée. Sur le scénario long, l’écran est éteint et verrouillé à une transition puis l’affichage redevient interactif. Les deux traces affichent au plus 1 ms de variation d’`elapsedRealtime − uptime`. Elles documentent une période écran éteint et verrouillé et une faible suspension CPU sur USB. Avec Spotify, l’opérateur entend les bips, l’atténuation puis la restauration de la musique. La trace en arrière-plan relève 67 obtentions et 67 libérations de focus. [Série complète](proofs/m02/android-short.json) · [Arrière-plan et musique](proofs/m02/android-background-music.json) · [Scénario long interrompu](proofs/m02/android-long-prefix.json)

Avec la permission révoquée, le système confirme un service actif de type `specialUse`, sans entrée dans le tiroir, pendant que les bips sont entendus sur le haut-parleur. Avec la permission accordée, la notification persistante avec une action apparaît. Les commandes Pause, Reprendre et Arrêter ont répondu depuis l’activité. Les actions directement dans le volet HyperOS restent à valider. L’essai du maintien d’écran sur secteur a été confondu avec le maintien système sur USB. [Commandes et ressources](proofs/m02/android-controls.json)

### Énergie et limites de mesure

Sur USB, le compteur de la série courte sans verrou CPU passe de 3 286 à 3 290 mAh, avec 53 % affichés et 26,7 °C aux deux extrémités. Cette variation reflète une session sous alimentation. La trace et `dumpsys power` confirment 5 196 ms avec le verrou dans deux segments actifs d’un scénario de contrôle. Le verrou disparaît en pause, revient à la reprise puis disparaît après arrêt. Le focus, les sons et les réveils sont libérés à la fin courte ou à l’arrêt confirmé. Après l’arrêt système demandé pour la séance longue, les contrôles ne trouvent aucun service au premier plan, aucune notification ni aucun verrou du diagnostic. La consommation additionnelle du verrou sur batterie et les effets spécifiques à Doze restent non mesurés. [Ressources et batterie](proofs/m02/android-controls.json)

La phase réellement audible est observée à l’oreille. Aucun instant acoustique synchronisé n’a été mesuré. Les résultats Chromium décrivent le navigateur de bureau. Safari/iPhone, l’atténuation Web en présence de musique, la lecture Web écran verrouillé et le lancement PWA hors réseau restent ouverts. Le Bluetooth Android et le changement de route restent ouverts à la demande du porteur. Aucun refus de focus ni perte de focus Android n’a été provoqué pendant les parcours physiques retenus. La gestion des erreurs et des interruptions Web est testée sous doubles.

### Corrections vérifiées et suite proposée

| Observation initiale | Correction et mesure après | Verdict et retour arrière |
|---|---|---|
| Le prototype Kotlin échoue à compiler sur une ressource `R` et un `Intent?`. | Import de la classe du bon espace de noms et garde de nullité explicite. Build debug et 10/10 tests JVM réussis. | Retenu. Le retour aux références initiales réintroduit l’échec de compilation. |
| Un refus d’ouverture Web Audio pouvait être suivi d’un état `closed` qui masquait l’erreur. | Le lecteur garde le motif de fermeture. Les tests de rejet, de pause, de fin et d’interruption sont verts. Les répétitions courtes du build final gardent 123/123 signaux. | Retenu. Le test de refus protège le changement. |
| Le premier banc d’onglet attendait le diagnostic sans vérifier la navigation. | Le banc identifie chaque chargement, relève l’état en cas d’échec et vérifie une vraie alternance de visibilité dans Chromium. | Retenu sur le scénario vérifié. Référence M01, un seul parcours de 4 s avec quatre callbacks. Les conditions diffèrent et le gain relatif reste non mesuré. |
| Un relevé tiré pendant que Logcat écrivait pouvait contenir une dernière ligne incomplète. | Le lecteur de traces attend une ligne terminée et compte seulement les repères atteints pour les essais interrompus. Les synthèses versionnées passent la vérification d’effectifs. | Retenu pour la recette. Les fichiers sources restent dans les traces locales. |

Pour M03, retenir `specialUse` lancé depuis l’activité visible comme candidat sur Android 17, avec Kotlin seul propriétaire des échéances et de l’audio. Reprendre `elapsedRealtime()`, un réveil unique recalé sur l’échéance, `SoundPool` et le focus bref. Garder la fenêtre de 250 ms, les parcours nominaux observés restant à l’intérieur et le blocage Web montrant l’effet attendu au-delà. Le choix du verrou CPU reste ouvert. Comparer écran éteint sur batterie, au même scénario et avec une durée et un budget observables, avant de retenir un défaut de production. Vérifier aussi les actions sur notification HyperOS, le refus et la perte de focus, la modification du volume multimédia, Bluetooth et le changement de sortie. [Protocole Xiaomi](m02-recette.md#mesurer-android)

Le code, les mesures synthétiques et la mission sont versionnés. L’APK signé pour le debug et les journaux bruts restent dans le poste de recette. [Code M02](https://github.com/am0nipro01/timer-sport/commit/2fa593b697aad8801a903360528c943380172bf8) · [Preuves](proofs/m02) · [Web CI](https://github.com/am0nipro01/timer-sport/actions/workflows/ci.yml)
