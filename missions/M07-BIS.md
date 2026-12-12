# MISSION M07-BIS — JHL : intégration de l'identité visuelle définitive

## 1. Objectif

Remplacer intégralement l'ancien logo JHL par le monogramme fourni directement par le porteur avec cette mission.

Intégrer cette identité dans l'application Android et la PWA, puis livrer les deux versions actualisées.

Aucune modification fonctionnelle ou refonte graphique des écrans n'est demandée.

## 2. État de référence

- Application : JHL.
- Répertoire : `/home/amodo/dev/interval-timer-bootstrap`.
- Dépôt : `https://github.com/am0nipro01/timer-sport`.
- Branche : `main`.
- HEAD : `eeba4a7d5fe93db848fd5a9ee9df49760683adb9`.
- M07 : PASS WITH RESERVATIONS.
- ApplicationId : `com.l0rdtek.jhl`.
- Version actuelle : `1.0.0`.
- VersionCode actuel : 2.
- Version cible : `1.0.1`.
- VersionCode cible : 3.
- URL : `https://jhl.amoni-pro01.workers.dev`.
- Hébergement : Cloudflare Workers Free.

Lire `AGENTS.md`, les documents de référence et les rapports M07.

Archiver cette mission dans `missions/M07-BIS.md`.

## 3. Respect du logo fourni

L'image originale fournie par le porteur mesure 1254 × 1254 pixels.

SHA-256 du fichier original :

`9b6dc01a087bc5019536cbaf05b1c292f76459411f86d37e9845c4a5edbcfc20`

Cette image constitue la référence officielle.

Conserver exactement :

- Le monogramme fusionnant J, H et L.
- La géométrie des lettres.
- Les proportions.
- Les extrémités biseautées.
- Les courbures inférieures.
- L'épaisseur des traits.
- Le noir sur fond blanc.

Ne pas réinterpréter le logo.

Ne pas utiliser une police pour recréer les trois lettres.

Ne pas générer une nouvelle proposition graphique.

Préparer une version vectorielle SVG fidèle au monogramme, en supprimant uniquement les éventuelles imperfections de rasterisation et de texture du fond.

Comparer la version vectorielle à l'image originale avant intégration.

Utiliser le même tracé maître pour toutes les déclinaisons.

Les seules adaptations autorisées concernent l'échelle, le centrage, les marges techniques, la transparence et les formats requis par les plateformes.

## 4. Ressources Web et PWA

Examiner et remplacer notamment :

- `public/identity/jhl.svg`
- `public/identity/favicon.svg`
- `public/identity/jhl-192.png`
- `public/identity/jhl-512.png`
- `public/identity/jhl-maskable-512.png`

Produire les déclinaisons suivantes :

| Ressource | Format |
|---|---|
| Logo maître | SVG |
| Logo transparent | PNG |
| Favicon | SVG et PNG si nécessaire |
| Icône Apple Touch | PNG 180 × 180 |
| Icône PWA | PNG 192 × 192 |
| Icône PWA haute définition | PNG 512 × 512 |
| Icône maskable | PNG 512 × 512 |

L'icône d'application doit conserver le monogramme noir sur fond blanc.

Respecter la zone de sécurité des icônes maskable afin qu'aucune partie du J ou du L ne soit coupée par les masques circulaires ou arrondis.

Adapter `index.html` et `public/manifest.webmanifest`.

Conserver l'identifiant du manifeste `/`, le scope, le start_url et l'origine HTTPS existante.

Ne pas créer une nouvelle identité PWA qui provoquerait une installation distincte.

## 5. Ressources Android

Examiner notamment :

- `android/app/src/main/res/drawable/ic_jhl_wordmark.xml`
- `android/app/src/main/res/drawable/ic_jhl_notification.xml`
- `android/app/src/main/res/mipmap-anydpi/ic_launcher.xml`
- `android/app/src/main/res/mipmap-anydpi/ic_launcher_round.xml`
- `android/app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml`
- `android/app/src/main/res/mipmap-anydpi-v26/ic_launcher_round.xml`

Rechercher toutes les références à l'ancien logo dans les ressources Android.

Remplacer les occurrences pertinentes.

Créer les ressources vectorielles Android à partir du même tracé maître SVG.

Vérifier :

- Icône classique.
- Icône ronde.
- Icône adaptative.
- Icône sur l'écran d'accueil HyperOS.
- Écran de lancement.
- Fiche d'informations de l'application.
- Sélecteur d'applications.

Pour les notifications, respecter les exigences Android relatives aux petites icônes monochromes. Si l'ancienne ressource contient une représentation du logo JHL, la remplacer par une silhouette compatible du nouveau monogramme. Conserver les pictogrammes fonctionnels indépendants de l'identité graphique.

Ne pas modifier les mécanismes de notification.

## 6. Cohérence visuelle

Vérifier le logo à différentes tailles et sous différents masques :

- Favicon à 16 et 32 px.
- Icône Android.
- Icône PWA.
- Icône iPhone.
- Masque circulaire.
- Masque carré arrondi.
- Icône adaptative Android.

Le logo doit rester reconnaissable sans déformation ni découpage.

Produire une planche comparative des déclinaisons.

Ne pas ajouter le logo dans les écrans Configuration, Entraînement, Programmes ou Paramètres lorsqu'il n'y figurait pas auparavant.

Le design validé en M04-BIS reste strictement inchangé.

## 7. Mise à jour Android 1.0.1

Actualiser les métadonnées de version :

