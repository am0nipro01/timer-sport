# MISSION M07-TER — JHL : célébration de fin d'entraînement

## 1. Objectif

Améliorer exclusivement l'expérience de fin d'entraînement de JHL en combinant :

- Le son original « Grunt Birthday Party » de Halo Reach.
- L'animation Confetti issue du catalogue officiel Motion.

Le déclenchement sonore et visuel doit être synchronisé pour produire un véritable effet de célébration lorsque l'utilisateur termine sa séance.

## 2. État de référence

- Application : JHL.
- Répertoire : `/home/amodo/dev/interval-timer-bootstrap`.
- Dépôt : `https://github.com/am0nipro01/timer-sport`.
- Branche : `main`.
- HEAD : `5792a5451b6725f1c55e61e17338f104a526969c`.
- Version actuelle : 1.0.1.
- Version cible : 1.0.2.
- VersionCode cible : 4.
- ApplicationId : `com.l0rdtek.jhl`.
- URL publique : `https://jhl.amoni-pro01.workers.dev`.

Lire `AGENTS.md`, les documents de référence et les rapports M07 et M07-BIS.

## 3. Son de célébration

Utiliser le son exact demandé par le porteur : le cri collectif « YAY! » du Grunt Birthday Party de Halo Reach.

Référence :

https://www.myinstants.com/en/instant/grunt-birthday-party/

Ne pas substituer un autre cri de célébration ni générer une imitation synthétique.

Vérifier la correspondance avec la référence et les droits de redistribution. Si ces droits ne sont pas établis, réserver l'intégration du fichier à une version de test locale, sans publication publique du son.

Convertir le fichier au format WAV compatible avec les lecteurs existants.

Remplacer :

`public/sounds/finished.wav`

Synchroniser la ressource Android correspondante.

Préserver les six autres sons à l'identique.

Vérifier :

- L'intégralité du fichier sonore.
- L'absence de saturation introduite par la conversion.
- La compatibilité Web Audio et SoundPool.
- Le respect du volume multimédia.
- La lecture hors ligne.
- L'absence de coupure prématurée du son lors de la fin de séance.

Adapter uniquement si nécessaire les délais de libération des lecteurs pour permettre la lecture complète du nouveau fichier.

Documenter la provenance et le statut des droits du son.

## 4. Animation Confetti officielle Motion

Utiliser précisément l'animation Confetti précédemment sélectionnée par le porteur.

Références :

- Démonstration : https://examples.motion.dev/react/confetti
- Catalogue officiel : https://motion.dev/examples/react-confetti
- Documentation : https://motion.dev/docs/react

Consulter et vérifier les références officielles.

Récupérer l'implémentation officielle si elle est accessible avec les droits disponibles.

Si le code source nécessite Motion+, ne pas acheter d'abonnement ni contourner les restrictions d'accès. Utiliser les API publiques de Motion pour reproduire le comportement de la démonstration accessible, en documentant cette distinction.

Ne pas installer `canvas-confetti`, GSAP ou une autre bibliothèque d'animation.

## 5. Rendu attendu

Lors de la fin naturelle de l'entraînement :

- Une explosion festive de confettis apparaît.
- Les particules sont multicolores.
- Les trajectoires sont variées.
- Les confettis tournent et retombent progressivement.
- L'animation reproduit aussi fidèlement que possible la démonstration Motion sélectionnée.
- L'écran de réussite existant reste visible.
- Le message « Séance terminée » reste lisible.
- Les commandes restent accessibles.

L'animation doit être suffisamment immersive pour marquer la réussite de l'utilisateur.

Ne pas ajouter d'autres animations festives, effets lumineux, illustrations ou modifications graphiques non demandées.

## 6. Synchronisation audio et animation

Le passage confirmé du moteur à l'état `finished` constitue l'unique événement déclencheur de la célébration.

À cet événement :

1. Déclencher le son « YAY! ».
2. Déclencher simultanément l'explosion de confettis.
3. Afficher l'écran de fin existant.
4. Laisser le son et l'animation se terminer naturellement.

Ne pas déclencher les confettis à partir d'une estimation du temps restant.

Ne pas déclencher l'animation avant la fin effective de la séance.

Ne pas ajouter de délai artificiel entre le son et l'animation.

Précharger les ressources nécessaires afin de réduire le délai de déclenchement.

Mesurer séparément le déclenchement visuel et la soumission du signal au lecteur audio.

Objectif proposé : un écart logiciel inférieur ou égal à 50 ms en conditions nominales.

Ne pas assimiler cette mesure à une mesure acoustique réelle.

## 7. Cycle de vie

La célébration doit se déclencher une seule fois par séance.

Elle ne doit jamais apparaître :

