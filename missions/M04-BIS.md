# MISSION M04-BIS — Refonte graphique intégrale de JHL

## 1. Contexte et objectif

La mission M04 a livré les fonctionnalités de JHL avec succès. Cependant, le porteur du projet rejette la direction artistique et le rendu graphique de l'application.

L'interface actuelle ne correspond pas à la maquette de référence.

Cette mission consiste à refondre intégralement l'interface graphique de JHL en reproduisant fidèlement la direction artistique de la maquette fournie directement avec cette mission.

Le résultat doit être visuellement proche de la référence, tout en respectant les fonctionnalités spécifiques de JHL.

Il ne s'agit pas de produire une nouvelle interprétation artistique.

## 2. État de référence

- Application : JHL.
- Répertoire : `/home/amodo/dev/interval-timer-bootstrap`.
- Dépôt : `https://github.com/am0nipro01/timer-sport`.
- Branche principale : `main`.
- HEAD de référence : `97903b91d8979ecdd76eec04261b1885cd2bb81d`.
- M00 : PASS.
- M01 : PASS.
- M02 : PARTIAL.
- M03 : PASS WITH RESERVATIONS.
- M04 : fonctionnalités qualifiées, rendu graphique rejeté par le porteur.

Baseline de non-régression :

- 86 tests Node.
- 17 parcours Playwright.
- 49 tests JVM Android.
- 10 tests historiques M02.
- 19 fixtures temporelles communes.

Lire intégralement :

- `AGENTS.md`
- `docs/specification.md`
- `docs/design-direction.md`
- `docs/current-state.md`
- `docs/roadmap.md`
- `docs/m04-qualification.md`
- `missions/M04.md`
- Les composants et écrans actuels.
- Les captures M04.
- La maquette graphique jointe à cette mission.

Archiver cette mission dans `missions/M04-BIS.md`.

## 3. Périmètre strict

Intervenir uniquement sur :

- La direction artistique.
- La disposition des écrans.
- La typographie.
- Les composants visuels.
- La navigation.
- L'ergonomie.
- Les couleurs.
- Les animations.
- Le regroupement des préférences dans Paramètres.

Ne pas réécrire :

- Le moteur TypeScript.
- Le moteur Kotlin.
- Le service Android.
- Le bridge Capacitor.
- Le contrat temporel.
- La logique audio.
- La logique métier des programmes.
- La couche IndexedDB, sauf adaptation minimale indispensable à la navigation.

Préserver toutes les fonctionnalités validées.

## 4. Source de vérité graphique

La maquette fournie par le porteur est la référence graphique principale et obligatoire.

Elle présente trois téléphones :

- À gauche : écran Configuration.
- Au centre : écran promotionnel de bienvenue, à ignorer.
- À droite : écran Entraînement vert, à reproduire fidèlement.

Ne pas reproduire le téléphone physique, son cadre, son encoche, son heure système ou les éléments promotionnels.

Reproduire le contenu réel de l'application.

Analyser précisément :

- La disposition.
- Les proportions.
- La hiérarchie visuelle.
- La typographie.
- Les graisses.
- Les tailles.
- Les espacements.
- Les rayons.
- Les couleurs.
- Les boutons.
- La navigation.
- L'occupation verticale de l'écran.

La maquette prime sur les anciennes propositions graphiques de M04.

Ne pas utiliser les références Seconds Pro, SmartWOD ou Apple Watch pour remplacer cette direction artistique.

Conserver une copie locale de la référence et documenter les mesures effectuées. Ne publier l'image originale dans le dépôt public que si ses droits de redistribution sont établis.

## 5. Règles impératives concernant les composants

### 5.1. Shadcn/ui en priorité

Catalogue officiel :

https://ui.shadcn.com/docs/components

Registre :

https://ui.shadcn.com/docs/registry

MCP :

https://ui.shadcn.com/docs/mcp

Lorsqu'un composant est nécessaire :

