# État courant — 11/12/2026

## Stade et preuves

- **M00 PASS.** Socle React/Vite et activité Kotlin Capacitor compilés sur Ubuntu WSL2. Dépôt Git local `main` initialisé à partir du cadrage `525dbd4`, sans dépôt distant. Commandes, versions, licences, sorties et écarts dans la [qualification M00](m00-qualification.md).
- **Web.** Installation depuis le lockfile, typecheck, lint, test de démarrage, build et exécution Chromium réussis. Une archive Git a reproduit un `dist/` identique octet pour octet dans le même environnement.
- **Android.** Capacitor sync et `:app:assembleDebug` réussis. APK debug signé v2, `org.example.intervaltimer.dev`, API minimale 26, cible 37, assets Web vérifiés. Démarrage Android non vérifié. ADB sans appareil et AVD logiciel arrêté pendant le démarrage. La recette physique Android doit être planifiée pour M02 et reste obligatoire avant livraison définitive.
- **Mesures disponibles.** 1/1 test de démarrage automatisé. CSS 8 948 octets et APK local 4 703 117 octets. Timing métier, audio, consommation, veille et Bluetooth non mesurés. Recette PWA et iPhone non exécutée. iPhone physique post-production selon la [spécification V1](specification.md). Aucun déploiement ni achat.

## Choix techniques du 11/12/2026

| Choix | Statut et justification |
| --- | --- |
| Node 24.24.0 LTS, npm 11.21.3 et stack Web à versions exactes | Retenu pour M00. TypeScript 6.0.3 pour la compatibilité ESLint, Tailwind borné à `src/` après écart entre les deux builds. |
| Capacitor 9.1.1, Gradle 9.9.4, AGP 9.4.1, KGP intégré 2.2.10, JDK 21 et SDK 37 | Retenu et compilé en M00. Gradle 9.9.4 apporte le correctif de sécurité de sa ligne et reste dans la plage AGP testée. Identifiant, icônes du gabarit et bornes de compatibilité restent provisoires. |
| Autorité Web TypeScript et autorité Android Kotlin, fixtures communes, IndexedDB native et service worker différé | Propositions, avec compilation Kotlin/Capacitor établie. Le comportement des moteurs, du service et des permissions reste à qualifier. |

## Prochaine action

Arbitrer le [contrat proposé pour M01](m01-contrat-propose.md). Critère de fin, bornes et zéros, saut, totaux, concurrence, bips courts et rattrapage validés dans les références avant transmission de la mission M01.
