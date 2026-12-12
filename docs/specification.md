# Spécification V1 — référence métier

Les décisions humaines du 11 décembre 2026 et leurs précisions en M04, M04-BIS, M05, M07 et M07-BIS constituent la référence de JHL. Les jalons et les propositions de recette figurent dans [la feuille de route](roadmap.md). [Mission M04](../missions/M04.md) · [Mission M04-BIS](../missions/M04-BIS.md) · [Mission M05](../missions/M05.md) · [Mission M07](../missions/M07.md) · [Mission M07-BIS](../missions/M07-BIS.md)

## 1. Produit et plateformes
Minuteur spécialisé pour musculation, boxe, Muay Thai, HIIT, cardio et entraînement fractionné ; minimaliste, intuitif, moderne, fiable, premium. Android : APK installable directement, fonctionnalités natives, arrière-plan et écran verrouillé, notification persistante, écran maintenu allumé. Web responsive/PWA HTTPS : installation sur écran d'accueil depuis Safari iPhone, expérience proche du natif, hors ligne après installation/cache initial, maintien écran si compatible. Aucune app iOS native V1. Mutualisation maximale dans un projet principal.

Stack validée : React, TypeScript, Vite, shadcn/ui, Tailwind CSS, Motion, Capacitor, Kotlin pour natif Android, IndexedDB pour stockage local, PWA, Service Worker, Screen Wake Lock API. Versions stables maintenues et compatibles à sélectionner au démarrage. Séparer moteur, UI et intégrations. Aucun backend, base distante, compte, authentification, API externe nécessaire, réseau requis pendant l'entraînement. Hébergement Web statique HTTPS ; ressources et sons locaux ; architecture proportionnée.

## 2. Configuration et durée

- Entre 1 et 99 séries. L’effort et le repos se règlent en trois segments de deux chiffres, de 00 à 23 heures, de 00 à 59 minutes et de 00 à 59 secondes. L’effort dure au minimum une seconde et le repos peut durer zéro seconde.
- Configuration affiche les durées sur une surface blanche commune et propose un ajustement rapide à la seconde. Toucher une durée ouvre le Duration Picker officiel SmoothUI dans un Dialog shadcn/ui. Les segments permettent la saisie directe, le glissement horizontal, la navigation au clavier, la validation et l’annulation.
- JHL applique une préparation fixe de cinq secondes, uniquement avant le premier effort. Le champ de préparation est retiré de la configuration et de la création ou modification d’un programme. À l’ouverture et au chargement d’un programme, la même règle s’applique.
- La durée prévisionnelle est recalculée immédiatement à partir du plan M01. Elle vaut 5 + N×E + (N−1)×R, au maximum 24 heures. Le dernier effort termine la séance. Avec 8 séries, 180 s d’effort et 60 s de repos, le total est de 31 min 05 s.
- Les commandes suivent [le contrat temporel M01](m01-contrat-temporel.md), dont le saut jusqu’au prochain effort, le maintien de la pause lors d’un saut et l’indisponibilité du saut au dernier effort.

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

Android : maintien du minuteur et des sons en arrière-plan, écran volontairement éteint/verrouillé, autre app au premier plan et musique simultanée. La notification persistante affiche le temps restant, la phase et la progression des séries. Elle propose Pause et Reprendre. Toucher la notification ouvre JHL, où le saut et l’arrêt confirmé sont disponibles. Sur Android 13 et ultérieur, le système présente automatiquement la demande au premier démarrage pertinent lorsque l’autorisation manque. JHL mémorise la première demande. Après un refus, la séance et ses commandes restent utilisables au premier plan. La notification reprend la langue choisie dans JHL, y compris si la WebView est fermée. Sur le Web et l’iPhone, l’usage V1 est prévu au premier plan et la continuité en arrière-plan ou sous verrouillage reste non garantie.

Le maintien de l’écran utilise le verrou natif Android et Screen Wake Lock sur le Web compatible. Le Web demande le verrou pendant une séance active et visible, le rétablit après reprise ou retour visible, et le libère à la pause, à la fin, à l’arrêt ou lorsque la page est masquée. La recette iPhone physique suit la publication.

## 5. Écrans et navigation

1. **Configuration.** Séries, effort, repos et sauvegarde. Le bouton Démarrer intègre le total prévisionnel. La dernière configuration valide est restaurée automatiquement.
2. **Entraînement.** Phase, compte à rebours dominant, série actuelle/total, progression, prochaine phase, temps actif et restant, pause/reprise, saut et arrêt avec confirmation attachée à la séance. Le temps actif exclut les pauses et les durées sautées. Le restant tient compte des sauts. La réussite est un état de cet écran.
3. **Programmes.** Chaque programme local contient un identifiant, un nom, des séries et les durées d’effort et de repos. L’utilisateur peut créer, charger, renommer, modifier et supprimer après confirmation.
4. **Paramètres.** Langue et apparence. La navigation inférieure présente Minuteur, Programmes et Paramètres. L’entraînement s’ouvre au départ de la séance et occupe toute la fenêtre.