- VersionName : `1.0.1`.
- VersionCode : `3`.
- ApplicationId : `com.l0rdtek.jhl`.

Conserver impérativement la clé de signature de production M07.

Empreinte SHA-256 du certificat existant :

`a9f2fc7754be88f3188193525dfe844f8081fd5bc7fbf5c133b9e632ffd209a4`

Ne pas générer de nouveau keystore.

Ne pas changer l'identifiant Android.

Réutiliser la procédure sécurisée de signature M07.

Générer :

`JHL-1.0.1.apk`

Vérifier sa signature, son empreinte SHA-256, sa version et son caractère non débogable.

Installer la mise à jour sur le Xiaomi 17 avec :

`adb install -r`

Ne pas désinstaller JHL 1.0.0.

Vérifier la conservation des programmes, de la dernière configuration, de la langue et du thème.

Contrôler visuellement la nouvelle icône sur le téléphone.

Effectuer une courte séance fonctionnelle de non-régression.

## 8. Mise à jour PWA

Reconstruire le build Web.

Vérifier que toutes les nouvelles ressources graphiques nécessaires sont incluses dans le précache.

Contrôler :

- Les empreintes SHA-256.
- La nouvelle version du Service Worker.
- Le manifeste.
- L'icône Apple Touch.
- Le favicon.
- Les icônes installables.
- Le fonctionnement hors ligne.

Tester une transition de M07 vers M07-BIS.

Une mise à jour ne doit pas interrompre une séance active ou en pause.

Préserver IndexedDB.

Ne pas forcer une suppression des caches ou des données utilisateur pour actualiser le logo.

Documenter les éventuels délais de rafraîchissement des icônes installées selon les systèmes et navigateurs.

Ne pas prétendre avoir vérifié l'icône sur un iPhone physique avant M08.

## 9. Republication Cloudflare Workers

Republier le nouveau build sur le Worker existant `jhl`.

Conserver :

- Le compte Cloudflare actuel.
- L'adresse `https://jhl.amoni-pro01.workers.dev`.
- Workers Free.
- La configuration Static Assets.
- Les en-têtes HTTP.
- La politique de non-indexation.

Réutiliser l'authentification Wrangler qualifiée en M07.

Vérifier le compte avant déploiement.

Aucune dépense.

Après publication, vérifier les octets réellement servis pour le manifeste, les nouvelles icônes, le Service Worker et les ressources du build.

Tester l'installation de la PWA avec un profil Chromium neuf.

Vérifier le nouveau logo dans la fenêtre autonome et le fonctionnement hors ligne.

## 10. Vérifications techniques

Préserver :

- 90 tests Node.
- 26 parcours Chromium locaux.
- 22 parcours Chromium hébergés.
- 49 tests JVM Android.
- 10 tests historiques M02.
- 19 fixtures temporelles communes.
- Sept sons originaux.

Exécuter :

```bash
npm ci
npm run typecheck
npm run lint
npm test
npm run build
npm run cf:check
npm run test:e2e
npm run android:sync
```

Puis les vérifications Gradle habituelles et la compilation release signée.

Vérifier les deux jobs GitHub Actions.

Ne modifier aucun moteur temporel, aucune fonctionnalité, aucun son ni aucun composant graphique indépendant du logo.

Ne pas répéter les campagnes physiques précédemment retirées par le porteur.

## 11. Livraison

Conserver la livraison 1.0.0 intacte.

Créer le dossier :

`%LOCALAPPDATA%\JHL\Livraison\1.0.1\`

Y placer :

- `JHL-1.0.1.apk`
- `JHL-1.0.1.apk.sha256`
- `INSTALLATION.txt`

Fournir également les ressources officielles du nouveau logo dans des formats réutilisables.

Ne publier ni l'APK ni la clé de signature dans l'historique Git.

## 12. Documentation et Git

Créer une branche dédiée :

`codex/m07-bis-branding`

Actualiser :

- `docs/design-direction.md`
- `docs/current-state.md`
- `docs/roadmap.md`
- `README.md`
- `CHANGELOG.md`

Produire :

- `docs/m07-bis-qualification.md`
- `docs/proofs/m07-bis/`

Conserver les rapports M07 historiques.

Intégrer le travail qualifié dans `main`.

Vérifier le SHA distant et la CI.

Créer le tag `v1.0.1` sur le commit applicatif distribué.

Ne pas déplacer le tag `v1.0.0`.

## 13. Critères d'acceptation

- Nouveau logo fidèle à l'image originale.
- Ancien logo remplacé sur Android et Web.
- Aucune déformation ni découpe du monogramme.
- APK 1.0.1 signé avec la clé M07.
- Mise à jour Xiaomi réussie sans perte de données.
- PWA actualisée sur Cloudflare.
- Installation PWA qualifiée.
- Fonctionnement hors ligne préservé.
- Design des écrans inchangé.
- Tests et CI réussis.
- Coût engagé de 0 €.

## 14. Compte rendu final

Respecter le format `AGENTS.md`.

Fournir :

- Statut de mission.
- Aperçu des déclinaisons du logo.
- Capture réelle de l'icône Android.
- Capture de la PWA installée.
- Version APK et ApplicationId.
- Chemin du livrable.
- Empreinte SHA-256.
- Vérification du certificat de production.
- Résultat de la mise à jour Xiaomi.
- Conservation des données.
- URL publique.
- Identifiants du déploiement Cloudflare.
- Résultats des tests et CI.
- SHA Git final.
- Réserves éventuelles.

Arrêter après clôture de M07-BIS.

Ne pas commencer M08.