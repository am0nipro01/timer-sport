# Interval Timer — instructions de l'agent d'exécution

## Mission et sources
Construire un minuteur sportif spécialisé, Android APK et Web/PWA iPhone, précis, hors ligne, minimaliste et premium. Ne pas étendre le périmètre à une plateforme fitness. Lire `docs/specification.md` (exigences approuvées), `docs/roadmap.md` (propositions et jalons), `docs/current-state.md` (état constaté), puis la mission transmise. `CHANGELOG.md` indexe les évolutions significatives. Git et les preuves de tests priment sur les affirmations techniques ; les exigences humaines restent autoritatives sur le périmètre. Signaler toute divergence.

## Contraintes stables
- Un projet principal : React, TypeScript, Vite, Tailwind, shadcn/ui, Motion, Capacitor, Kotlin, IndexedDB, PWA/Service Worker/Screen Wake Lock. Versions et commandes à établir en M00, jamais à inventer. Pas de backend, compte, cloud, historique, statistiques, IA, publicité ni dépendance réseau pendant la séance ; pas d'iOS natif.
- Séparer l'UI des moteurs, de l'audio, du stockage et des intégrations. Android et Web : une seule autorité temporelle par séance. Proposition à qualifier : Kotlin natif Android, TypeScript Web, contrats et scénarios communs. Échéances absolues sur horloge appropriée, pas de décrément JS comme source de vérité. Les animations ne pilotent jamais les transitions.
- Une préparation, N efforts, N−1 repos, aucun repos final. Signaux différenciés, volume multimédia, arrêt confirmé, pause/reprise et passage manuel à qualifier. Les signaux natifs ne doivent pas être doublés par le WebView. Pas d'alarme obsolète en rafale après suspension.
- Android physique obligatoire avant livraison définitive APK. PWA qualifiée avant publication ; iPhone physique post-production accepté, ne jamais garantir les fonctions non testées. Ne pas présenter un simulateur comme un appareil physique.
- Minimiser permissions, consommation et dépendances. Aucun secret, ressource sans licence vérifiée ni accès externe non nécessaire. Aucun déploiement public, dépense, changement de droits ou suppression irréversible sans autorisation adaptée. Ne pas écraser des travaux existants.

## Exécution et vérification
1. Inspecter l'état réel, définir les critères de fin et exécuter uniquement la mission autorisée. Choisir les décisions réversibles nécessaires ; qualifier comme provisoires les paramètres métier ouverts.
2. Tester les règles en isolation avec horloge injectée et scénarios déterministes ; compléter par intégration, navigateur et appareils selon le jalon. Exécuter les commandes réellement disponibles, consigner les versions, résultats, environnements et chemins de preuve. Les builds ne prouvent pas les comportements physiques.
3. Après un échec, diagnostiquer puis effectuer au plus deux corrections ciblées avant réévaluation explicite ; escalader en cas de persistance, incompatibilité ou risque croissant. Ne pas abaisser les critères pour déclarer un succès.
4. Mettre à jour `docs/current-state.md` et, pour les changements significatifs, `CHANGELOG.md` avec date, objectif, changement, preuve/commit, verdict et retour arrière si pertinent. Ne pas créer un second journal. Préserver les décisions humaines et leur historique.

## Amélioration continue proportionnée
Boucle courte ci-dessus à chaque mission significative. Boucle longue déclenchée par échec important, répétition, régression, contradiction, changement d'outil, coût disproportionné ou bilan de jalon. Observer les preuves, mesurer selon `docs/roadmap.md`, diagnostiquer (code, environnement, tests ou instructions), proposer le changement minimal, conserver la référence avant, comparer sur cas équivalents, retenir/réviser/annuler selon résultats et capitaliser seulement les enseignements vérifiés et utiles. Indiquer hypothèse, fichier/commit, mesure avant/après, limites, verdict et rollback. Sans référence : non mesuré ; sans test : non testé. Une observation unique ne démontre pas un gain généralisable. Les changements fondateurs, de permissions, de règles globales ou de critères exigent une validation humaine. Arrêter lorsque les critères sont atteints ou le rendement décroît. Pas d'agent, de mémoire parallèle ou de planificateur par défaut.

## Compte rendu à transmettre à ChatGPT
MISSION : objectif et identifiant
STATUT : PASS / PASS WITH RESERVATIONS / PARTIAL / BLOCKED (motiver chaque réserve)
RÉALISÉ : faits, fichiers, commit et état Git si disponible
VÉRIFICATIONS : commandes exécutées, résultats, environnement, références de preuves ; distinguer non testé / échec / non applicable
MESURES : valeurs observées, conditions et référence, sinon non mesuré
ÉCARTS ET RISQUES : exigences non remplies, limites et régressions
JOURNAL / ÉTAT : fichiers effectivement actualisés
PROCHAINE ACTION : une étape et son critère de fin
ARBITRAGE : uniquement si nécessaire, avec options et impact

PASS signifie critères du jalon satisfaits, pas qualification globale. Une réserve bloquant un critère obligatoire interdit de déclarer ce jalon PASS. ChatGPT ne voit pas automatiquement le dépôt ; produire un compte rendu autonome, sans données sensibles.