1. Rechercher d'abord son équivalent dans shadcn/ui.
2. Examiner son code et ses variantes.
3. Récupérer le véritable composant.
4. L'adapter graphiquement à la maquette avec Tailwind CSS.

Ne pas recréer une primitive graphique lorsqu'un composant adapté existe.

Réutiliser les composants officiels déjà présents lorsqu'ils répondent au besoin.

### 5.2. SmoothUI autorisé sous conditions

Catalogue :

https://smoothui.dev/docs/components

Le porteur autorise désormais l'utilisation conjointe de shadcn/ui et SmoothUI.

SmoothUI peut être utilisé lorsqu'il apporte :

- Un composant absent de shadcn/ui.
- Une meilleure ergonomie.
- Une animation pertinente.
- Un comportement plus adapté au besoin.

Ne pas utiliser SmoothUI pour remplacer inutilement les composants officiels shadcn/ui.

Documenter chaque composant SmoothUI retenu et la raison de son utilisation.

Vérifier sa licence, ses dépendances et sa compatibilité avant installation.

### 5.3. Animations

Documentation officielle :

https://motion.dev/docs/react

Utiliser Motion pour les animations simples et avancées.

Consulter les exemples et API officiels avant toute implémentation.

Ne pas ajouter GSAP, Framer Motion en doublon, Lottie ou une autre bibliothèque d'animation.

Si un composant SmoothUI dépend d'une autre bibliothèque d'animation, ne pas le retenir en l'état.

Les primitives graphiques doivent provenir des bibliothèques autorisées. La composition des écrans et le rendu spécifique de la vague peuvent être développés pour répondre à la référence validée.

### 5.4. Traçabilité

Produire un inventaire indiquant, pour chaque composant :

- Son nom.
- Sa bibliothèque.
- Son URL source.
- Sa version ou référence.
- Son usage dans JHL.
- Les personnalisations apportées.
- Sa licence.

Ne pas prétendre avoir récupéré un composant officiel si son implémentation a été recréée.

## 6. Interdictions graphiques

Supprimer les défauts visuels de M04 :

- Cadres dans des cadres.
- Cartes imbriquées.
- Bordures excessives.
- Badges décoratifs inutiles.
- Panneaux surdimensionnés.
- Icônes ajoutées sans nécessité.
- Fonds gris bleutés non conformes à la référence.
- Boutons arbitrairement colorés.
- Chronomètre enfermé dans une carte.
- Barre de progression horizontale dans l'écran Entraînement.
- Accumulation de réglages sur les écrans principaux.
- Espaces vides mal exploités.
- Apparence générique de dashboard Web.

Ne pas confondre utilisation de shadcn/ui et reproduction de son style par défaut.

Le rendu doit ressembler à une application mobile sportive native, simple et premium.

## 7. Typographie

La police utilisée dans la maquette constitue la référence visuelle.

Rechercher une famille dont les caractéristiques correspondent à cette référence.

Analyser :

- Forme des chiffres.
- Largeur des chiffres.
- Forme des lettres.
- Graisses.
- Espacements.
- Hauteur des caractères.
- Proportions du chronomètre.
- Densité des libellés.

Comparer notamment Manrope, Inter et les autres familles Google Fonts réellement proches.

Ne pas conserver Manrope uniquement parce qu'elle a été sélectionnée en M04.

La police exacte de la référence n'étant pas identifiée avec certitude, ne pas prétendre l'avoir retrouvée sans preuve.

Retenir la famille et les graisses les plus proches visuellement.

Utiliser des chiffres tabulaires.

Embarquer les polices et leurs licences localement.

Le chronomètre doit être large, lisible et visuellement dominant, comme dans la maquette.

Ne pas ajouter une typographie décorative étrangère à la référence.

## 8. Architecture des écrans

La nouvelle navigation comporte :

1. Configuration / Minuteur.
2. Programmes.
3. Paramètres.
4. Entraînement.

La navigation inférieure présente uniquement :

