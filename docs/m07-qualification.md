# M07 — Qualification de JHL 1.0.0

**PASS WITH RESERVATIONS.** La release signée a été installée et qualifiée sur le Xiaomi 17. Le Web a été republié et qualifié sur HTTPS. Deux réserves non bloquantes subsistent, le contraste historique et la confirmation du geste manuel sur Démarrer. Les parcours Android de M07 utilisent des entrées ADB. [Mission](../missions/M07.md) · [APK](m07-android-release.md) · [Déploiement](m07-deploiement.md)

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
| CI GitHub | Jobs Web et Android réussis sur le commit d’intégration `01ec98f2cbfb77a80f342bb0ea0a58a9894d166a` et sur le commit documentaire `76f09c365d13409c68ad0ac12dbcebbb1e9db14c`. Maven Central avait renvoyé HTTP 429 au premier essai Android du second commit. Une relance du job au même SHA a réussi. [CI d’intégration](https://github.com/am0nipro01/timer-sport/actions/runs/48915946659) · [CI documentaire](https://github.com/am0nipro01/timer-sport/actions/runs/48916200165) |
| Publication | `npm run cf:deploy`, version `252dca46-d6f4-458c-adc0-b94c79a6fd76` à 100 %, Worker `jhl`, Workers Free, 0 €. [Preuve active](proofs/m07/deployment.json) |
| Origine HTTPS | 22/22 parcours hébergés, dont la non-régression M06 à vague stabilisée. 32 fichiers publics comparés au build local, conformité TLS, MIME et en-têtes, réponses 404 pour ressources absentes. [Inventaire](proofs/m07/http-build.json) |
| PWA hors ligne | Profil Chromium neuf, installation autonome, réouverture et départ hors ligne. Le proxy isolé a aussi été coupé sans émulation Playwright et le test a réouvert JHL depuis son cache. [Installation](proofs/m07/install.json) · [Coupure](proofs/m07/proxy-cut.json) |
| Wake Lock Web | Trois sentinelles obtenues avec l’API native Chromium fenêtrée, libérées à la pause, à la fin et après arrêt confirmé. [Preuve](proofs/m07/wake-lock.json) |

Le scénario A → B → A a comparé le vrai build M05 au build M07. Les deux inventaires ont été vérifiés avec Wrangler/workerd local. Un relais d’origine unique a permuté les deux serveurs workerd et injecté le WAV invalide déjà prévu par le test. Le navigateur a rejeté le lot incomplet, gardé le cache actif pendant l’installation et la pause, repris et fini hors ligne, ouvert B après fermeture du dernier onglet et retrouvé données et préférences. Le retour A a démarré hors ligne après arrêt du relais. Le test standard `e2e/pwa-update.e2e.mjs` a également passé avec les deux builds réels. [Preuve de transition](proofs/m07/update.json)

## Xiaomi 17

L’appareil physique utilise Android 17 API 37, HyperOS 3.0.335.0 et WebView 158.0.8127.92. HyperOS a refusé la première installation avec `INSTALL_FAILED_USER_RESTRICTED`. La seconde tentative ADB Windows a réussi. Le SHA-256 lu sur le `base.apk` installé correspond au fichier livré. `am start -W` a mesuré 220 ms au lancement à froid. La commande `run-as` a confirmé que le paquet est non débogable. L’ancienne version debug coexiste avec la release. [Preuve synthétique](proofs/m07/xiaomi.json) · [Installation et mise à jour](m07-android-release.md#installer-ou-mettre-à-jour)

| Contrôle release sur Xiaomi | État |
| --- | --- |
| Installation, SHA-256 installé et démarrage | Réussis. La fiche HyperOS montre l’icône et le nom JHL avec la version 1.0.0. Le paquet installé porte `versionCode` 2, SDK 26/37. Aucun crash JHL n’a été observé pendant la recette. |
| Continuité et service sous verrouillage | Séance complète de 70 s sur le Xiaomi sous USB. À écran non interactif et appareil verrouillé, le service a publié repos 1, effort 2, repos 2, effort 3 et fin. La notification suit le moteur et disparaît après la fin. Après déverrouillage physique, JHL affiche « Séance terminée » et 3/3, sans repos final. [Chronologie](proofs/m07/android-locked.json) |
| Notification et permission | La demande Android apparaît au premier départ. En arrière-plan, le volet affiche le compte à rebours, la phase et la série. Les libellés natifs français, anglais et espagnols ont été observés. Toucher la notification ramène à la séance avec le même restant. Après retrait temporaire de l’autorisation sur JHL, le départ, la pause et l’arrêt restent possibles dans l’application. L’autorisation a été rétablie. |
| Commandes | Le moteur applique une reprise et une pause depuis le volet. Le restant est figé en pause. Deux sauts dans JHL avancent de 1/3 à 3/3, le saut final est désactivé et l’arrêt confirmé retire la notification. Aucun départ spontané après cet arrêt. Le volet permet de revenir dans JHL pour le saut et l’arrêt confirmé. Les tests JVM vérifient le rejet des tickets natifs périmés et des actions d’une ancienne séance. |
| Interface et stockage | Les quatre écrans, les thèmes clair et sombre, les langues FR/EN/ES, la préparation de 5 s et la vague ont été observés sur la release. Le glissement du Duration Picker modifie les durées et le total affiche 01:10. Après relance à froid, la configuration, le thème, la langue et le programme créé réapparaissent. Le chargement de ce programme rétablit trois séries et 01:10 après passage à deux séries. Le programme de recette a été retiré et l’interface remise en français et en sombre. |
| Démarrage sans réseau | Mode avion, Wi-Fi coupé et aucune route réseau par défaut. L’ouverture à froid restaure la configuration. Départ, effort, pause et arrêt confirmés sur la release avec notifications refusées. Les réglages radio initiaux ont été rétablis. L’APK embarque les ressources locales et le manifeste omet `INTERNET`. |
| Geste manuel sur Démarrer | Confirmation manuelle indisponible. Des appuis ADB ont été ignorés pendant la recette, puis un appui contrôlé a lancé la séance verrouillée. Les traces attestent des commandes appliquées par le moteur. |

Échéances prévues après le départ à 5 000, 20 000, 30 000, 45 000, 55 000 et 70 000 ms. Le moteur a publié la première transition 1 ms après son échéance et les cinq suivantes à l’échéance, à la résolution de l’horloge instrumentée. Vingt-quatre signaux sur vingt-quatre ont obtenu un flux SoundPool, sans signal écarté ni doublon. Le retard logiciel maximal de soumission a été de 5 ms. Ce relevé porte sur un parcours et sur le Xiaomi testé. Les journaux du service confirment l’exécution Kotlin. Le chemin Capacitor et l’absence d’instanciation du minuteur Web, de Web Audio, du Service Worker et de Screen Wake Lock Web sont vérifiés par le parcours automatisé d’isolation sur les mêmes ressources. [Transitions et prélèvements de notification](proofs/m07/android-locked.json) · [Binaire](proofs/m07/android-binary.json)

## Mesures et décisions de qualification

| Mesure | Référence | M07 |
| --- | ---: | ---: |
| Build brut | M06 797 247 o | 797 247 o, inventaire identique |
| Précache | M06 780 499 o, 25 fichiers | 780 499 o, 25 fichiers |
| APK de production | Première release signée | 1 270 744 o |
| Précache prêt, Chromium hébergé | M05 547 ms | 549 ms, une observation |
| Rechargement puis réouverture hors ligne | M05 118 et 131 ms | 102 et 138 ms, une observation |
| Signaux Web | M05 15/15, séance virtuelle de 16 s | 15/15, même scénario, sept WAV servis par le Service Worker et zéro requête réseau du Worker pendant la séance |
| Échéances Android | Pas de parcours M06 physique équivalent | Six transitions planifiées, écart médian de 0 ms et écart maximal de 1 ms. Les cinq transitions verrouillées ont un écart observé de 0 ms. |

L’environnement local avait un serveur de recette M06 et le premier démarrage des deux serveurs Workers a rencontré un conflit d’adresse. Deux ports HTTP et deux ports d’inspection distincts ont permis de vérifier les mêmes builds et de rejouer le même scénario. Le premier relevé `deployments list` après publication conservait M05 en première entrée. `deployments status` a établi la version active à 100 % et la comparaison HTTPS a confirmé le contenu. Aucun ajustement de critères ou des assertions de test n’a été nécessaire.

La direction artistique et l’optimisation de vague sont préservées. Le texte sur les zones claires de la vague conserve sa limite historique de contraste. Le porteur a retiré des critères M07 la séance Android physique de 60 minutes, le maintien d’écran hors USB, la qualification acoustique physique, Bluetooth, la coexistence musicale, les mesures d’énergie et d’autonomie et la campagne dédiée de libération des ressources. Ces vérifications sont non exigées. La latence acoustique et l’énergie n’ont pas été mesurées. [Décision humaine](../missions/M07.md#3-décisions-humaines-impératives) · [Contraste M04-BIS](m04-bis-qualification.md#comparaison-visuelle)

## Prochaine action

Le prochain jalon est M08. Son critère de fin est une recette documentée sur iPhone physique, dans Safari et depuis l’icône installée, avec les cas hors ligne, de premier plan, de Wake Lock et d’audio prévus dans la feuille de route. [Feuille de route](roadmap.md#jalons-proposés)
