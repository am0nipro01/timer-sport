# Architecture proposée, jalons et qualification

Ce document contient des recommandations GUIDE, non des décisions humaines supplémentaires. Le suivi des jalons exécutés et les choix techniques constatés figurent dans [l’état courant](current-state.md).

## Architecture cible
Projet Vite React/TS unique, UI/stockage/préférences partagés. Isoler modules de domaine (configuration, plan des phases, états et événements), adaptateurs minuteur, audio, persistance, wake lock et interface. Une autorité par séance : moteur TS sur Web, moteur Kotlin dans un service Android natif, piloté via plugin Capacitor. Le WebView reflète les snapshots natifs et envoie les commandes ; il ne joue pas les sons et ne lance pas un second moteur sur Android. Partager des fixtures de conformité JSON ou équivalent entre moteurs, pas une couche d'abstraction générique inutile. Prévoir identifiant de séance, séquence/version d'état, commandes idempotentes, lecture d'un snapshot au retour, rejet des événements périmés et transitions atomiques. Pas de framework multi-agent ou de monorepo complexe.

### Contrat temporel à établir en M01
- États : inactif, préparation, effort, repos, pause (phase mémorisée), terminé, arrêté. Temps en ms entières, calcul borné et validé, échéances dérivées du plan et d'une horloge injectée. Afficher les secondes restantes avec arrondi supérieur lorsque positif ; à zéro, transition conforme au plan. Aucun temps négatif.
- Distinguer temps d'entraînement réellement écoulé et progression sur le plan, notamment après saut. En pause, aucun temps de phase ne s'écoule ; définir politique d'affichage total et temps sauté. Définir priorité des commandes en concurrence avec échéance.
- Horloge Android monotone `SystemClock.elapsedRealtime()` incluant veille profonde ; mécanisme de planification et CPU wake lock à qualifier séparément (une horloge ne réveille pas le CPU). Service de premier plan lancé depuis interaction visible, type/permissions justifiés selon SDK et cas d'usage ; aucune audio silencieuse artificielle pour maintenir le processus, aucune demande de permission exacte ou exemption batterie sans justification. Libération des ressources à l'arrêt/fin, politique pause explicitée. Vérifier notification refusée, processus tué, action notification concurrente, politiques OEM ; ne pas assimiler force-stop/redémarrage à un arrière-plan ordinaire.
- Web : horloge monotone adaptée au premier plan, relecture des échéances après callbacks retardés/visibilité ; documenter limites de suspension de l'horloge sur plateforme et comportement après verrouillage/retour. Éviter d'affirmer que Service Worker garantit des alarmes ou une exécution continue ; pas de rattrapage de sons périmés en rafale. Ne pas inventer une garantie après rechargement. Wake lock HTTPS, feature detection, traitement du rejet, libération et réacquisition si séance active et page visible.
- Audio : événements sémantiques ordonnés et dédupliqués par séance/phase/repère ; déverrouillage audio Web depuis geste utilisateur ; ressources locales, format compatible, latence réelle mesurée. Priorité sonore déterministe en cas de phases courtes. Android audio attributes/volume multimédia et focus transitoire appropriés, restauration et respect des autres applications ; ne pas interrompre durablement une musique ni garantir le ducking Web/iPhone. Tester interruption, Bluetooth, refus de focus. Aucun réglage audio avancé.
- Stockage IndexedDB versionné avec migration minimale ; configuration et programmes, langue et préférence de thème ; erreurs gérées, pas d'historique de séances. PWA pré-cache app shell et sons, manifest/icônes, test offline réel, mise à jour sans interrompre une séance ; éviter un mélange d'anciennes et nouvelles ressources. APK ressources autonomes, pas de dépendance au Service Worker pour démarrer.

## Jalons proposés
Les jalons sont séquentiels par défaut ; le suivi décide de la mission suivante d'après les preuves. Les critères de chaque jalon ne dispensent pas de la recette finale.

| Mission | Résultat et critères de fin |
|---|---|
| M00 — Bootstrap | Inventaire local, versions stables et compatibilité vérifiées, environnement et lockfile, squelette minimal React/Vite/Capacitor Android si prérequis, commandes réelles, builds/checks de base, plan du contrat M01 et risques natifs documentés. Pas d'application métier. |
| M01 — Contrat et moteur Web | Arbitrages durée/skip/phase courte, machine d'état et horloge injectée, fixtures partagées, tests déterministes (formule, transitions, pause, saut, longues durées, rattrapage, concurrence, fin), aucune dépendance UI. |
| M02 — Audio et qualification native précoce | Prototyper/valider le service Android, timing écran éteint et audio/focus sur appareil si disponible ; établir politique de notification et énergie, vérifier sons distincts et licences, règles de déduplication et Web Audio. Si appareil absent, signaler réserve et organiser le test avant de généraliser ; ne pas traiter le prototype comme une recette. |
| M03 — Moteur Android et bridge | Implémenter conformité Kotlin sur fixtures, service, notification et actions pause/reprise, snapshot/reconnexion, audio natif, wake locks, libération ; tests JVM/Android et preuves de comportement. Aucun moteur JS actif en parallèle. |
| M04 — JHL | Trois écrans, marque et ressources locales, préparation fixe, durées segmentées, arrêt confirmé, IndexedDB, FR/EN/ES, thèmes et notification automatique. Recette Web et émulateur Android selon la [mission approuvée](../missions/M04.md). |
| M05 — PWA et offline | Intégration du manifeste et des icônes JHL de M04 à la recette d’installation, cache de toutes les ressources, installation sur environnements accessibles, tests hors ligne et mise à jour, Wake Lock avec gestion visibilité, aucun réseau requis ; documenter limites iOS. |
| M06 — Direction artistique et Motion | Identité visuelle validée avant finition définitive, couleurs de phase, thème clair/sombre, toutes animations demandées utiles et reduced motion, profils de fluidité et lisibilité sans dérive temporelle ; recette visuelle mobile/desktop. |
| M07 — Qualification et livraison Android/Web | Régression complète, tests physiques Android et audio/notification/wake lock, APK release signé et installation vérifiée, builds reproductibles, documentation, rapports et réserves. Web/PWA qualifié sur navigateurs accessibles, publication HTTPS uniquement sur autorisation et hébergement choisi ; recette HTTP et offline hébergé. |
| M08 — Recette physique iPhone post-production | Avec iPhone disponible, test Safari et PWA installée, wake lock, hors ligne, audio/Bluetooth/musique, timing et arrière-plan ; distinguer limitations OS acceptées et défauts corrigeables, publier correctifs uniquement autorisés. |