- Minuteur.
- Programmes.
- Paramètres.

L'écran Entraînement est un parcours immersif qui s'ouvre au démarrage d'une séance.

La navigation inférieure disparaît pendant l'entraînement.

Aucun écran promotionnel de bienvenue.

Aucun écran Historique.

Aucun compte utilisateur.

Aucune statistique supplémentaire.

## 9. Écran Configuration

Reproduire la disposition du téléphone de gauche.

### En-tête

- Titre simple, noir et dominant en thème clair.
- Action discrète de sauvegarde du programme, représentée par une icône Lucide appropriée.
- Aucun ensemble de réglages linguistiques ou de thème dans l'en-tête.

### Fond et surfaces

Utiliser comme références relevées dans la maquette :

- Fond principal : `#F2F1F6`.
- Surfaces des blocs : `#FFFFFF`.
- Texte principal : noir ou quasi-noir.

Conserver les proportions et espacements observés.

### Séries

Bloc blanc unique contenant :

- Libellé centré.
- Bouton moins.
- Nombre de séries dominant au centre.
- Bouton plus.

Pas de cadre autour du nombre.

Pas d'icône décorative.

Pas de sous-carte.

Respecter les bornes existantes de 1 à 99.

### Effort et repos

Créer un bloc blanc commun contenant les deux lignes, séparées par un trait discret.

Chaque ligne reprend la structure de la maquette :

- Libellé de phase.
- Bouton moins.
- Durée au centre.
- Bouton plus.

Les durées sont affichées avec une typographie dominante.

Toucher la durée ouvre le sélecteur détaillé.

Ne pas afficher en permanence trois petits champs encadrés comme dans M04.

Les couleurs des libellés restent cohérentes avec les phases de JHL. Ne pas modifier le code couleur métier pour reproduire une incohérence éventuelle de la maquette.

### Préparation

La préparation reste fixée automatiquement à cinq secondes avant le premier effort.

Aucun champ, réglage ou bouton de préparation dans Configuration.

### Démarrage

Reproduire le bouton noir de la référence :

- Icône de lecture.
- Libellé Démarrer.
- Durée totale alignée à droite.
- Texte blanc.
- Largeur importante.
- Position basse dans l'écran.

Ne pas créer une carte de durée totale indépendante.

Le calcul de la durée totale reste inchangé.

## 10. Sélecteur de durée — remplacement obligatoire

Le sélecteur actuel de M04 doit être remplacé.

Utiliser le véritable composant Duration Picker de SmoothUI :

https://smoothui.dev/docs/components/duration-picker

Récupérer son implémentation depuis le registre officiel SmoothUI.

Vérifier la commande d'installation documentée pour la version utilisée.

Exemple de commande proposée par sa documentation :

`npx smoothui-cli add duration-picker`

Privilégier l'import par le CLI shadcn si le registre et la configuration existante le permettent.

Ne pas recréer un sélecteur équivalent à partir de champs HTML personnalisés.

Ne pas conserver l'ancien composant simplement en modifiant ses couleurs.

### Intégration

Le Duration Picker s'ouvre lorsque l'utilisateur touche la durée d'effort ou de repos.

Utiliser un Dialog ou Drawer officiel shadcn/ui pour présenter le composant, selon le comportement le plus naturel sur mobile.

Le sélecteur contient :

- Heures.
- Minutes.
- Secondes.

Il doit permettre :

- Saisie rapide.
- Manipulation tactile.
- Modification précise.
- Navigation clavier.
- Validation.
- Annulation.

Conserver les mécanismes natifs pertinents du composant.

Adapter uniquement son apparence et son raccordement au contrat métier.

### Contraintes

- Heures : 0 à 23.
- Minutes et secondes : 0 à 59.
- Effort minimal : 1 seconde.
- Repos nul autorisé.
- Total maximal : 24 heures.
- Préparation fixe de cinq secondes.

Tester réellement le composant sur Chromium et Android émulateur.

