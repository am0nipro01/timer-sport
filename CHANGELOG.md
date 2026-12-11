# Changelog

## 2026-12-11 — M02, audio et prototype natif

- Objectif. Vérifier la faisabilité des signaux locaux, du service Android et de la planification Web en conditions observables.
- Sept WAV originaux CC0, adaptateurs Web Audio et de planification, diagnostic Kotlin isolé dans l’APK debug. Le service démarre en activité visible, utilise l’API audio multimédia et permet la comparaison du verrou CPU. [Implémentation](https://github.com/am0nipro01/timer-sport/commit/2fa593b697aad8801a903360528c943380172bf8) · [Recette](docs/m02-recette.md)
- Preuves. 76/76 tests Web et 10/10 tests JVM. Une série courte complète sur Xiaomi 17 produit 123/123 acceptations SoundPool, sans dérive du modèle. Bips et atténuation musicale audibles. Les essais Web courts ne montrent ni manque ni doublon. [Mesures](docs/proofs/m02)
- Verdict **PARTIAL M02**. Séances longues interrompues à la demande du porteur. Bluetooth reporté, énergie sur batterie et commandes du volet HyperOS à qualifier. La fenêtre provisoire du contrat reste 250 ms incluses. [Qualification](docs/m02-qualification.md)
- Retour arrière par revert des commits M02. La référence M01 est `ed7dcb2a17e11b82c94131766abe0e21fcbddf03`.

## 2026-12-11 — M01, contrat temporel et moteur Web

- Objectif. Qualifier les transitions et signaux du minuteur Web et fournir des scénarios réutilisables par Kotlin.
- Moteur TypeScript à horloge monotone injectée, plan immuable, progression et commandes arbitrées par séance, phase et échéance. Signaux sémantiques ordonnés et rejet des signaux expirés. Fixtures JSON v1, tests déterministes et CI Web. [Contrat](docs/m01-contrat-temporel.md)
- Preuves locales. 58/58 tests, aucun écart sur 206 échéances virtuelles, 53/53 signaux nominaux, build Web identique à M00 et APK debug reconstruit. [Qualification](docs/m01-qualification.md)
- Verdict **PASS M01**. Web CI a terminé avec succès sur `main` pour le commit `984669e0c537335a0d7bb58b25af0be6ba56acfa`. [Exécution GitHub Actions](https://github.com/am0nipro01/timer-sport/actions/runs/48698176848)
- Retour arrière par revert des commits M01 si nécessaire. Le socle comparé est `f16eedf8f58e97176b0b31582753ea5a6103918b`.

## 2026-12-11 — M00, socle local

- Objectif de M00. Obtenir un socle Web et Android compilable et préparer les arbitrages du contrat temporel.
- Initialisation de Git et du projet React/TypeScript/Vite, Tailwind, shadcn/ui et Motion. Capacitor Android et activité Kotlin avec identifiant de développement. Versions npm et Gradle verrouillées.
- Preuves. Cadrage versionné dans `525dbd4`. Typecheck, lint et démarrage Web réussis, `dist/` identique sur archive Git, synchronisation et build Android debug réussis. APK de développement inspecté avec `aapt` et `apksigner`. [Qualification M00](docs/m00-qualification.md)
- Verdict **PASS M00**. Exécution Android à vérifier sur un environnement de recette. Paramètres M01 proposés dans le [contrat](docs/m01-contrat-propose.md).
- Retour au socle documentaire via le commit `525dbd4`. Les corrections de types, de dépendance CLI et de détection Tailwind sont traçables dans la qualification.

## 2026-12-11 — Dossier initial (GUIDE)
- Objectif : permettre le démarrage et le suivi vérifiable du minuteur V1.
- Changements : spécification issue du périmètre validé, règles agent, architecture proposée, jalons/recette, M00 et consignes de suivi.
- Preuve : fichiers présents dans ce dossier ; aucun code, commit, test runtime ou déploiement à ce stade.
- Verdict : cadrage documentaire prêt à transmettre ; faisabilité et budgets techniques à qualifier.
- Retour arrière : conserver l'archive initiale ; historique Git à initialiser ou réutiliser en M00 après inspection.
