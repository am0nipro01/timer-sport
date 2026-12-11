# Qualification M03 — 11 décembre 2026

**PASS WITH RESERVATIONS** pour le moteur, le bridge et les contrôles d’intégration sur Android physique. Les essais Xiaomi ont été instrumentés sous USB. Le maintien d’écran hors USB, le comparatif de consommation et les essais audio physiques complémentaires restent ouverts pour M07. Référence M02 `e1929531d4c70f5eca7e7b781bd24a5fdedd0e0a`. [Mission M03](../missions/M03.md) · [Qualification M02](m02-qualification.md) · [Contrat du bridge](m03-contrat-bridge.md)

## Contrat et tests automatisés

| Contrôle | Résultat |
| --- | --- |
| `npm ci`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` et `npm run android:sync` | Réussis. 83 tests Web, dont les 76 scénarios de référence et 7 tests d’adaptateurs. [Synthèse](proofs/m03/automated.json) |
| `./gradlew :app:testDebugUnitTest` | 47/47 M03. Le banc Kotlin lit directement la fixture v1 inchangée. Les 19 scénarios, 128 opérations et 88 signaux sont comparés, y compris les identifiants, révisions et tableaux ordonnés. [Fixture](../test/fixtures/temporal-v1.json) · [Lecture Kotlin](../android/app/src/test/kotlin/org/example/intervaltimer/dev/timer/TemporalFixtureTest.kt) |
| Invariants et durées virtuelles | Graine `0x4d3031` et ordre M01. 256 configurations et 25 344 opérations après démarrage. Sur plus de 4 h et sur 24 h avec 99 séries, les 206 écarts d’échéance valent 0 ms, avec retards injectés de 0 à 425 ms. [Invariants](../android/app/src/test/kotlin/org/example/intervaltimer/dev/timer/TimerInvariantsTest.kt) |
| `./gradlew :app:testM02UnitTest --tests '*PrototypeTimelineTest'` | 10/10 tests d’origine conservés dans la variante historique. 57 tests Kotlin distincts au total avec M03. |
| Chromium 159 headless | Commandes, pause figée, reprise et fin réussies. Réseau coupé en cours de séance après préchargement. Deux démarrages de sources pendant la séance finale d’une seconde et fermetures des contextes observées. Zéro exception JavaScript. [Synthèse Web](proofs/m03/web-runtime.json) |
| `./gradlew :app:assembleDebug :app:assembleRelease :app:assembleM02` | Trois variantes compilées. L’APK release de contrôle est non signé. Le build normal utilise `MainActivity`, le diagnostic Kotlin est isolé dans `m02`, le diagnostic Web s’obtient avec `vite build --mode m02`. [Synthèse des variantes](proofs/m03/automated.json) |

Environnement local Ubuntu WSL2 x86-64, Node 24.24.0, npm 11.21.3, Capacitor 9.1.1, Gradle 9.9.4, AGP 9.4.1, Temurin 21.0.13.1+2, plateforme SDK 37.0 et Build Tools 36.0.0. Les contrôles JVM couvrent le démarrage concurrent, l’annulation de réveils, le refus et la perte de focus, la fraîcheur, le nettoyage et les tickets de notification périmés. La dépendance JSON du JVM de test reste hors APK. [Tests du service et du lecteur](../android/app/src/test/kotlin/org/example/intervaltimer/dev/runtime)

Empreinte SHA-256 de la fixture v1 inchangée `fbba7d14bcf8d9739d0226d6a51ebc41514e237228faf9fe4855ba3b3813f911`.

## Manifestes et APK

Les manifestes fusionnés de debug et release déclarent `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_SPECIAL_USE`, `POST_NOTIFICATIONS`, `WAKE_LOCK` et la permission signature AndroidX des récepteurs dynamiques. Seule `MainActivity` est exportée. Le FileProvider du gabarit et le receiver de profilage AndroidX ont été écartés. Le bridge et l’application Capacitor fonctionnent sans permission `INTERNET`. Les sept WAV CC0 et les douze fichiers de `dist/` sont vérifiés dans les variantes. [Contrôle AAPT, DEX et ZIP](proofs/m03/automated.json)

L’APK debug de qualification se trouve dans `android/app/build/outputs/apk/debug/app-debug.apk` et porte la signature debug v2. Le build local vérifié contient 5 226 949 octets. SHA-256 `becce60bbbf42674c56feba87728f2138e27a979584c6bfce88209fcdbedffe1`. Reproduire un APK de recette avec les commandes du dépôt et le keystore debug local. [Commandes](../README.md#android-debug-sous-wsl2)

Le service démarre depuis une activité reprise et se promeut avant de charger les sons. Sur API 34+, le type `specialUse`, la permission associée et le motif déclaré couvrent le minuteur à durée bornée, lancé par l’utilisateur, avec commandes visibles et signaux d’échéance. Le système peut masquer la notification à partir de l’API 33 si la permission est refusée. Le focus est demandé après la promotion, conformément à la restriction API 35+ pour les applications qui ciblent cette version. [Types de service Android](https://developer.android.com/develop/background-work/services/fgs/service-types#special-use) · [Démarrage](https://developer.android.com/develop/background-work/services/fgs/launch) · [Permission de notification](https://developer.android.com/develop/ui/compose/notifications/notification-permission) · [Focus audio](https://developer.android.com/media/optimize/audio-focus)

## Xiaomi 17 physique

Android 17 API 37, HyperOS 3.0.335.0.XPCEUXM, WebView 158.0.8127.92. APK debug normal et instrumentation ADB, DevTools et Logcat. Les contrôles fonctionnels ont utilisé une configuration de 30 s, une séance de 33 s avec pause et une séance verrouillée de 13 s.

| Parcours | Observation |
| --- | --- |
| Permission refusée et contrôles React | Séance utilisable dans l’activité. Pause figée, saut en pause silencieux, reprise, saut à la seconde série, annulation et confirmation d’arrêt. Zéro création de contexte Web Audio, zéro chargement du module du planificateur Web et zéro requête de WAV depuis la WebView. |
| Notification et récupération | Les commandes Reprendre et Pause touchées dans le volet HyperOS atteignent le même arbitre, sur la même séance. Le temps et la série en pause sont visibles. Après arrêt provoqué du processus de rendu, Capacitor restitue la même autorité, la même séance, la même révision et les 14 197 ms restants. |
| Autre application, écran verrouillé et fin | Le service continue lorsque Paramètres passe au premier plan. La séance de 13 s finit naturellement. Trois transitions, dont la fin, sont relevées avec écran éteint et appareil verrouillé. L’alarme est soumise à SoundPool et la fermeture du lecteur intervient après son délai de fin. |
| Ressources, arrêt et processus | Le verrou partiel est relâché en pause et à l’arrêt. À la fin verrouillée, le service, la notification et le verrou sont libérés. Le force-stop d’une séance en pause, puis la réouverture, produisent un état `idle` dans une nouvelle autorité. |
| Maintien écran | Le flag `KEEP_SCREEN_ON` est observé sur la fenêtre applicative active. L’effet sur le comportement réel de l’écran hors USB reste à isoler. |

Le porteur a confirmé entendre les bips et le signal final. L’acceptation d’un flux SoundPool est une mesure logicielle. La latence acoustique synchronisée reste non mesurée. [Contrôles physiques](proofs/m03/xiaomi-controls.json) · [Trace synthétique verrouillée](proofs/m03/xiaomi-locked.json)

### Mesures

Les colonnes temporelles sont calculées depuis l’échéance du moteur. Le p95 utilise le rang supérieur et les mesures de modèle comparent chaque échéance au plan indépendant.

| Condition USB | Transitions | Réveil min / médiane / p95 / max | Publication min / médiane / p95 / max | Dérive du modèle |
| --- | ---: | --- | --- | ---: |
| Séance de 122 s arrêtée par confirmation, instantané de premier plan | 31 | 0 / 0 / 2 / 2 ms | 1 / 1 / 3 / 3 ms | 0 ms |
| Aucun contrôle en cours de séance, Paramètres puis écran verrouillé, 13 s complètes | 4 | 0 / 1,5 / 2 / 2 ms | 1 / 2,5 / 5 / 5 ms | 0 ms |
| Sous-ensemble écran éteint et verrouillé | 3 | Voir la série complète | 2 / 3 / 5 / 5 ms | 0 ms |

Sur le parcours complet, 14 signaux sont attendus, remis et acceptés par SoundPool. Zéro signal manquant, dupliqué ou expiré. La remise vaut min/médiane/p95/max de 0/3,5/19/19 ms. L’appel SoundPool vaut 1/4,5/19/19 ms. Quatorze obtentions et quatorze libérations du focus sont tracées. La variation de `elapsedRealtime − uptime` vaut 0 ms sur ce court parcours. Le préfixe de premier plan reste dans les budgets provisoires de 100 ms au p95 et 250 ms au maximum. Ses premières lignes ont ensuite disparu du tampon Logcat et le comptage global des signaux du préfixe reste incomplet. [Préfixe de premier plan](proofs/m03/xiaomi-foreground-prefix.json) · [Série complète](proofs/m03/xiaomi-locked.json)

Les résultats M02 sur Xiaomi sous USB fournissent un ordre de grandeur. Les durées de séance, les états d’écran et la politique CPU diffèrent. Gain relatif non mesuré. [Référence M02](proofs/m02/android-short.json)

### Politique CPU et notification

Le service garde un seul réveil d’échéance, recalculé avec `elapsedRealtime()`. Android `Handler` attend sur l’uptime. Le verrou partiel est donc acquis pendant les phases actives pour limiter le risque de suspension entre les échéances. Son acquisition est bornée par le restant à cet instant plus une seconde. Pause, fin, arrêt et erreurs libèrent le verrou. La séance verrouillée a cumulé 13 003 ms de verrou avec 24 % de charge affichée, 29,8 °C et compteur stable à 1 468 000 µAh sous USB, économiseur désactivé. Rendement énergétique sur batterie non mesuré. [Handler Android](https://developer.android.com/reference/android/os/Handler#postDelayed(java.lang.Runnable,%20long)) · [Mesure verrouillée](proofs/m03/xiaomi-locked.json)

Les deux valeurs du drapeau CPU debug ont été vérifiées dans le code généré par Gradle.

Le volet reçoit le restant absolu à chaque changement de phase ou d’état. Un chronomètre natif en compte à rebours l’affiche à partir de l’échéance, et le texte reste fixe en pause. Le contenu compact HyperOS utilise `RemoteViews` et le même PendingIntent à usage unique que l’action standard. Le traitement valide l’autorité, la séance, l’époque d’invalidation, la phase et l’action affichée. [Notification.Builder](https://developer.android.com/reference/android/app/Notification.Builder) · [RemoteViews](https://developer.android.com/reference/android/widget/RemoteViews)

### Réserves M02 et suite

| Réserve M02 | État après M03 | Attendu avant livraison M07 |
| --- | --- | --- |
| Volet HyperOS et concurrence des commandes | Résolue sur Xiaomi 17. Pause et Reprendre réellement exécutées. Actions périmées, inter-séances et frontière testées sur JVM. | Régression avec le build de livraison. |
| Refus de notification | Dégradation qualifiée avec contrôles React. | Confirmer sur le build de livraison. |
| Maintien écran hors USB | Partiellement résolu. Flag et cycle de vie mis en œuvre. Effet réel sur batterie non vérifié. | Bloquant. Mesurer au-delà du délai système sur batterie, puis vérifier pause et fin. |
| Séance verrouillée et consommation CPU | Courte continuité résolue sur USB. Comparaison sur batterie et suspension prolongée non mesurées. | Comparer deux parcours appariés avec et sans verrou. Relever retards, signaux, suspension, temps de possession, charge et température. |
| Musique, refus de focus et changement de sortie | Atténuation et retour de Spotify entendus en M02. M03 mesure les obtentions/libérations nominales. Refus et pertes couverts sur doubles JVM. | Réécouter Spotify et tester les interruptions et le volume sur l’application finale. |
| Bluetooth et longue séance physique | Reportés. Le moteur passe 24 h virtuelles, dont 99 séries. | Bloquants pour la qualification de l’APK si le parcours applicable manque. |
| Web suspendu, Safari et iPhone | Reportés aux jalons Web et iPhone. | PWA à qualifier avant publication. Recette iPhone physique selon M08. |

M04 peut utiliser l’interface `TimerClient`. Les parcours React de M04 s’appuient sur les snapshots et les commandes testés. Les réserves de recette physique portent sur les conditions d’appareil et le packaging de livraison. [Contrat du bridge](m03-contrat-bridge.md) · [Direction artistique](design-direction.md)

### Corrections vérifiées

- La première exécution Kotlin rendait `unavailable` au lieu de `staleStart` quand un démarrage arrivait au dernier instant. L’arbitrage lit l’état interne tout juste actualisé et conserve la révision déjà observée pour le contrôle. Le résultat passe de 18/19 à 19/19 sans modification des attentes. Le retour à l’ancien contrôle réintroduirait la divergence. [Moteur](../android/app/src/main/kotlin/org/example/intervaltimer/dev/timer/TimerEngine.kt)
- Le volet HyperOS affichait la notification standard sans son action compacte. Le contenu compact expose le bouton et utilise un chronomètre Android. Les deux actions ont ensuite été déclenchées dans le volet sur la même séance. Le rollback au modèle standard rend de nouveau l’action inaccessible dans l’affichage compact observé. [Notification](../android/app/src/main/kotlin/org/example/intervaltimer/dev/runtime/TimerNotification.kt)
- Le test de recréation a d’abord retrouvé la cible DevTools du rendu arrêté. L’activité détruit explicitement la WebView et le test attend la nouvelle cible avant de lire l’état. Le restant figé est identique après reconnexion. La durée de recréation reste non mesurée. [Activité](../android/app/src/main/kotlin/org/example/intervaltimer/dev/MainActivity.kt)

## CI GitHub Actions

Le commit d’implémentation `b108508cc0835b26798469bde8cc5e908c22720f` a été intégré par fast-forward sur `main`. Les deux jobs du run 48851783960 ont réussi le 11 décembre 2026 à 19 h 53, heure de Paris. Le job Android sur Ubuntu 24.04 a vérifié la plateforme `android-37.0` et les Build Tools 36.0.0, installé Temurin 21.0.13.1, synchronisé Capacitor, exécuté les tests JVM M03 et M02 et construit l’APK debug. Le job Web a vérifié les versions du verrou, le typecheck, le lint, les tests et le build. [Commit d’implémentation](https://github.com/am0nipro01/timer-sport/commit/b108508cc0835b26798469bde8cc5e908c22720f) · [CI Web](https://github.com/am0nipro01/timer-sport/actions/runs/48851783960/job/150218860238) · [CI Android](https://github.com/am0nipro01/timer-sport/actions/runs/48851783960/job/150218859872)

## Recette sur Xiaomi

1. Installer l’APK normal et ouvrir Interval Timer. Régler la série courte comparable à M02 sur 60 séries, 3 s de préparation, 1 s d’effort et 1 s de repos. Capturer Logcat pendant l’essai sur le seul PID de l’application. La trace en cours d’écriture permet de préserver les premières lignes.
2. Pour une fin courte verrouillée, saisir 2 séries, 2 s de préparation, 4 s d’effort et 3 s de repos. Ouvrir Paramètres puis verrouiller volontairement. Distinguer une transition écran éteint et verrouillée avec `interactive=false` et `device_locked=true`.
3. Tester le volet en pause et en marche. Refuser les notifications seulement pour l’app de recette, vérifier les commandes React, puis réautoriser et essayer les deux actions. Sur une séance en pause, recréer la WebView et comparer séance, révision et restant.
4. Pour la comparaison M07 sur batterie, utiliser la variante debug normale avec et sans `-Pm03CpuLock=false`, sans changer le scénario, la configuration énergétique ou la sortie audio. Relever l’alimentation réelle et les conditions sur chaque passage.

```bash
adb logcat -b main -v raw --pid=PID_INTERVAL_TIMER -s IntervalM03:I '*:S' > .reports/m03/recette.log
python3 scripts/summarize-android-m03.py .reports/m03/recette.log ID_SEANCE --config 2 2 4 3
(cd android && ./gradlew :app:assembleDebug -Pm03CpuLock=false)
```

Les traces brutes, copies d’écran, APK et clés locales restent ignorés par Git. Les synthèses publiables figurent dans `docs/proofs/m03/`. [Synthèses](proofs/m03/) · [Workflow GitHub Actions](https://github.com/am0nipro01/timer-sport/actions/workflows/ci.yml)