Vérifier notamment le fonctionnement tactile, le clavier numérique et l'absence de conflit avec le défilement.

Si un défaut du composant empêche son utilisation, documenter précisément le problème et la correction minimale possible. Ne pas le remplacer silencieusement par une création maison.

## 11. Écran Entraînement — priorité absolue

Cet écran est le principal élément graphique de JHL.

Il doit être extrêmement proche du téléphone vert situé à droite de la maquette.

### 11.1. Surface immersive

La couleur de phase occupe tout l'espace disponible.

Aucune carte autour du chronomètre.

Aucune bordure autour de la vague.

Aucun fond neutre apparent autour de la zone d'entraînement.

Aucun en-tête JHL.

Aucun sélecteur de langue.

Aucun bouton de thème.

Aucune navigation inférieure.

### 11.2. Structure

En haut :

- Bouton de fermeture à gauche.
- Temps restant total centré.
- Libellé discret au-dessus du temps restant.

Au centre :

- Nom de la phase.
- Numéro de série, par exemple `EFFORT 5/8`.
- Chronomètre blanc de très grande taille.

En bas :

- Bouton principal blanc Pause/Reprendre.
- Bouton de passage à la série suivante.

Conserver des surfaces tactiles généreuses.

Ne pas ajouter de bouton permettant de revenir à une série précédente.

Ne pas ajouter de commande de volume.

Le temps actif écoulé et la prochaine phase doivent rester disponibles conformément à la spécification, mais leur présentation doit être secondaire et discrète. Ne pas créer un panneau supplémentaire pour les afficher.

### 11.3. Palette exacte de l'effort

Les deux couleurs dominantes ont été relevées directement dans la maquette fournie :

- Partie supérieure : `#4C953F`.
- Partie inférieure : `#63C050`.

Ces deux verts remplacent les anciennes propositions.

Ne pas choisir un autre vert.

Ne pas utiliser un vert pastel.

Ne pas ajouter de carte verte sur fond blanc.

La couleur principale du texte et du chronomètre reste blanche.

Conserver la fidélité chromatique de la référence tout en vérifiant la lisibilité et les contrastes.

## 12. Animation de vague — référence officiellement validée

Avancer dans cette mission l'implémentation de la vague initialement prévue en M06.

Le porteur a validé précisément la démonstration interactive présentée par ChatGPT.

Cette animation doit être reproduite fidèlement, et non remplacée par une autre animation de progression.

### 12.1. Rendu attendu

- Deux couches ondulantes superposées.
- Ondulation douce, fluide et continue.
- Remplissage vertical du bas vers le haut.
- Surface colorée immersive.
- Transition progressive entre les niveaux.
- Changement fluide de couleur entre les phases.
- Chronomètre et commandes toujours au-dessus de la vague.
- Aucun indicateur de progression horizontal supplémentaire.

### 12.2. Progression

La hauteur de la vague représente la série actuelle divisée par le nombre total de séries.

Elle ne représente pas le temps restant dans l'effort ou le repos.

Pour huit séries :

| Série | Remplissage |
|---|---:|
| 1/8 | 12,5 % |
| 2/8 | 25 % |
| 3/8 | 37,5 % |
| 4/8 | 50 % |
| 5/8 | 62,5 % |
| 6/8 | 75 % |
| 7/8 | 87,5 % |
| 8/8 | 100 % |

La vague conserve son niveau pendant le repos associé à la série.

La préparation commence à 0 %.

La dernière série peut être remplie à 100 % avant la fin effective de l'entraînement.

L'animation de réussite ne se déclenche que lorsque le moteur confirme l'état `finished`.

### 12.3. Couleurs par phase

Utiliser exactement le même écran, la même structure et le même mécanisme de vague pour les trois phases.

| Phase | Partie supérieure | Partie inférieure |
|---|---|---|
| Préparation | `#24599C` | `#4C98ED` |
| Effort | `#4C953F` | `#63C050` |
| Repos | `#A64C1C` | `#F39840` |

