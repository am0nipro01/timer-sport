# Changelog

## 2026-12-12 — M07-TER, publication PWA de JHL 1.0.2

- Publication du lot qualifié avec le cri Grunt Birthday Party sur le Worker `jhl`, version `0c4e5fc6` à 100 %, Workers Free, 0 €. La décision du porteur et la réserve relative aux droits de redistribution sont annexées à la mission. Le tag annoté `v1.0.2` référence l’inventaire de cette variante. [Décision](missions/M07-TER.md#décision-de-publication-du-12-décembre-2026) · [Inventaire](docs/proofs/m07-ter/publication.json)
- Verdict **PASS WITH RESERVATIONS**. 26 parcours Chromium sur HTTPS, installation autonome, lecture hors ligne et retour des données vérifiés. Trois essais sur l’origine publiée mesurent de 6,0 à 7,5 ms entre la soumission sonore et le premier dessin. La sonde de bascule en direct a expiré et le rejeu des deux lots exacts passe. L’APK signé 1.0.2 est conservé avec sa signature et son empreinte d’origine. Retour Web documenté vers `2ea22720-874d-4ddb-8dba-395a53b27f47`. [Qualification](docs/m07-ter-qualification.md)

## 2026-12-12 — M07-TER, célébration de fin JHL 1.0.2

- La fin fraîche du moteur lance la gerbe de confettis Motion au premier plan. L’arrêt, le mouvement réduit et le retour sur une fin déjà traitée ont été vérifiés. Commit applicatif `6274766f0bd432c6f9558f7cadc3fc6b5a64503a`. [Mission](missions/M07-TER.md) · [Direction artistique](docs/design-direction.md#célébration-de-fin-m07-ter)
- Essai local du WAV Grunt Birthday Party de 2,64 s. Maximum mesuré entre la soumission sonore et le premier dessin de 9,1 ms dans Chromium et 19,8 ms sur le Xiaomi instrumenté. L’APK d’essai signé avec le certificat M07 a été installé sans désinstallation. La capture Xiaomi confirme la lecture intégrale. [Preuves et qualification](docs/m07-ter-qualification.md)
- Verdict **PARTIAL**. Tests locaux réussis et 22 parcours hébergés sur JHL 1.0.1. Les droits du cri conditionnent la publication et le tag 1.0.2. Le Worker `jhl` continue de servir 1.0.1. Un retour du code passe par le revert du commit applicatif. Une mise à jour Android de retour emploie le même certificat et un code supérieur à 4. [Publication et reprise](docs/m07-ter-qualification.md#publication-et-reprise)

## 2026-12-12 — M07-BIS, monogramme officiel JHL 1.0.1

- Tracé fidèle à l’image approuvée, icônes Android et PWA, favicon SVG, Apple Touch 180 px et PNG transparent. Les URLs versionnées facilitent le rafraîchissement des icônes d’une installation existante. Commit applicatif `889adaf6aa2ff085500e82d94939e57864649610`. [Mission](missions/M07-BIS.md) · [Planche](docs/proofs/m07-bis/declinaisons.png)
- APK 1.0.1 signé avec la clé M07, `com.l0rdtek.jhl`, `versionCode` 3. Mise à jour Xiaomi, état local et séance de 70 s vérifiés. 90 tests Node, 26 Chromium locaux, transition M07 → M07-BIS, 49 JVM, 10 JVM historiques et les deux jobs CI passent. [Qualification](docs/m07-bis-qualification.md) · [Preuves](docs/proofs/m07-bis/)
- Verdict **PASS WITH RESERVATIONS**. PWA 1.0.1 publiée par import du dossier sur le Worker `jhl`, Workers Free, 0 €. Version active `2ea22720-874d-4ddb-8dba-395a53b27f47`. Les 34 fichiers publics, les en-têtes, les 22 parcours hébergés, l’installation et la réouverture hors ligne sont vérifiés. L’accès Wrangler reste refusé et l’identifiant de déploiement est indisponible. Le retour Web cible la version M07. Sur Android, un retour demande le même certificat et un code de version supérieur à 3. [Publication et retour](docs/m07-bis-qualification.md#publication-cloudflare)

## 2026-12-12 — M07, JHL 1.0.0 pour Android et Web

- JHL adopte `com.l0rdtek.jhl` en release, `versionCode` 2. Configuration de signature locale avec keystore dédié, APK release signé v2, 1 270 744 octets. Vérification avec les outils Android et livraison locale avec empreinte. Commit applicatif `5cdee2bcdac8c051ec1f1c426eb21195c813eff8`. [APK et signature](docs/m07-android-release.md)
- Republication de `jhl` sur Workers Free le 12/12/2026 à 02:46:27 (Paris), 0 € engagé. Déploiement `fff4c566-616d-45b7-a063-a03f3e8d4689`. L’inventaire M06 est inchangé. Le passage depuis M05 conserve la séance et les données locales. La version M05 est disponible pour retour arrière. [Publication et retour arrière](docs/m07-deploiement.md) · [Preuves](docs/proofs/m07/)
- Verdict **PASS WITH RESERVATIONS**. 90 tests Node, 26 parcours Chromium locaux, 22 hébergés et 59 tests JVM réussis. Après le refus initial d’HyperOS, la seconde tentative installe la release sur le Xiaomi et son SHA-256 concorde. Séance de 70 s achevée sous verrouillage, notifications, commandes, départ hors ligne, langues, thèmes et persistance vérifiés. Contraste historique et confirmation manuelle de Démarrer restent en réserve. Le porteur a retiré les campagnes physiques longues, audio et énergie du périmètre M07. [Qualification](docs/m07-qualification.md) · [Mission](missions/M07.md)

## 2026-12-12 — M06, arrêt de l’animation de la vague stabilisée

- Au palier final, Motion désabonne le rappel d’animation une fois le niveau et la couleur stabilisés. Le profil de production Chromium passe de 132 à zéro rappel par fenêtre de 2,2 s, avec un temps médian du thread principal de 77,7 puis 24,5 ms. L’optimisation conserve la géométrie, les couleurs et les échéances. [Mesures](docs/m06-performance.md) · [Captures comparées](docs/proofs/m06/captures/)
- Verdict **PASS WITH RESERVATIONS**. 90 tests Node, 26 parcours Chromium locaux, 21 hébergés M05 et 59 tests JVM. Régression PWA A → B → A qualifiée avec les deux builds réels, plus les recettes AVD et Xiaomi 17. Cadence adaptative du Xiaomi observée, toucher manuel et énergie sur batterie ouverts. Le Worker public sert le SHA M05 `6a4c9101321238e72d61d53d79dc65aad05493bd`. [Qualification](docs/m06-qualification.md) · [Preuves](docs/proofs/m06/)
- Retour du code par `git revert 7a1dccdc5821df99b6393cd92f69215a851802ef`, puis reconstruction et vérification du précache. Référence Git `ef0449ead609d3649c84b25b20a5d52e2c672ac0`. [Procédure Web](docs/m05-deploiement.md#retour-arrière)

## 2026-12-12 — M05, PWA et Cloudflare Workers

- La PWA JHL ajoute un précache de production vérifié par empreinte, l’installation compatible, le statut hors ligne et la mise à jour sans interruption de séance. Le Wake Lock Web suit les états du moteur et la visibilité. Le porteur a approuvé le design M04-BIS et autorisé la publication Web sur Workers Free.
- Verdict **PASS**. Publication Workers Free le 12/12/2026 à 00:55:45 (Paris), coût engagé 0 €. La version `4adac5d4-081d-4761-a0c2-d3592a669c93` correspond au commit `6a4c9101321238e72d61d53d79dc65aad05493bd`. Les 90 tests Node, 25 parcours Chromium locaux, 21 hébergés, 49 tests JVM Android et 10 historiques réussissent. Le scénario A → B → A préserve IndexedDB. [JHL](https://jhl.amoni-pro01.workers.dev) [Qualification](docs/m05-qualification.md) · [Déploiement et retour arrière](docs/m05-deploiement.md)

## 2026-12-12 — M04-BIS-DEVICE, installation de JHL sur Xiaomi 17

- APK JHL debug de `0e7e654aaee745612f7ab19db5e03a9cdd8329a4` compilé, vérifié et installé en mise à jour par ADB Windows sur le Xiaomi 17 physique sous Android 17. Lancement à froid réussi et empreinte de l’APK installé vérifiée.
- Les quatre écrans, le sélecteur SmoothUI et les trois phases ont été contrôlés sur le téléphone. La séance de 10,1 s a été arrêtée et la configuration initiale restaurée. Les traces de build, d’installation, de lancement et de contrôle sont dans `.reports/m04-bis-device/`. [État courant](docs/current-state.md)
- Verdict **PASS WITH RESERVATIONS**. Le départ a réussi via la WebView après deux touchers injectés par ADB sans effet observé. Le geste manuel sur Démarrer reste à qualifier sur ce Xiaomi 17. Le porteur a validé le rendu dans la mission M05.

## 2026-12-11 — M04-BIS, refonte graphique de JHL

- Objectif. Remplacer le rendu graphique M04 rejeté par le porteur en s’appuyant sur la maquette jointe.
- Configuration en deux blocs, Programmes compact, Paramètres dédié aux langues et thèmes et Entraînement plein écran. Inter est embarquée avec sa licence. Le sélecteur SmoothUI vient du registre officiel et utilise un Dialog shadcn/ui. La vague Motion adopte les aplats de phase validés et suit la série courante. Les chiffres et lettres restent blancs sans contour sur l’écran de séance. [Direction artistique](docs/design-direction.md) · [Inventaire](docs/m04-bis-component-inventory.md)
- Preuves. 86 tests Node, 21 parcours Chromium, 49 tests JVM Android, 10 tests historiques et 19 scénarios communs préservés. APK debug exécuté sur l’AVD Android 16 avec WHPX. [Rapport](docs/m04-bis-qualification.md) · [Captures](docs/proofs/m04-bis/screenshots/)
- Verdict **PASS WITH RESERVATIONS**. Le contraste sur les aplats clairs de la vague reste sous les seuils WCAG AA pour le texte blanc. L’approbation graphique du porteur est attendue avant M05.
- Retour arrière par revert du commit d’intégration de M04-BIS. Référence antérieure `97903b91d8979ecdd76eec04261b1885cd2bb81d`.

## 2026-12-11 — M04, interface et identité JHL

- Objectif. Livrer les trois écrans JHL et la persistance locale.
- Configuration des séries et des durées segmentées, préparation automatique de cinq secondes, entraînement avec confirmation d’arrêt, programmes et préférences dans IndexedDB. Logo, Manrope locale, thèmes et traductions FR/EN/ES. Android demande la permission de notification lors du premier départ pertinent et affiche la langue de JHL dans le volet. [Spécification](docs/specification.md) · [Direction artistique](docs/design-direction.md)
- Preuves. 86 tests Node, 17 parcours Chromium, 59 tests Kotlin et 19 scénarios communs préservés. APK debug exécuté sur Windows WHPX et Android 36. Les parcours, les corrections et les mesures sont consignés dans la qualification. [Qualification](docs/m04-qualification.md) · [Captures](docs/proofs/m04/screenshots/)
- Verdict **PASS M04** pour le parcours Web et émulateur. Le cache PWA, la vague et la recette physique relèvent des jalons suivants.
- Retour arrière par revert du commit d’intégration de M04. La référence M03 est `2a0c32fb6f360e9ea071ff841d8aac54e6a8de28`.

## 2026-12-11 — M03, moteur Android et bridge Capacitor

- Objectif. Porter le contrat temporel M01, intégrer l’autorité Android et rendre le bridge disponible pour M04.
- Le service Kotlin utilise les échéances absolues, les sept WAV locaux, le focus transitoire et la notification interactive. Le build normal ouvre l’interface de recette React par `MainActivity`. Le diagnostic M02 suit une variante dédiée. [Contrat du bridge](docs/m03-contrat-bridge.md) · [Direction artistique](docs/design-direction.md)
- Preuves. 83 tests Web, 47 tests JVM M03 et 10 tests historiques. Parité sur les 19 fixtures communes. Sur Xiaomi 17, les actions du volet, la reconnexion, l’écran verrouillé et la fin naturelle ont été vérifiés. [Qualification](docs/m03-qualification.md) · [Synthèses](docs/proofs/m03/) · [CI Web et Android](https://github.com/am0nipro01/timer-sport/actions/runs/48851783960)
- Verdict **PASS WITH RESERVATIONS**. Le comparatif CPU sur batterie, le maintien d’écran hors USB et les essais audio physiques complémentaires restent en recette M07.
- Retour arrière par revert des changements M03. La référence antérieure est `e1929531d4c70f5eca7e7b781bd24a5fdedd0e0a`.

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
