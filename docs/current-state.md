# État courant — 11/12/2026

## Stade et preuves

- **M00 PASS, M00-GIT PASS.** Socle React/Vite et activité Kotlin Capacitor compilés sur Ubuntu WSL2. `main` suit `origin/main` sur le dépôt GitHub public. Le commit de référence M00 est `f16eedf8f58e97176b0b31582753ea5a6103918b`. [Dépôt GitHub](https://github.com/am0nipro01/timer-sport) · [Qualification M00](m00-qualification.md)
- **M01 PASS.** Contrat temporel v1, moteur TypeScript et horloge Web, fixtures JSON communes et workflow de CI. Le commit du moteur `984669e0c537335a0d7bb58b25af0be6ba56acfa` a passé Web CI sur `main`. [Contrat M01](m01-contrat-temporel.md) · [Qualification](m01-qualification.md) · [Résultat GitHub Actions](https://github.com/am0nipro01/timer-sport/actions/runs/48698176848)
- **Web.** Installation depuis le lockfile, typecheck, lint, 58/58 tests, build et exécution Chromium réussis. Les 7 fichiers de `dist/` correspondent octet pour octet à ceux du commit M00 reconstruit.
- **Android.** Capacitor sync et `:app:assembleDebug` réussis à nouveau. APK debug signé v2, `org.example.intervaltimer.dev`, API minimale 26, cible 37, assets Web vérifiés. Lors de M00, aucun appareil ADB n'était disponible et l'AVD logiciel s'est arrêté pendant le démarrage. La recette physique Android doit être planifiée pour M02 et reste obligatoire avant livraison définitive.
- **Mesures M01.** 19 scénarios JSON, 128 opérations, 256 séquences d'invariants. Écart de modèle nul sur 206 échéances virtuelles et 53/53 signaux sémantiques nominaux sans manque ni doublon. Un essai Chromium headless de 4 s relève un maximum de 2 ms sur quatre callbacks. Latence audible, précision Android, consommation, veille, Bluetooth et recette PWA/iPhone restent à qualifier. [Qualification M01](m01-qualification.md)
- **M02 PARTIAL.** Sept sons locaux et deux diagnostics livrés. Les 76 tests Web, dont les 58 de M01, et les 10 tests JVM Kotlin réussissent. Dans Chromium, deux séries courtes de 120 transitions et 123 signaux passent avec p95/max de publication de 1/1 ms et aucun signal manquant, dupliqué ou expiré. Sur Xiaomi 17, Android 17, une série courte complète sous USB donne p95/max de publication de 2/3 ms et 123/123 acceptations SoundPool. Six transitions se produisent écran éteint et verrouillé. Atténuation et retour de Spotify audibles sur haut-parleur. Les séances longues ont été arrêtées à la demande du porteur. Bluetooth, consommation sur batterie, maintien écran isolé et actions de notification restent ouverts. [Qualification M02](m02-qualification.md) · [Recette](m02-recette.md)

- **M03 PASS WITH RESERVATIONS.** Moteur Kotlin conforme aux 19 fixtures M01 et au banc de 256 configurations et 25 344 opérations. Le service possède les échéances et le son sur Android. React utilise le bridge Capacitor dans l’APK normal. 83 tests Web, 47 JVM M03 et 10 JVM M02 réussis. Sur Xiaomi 17, Pause et Reprendre du volet HyperOS, reconnexion après perte de la WebView, refus de notification et force-stop contrôlés. La séance de 13 s se termine avec trois transitions éteintes et verrouillées et 14/14 acceptations SoundPool. Les essais physiques sur batterie, Spotify M03, Bluetooth et le parcours prolongé restent ouverts pour M07. [Qualification M03](m03-qualification.md) · [Contrat du bridge](m03-contrat-bridge.md) · [Preuves M03](proofs/m03/)

## Choix techniques du 11/12/2026

| Choix | Statut et justification |
| --- | --- |
| Node 24.24.0 LTS, npm 11.21.3 et stack Web à versions exactes | Retenu pour M00. TypeScript 6.0.3 pour la compatibilité ESLint, Tailwind borné à `src/` après écart entre les deux builds. |
| Capacitor 9.1.1, Gradle 9.9.4, AGP 9.4.1, KGP intégré 2.2.10, JDK 21 et SDK 37 | Retenu et compilé en M00. Gradle 9.9.4 apporte le correctif de sécurité de sa ligne et reste dans la plage AGP testée. Identifiant, icônes du gabarit et bornes de compatibilité restent provisoires. |
| Autorité Web TypeScript et fixtures JSON v1 | Implémentées et qualifiées par horloge injectée. La fenêtre de fraîcheur de 250 ms (incluse) est provisoire. Autorité Kotlin et parité des fixtures établies en M03. |
| Prototype Android avec `specialUse`, `elapsedRealtime()`, SoundPool et focus transitoire | Candidats validés pour les conditions observées sur un Xiaomi 17. Lancement par geste en activité visible et cible SDK 37. Le choix du verrou CPU reste ouvert faute de comparaison sur batterie. |
| Service Android M03 et verrou partiel borné | Service natif, notification, bridge et audio vérifiés sur Xiaomi. Le verrou couvre les phases actives, avec libération en pause et à l’état terminal. Politique provisoire à comparer sur batterie. |

## Prochaine action

Mettre en œuvre le parcours et la persistance M04 en s’appuyant sur `TimerClient`. Le critère de reprise est un parcours React fonctionnel et sauvegardé sur les deux autorités qualifiées, avec la confirmation d’arrêt et la reconnexion natives conservées. Garder les réserves physiques dans la recette M07. [Contrat du bridge](m03-contrat-bridge.md) · [Direction artistique](design-direction.md)