Les couleurs bleues et orange reprennent la référence précédemment validée.

Les verts proviennent directement de la maquette.

Le passage d'une phase à l'autre doit produire une transition chromatique fluide, sans changement brutal de disposition.

Pendant la préparation, le niveau de 0 % implique que seule la couleur supérieure reste principalement visible. Ne pas fausser la progression des séries pour rendre la vague plus visible.

### 12.4. Paramètres techniques de référence

La démonstration validée utilise les paramètres suivants :

```js
level += (target - level) * 0.065

const y = height * (1 - level)

const amp = 11 * Math.min(
  1,
  level * 10,
  (1 - level) * 10
)

const waveY =
  y + amp * Math.sin(
    x / width * Math.PI * 2 +
    time / 1300 +
    layer * 1.7
  )
```

Deux couches :

- Première couche : opacité 0,45.
- Seconde couche : opacité 0,88.

Le déphasage entre les deux couches est de 1,7 radian.

Le DPR du Canvas de référence est limité à 2.

La vague de la référence verte utilise deux aplats dominants. Ne pas introduire de dégradés spectaculaires, reflets, textures ou effets lumineux qui modifieraient son apparence.

### 12.5. Implémentation Motion

Utiliser les outils Motion appropriés :

- Motion Values.
- Transformations interpolées.
- `useAnimationFrame`.
- Animations de couleur.
- Transitions.
- Gestion du mouvement réduit.

Le rendu graphique peut utiliser un Canvas ou un SVG piloté par Motion.

Les paramètres de la démonstration constituent la référence visuelle.

Adapter les calculs à la fréquence de rafraîchissement pour obtenir un comportement comparable sur 60 et 120 Hz.

Ne pas créer une boucle d'animation concurrente avec le moteur temporel.

### 12.6. Pause et cycle de vie

Lorsque la séance est en pause :

- Figer la progression.
- Suspendre l'ondulation.
- Conserver la phase et la couleur correspondantes.
- Afficher Reprendre.

Lorsque l'écran n'est plus visible :

- Suspendre les animations graphiques inutiles.

Lorsque l'application revient au premier plan :

- Reprendre l'affichage à partir du snapshot courant.

Respecter `prefers-reduced-motion`.

L'animation n'a aucune influence sur les échéances, les signaux sonores ou les transitions métier.

## 13. Écran Programmes

Redessiner l'écran Programmes en reprenant la même identité que Configuration.

Conserver les fonctionnalités existantes :

- Liste des programmes.
- Chargement.
- Création.
- Renommage.
- Modification.
- Suppression confirmée.

Privilégier une liste propre et compacte.

Afficher le nom du programme et ses informations essentielles.

Utiliser les composants shadcn/ui adaptés pour les actions et dialogues.

Éviter une grande carte par programme contenant plusieurs autres cartes.

L'état vide doit rester simple, sans illustration promotionnelle ni texte superflu.

## 14. Écran Paramètres

Créer un écran Paramètres dédié.

Déplacer toutes les préférences générales actuellement dispersées dans les autres écrans.

### Langue

- Français avec drapeau français.
- English avec drapeau britannique.
- Español avec drapeau espagnol.

Utiliser les SVG locaux existants.

Conserver la préférence enregistrée et la traduction des notifications natives.

### Apparence

- Thème clair.
- Thème sombre.
- Préférence système si déjà prise en charge.

Utiliser les composants officiels shadcn/ui adaptés.

SmoothUI peut être retenu lorsqu'un composant présente un avantage ergonomique ou visuel pertinent.

### Restrictions

Ne pas ajouter :

- Réglage de préparation.
- Réglage indépendant du volume.
- Bouton d'autorisation des notifications.
- Statistiques.
- Historique.
- Préférences non demandées.

Les notifications restent automatiques selon les règles Android déjà mises en œuvre.

## 15. Navigation inférieure

