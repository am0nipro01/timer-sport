# Spécification V1 — référence métier

Source : cahier des charges fourni et déclaré validé par le porteur du projet le 11 décembre 2026. Les exigences ci-dessous sont des décisions humaines, pas des fonctionnalités déjà implémentées. Nom de travail : Interval Timer. Les propositions d'architecture et seuils de recette figurent séparément dans `roadmap.md`.

## 1. Produit et plateformes
Minuteur spécialisé pour musculation, boxe, Muay Thai, HIIT, cardio et entraînement fractionné ; minimaliste, intuitif, moderne, fiable, premium. Android : APK installable directement, fonctionnalités natives, arrière-plan et écran verrouillé, notification persistante, écran maintenu allumé. Web responsive/PWA HTTPS : installation sur écran d'accueil depuis Safari iPhone, expérience proche du natif, hors ligne après installation/cache initial, maintien écran si compatible. Aucune app iOS native V1. Mutualisation maximale dans un projet principal.

Stack validée : React, TypeScript, Vite, shadcn/ui, Tailwind CSS, Motion, Capacitor, Kotlin pour natif Android, IndexedDB pour stockage local, PWA, Service Worker, Screen Wake Lock API. Versions stables maintenues et compatibles à sélectionner au démarrage. Séparer moteur, UI et intégrations. Aucun backend, base distante, compte, authentification, API externe nécessaire, réseau requis pendant l'entraînement. Hébergement Web statique HTTPS ; ressources et sons locaux ; architecture proportionnée.

## 2. Configuration et durée
- Nombre total de séries N ; durée d'effort par série E ; durée de repos R ; préparation P (5 s par défaut). Saisie heures/minutes/secondes.
- Préparation uniquement avant premier effort, jamais de repos après dernier effort. Durée totale prévisionnelle P + N×E + (N−1)×R, recalcul immédiat après modification. Exemple N=8, E=180 s, R=60 s, P=5 s : 1865 s, soit 31 min 05 s.
- Bornes de saisie, valeurs nulles autorisées et comportement manuel précis à arbitrer. Ne pas figer des valeurs non validées sans les identifier comme propositions.

## 3. Cycle et audio
| Phase / événement | Exigence visuelle et sonore |
|---|---|
| Préparation | Bleu ; compte à rebours sonore ; départ automatique de la série 1. |
| Début effort | Vert ; signal de départ distinct ; temps restant et série actuelle. |
| Trois dernières secondes effort non final | Trois bips successifs ; transition automatique repos. |
| Début repos | Orange ; signal distinct d'arrêt ; temps restant. |
| Trois dernières secondes repos | Trois bips de préparation à la reprise ; effort suivant automatique. |
| Trois dernières secondes effort final | Bips spécifiques distincts des efforts ordinaires. |
| Fin | Alarme finale distinctive, animation dédiée, indication de toutes séries terminées, aucun repos. |

Sons prédéfinis, locaux, reconnaissables en environnement sportif ; haut-parleurs et casques/écouteurs Bluetooth ; musique simultanée et atténuation temporaire avec rétablissement du volume normal lorsque la plateforme le permet. Volume dépendant du volume multimédia du téléphone. Pas de réglage indépendant, import, bibliothèque de sons ni personnalisation avancée des sons/vibrations. Compatibilité du mixage et atténuation à vérifier, spécialement iPhone. Les règles aux frontières pour phases très courtes restent à spécifier/tester sans générer de doublons.

## 4. Exécution et contrôles
Après lancement, déroulement automatique. Pause, reprise, passage manuel à la série suivante, arrêt définitif uniquement après confirmation systématique. Commandes tactiles grandes/lisibles. Précision prioritaire : références temporelles fiables et échéances calculées ; pas de compteur simplement décrémenté toutes les secondes. Gestion des transitions, pause/reprise, saut, visibilité, retards et séances de plusieurs heures ; animations jamais source de vérité.

Android : maintien du minuteur et des sons en arrière-plan, écran volontairement éteint/verrouillé, autre app au premier plan et musique simultanée. Notification persistante : temps restant, phase, progression des séries, pause/reprise. Mécanismes natifs appropriés. Web/iPhone : arrière-plan et verrouillage non garantis, limitation V1 acceptée ; usage prévu au premier plan.

