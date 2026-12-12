# M07-TER — Célébration de fin JHL 1.0.2

**PASS WITH RESERVATIONS.** La PWA JHL 1.0.2 est publiée le 12 décembre 2026 à 07:36:41, heure de Paris, sur le Worker `jhl` en offre Free. La recette HTTPS vérifie le cri Grunt Birthday Party, les confettis, la lecture hors ligne et la persistance des données. Le porteur a autorisé cette publication avec une réserve sur les droits de redistribution. L’observation de la bascule en direct a expiré. Le rejeu avec les deux lots exacts a qualifié la bascule et la conservation de la séance. [Décision de publication](../missions/M07-TER.md#décision-de-publication-du-12-décembre-2026) · [JHL public](https://jhl.amoni-pro01.workers.dev)

## Référence et variantes

- Départ `5792a5451b6725f1c55e61e17338f104a526969c` sur `main`. Commit applicatif `6274766f0bd432c6f9558f7cadc3fc6b5a64503a`. Les preuves de mesure sont conservées dans `.reports/m07-ter/` sur le poste de recette. [Commit applicatif](https://github.com/am0nipro01/timer-sport/commit/6274766f0bd432c6f9558f7cadc3fc6b5a64503a)
- Le dépôt conserve les sept WAV CC0 de M07-BIS. Le lot qualifié sous `.reports/m07-ter/private/build` remplace `public/sounds/finished.wav` par le WAV Halo. Le build Android porte la durée finale de 370 à 2 640 ms dans `CuePlayback.kt` et utilise la marge SoundPool de 100 ms. `npm run android:sync` a embarqué le WAV exact sous `assets/public/sounds/finished.wav` et produit le Service Worker de cette variante. Les six autres WAV ont été comparés octet pour octet dans le build Web et l’APK. [Origine des sons JHL](m02-qualification.md) · [SoundPool](https://developer.android.com/reference/android/media/SoundPool)
- Le bouton de téléchargement de la référence Myinstants fournit le MP3 utilisé pour l’essai. SHA-256 `440a89ebe8a9f9bf38f4b11f117b9bc70c6b77da4e41b65524d5b590c5bc1deb`. FFmpeg a décodé la piste entière en PCM signé 16 bits, stéréo, 48 kHz, soit 126 720 trames sur 2,640 s et 506 958 octets WAV. Le pic reste à −2,8 dBFS et aucun échantillon ne touche les bornes PCM. SHA-256 du WAV `d7afe465e60f219fce355514f91f211e83381207977a4a8537d18e240e31923a`. [Référence sonore](https://www.myinstants.com/en/instant/grunt-birthday-party/) · [Effet dans Halo: Reach](https://www.halopedia.org/Reach%3ASkulls)
- Le porteur a autorisé la mise en ligne de ce lot pour JHL, gratuit, sans publicité et à titre non commercial. L’autorisation des ayants droit pour la redistribution du cri reste à établir. Xbox renvoie aux ayants droit pour les effets audio sans autorisation explicite. La notice servie applique CC0 aux six synthèses JHL et documente séparément le WAV Halo. [Notice publiée](proofs/m07-ter/notice-sons-publiee.txt) · [Conditions de Myinstants](https://www.myinstants.com/en/terms_of_use.html) · [Règles Xbox](https://www.xbox.com/en-US/developers/rules)

## Déclenchement et rendu

La conception reprend la gerbe observée dans l’aperçu officiel de Confetti. Le catalogue réserve le code source de l’exemple à Motion+. JHL dessine ses propres pastilles, rubans et rectangles sur un canevas avec `frame.render` et `cancelFrame`, API publiques de Motion déjà présent dans le projet. Un seul rappel dessine l’ensemble des particules, pendant 2,85 s au maximum. Le titre et la commande de retour restent devant le canevas. [Catalogue](https://motion.dev/examples/react-confetti) · [Aperçu](https://examples.motion.dev/react/confetti) · [API React de Motion](https://motion.dev/docs/react) · [Planificateur Motion](https://motion.dev/docs/frame)

Le signal frais `finished` issu du moteur accompagne uniquement la publication de la fin. L’écran peut retrouver l’état terminé depuis un snapshot. Le marqueur de célébration expire avec le signal au bout de 250 ms et n’entre pas dans l’état rejouable. Le client Android réutilise la séquence, la révision et l’identifiant de séance. Le bridge transmet le marqueur pendant que l’activité est au premier plan. La visibilité et le mouvement réduit sont contrôlés au déclenchement et pendant l’effet. Le son reste sous l’autorité du lecteur de la plateforme. [Tests Web](../e2e/celebration.e2e.mjs) · [Code de la gerbe](../src/jhl/ui/workout-confetti.tsx)

## Synchronisation et intégralité

| Conditions nominales | Audio | Visuel | Écart entre les deux |
| --- | --- | --- | --- |
| Chromium 159.0.8154.6 fenêtré sous Xvfb, 3 séances hors ligne de 9 s | Retour de `AudioBufferSourceNode.start()` | Premier dessin du canevas, même horloge monotone | 9,1, 6,2 et 4,8 ms |
| Xiaomi 17 sous USB, Android 17 API 37, 3 séances au premier plan de 9 s, build debug instrumenté depuis DevTools | Appel SoundPool natif, horodatage de `logcat` ramené à l’instant `call` | Premier dessin du canevas, horloge du Xiaomi | 16,6, 18,2 et 19,8 ms |
| PWA publiée, Chromium 159.0.8154.6 fenêtré sous Xvfb, 3 séances de 9 s dont la dernière après réouverture hors ligne | Retour de `AudioBufferSourceNode.start()` | Premier dessin du canevas, même horloge monotone | 7,5, 6,0 et 6,6 ms |

Les neuf parcours satisfont l’objectif proposé de 50 ms pour l’écart logiciel. L’écart acoustique est non mesuré. Sur la PWA publiée, le navigateur a décodé 2 640 ms et observé `ended` de 2 640 à 2 643 ms après soumission. Chaque fin a produit une lecture et une gerbe. Preuves locales `web-measures.json`, `private/android-debug-measures.json` et `publication/mesures-https.json`. [Mesures HTTPS](proofs/m07-ter/publication.json)

Web Audio décode chaque tampon final à 2 640 ms. Les trois événements `ended` arrivent de 2 639 à 2 643 ms après soumission. Sur la release du Xiaomi, SoundPool soumet le signal une fois et garde le flux et le focus 2 741 ms. La piste capturée par scrcpy en FLAC présente une corrélation normalisée de 1,000 avec le WAV sur les 2,64 s, y compris les 1,04 dernières secondes. Les attributs `USAGE_MEDIA`, `STREAM_MUSIC` et le focus transitoire sont vérifiés dans le chemin natif. Le test de modification du niveau par ADB n’a pas donné de variation mesurable. Preuves locales `private/audio-correlation.json` et `private/xiaomi-release.log`.

Dans Chromium, les trois gerbes produisent de 172 à 173 dessins. Le p95 de l’intervalle entre deux dessins vaut 17,4 à 17,5 ms. Le maximum vaut 17,8 ms. Aucune tâche longue n’est observée pendant les effets et les trois canevas sont collectés après GC forcé. Réutiliser le planificateur Motion de la vague ramène le script principal du premier prototype de 537 à 518 ko. Le lot Web public candidat passe de 822 308 octets en M07-BIS à 824 802 octets. Les captures Configuration, Effort et Fin sont identiques au pixel à 390 × 844 avec mouvement réduit. Les tests de la vague conservent les résultats M06. Preuves locales `web-measures.json` et `visuel-comparison.json`.

## Android et vidéo locale

| Contrôle | Résultat |
| --- | --- |
| APK | `JHL-1.0.2.apk`, 1 769 188 octets, `com.l0rdtek.jhl`, 1.0.2, code 4, SDK 26/37, non débogable |
| Intégrité | ZIP et WAV vérifiés. SHA-256 `d35ade31231b5d2f975d3698dfd10f888cb71fd32a1db16671baf46bdcf7a165`. Même empreinte pour l’APK installé. |
| Signature | APK Signature Scheme v2 validé avec `apksigner`. `CN=JHL`, RSA 3 072 bits, SHA-256 du certificat `a9f2fc7754be88f3188193525dfe844f8081fd5bc7fbf5c133b9e632ffd209a4`, identique à M07. |
| Mise à jour | `adb install -r` sur le Xiaomi 17 physique. Date de première installation et configuration 3 × 15 s, repos de 10 s retrouvées. |
| Release en mode avion | Wi-Fi coupé et aucune route par défaut. Séance de 70 s à 3/3, 24 soumissions SoundPool dont une finale. La gerbe et le signal sont enregistrés dans JHL. |
| Variante debug sur le même Xiaomi | Trois gerbes pour trois fins au premier plan. L’arrêt confirmé exclut le signal de fin et la gerbe. Le mouvement réduit émulé conserve l’audio seul. La fin sous verrouillage et celle en arrière-plan gardent le signal natif. La reprise d’interface montre la réussite sans rejeu et aucun lecteur Web Audio n’a démarré. |

`%LOCALAPPDATA%\JHL\Livraison\1.0.2-essai-local` contient l’APK signé conservé octet pour octet, son empreinte et `JHL-1.0.2-celebration-xiaomi.mp4`. La vidéo locale dure 9,5 s et montre la dernière série, le passage à « Séance terminée » et la gerbe sur le Xiaomi 17. L’APK embarque encore l’avis générique M02 qui attribue CC0 aux sept fichiers. La réserve sur le cri s’applique aussi au WAV de cet APK. [Certificat et procédure M07](m07-android-release.md) · [Notice corrigée pour la PWA](proofs/m07-ter/notice-sons-publiee.txt)

## Précache et non-régression

Le précache publié comporte 27 URL et 1 279 244 octets. Chromium a installé l’application depuis HTTPS dans un profil neuf, l’a rouverte en fenêtre autonome hors ligne et a démarré une séance. Les parcours hébergés ont vérifié le retour des programmes et préférences après réouverture, ainsi que l’intégrité du WAV lu depuis le cache. Preuves locales `publication/installation-https/install.json` et `publication/pwa-https/`. [Preuve de publication](proofs/m07-ter/publication.json)

La sonde ouverte avant la publication sur l’origine HTTPS a expiré après 30 s d’attente d’un nouveau Service Worker en attente. Le test M07-BIS → M07-TER Halo → M07-BIS a ensuite passé sur une origine locale avec les deux lots exacts. Le navigateur a rejeté un cache incomplet, maintenu la séance et la pause, puis préservé les données IndexedDB pendant la mise à jour et le retour. Preuves locales `publication/transition-https.log` et `publication/transition-locale/update.json`. [Scénario de transition](../e2e/pwa-update.e2e.mjs) · [Cycle de vie du Service Worker](../src/pwa/service-worker.js)

| Vérification | Résultat |
| --- | --- |
| `npm run typecheck`, `npm run lint`, `npm test` | Typecheck et lint réussis. 91 tests Node dont 90 repris. |
| `npm run build`, `npm run cf:check`, `npm run test:e2e` | Build et dry-run Workers réussis. 30 parcours Chromium locaux dont 26 repris, et un essai supplémentaire entre les deux vrais builds. |
| `JHL_TEST_ORIGIN=… npm run test:e2e` avec le build M07-BIS | 22/22 sur la 1.0.1 alors en service. La première exécution comparait le cache public à l’inventaire local 1.0.2. L’exécution avec l’inventaire reconstruit de 1.0.1 passe. |
| `JHL_TEST_ORIGIN=… npm run test:e2e` avec le build 1.0.2 Halo | 26/26 sur HTTPS, dont 4 parcours de célébration. `qualify-pwa-install.mjs` passe en fenêtre autonome hors ligne. |
| `npm run android:sync`, `:app:testDebugUnitTest`, `:app:assembleDebug` | Synchronisation et compilation réussies, 50 tests JVM dont 49 repris. |
| `:app:testM02UnitTest --tests '*PrototypeTimelineTest'` | 10/10 tests historiques. |
| Contrat temporel | 19 fixtures communes, SHA-256 `fbba7d14bcf8d9739d0226d6a51ebc41514e237228faf9fe4855ba3b3813f911`. |
| GitHub Actions | Jobs Web et Android réussis sur le commit applicatif intégré à `main`. [Exécution](https://github.com/am0nipro01/timer-sport/actions/runs/48940066671) |

Environnement de référence pour les commandes. Ubuntu WSL2, Node 24.24.0, npm 11.21.3, Temurin 21, Gradle 9.9.4, SDK 37.0, Android Build Tools 36.0.0, Playwright 1.65.2, Wrangler 4.173.1, ADB Windows 37.0.1 et scrcpy 4.1.

## Publication et reprise

| Élément | Valeur |
| --- | --- |
| Worker, offre et coût | `jhl`, Workers Free, 0 € engagé |
| Version active dans le tableau de bord | `0c4e5fc6` (préfixe affiché), 100 % du trafic depuis le 12 décembre 2026 à 07:36:41 (Paris) |
| Précache et inventaire importé | Précache `e09c2c22563924090f0082ea5e113bd0db8e40c86b8cf1534240ea95cc1273e3`, SHA-256 d’inventaire `be7d621f82fe2a472ec670068b2f973935743909d120fa8ae54898bdb932c52c` |
| Comparaison HTTPS | 34 fichiers publics identiques au dossier importé, dont le Service Worker et le WAV Halo. Types MIME et en-têtes contrôlés. |
| Archivage | ZIP `JHL-1.0.2-static.zip` dans `%LOCALAPPDATA%\JHL\Publication\1.0.2`, vérifié contre l’inventaire. SHA-256 `191a864c93dbc89303d069397f540404d56f9832c55fd075e8807d65205d32f5`. |

Wrangler a refusé la lecture des déploiements. Le porteur a importé le dossier de publication dans le tableau de bord Cloudflare. Un premier import avait pris le dossier `dist` du dépôt avec le signal CC0. L’import du dossier préparé dans AppData a corrigé ce déploiement intermédiaire `72181171`. [Empreintes et chronologie](proofs/m07-ter/publication.json)

Le tag `v1.0.2` référence le code, la décision et cet inventaire. Le ZIP local contient le lot déployé. Pour le reconstituer à partir de la sortie du build Halo qualifié, appliquer le correctif MIME M07-BIS à `_headers` et copier la notice de publication vers `sounds/LICENSE.txt`. Garder les octets du Service Worker, du HTML, des bundles et des sons du lot qualifié. Un build standard du dépôt contient les sons CC0. [Correctif MIME](proofs/m07-bis/dashboard-headers.patch) · [Notice de publication](proofs/m07-ter/notice-sons-publiee.txt)

En cas de retour Web, sélectionner la version `2ea22720-874d-4ddb-8dba-395a53b27f47` de JHL 1.0.1 sur le Worker existant. Vérifier ensuite que l’origine sert le précache `88580e4f2f2ca5a99a63ee6d5ad66caadbf1e87c84165f24c228ada235ca168a`. [Publication M07-BIS](m07-bis-qualification.md#publication-cloudflare) · [Retours Cloudflare](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/)

Revenir au comportement antérieur dans Git par `git revert 6274766f0bd432c6f9558f7cadc3fc6b5a64503a`, puis reconstruire et requalifier le lot. Pour mettre à jour le Xiaomi qui porte déjà le code 4, utiliser un APK du même identifiant et du même certificat avec un code supérieur à 4. [Retour Android](m07-android-release.md#installer-ou-mettre-à-jour)