Reproduire le principe de navigation du téléphone de gauche.

Trois destinations :

- Minuteur.
- Programmes.
- Paramètres.

Utiliser Lucide pour les icônes.

Conserver :

- Icônes simples.
- Libellés courts.
- État actif clairement identifiable.
- Éléments inactifs plus discrets.
- Fond cohérent avec la référence.
- Respect des zones de sécurité.

Ne pas transformer chaque destination en bouton flottant encadré.

La navigation disparaît pendant l'entraînement.

Préserver l'accessibilité et le comportement du bouton Retour Android.

## 16. Identité JHL

Conserver le nom JHL.

Conserver le principe du logo typographique :

- JHL.
- Noir sur fond blanc.
- Minimaliste.
- Premium.

Ne pas créer de nouvelle identité commerciale.

Ne pas multiplier les occurrences du logo à l'intérieur des écrans lorsque cela nuit à la fidélité de la maquette.

Le logo et les icônes de lancement doivent rester cohérents avec l'ensemble.

## 17. Thèmes clair et sombre

Le thème clair doit reproduire aussi fidèlement que possible la maquette fournie.

Décliner ensuite la même identité en thème sombre.

Le thème sombre doit conserver :

- Les mêmes proportions.
- La même hiérarchie.
- Les mêmes composants.
- Les mêmes espacements.
- La même simplicité.

Pendant l'entraînement, les couleurs des phases restent dominantes indépendamment du thème.

Ne pas assombrir arbitrairement les verts validés.

## 18. Animations complémentaires

Utiliser Motion lorsque pertinent pour :

- Ouverture du sélecteur de durée.
- Apparition des dialogues.
- Transitions entre écrans.
- Retour tactile des boutons.
- Modification des chiffres.
- Changement de phase.
- Changement de série.
- Animation de fin.

Les animations doivent rester sobres et cohérentes avec la référence.

Ne pas ajouter des animations uniquement pour démontrer les capacités d'une bibliothèque.

Aucune animation ne doit retarder une commande fonctionnelle.

## 19. Méthode d'exécution graphique

### Étape A — Analyse de référence

Mesurer la maquette fournie.

Identifier :

- Couleurs dominantes.
- Proportions relatives.
- Disposition verticale.
- Dimensions relatives du chronomètre.
- Graisses.
- Espacements.
- Organisation des commandes.

### Étape B — Inventaire

Identifier les composants shadcn/ui nécessaires.

Identifier les éventuels composants SmoothUI pertinents.

Documenter leur provenance.

### Étape C — Refonte

Refondre d'abord Configuration et Entraînement.

Accorder la priorité absolue à la fidélité visuelle de l'écran Entraînement.

Intégrer la vague validée.

Refondre ensuite Programmes et Paramètres.

### Étape D — Comparaison visuelle

Exécuter réellement l'application.

Produire les captures à des dimensions comparables à la référence.

Comparer côte à côte :

- Maquette Configuration et Configuration JHL.
- Maquette Entraînement et Entraînement JHL.

Utiliser autant que possible les mêmes données d'affichage :

- Série 5/8.
- Chronomètre 00:07.
- Temps restant 01:37.

Ces valeurs peuvent être obtenues dans un scénario de test ou une capture contrôlée. Ne pas les coder en dur dans l'application de production.

### Étape E — Corrections

Identifier les différences visuelles évitables.

Corriger les écarts de :

- Couleur.
- Typographie.
- Disposition.
- Taille.
- Espacement.
- Proportion.
- Forme.
- Animation.

Répéter la comparaison après correction, dans les limites de la boucle qualité définie dans `AGENTS.md`.

Ne pas livrer la première version simplement parce que les tests fonctionnels réussissent.

## 20. Qualification sur émulateur

Réutiliser l'environnement Windows qualifié en M04 :

- AVD `jhl_m04_api36`.
- Android 16.
- API 36.
- WHPX.
- ADB Windows.