IndexedDB conserve les programmes, la dernière configuration valide, la langue et le choix de thème. La reconnexion Android lit le service natif via le bridge. Après un rechargement Web, un force-stop ou un redémarrage, la configuration reste disponible pour un nouveau départ.

## 6. Identité, langues et animations

Le nom commercial est **JHL**. Le monogramme officiel M07-BIS fusionne J, H et L, en noir sur fond blanc pour les icônes d’application. Le titre Web, le nom Android, les notifications et les métadonnées PWA portent le même nom. L’interface JHL propose le français par défaut, l’anglais et l’espagnol même lorsque le téléphone utilise une autre langue. Paramètres présente les drapeaux locaux de France, du Royaume-Uni et d’Espagne. Les noms de programmes restent ceux saisis par l’utilisateur. [Identité M07-BIS](../missions/M07-BIS.md#3-respect-du-logo-fourni)

La maquette jointe à M04-BIS guide l’interface. Les composants shadcn/ui adaptés avec Tailwind sont prioritaires. SmoothUI est autorisé pour un besoin identifié et sous réserve de licence et de compatibilité. Inter est embarquée localement. Les cibles tactiles larges et les zones sûres mobiles sont conservées. Les phases associent un libellé et une palette, bleue en préparation, verte en effort et orange en repos. Les verts validés sont `#4C953F` et `#63C050`. Le thème initial suit la préférence du système, puis le choix explicite prime. [Inventaire](m04-bis-component-inventory.md)

Motion anime l’apparition des écrans et dialogues, les commandes, les phases et les séries selon la préférence de mouvement du système. La vague à deux couches, avancée en M04-BIS, indique série actuelle ÷ total, zéro en préparation et la même valeur au repos associé. Elle se fige en pause et s’arrête quand la page est masquée. L’animation de réussite suit l’état terminé du moteur. Le signal de fin et l’état terminé appartiennent au moteur. [Direction artistique](design-direction.md)

## 7. Hors ligne
Après préparation connectée du cache, la PWA doit démarrer hors ligne avec le minuteur, les sons, les animations, les programmes, la dernière configuration, les thèmes et les langues. Une mise à jour conserve les séances et les données locales. L’APK Android demeure autonome. Le porteur a validé le rendu M04-BIS et autorisé la publication M05 sur Cloudflare Workers avec Static Assets et le plan gratuit. Cette autorisation avance la publication Web, tandis que la livraison APK de production suit son propre jalon. [Publication M05](m05-deploiement.md)

## 8. Validation et livraison
Tests généraux : calcul, préparation, effort/repos, audio des comptes à rebours, dernière série, fin sans repos, pause/reprise, saut, confirmation arrêt, précision, longues séances, stockage, programmes, hors ligne, animations, tailles d'écran.

M04 et M04-BIS utilisent un APK debug sur émulateur pour qualifier les parcours. M04-BIS soumet les captures comparées et l’animation réelle au porteur pour approbation visuelle. En M07, installer l’APK de production signé sur un Xiaomi 17 physique. Qualifier les commandes et notifications, l’arrière-plan, la continuité lors d’une courte séance sous verrouillage, la fin naturelle et le démarrage hors ligne. Mesurer les échéances et relever les soumissions au lecteur natif via les traces existantes. L’identifiant `com.l0rdtek.jhl` est validé pour JHL 1.0.0, `versionCode` 2, SDK 26 minimum et 37 cible.

Sur décision du porteur en M07, la séance physique de 60 minutes, le maintien d’écran hors USB, la qualification acoustique physique, Bluetooth, la coexistence musicale, l’énergie, l’autonomie de la batterie et la campagne dédiée de libération des ressources sont non exigés pour la livraison. Les tests existants couvrent les mécanismes de cycle de vie. Les preuves et limites historiques conservent leur date et leur contexte.

Avant la republication Web M07 sur Workers Free, vérifier le minuteur, le cache, l’installation, les sons, le Wake Lock sur les environnements disponibles et la mise à jour sans interruption de séance. Rejouer la recette sur l’origine HTTPS après publication. La recette iPhone physique suit en M08 avec Safari, ouverture depuis l’écran d’accueil, Wake Lock, hors ligne, sons, Bluetooth, musique, atténuation éventuelle, arrière-plan et précision. La publication Web précède ces vérifications physiques iPhone.

Livrables finaux : code complet, Web responsive et PWA installable, Android et APK, sons intégrés, UI claire/sombre, documentation technique, compilation/déploiement, tests automatisés, rapport de qualification, Web en production, réserves techniques.

## 9. Priorités et exclusions
Ordre : 1 précision/fiabilité ; 2 phases/séries ; 3 audio ; 4 Android arrière-plan ; 5 ergonomie ; 6 hors ligne ; 7 design ; 8 animations ; 9 performances/énergie ; 10 qualification multiplateforme. Pas de comptes, auth, backend, cloud, historique, statistiques, social, classement, coaching, IA, personnalisation audio, réglages audio avancés, app iOS native.

## 10. Arbitrages ouverts

L’identité Android et les versions SDK de JHL 1.0.0 sont fixées en M07. Les conditions de la recette physique iPhone seront précisées en M08 selon l’appareil disponible. Un domaine personnalisé reste hors du périmètre M07.