- Après un arrêt manuel.
- Pendant une pause.
- Lors d'un changement de série.
- Lors d'un simple retour sur un écran de fin déjà affiché.
- Lors d'un nouveau rendu React.
- Lors de la réception d'un snapshot déjà traité.

Utiliser l'identifiant de séance et le mécanisme de déduplication existant.

Si la séance se termine lorsque l'application Android est en arrière-plan ou verrouillée, conserver le comportement natif du son. Ne pas rejouer le son au retour dans l'interface.

Ne pas relancer une célébration périmée après une suspension prolongée.

Respecter `prefers-reduced-motion`.

Libérer les ressources graphiques lorsque l'animation est terminée ou que l'écran est quitté.

## 8. Performances

Préserver les optimisations M06.

L'animation Confetti doit être ponctuelle.

Vérifier :

- Fluidité.
- Absence de blocage de l'interface.
- Absence de boucle d'animation permanente.
- Absence de fuite mémoire.
- Absence d'interférence avec le moteur temporel.
- Absence de rendu React global à chaque image.

Ne pas modifier l'animation de vague existante.

## 9. Qualification

Tester sur Web et Android :

- Fin naturelle d'une séance.
- Déclenchement du nouveau son.
- Déclenchement des confettis.
- Synchronisation des deux effets.
- Lecture intégrale du son.
- Déclenchement unique.
- Absence de célébration après arrêt manuel.
- Plusieurs séances successives.
- Mouvement réduit.
- Fonctionnement hors ligne.
- Non-régression des six autres sons.
- Non-régression graphique.

Produire une courte vidéo enregistrée depuis l'application réelle montrant la dernière série, le passage à l'écran de fin, les confettis et le son synchronisé.

## 10. Livraison Android

Préparer JHL 1.0.2 :

- ApplicationId : `com.l0rdtek.jhl`.
- VersionName : `1.0.2`.
- VersionCode : 4.
- Même certificat de production que M07.

Générer `JHL-1.0.2.apk` dans le périmètre de distribution autorisé pour le fichier sonore.

Ne pas générer une nouvelle clé de signature.

Installer la mise à jour sur le Xiaomi 17 si disponible, sans désinstallation ni perte de données.

Vérifier la signature et l'intégrité de l'APK.

## 11. Publication Web et PWA

Vérifier que le fichier sonore et les ressources nécessaires à l'animation sont disponibles hors ligne.

Contrôler le nouveau précache et le Service Worker.

Sous réserve des droits de redistribution du son, republier JHL sur :

https://jhl.amoni-pro01.workers.dev

Conserver le Worker `jhl`, Workers Free et l'origine existante.

Ne pas interrompre une séance en cours lors de la mise à jour.

Ne pas engager de frais.

## 12. Non-régression

Préserver :

- 90 tests Node.
- 26 parcours Chromium locaux.
- 22 parcours Chromium hébergés.
- 49 tests JVM Android.
- 10 tests historiques M02.
- 19 fixtures temporelles communes.

Ajouter les tests ciblés nécessaires à la synchronisation, au déclenchement unique et au cycle de vie de la célébration.

Vérifier les deux jobs GitHub Actions.

Ne modifier aucun autre comportement de JHL.

## 13. Documentation et clôture

Archiver la mission dans `missions/M07-TER.md`.

Actualiser :

- `docs/current-state.md`
- `docs/design-direction.md`
- `docs/roadmap.md`
- `CHANGELOG.md`
- `README.md`

Produire `docs/m07-ter-qualification.md`.

Intégrer les modifications publiables dans `main`.

Créer le tag `v1.0.2` si la version complète est distribuable.

Fournir :

- Le résultat de la synchronisation.
- La provenance de l'animation Motion.
- La vidéo de démonstration.
- Le chemin de l'APK.
- Le résultat de la signature.
- Les résultats des tests.
- Le statut du déploiement Cloudflare.
- Le SHA Git final.
- Les éventuels blocages.

Arrêter après M07-TER.

Ne pas commencer M08.

## Décision de publication du 12 décembre 2026

Le porteur autorise explicitement la publication de JHL 1.0.2 avec les confettis et le son Grunt Birthday Party de Halo Reach, en connaissance de la réserve relative aux droits de redistribution. JHL est une application gratuite, non commerciale et sans publicité.

La décision couvre le déploiement du lot local déjà qualifié sur le Worker `jhl` en offre Free à son URL actuelle, et la création du tag `v1.0.2` avec l’inventaire précis de la variante publiée. L’APK signé 1.0.2 déjà livré est conservé. La provenance du son et le statut des droits figurent dans la recette. [Qualification et publication](../docs/m07-ter-qualification.md)