Ne pas dépendre du téléphone physique pendant cette mission.

Vérifier réellement :

- Les quatre écrans.
- La navigation.
- Le Duration Picker importé.
- Les trois phases.
- La vague.
- La pause.
- La reprise.
- Le saut.
- L'arrêt confirmé.
- L'état de fin.
- Les trois langues.
- Les deux thèmes.

Ne pas présenter une compilation APK comme une recette graphique réussie.

## 21. Non-régression

Préserver :

- Les 86 tests Node existants.
- Les 17 scénarios fonctionnels Playwright.
- Les 49 tests JVM Android.
- Les 10 tests historiques M02.
- Les 19 fixtures temporelles communes.
- Les sept sons originaux.
- La persistance des programmes et configurations.
- La préparation fixe.
- Les notifications automatiques.
- L'autorité temporelle native unique sur Android.

Adapter les sélecteurs des tests d'interface à la nouvelle disposition lorsque nécessaire, sans supprimer leurs assertions métier.

Ajouter des tests couvrant :

- Navigation vers Paramètres.
- Modification de langue depuis Paramètres.
- Modification du thème depuis Paramètres.
- Sélection des durées avec le composant importé.
- Absence de réglages dispersés.
- Progression de la vague.
- Couleurs des phases.
- Suspension de l'animation.
- Mouvement réduit.
- Absence de navigation inférieure pendant la séance.

Tester notamment les largeurs :

- 320 px.
- 360 px.
- 390 px.
- 430 px.
- 768 px.
- 1440 px.

## 22. Performances et accessibilité

Vérifier :

- Fluidité de la vague.
- Absence de saccades importantes.
- Absence de débordements horizontaux.
- Lisibilité du chronomètre.
- Contrastes.
- Cibles tactiles d'au moins 44 px.
- Navigation clavier.
- Focus des dialogues.
- Lecteurs d'écran.
- Mouvement réduit.
- Arrêt des animations lorsque la page est masquée.

Ne pas déclencher des mises à jour React globales à chaque image de l'animation.

Ne pas augmenter inutilement la consommation CPU et GPU.

Ne pas sacrifier la précision temporelle pour un effet graphique.

## 23. Preuves visuelles obligatoires

Produire des captures réelles de l'application exécutée.

Captures minimales :

- Configuration claire.
- Configuration sombre.
- Duration Picker ouvert.
- Préparation.
- Effort.
- Repos.
- Pause.
- Fin.
- Confirmation d'arrêt.
- Programmes.
- Paramètres.
- Sélecteur de langue.
- Écran d'effort à 320 px.
- Écran d'effort sur émulateur Android.

Capturer également plusieurs niveaux de vague :

- 12,5 %.
- 25 %.
- 50 %.
- 62,5 %.
- 87,5 %.
- 100 %.

Fournir une courte capture vidéo ou animation enregistrée depuis l'application réelle montrant :

1. La vague pendant l'effort.
2. Le passage au repos.
3. Le changement de couleur.
4. Le passage à la série suivante.
5. La montée du remplissage.
6. La pause.
7. La reprise.
8. La fin de séance.

Les captures statiques seules ne suffisent pas à démontrer la fidélité de l'animation.

Versionner les preuves légères et publiables dans `docs/proofs/m04-bis/`.

Conserver les enregistrements volumineux localement et fournir leurs chemins accessibles.

Ne pas présenter de maquette générée comme une capture de l'application.

## 24. Critères d'acceptation graphique

La refonte doit satisfaire les exigences suivantes :

| Critère | Exigence |
|---|---|
| Configuration | Très proche du téléphone de gauche |
| Entraînement | Très proche du téléphone de droite |
| Verts | `#4C953F` et `#63C050` |
| Typographie | Apparence proche de la référence |
| Chronomètre | Dominant, blanc, sans cadre |
| Vague | Deux couches conformes à la démonstration |
| Composants | Shadcn/ui ou SmoothUI justifié |
| Sélecteur de durée | Véritable composant SmoothUI récupéré |
| Animations | Motion |
| Cadres imbriqués | Supprimés |
| Paramètres | Préférences regroupées |
| Navigation | Conforme au principe validé |
| Fonctionnalités | Préservées |
| Recette Android | Exécutée sur émulateur |

