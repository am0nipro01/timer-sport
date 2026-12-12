# M07 — Qualification de JHL 1.0.0

**PARTIAL.** La release est signée et vérifiée. Le Web est republié et qualifié sur HTTPS. HyperOS a refusé la première installation de la release sur le Xiaomi 17. La recette physique reste à compléter. [Mission](../missions/M07.md) · [APK](m07-android-release.md) · [Déploiement](m07-deploiement.md)

## Références et environnement

- Départ `0826ddce211c09ce2f1a064727083656ebd877d0` sur `main`. La branche `codex/m07-release` porte le commit applicatif `5cdee2bcdac8c051ec1f1c426eb21195c813eff8` pour l’APK et la publication Web. Le code fonctionnel React, Kotlin et les tests existants sont identiques à la référence M06. Le porteur a validé `com.l0rdtek.jhl`.
- Ubuntu WSL2, Node 24.24.0, npm 11.21.3, Temurin 21.0.13.1+2, Gradle 9.9.4, SDK 37.0 et Android Build Tools 36.0.0. Playwright 1.65.2, Chromium 159.0.8154.6 et Wrangler 4.173.1. ADB Windows 37.0.1 pour le Xiaomi 17 physique sous Android 17 API 37. [Synthèse](proofs/m07/automated.json)

## Suites et publication

