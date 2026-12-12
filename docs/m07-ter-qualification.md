# M07-TER — Célébration de fin JHL 1.0.2

**PARTIAL.** La fin synchronisée est qualifiée localement dans Chromium et sur le Xiaomi 17. L’APK d’essai contient le cri demandé et porte le certificat M07. La redistribution du cri reste à autoriser pour la publication complète et le tag `v1.0.2`. Le Worker public sert JHL 1.0.1. [Mission](../missions/M07-TER.md) · [JHL public](https://jhl.amoni-pro01.workers.dev)

## Référence et variantes

- Départ `5792a5451b6725f1c55e61e17338f104a526969c` sur `main`. Commit applicatif `6274766f0bd432c6f9558f7cadc3fc6b5a64503a`. Les preuves de mesure sont conservées dans `.reports/m07-ter/` sur le poste de recette. [Commit applicatif](https://github.com/am0nipro01/timer-sport/commit/6274766f0bd432c6f9558f7cadc3fc6b5a64503a)
- Le dépôt conserve les sept WAV CC0 de M07-BIS. Une copie de travail sous `.reports/m07-ter/private/build` remplace `public/sounds/finished.wav` par le WAV d’essai, porte la durée finale de 370 à 2 640 ms dans `CuePlayback.kt` et garde la marge SoundPool existante de 100 ms. `npm run android:sync` embarque le WAV exact sous `assets/public/sounds/finished.wav` et produit le Service Worker lié au lot d’essai. Les six autres WAV ont été comparés octet pour octet dans le build Web et l’APK. [Origine des sons JHL](m02-qualification.md) · [SoundPool](https://developer.android.com/reference/android/media/SoundPool)
- Le bouton de téléchargement de la référence Myinstants fournit le MP3 utilisé pour l’essai. SHA-256 `440a89ebe8a9f9bf38f4b11f117b9bc70c6b77da4e41b65524d5b590c5bc1deb`. FFmpeg a décodé la piste entière en PCM signé 16 bits, stéréo, 48 kHz, soit 126 720 trames sur 2,640 s et 506 958 octets WAV. Le pic reste à −2,8 dBFS et aucun échantillon ne touche les bornes PCM. SHA-256 du WAV `d7afe465e60f219fce355514f91f211e83381207977a4a8537d18e240e31923a`. [Référence sonore](https://www.myinstants.com/en/instant/grunt-birthday-party/) · [Effet dans Halo: Reach](https://www.halopedia.org/Reach%3ASkulls)
- La page Myinstants donne accès au téléchargement. Une autorisation explicite reste à obtenir pour la redistribution dans JHL, après examen des conditions de Myinstants et des règles Xbox. Xbox renvoie aux ayants droit pour les effets audio sans autorisation explicite. Le fichier, l’APK qui l’embarque et la vidéo restent sur le poste de recette. [Conditions de Myinstants](https://www.myinstants.com/en/terms_of_use.html) · [Règles Xbox](https://www.xbox.com/en-US/developers/rules)

## Déclenchement et rendu

La conception reprend la gerbe observée dans l’aperçu officiel de Confetti. Le catalogue réserve le code source de l’exemple à Motion+. JHL dessine ses propres pastilles, rubans et rectangles sur un canevas avec `frame.render` et `cancelFrame`, API publiques de Motion déjà présent dans le projet. Un seul rappel dessine l’ensemble des particules, pendant 2,85 s au maximum. Le titre et la commande de retour restent devant le canevas. [Catalogue](https://motion.dev/examples/react-confetti) · [Aperçu](https://examples.motion.dev/react/confetti) · [API React de Motion](https://motion.dev/docs/react) · [Planificateur Motion](https://motion.dev/docs/frame)

Le signal frais `finished` issu du moteur accompagne uniquement la publication de la fin. L’écran peut retrouver l’état terminé depuis un snapshot. Le marqueur de célébration expire avec le signal au bout de 250 ms et n’entre pas dans l’état rejouable. Le client Android réutilise la séquence, la révision et l’identifiant de séance. Le bridge transmet le marqueur pendant que l’activité est au premier plan. La visibilité et le mouvement réduit sont contrôlés au déclenchement et pendant l’effet. Le son reste sous l’autorité du lecteur de la plateforme. [Tests Web](../e2e/celebration.e2e.mjs) · [Code de la gerbe](../src/jhl/ui/workout-confetti.tsx)

## Synchronisation et intégralité

| Conditions nominales | Audio | Visuel | Écart entre les deux |
| --- | --- | --- | --- |
| Chromium 159.0.8154.6 fenêtré sous Xvfb, 3 séances hors ligne de 9 s | Retour de `AudioBufferSourceNode.start()` | Premier dessin du canevas, même horloge monotone | 9,1, 6,2 et 4,8 ms |
| Xiaomi 17 sous USB, Android 17 API 37, 3 séances au premier plan de 9 s, build debug instrumenté depuis DevTools | Appel SoundPool natif, horodatage de `logcat` ramené à l’instant `call` | Premier dessin du canevas, horloge du Xiaomi | 16,6, 18,2 et 19,8 ms |

Les six parcours satisfont l’objectif proposé de 50 ms pour l’écart logiciel. L’écart acoustique est non mesuré. Les résultats servent de référence pour une prochaine mesure comparable. Preuves locales `web-measures.json` et `private/android-debug-measures.json`.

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

`%LOCALAPPDATA%\JHL\Livraison\1.0.2-essai-local` contient l’APK, son empreinte et `JHL-1.0.2-celebration-xiaomi.mp4`. La vidéo privée dure 9,5 s et montre la dernière série, le passage à « Séance terminée » et la gerbe. Elle provient de la capture audio et vidéo de la release sur le Xiaomi 17. [Certificat et procédure M07](m07-android-release.md)

## Précache et non-régression

Le candidat public précache 27 URL, pour 807 850 octets. Identifiant `6f8afb86b073dbd3b6a3f9005ad5152ac35558e928a1c191dcd701e0afd14be6`. La variante privée précache aussi 27 URL, dont le WAV d’essai vérifié par SHA-256 depuis le cache. Après réouverture sans réseau dans Chromium, trois séances privées terminent avec le son et la gerbe. Le Service Worker réutilise le cycle de vie M07-BIS. La transition M07-BIS → M07-TER → M07-BIS sur une origine locale conserve la séance, sa pause et les données IndexedDB. [Service Worker](../src/pwa/service-worker.js) · [Scénario de transition](../e2e/pwa-update.e2e.mjs)

| Vérification | Résultat |
| --- | --- |
| `npm run typecheck`, `npm run lint`, `npm test` | Typecheck et lint réussis. 91 tests Node dont 90 repris. |
| `npm run build`, `npm run cf:check`, `npm run test:e2e` | Build et dry-run Workers réussis. 30 parcours Chromium locaux dont 26 repris, et un essai supplémentaire entre les deux vrais builds. |
| `JHL_TEST_ORIGIN=… npm run test:e2e` avec le build M07-BIS | 22/22 sur l’origine HTTPS qui sert 1.0.1. La première exécution comparait le cache public à l’inventaire local 1.0.2. L’exécution avec l’inventaire reconstruit de 1.0.1 passe. |
| `npm run android:sync`, `:app:testDebugUnitTest`, `:app:assembleDebug` | Synchronisation et compilation réussies, 50 tests JVM dont 49 repris. |
| `:app:testM02UnitTest --tests '*PrototypeTimelineTest'` | 10/10 tests historiques. |
| Contrat temporel | 19 fixtures communes, SHA-256 `fbba7d14bcf8d9739d0226d6a51ebc41514e237228faf9fe4855ba3b3813f911`. |
| GitHub Actions | Jobs Web et Android réussis sur le commit applicatif intégré à `main`. [Exécution](https://github.com/am0nipro01/timer-sport/actions/runs/48940066671) |

Environnement de référence pour les commandes. Ubuntu WSL2, Node 24.24.0, npm 11.21.3, Temurin 21, Gradle 9.9.4, SDK 37.0, Android Build Tools 36.0.0, Playwright 1.65.2, Wrangler 4.173.1, ADB Windows 37.0.1 et scrcpy 4.1.

## Publication et reprise

L’origine HTTPS de `jhl` renvoie le précache `88580e4f2f2ca5a99a63ee6d5ad66caadbf1e87c84165f24c228ada235ca168a` de JHL 1.0.1. L’opération M07-TER a engagé 0 €. La remise du tag et la publication du lot 1.0.2 attendent une autorisation explicite de redistribution du cri. Le code publiable est dans `main`. [Publication M07-BIS](m07-bis-qualification.md#publication-cloudflare)

Revenir au comportement antérieur dans Git par `git revert 6274766f0bd432c6f9558f7cadc3fc6b5a64503a`, puis reconstruire et requalifier le lot. Pour mettre à jour le Xiaomi qui porte déjà le code 4, utiliser un APK du même identifiant et du même certificat avec un code supérieur à 4. [Retour Android](m07-android-release.md#installer-ou-mettre-à-jour)