M02/M03 : si blocage natif structurel, résoudre ou arbitrer avant d'investir dans les animations. M07 : la production Web peut être autorisée indépendamment de la livraison APK, si critères Web satisfaits. L'iPhone physique est une réserve acceptée pour Web mais pas une preuve de compatibilité. Ne pas inventer le domaine, la signature ou les accès.

## Matrice minimale de recette
| Axe | Preuve attendue |
|---|---|
| Domaine | N=1 et N>1 ; exemple 31:05 ; durées limites, préparation/repose nuls si autorisés, pas de repos final, phase courte, heures, validation entrées invalides/overflow, dernière série. |
| Timing | Horloge injectée, callbacks retardés, traversée de plusieurs phases, pause/reprise répétées, saut et échéance concurrente, changement horloge système, séance longue virtuelle et essai réel. Comparer à échéances et relever latences. |
| Audio | Ordre exact, nombre et identité des signaux, aucun doublon ni signal obsolète, silence après pause/arrêt selon politique ; écoute physique haut-parleur et Bluetooth, musique et volume multimédia. |
| Android | APK sur téléphone physique (modèle/OS/paramètres notés), verrouillage volontaire, veille, autre application, notification et commandes, retour UI, permission refusée, batterie/ressources libérées, audio avec musique. Documenter limites OEM sans prétendre garantir tous appareils. |
| UI | 3 écrans, thèmes, contraste et labels indépendants des couleurs, clavier/focus Web, cibles tactiles, reduced motion, portrait et autres tailles, confirmation arrêt, temps et phase visibles, fin animée. |
| Stockage/PWA | Nouvelle ouverture après sauvegarde, programmes, données invalides et échec stockage, offline initialement préparé, sons offline, cache mise à jour, test sans réseau (pas seulement cache navigateur), démarrage autonome APK. |
| iPhone | Post-production : Safari + écran d'accueil, premier plan avec écran maintenu, offline, haut-parleur/Bluetooth, musique, timing, comportement verrouillé observé sans exigence d'arrière-plan garanti. |

## Indicateurs et critères proposés à préciser en M01/M02
1. Conformité métier : nombre de scénarios obligatoires réussis / nombre applicables (les non exécutés restent visibles), objectif 100 % pour le jalon applicable, zéro défaut bloquant. Source : rapports test et matrice, par commit/environnement.
2. Précision : écart absolu en ms entre échéance de phase théorique et transition observée, max et p95 sur N transitions ; relever séparément latence de début de son si dispositif de mesure disponible. Test déterministe : zéro erreur d'état et aucun drift cumulé dans le modèle, affichage conforme à l'arrondi ; proposition de budget réel au premier plan : p95 ≤ 100 ms et max ≤ 250 ms pour les transitions sous conditions nominales, à confirmer après mesure instrumentée. Ne pas assimiler timestamp interne à latence audible ni à une mesure externe. Pour Android verrouillé, établir budget spécifique sur prototype et faire arbitrer toute dégradation par rapport au premier plan. Séance longue réelle proposée ≥ 60 min, compléter par simulation ≥ 4 h, sans inventer des mesures.
3. Fiabilité des signaux : événements attendus vs joués (manquants/dupliqués) et ordre, objectif zéro anomalie dans scénarios nominaux qualifiés ; séparer cas Web suspendus non garantis, et cas limites. Vérifier le son audible physiquement ; logs seuls insuffisants.

Garde-fous : zéro dépendance réseau indispensable, absence de ressources actives après fin, aucune régression d'accessibilité/timing due à Motion ; mesurer fluidité et énergie sur un profil documenté (pas de seuil arbitraire prétendument validé). Baseline non mesurée ; aucun test effectué par GUIDE. Les budgets ci-dessus sont propositions, non critères humains déjà validés ; ne pas les assouplir rétroactivement pour masquer un échec.

## Sources de départ (consultées le 11/12/2026)
- Android SystemClock : https://developer.android.com/reference/android/os/SystemClock — horloge monotone incluant deep sleep.
- Android types de service de premier plan : https://developer.android.com/develop/background-work/services/fgs/service-types — type approprié à déclarer selon niveau API ; vérifier contraintes complètes en M00/M02.
- MDN Wake Lock : https://developer.mozilla.org/en-US/docs/Web/API/Screen_Wake_Lock_API — perte et réacquisition liées à visibilité/plateforme.
- MDN autoplay : https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Autoplay — restrictions audio navigateur.

Les versions retenues, les vérifications M00 et leurs limites figurent dans [l’état courant](current-state.md).