Une réussite de la CI ne constitue pas une validation graphique.

Le statut final de la mission doit distinguer :

- Qualification technique.
- Conformité graphique évaluée.
- Approbation visuelle du porteur.

L'approbation visuelle finale appartient au porteur du projet.

Ne pas déclarer son approbation sans l'avoir obtenue.

## 25. Documentation

Actualiser :

- `docs/design-direction.md`
- `docs/specification.md`
- `docs/roadmap.md`
- `docs/current-state.md`
- `CHANGELOG.md`
- `README.md` si nécessaire.

Consigner :

- La maquette comme référence principale.
- Le rejet du rendu M04.
- L'autorisation conditionnelle de SmoothUI.
- La priorité donnée à shadcn/ui.
- L'utilisation exclusive de Motion pour les animations.
- Les couleurs vertes relevées.
- La nouvelle navigation.
- L'écran Paramètres.
- La réalisation anticipée de la vague.

Produire :

- `docs/m04-bis-qualification.md`
- `docs/m04-bis-component-inventory.md`
- Les preuves graphiques.
- La comparaison avec la référence.

Préserver les comptes rendus historiques.

## 26. Vérifications techniques finales

Exécuter :

```bash
npm ci
npm run typecheck
npm run lint
npm test
npm run test:e2e
npm run build
npm run android:sync
```

Puis :

```bash
cd android
./gradlew :app:testDebugUnitTest
./gradlew :app:assembleDebug
./gradlew :app:testM02UnitTest --tests '*PrototypeTimelineTest'
```

Maintenir les deux jobs CI existants.

Vérifier la réussite de la CI sur le HEAD final.

Ne pas modifier les fixtures temporelles pour adapter les tests au nouveau design.

## 27. Git et livraison

- Créer une branche dédiée `codex/m04-bis-design`.
- Préserver l'historique.
- Versionner les modifications et les preuves publiables.
- Vérifier l'absence de secrets.
- Ne pas publier les APK, caches ou journaux bruts.
- Intégrer le travail techniquement qualifié dans `main`.
- Pousser sur le dépôt GitHub existant.
- Vérifier le HEAD distant.
- Fournir les liens vers les captures et les rapports.

Aucun déploiement public.

La livraison Git ne constitue pas une approbation graphique du porteur.

## 28. Hors périmètre

Ne pas commencer :

- M05.
- La PWA définitive.
- Le Service Worker.
- La stratégie de cache.
- Les essais physiques prolongés.
- Les essais Bluetooth physiques.
- La signature de production.
- Le déploiement Web.
- La publication sur un magasin d'applications.

Ne pas effectuer de refonte architecturale.

Ne pas introduire une nouvelle bibliothèque UI ou d'animation non autorisée.

## 29. Compte rendu final

Respecter le format `AGENTS.md`.

Fournir impérativement :

- Statut technique.
- Statut graphique.
- Police sélectionnée et justification.
- Inventaire des composants shadcn/ui.
- Inventaire des composants SmoothUI.
- Preuve d'import du véritable Duration Picker.
- Animations Motion utilisées.
- Comparaison avec la maquette.
- Captures des quatre écrans.
- Captures des trois phases.
- Démonstration vidéo de la vague.
- Résultats de l'émulateur.
- Résultats de non-régression.
- Résultats CI.
- SHA local et distant.
- Écarts visuels encore présents et justification.

Ne pas masquer un défaut graphique derrière les résultats techniques.

Arrêter impérativement l'exécution après livraison de M04-BIS.

Attendre l'approbation visuelle du porteur avant de commencer M05.
la maquette est en pj