| Contrôle | Résultat observé |
| --- | --- |
| `npm ci`, `npm run typecheck`, `npm run lint`, `npm test` | Réussis. 90 tests Node. |
| `npm run build`, `npm run cf:check`, `npm run android:sync` | Réussis. Inventaire de production et 25 ressources de précache vérifiés par SHA-256. Une reconstruction Web depuis l’archive du commit applicatif et `npm ci` donne les mêmes octets. |
| `npm run test:e2e` | 26/26 sous Chromium en local. Configuration, calcul du total, transitions, commandes, persistance, interface, audio logiciel, PWA, Wake Lock et isolation du client Capacitor. |
| `:app:testDebugUnitTest`, `:app:assembleDebug` | 49/49 tests JVM et APK debug construit. |
| `:app:testM02UnitTest --tests '*PrototypeTimelineTest'` | 10/10 tests historiques. Aucun APK M02 assemblé. |
| `:app:assembleRelease` | Compilation locale signée et signature v2 vérifiée indépendamment. `apkanalyzer`, `aapt2`, DEX et inventaire ZIP concordants. Certificat distinct du debug. [Preuve binaire](proofs/m07/android-binary.json) |
| Contrat et ressources | 19 fixtures communes et sept WAV CC0 identiques à la référence. SHA-256 des fixtures `fbba7d14bcf8d9739d0226d6a51ebc41514e237228faf9fe4855ba3b3813f911`. |
| CI GitHub | Jobs Web et Android réussis sur le commit d’intégration `01ec98f2cbfb77a80f342bb0ea0a58a9894d166a`. [Exécution d’intégration](https://github.com/am0nipro01/timer-sport/actions/runs/48915946659) · [Exécutions de `main`](https://github.com/am0nipro01/timer-sport/actions/workflows/ci.yml?query=branch%3Amain) |
| Publication | `npm run cf:deploy`, version `252dca46-d6f4-458c-adc0-b94c79a6fd76` à 100 %, Worker `jhl`, Workers Free, 0 €. [Preuve active](proofs/m07/deployment.json) |
| Origine HTTPS | 22/22 parcours hébergés, dont la non-régression M06 à vague stabilisée. 32 fichiers publics comparés au build local, conformité TLS, MIME et en-têtes, réponses 404 pour ressources absentes. [Inventaire](proofs/m07/http-build.json) |
| PWA hors ligne | Profil Chromium neuf, installation autonome, réouverture et départ hors ligne. Le proxy isolé a aussi été coupé sans émulation Playwright et le test a réouvert JHL depuis son cache. [Installation](proofs/m07/install.json) · [Coupure](proofs/m07/proxy-cut.json) |
| Wake Lock Web | Trois sentinelles obtenues avec l’API native Chromium fenêtrée, libérées à la pause, à la fin et après arrêt confirmé. [Preuve](proofs/m07/wake-lock.json) |

Le scénario A → B → A a comparé le vrai build M05 au build M07. Les deux inventaires ont été vérifiés avec Wrangler/workerd local. Un relais d’origine unique a permuté les deux serveurs workerd et injecté le WAV invalide déjà prévu par le test. Le navigateur a rejeté le lot incomplet, gardé le cache actif pendant l’installation et la pause, repris et fini hors ligne, ouvert B après fermeture du dernier onglet et retrouvé données et préférences. Le retour A a démarré hors ligne après arrêt du relais. Le test standard `e2e/pwa-update.e2e.mjs` a également passé avec les deux builds réels. [Preuve de transition](proofs/m07/update.json)

## Xiaomi 17

L’appareil physique était connecté et autorisé. L’identifiant `com.l0rdtek.jhl` était libre et le build debug était présent. La commande ADB Windows `install` a remis le fichier vérifié à PackageInstaller, qui a renvoyé `INSTALL_FAILED_USER_RESTRICTED` avec `Install canceled by user`. HyperOS est à l’origine du rejet. [Preuve synthétique](proofs/m07/xiaomi.json) · [Installation et mise à jour](m07-android-release.md#installer-ou-mettre-à-jour)

| Contrôle release sur Xiaomi | État |
| --- | --- |
| Installation, SHA-256 installé, nom, icône, démarrage | Installation refusée lors du premier passage. Reste à vérifier après validation sur le téléphone. |
| Continuité et service sous verrouillage | Non testé sur la release. Séance courte de 70 s prévue, 5 s de préparation, trois efforts de 15 s et deux repos de 10 s. Échéances relatives attendues à 0, 5, 20, 30, 45, 55 et 70 s. |
| Notification, permission, arrière-plan et trois langues | Non testés sur la release. L’implémentation expose Pause et Reprendre. Saut et arrêt confirmé s’exécutent dans JHL, accessible en touchant la notification. |
| Commandes et recette des quatre écrans | Non testées sur la release. Contrats, rejet de commandes périmées, sauvegarde et isolation couverts par les suites existantes. |
| Démarrage sans réseau | L’APK contient les ressources et n’a pas la permission `INTERNET`. Départ sur Xiaomi hors connexion non testé. |
| Geste manuel sur Démarrer | Confirmation du porteur en attente. Les entrées ADB précédentes restent des preuves d’injection. |

## Mesures et décisions de qualification

| Mesure | Référence | M07 |
| --- | ---: | ---: |
| Build brut | M06 797 247 o | 797 247 o, inventaire identique |
| Précache | M06 780 499 o, 25 fichiers | 780 499 o, 25 fichiers |
| APK de production | Première release signée | 1 270 744 o |
| Précache prêt, Chromium hébergé | M05 547 ms | 549 ms, une observation |
| Rechargement puis réouverture hors ligne | M05 118 et 131 ms | 102 et 138 ms, une observation |
| Signaux Web | M05 15/15, séance virtuelle de 16 s | 15/15, même scénario, sept WAV servis par le Service Worker et zéro requête réseau du Worker pendant la séance |

L’environnement local avait un serveur de recette M06 et le premier démarrage des deux serveurs Workers a rencontré un conflit d’adresse. Deux ports HTTP et deux ports d’inspection distincts ont permis de vérifier les mêmes builds et de rejouer le même scénario. Le premier relevé `deployments list` après publication conservait M05 en première entrée. `deployments status` a établi la version active à 100 % et la comparaison HTTPS a confirmé le contenu. Aucun ajustement de critères ou des assertions de test n’a été nécessaire.

La direction artistique et l’optimisation de vague sont préservées. Le texte sur les zones claires de la vague conserve sa limite historique de contraste. Le porteur a retiré des critères M07 la séance Android physique de 60 minutes, le maintien d’écran hors USB, la qualification acoustique physique, Bluetooth, la coexistence musicale, les mesures d’énergie et d’autonomie et la campagne dédiée de libération des ressources. Ces vérifications sont non exigées. La latence acoustique et l’énergie n’ont pas été mesurées. [Décision humaine](../missions/M07.md#3-décisions-humaines-impératives) · [Contraste M04-BIS](m04-bis-qualification.md#comparaison-visuelle)

## Prochaine action

Valider l’installation de `JHL-1.0.0.apk` sur le Xiaomi et faire concorder le SHA-256 installé avec le livrable. Poursuivre la recette Android de la mission après cette étape. M08 reste une mission distincte de recette Safari et PWA installée sur iPhone physique, avec les cas hors ligne, de premier plan, de Wake Lock et d’audio prévus dans la feuille de route.