Maintien de l'écran : Android natif et Screen Wake Lock Web compatible ; acquisition au démarrage, rétablissement au retour visible si nécessaire, libération à la fin/arrêt, aucune conservation inutile hors séance. Compatibilité iPhone physique à vérifier après production.

## 5. Trois écrans principaux
1. Configuration : nombre de séries, durée effort, durée repos, préparation, total prévu, lancement, sauvegarde programme, restauration automatique des derniers paramètres.
2. Entraînement : phase, compte à rebours dominant, série actuelle/total, progression, prochaine phase, temps total écoulé et restant, pause/reprise, passage à la série suivante, arrêt. État de fin dans cet écran, sans ajouter un quatrième écran principal.
3. Programmes : configurations réutilisables enregistrées localement (ex. Boxe, Muay Thai, Musculation, HIIT, Cardio), hors ligne. Fonction secondaire sans complexité excessive. Sauvegarde automatique de la dernière configuration entre ouvertures, sans compte ni synchronisation. Les opérations précises de gestion des programmes restent à définir de façon minimale.

## 6. Design et animations
Direction premium, sportive, minimaliste, moderne, épurée, immersive et intuitive. Personnaliser shadcn/ui avec Tailwind, identité propre, pas de rendu générique. Bleu préparation, vert effort, orange repos ; contraste, libellés, éléments graphiques indépendants de la couleur. Thèmes clair/sombre cohérents, typographie lisible, très grand chrono, cibles tactiles, adaptation aux tailles d'écran, mobile-first.

Motion : transitions d'écran et chromatiques, apparition des composants, progression circulaire, animation des chiffres, pulsations des trois dernières secondes, changement de série, micro-interactions, pause/reprise, fin. Étudier les techniques pertinentes sans surenchère. Fluidité, consommation maîtrisée, réduction des animations selon préférences système, lisibilité permanente, commandes jamais retardées et aucune influence sur le timing.

## 7. Hors ligne
Après cache initial ou installation PWA : config, minuteur, sons, animations, programmes, sauvegarde dernière config, thèmes disponibles intégralement hors réseau. Ressources indispensables embarquées ; aucune ressource distante requise pour une séance. Android APK autonome.

## 8. Validation et livraison
Tests généraux : calcul, préparation, effort/repos, audio des comptes à rebours, dernière série, fin sans repos, pause/reprise, saut, confirmation arrêt, précision, longues séances, stockage, programmes, hors ligne, animations, tailles d'écran.

Android physique avant livraison APK : installation, arrière-plan, écran verrouillé, écran maintenu, notification, écouteurs Bluetooth, musique simultanée, atténuation, volume multimédia, stabilité. Web/PWA avant production : navigateurs ciblés, installation, cache, hors ligne, mobile, sons, minuteur, wake lock sur environnements disponibles. iPhone physique après production : installation Safari, wake lock, hors ligne, sons, Bluetooth, musique, ducking éventuel, arrière-plan, précision. Aucun iPhone disponible selon l'utilisateur ; ce manque ne bloque pas production Web, mais toute capacité non qualifiée reste explicitement non garantie.

Livrables finaux : code complet, Web responsive et PWA installable, Android et APK, sons intégrés, UI claire/sombre, documentation technique, compilation/déploiement, tests automatisés, rapport de qualification, Web en production, réserves techniques.

## 9. Priorités et exclusions
Ordre : 1 précision/fiabilité ; 2 phases/séries ; 3 audio ; 4 Android arrière-plan ; 5 ergonomie ; 6 hors ligne ; 7 design ; 8 animations ; 9 performances/énergie ; 10 qualification multiplateforme. Pas de comptes, auth, backend, cloud, historique, statistiques, social, classement, coaching, IA, personnalisation audio, réglages audio avancés, app iOS native.

## 10. Arbitrages ouverts
Nom commercial, logo, identité, palette détaillée, typographie, sons, versions exactes des dépendances, systèmes/navigateurs minimaux, limites de durées/nombre de séries, comportement manuel série suivante, hébergement/domaine, qualification iPhone. À préciser au jalon pertinent, sans bloquer M00. Autres détails nécessaires non exprimés : phases nulles ou très courtes, affichage écoulé en pause/saut, comportement après fermeture forcée ou rechargement, politique wake lock en pause et opérations programmes. Ces questions ne sont pas de nouvelles fonctionnalités. Distinguer une proposition de la décision approuvée ; ne pas promettre survie après force-stop/redémarrage ou récupération de séance non prévue.
