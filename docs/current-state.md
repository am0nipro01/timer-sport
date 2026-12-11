# État courant — 11/12/2026

## Stade et preuves

- **M00 PASS, M00-GIT PASS.** Socle React/Vite et activité Kotlin Capacitor compilés sur Ubuntu WSL2. `main` suit `origin/main` sur le dépôt GitHub public. Le commit de référence M00 est `f16eedf8f58e97176b0b31582753ea5a6103918b`. [Dépôt GitHub](https://github.com/am0nipro01/timer-sport) · [Qualification M00](m00-qualification.md)
- **M01 PASS.** Contrat temporel v1, moteur TypeScript et horloge Web, fixtures JSON communes et workflow de CI. Le commit du moteur `984669e0c537335a0d7bb58b25af0be6ba56acfa` a passé Web CI sur `main`. [Contrat M01](m01-contrat-temporel.md) · [Qualification](m01-qualification.md) · [Résultat GitHub Actions](https://github.com/am0nipro01/timer-sport/actions/runs/48698176848)
- **Web.** Installation depuis le lockfile, typecheck, lint, 58/58 tests, build et exécution Chromium réussis. Les 7 fichiers de `dist/` correspondent octet pour octet à ceux du commit M00 reconstruit.
- **Android.** Capacitor sync et `:app:assembleDebug` réussis à nouveau. APK debug signé v2, `org.example.intervaltimer.dev`, API minimale 26, cible 37, assets Web vérifiés. Lors de M00, aucun appareil ADB n'était disponible et l'AVD logiciel s'est arrêté pendant le démarrage. La recette physique Android doit être planifiée pour M02 et reste obligatoire avant livraison définitive.
- **Mesures M01.** 19 scénarios JSON, 128 opérations, 256 séquences d'invariants. Écart de modèle nul sur 206 échéances virtuelles et 53/53 signaux sémantiques nominaux sans manque ni doublon. Un essai Chromium headless de 4 s relève un maximum de 2 ms sur quatre callbacks. Latence audible, précision Android, consommation, veille, Bluetooth et recette PWA/iPhone restent à qualifier. [Qualification M01](m01-qualification.md)

## Choix techniques du 11/12/2026

| Choix | Statut et justification |
| --- | --- |
| Node 24.24.0 LTS, npm 11.21.3 et stack Web à versions exactes | Retenu pour M00. TypeScript 6.0.3 pour la compatibilité ESLint, Tailwind borné à `src/` après écart entre les deux builds. |
| Capacitor 9.1.1, Gradle 9.9.4, AGP 9.4.1, KGP intégré 2.2.10, JDK 21 et SDK 37 | Retenu et compilé en M00. Gradle 9.9.4 apporte le correctif de sécurité de sa ligne et reste dans la plage AGP testée. Identifiant, icônes du gabarit et bornes de compatibilité restent provisoires. |
| Autorité Web TypeScript et fixtures JSON v1 | Implémentées et qualifiées par horloge injectée. La fenêtre de fraîcheur de 250 ms (incluse) est provisoire. Autorité Kotlin et parité des fixtures à vérifier en M03. Service, audio et permissions à prototyper en M02. |

## Prochaine action

En M02, qualifier le prototype audio et le comportement Android au premier plan, en arrière-plan et écran verrouillé. Le point de sortie est un relevé des événements, des latences et des effets du focus et de l'énergie dans les conditions d'essai documentées, avec les limites d'appareil explicites. [Recette M02](roadmap.md)
