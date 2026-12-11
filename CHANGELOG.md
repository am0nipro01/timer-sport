# Changelog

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
