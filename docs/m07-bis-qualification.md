# M07-BIS — Identité visuelle JHL 1.0.1

**PASS WITH RESERVATIONS.** L’APK signé a été installé sur le Xiaomi 17 physique avec conservation des données. La PWA 1.0.1 est publiée sur le Worker `jhl` et qualifiée depuis son origine HTTPS. La version Cloudflare active est identifiée. L’identifiant du déploiement n’est pas exposé par le tableau de bord et l’API Wrangler refuse sa lecture. [Mission](../missions/M07-BIS.md) · [Preuves](proofs/m07-bis/)

## Identité et limites visuelles

La référence fournie mesure 1 254 × 1 254 px. Son SHA-256 est `9b6dc01a087bc5019536cbaf05b1c292f76459411f86d37e9845c4a5edbcfc20`. Le contour combine des droites et des courbes de Bézier calées sur les bords mesurés. Au même format, les deux masques binaires occupent le même cadre. Ils se recouvrent à 99,9135 % en intersection sur union. Sur le contour rasterisé, la distance bidirectionnelle mesurée a un p95 de 0 px et un maximum de 1 px. Les couleurs de sortie sont noir et blanc en aplat. [SVG maître](../public/identity/jhl.svg) · [PNG transparent](../public/identity/jhl-transparent.png) · [Mesures et empreintes](proofs/m07-bis/identite.json)

Le favicon est lisible à 16 et 32 px. L’icône Apple Touch de 180 px, les icônes PWA de 192 et 512 px et les icônes Android classiques ont été comparées à la source. Le pixel utile le plus éloigné du centre de l’icône maskable est à 38,07 % du côté, sous la limite W3C de 40 %. Le rayon maximal mesuré de la couche adaptative est de 31,97 dp sur le canevas de 108 dp, dans la zone de sécurité de 66 dp. Les icônes classiques et les deux masques PWA ont été inspectés dans la planche. [Planche](proofs/m07-bis/declinaisons.png) · [Masques W3C](https://www.w3.org/TR/appmanifest/#icon-masks) · [Icônes adaptatives Android](https://developer.android.com/develop/ui/views/launch/icon_design_adaptive)

Les moteurs, le code des écrans M04-BIS, les actions de notification, le code source du Service Worker et les sept WAV sont identiques à M07. Les sept fichiers JS et CSS du build M07 ont les mêmes octets. Les icônes adaptatives carrée et ronde pointent toutes deux vers la couche JHL remplacée. La ressource de petite notification utilise le même tracé en silhouette monochrome, sur fond transparent.

## Android

| Contrôle | Résultat |
| --- | --- |
| APK | `JHL-1.0.1.apk`, 1 296 304 octets, `com.l0rdtek.jhl`, `versionCode` 3, SDK 26/37, non débogable |
| Commit applicatif | `889adaf6aa2ff085500e82d94939e57864649610` |
| SHA-256 APK | `5c24cb2dc638941644a4b8bddb0b4a0039de7e92fdaa4346a8a887395e069067` |
| SHA-256 certificat | `a9f2fc7754be88f3188193525dfe844f8081fd5bc7fbf5c133b9e632ffd209a4`. Signature APK v2 validée avec `apksigner`. |
| Xiaomi 17 physique | Android 17 API 37 et HyperOS 3.0.335.0. `adb install -r` met en place la version 1.0.1. L’empreinte de l’APK installé concorde. La date de première installation est conservée. |
| Données | Programme témoin créé en 1.0.0, retrouvé en 1.0.1 et retiré après vérification. Configuration 3 × 15 s, repos 10 s et total 01:10, français et thème sombre retrouvés. Recadrage de Configuration identique au pixel. |
| Monogramme | Observé sur l’accueil HyperOS, la fiche JHL, l’écran de lancement, le sélecteur d’applications et la carte de notification. |
| Séance courte | Démarrage au clavier via ADB, six transitions d’échéance et fin naturelle à 3/3 après 70 s. Écart maximal de publication de 5 ms sur ce parcours. |

Le dossier Windows `%LOCALAPPDATA%\JHL\Livraison\1.0.1` contient l’APK, son empreinte et la notice. Les fichiers d’identité réutilisables figurent dans son sous-dossier `Identite`. [Accueil Xiaomi](proofs/m07-bis/xiaomi-accueil.png) · [Fiche](proofs/m07-bis/xiaomi-fiche.png) · [Lancement](proofs/m07-bis/xiaomi-lancement.png) · [Sélecteur](proofs/m07-bis/xiaomi-recents.png) · [Notification](proofs/m07-bis/xiaomi-notification.png) · [Résultats Xiaomi](proofs/m07-bis/xiaomi.json) · [Procédure de signature M07](m07-android-release.md#reconstruire-et-signer)

## Web et PWA

- `id`, `scope`, `start_url` et emplacement du manifeste restent `/`, `/`, `/` et `/manifest.webmanifest`. Les URLs d’icônes du manifeste portent la version 1.0.1 pour déclencher la détection sur Chrome récent. Le fichier Apple Touch est lié dans le document. [Manifest](../public/manifest.webmanifest) · [Mises à jour d’identité Chrome](https://developer.chrome.com/blog/improvements-to-web-app-updates) · [Apple Touch avec WebKit](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/#new-fallback-icon)
- `npm run cf:check` et le contrôle HTTP local via Wrangler/workerd vérifient les 27 URL précachées par SHA-256, le Service Worker, les MIME, les en-têtes et les réponses 404. Le Service Worker passe de `d2c5f661bf0f72c920bc0e7df8fe58a0952120e7a40571f02a4f57e04cc68a20` à `88580e4f2f2ca5a99a63ee6d5ad66caadbf1e87c84165f24c228ada235ca168a`. Le SHA-256 de l’inventaire 1.0.1 est `09436084d19edc4e5170ef7f978ec0f4742cfce3689398c9b34b81e7f7880059`. [Inventaire](proofs/m07-bis/web-local.json)
- Test A/B/A sur les vrais builds M07 et M07-BIS. Le navigateur rejette un lot incomplet, maintient la séance active puis en pause, reprend et termine hors ligne. À la fermeture du dernier onglet, la version préparée devient active et retrouve IndexedDB. Le retour M07 fonctionne hors ligne. [Transition](proofs/m07-bis/pwa-update.json)
- Chromium 159.0.8154.6 installe JHL depuis l’origine locale avec un profil neuf. L’icône apparaît dans le catalogue des apps et la fenêtre réouverte hors ligne lance une séance. [Icône installée](proofs/m07-bis/pwa-icone-installee-locale.png) · [Fenêtre autonome](proofs/m07-bis/pwa-autonome-locale.png) · [Résultat](proofs/m07-bis/pwa-install-local.json)
- Sur l’origine HTTPS, un second profil neuf de Chromium 159.0.8154.6 installe la PWA avec le monogramme, l’ouvre en mode autonome, la rouvre hors ligne et lance une séance. Le parcours hors ligne hébergé vérifie aussi le précache intégral, les programmes et les signaux. [Icône installée](proofs/m07-bis/pwa-icone-installee-https.png) · [Fenêtre autonome](proofs/m07-bis/pwa-autonome-https.png) · [Installation](proofs/m07-bis/pwa-install-https.json) · [Hors ligne](proofs/m07-bis/pwa-hors-ligne-https.json)
- Chrome bureau 144 et ultérieur peut proposer la validation du nouveau monogramme dans le menu de la PWA. Chrome Android peut attendre un nouveau contrôle de manifeste et les conditions de mise à jour du WebAPK. Le délai des raccourcis Safari existants et le rendu sur iPhone physique restent à observer en M08. [Chrome bureau](https://developer.chrome.com/blog/improvements-to-web-app-updates) · [Chrome Android](https://web.dev/articles/manifest-updates#updates_on_chrome_for_android)

## Publication Cloudflare

Wrangler 4.173.1 reconnaît le compte M07 et la portée `workers_scripts (write)`. L’API refuse la lecture des versions et des déploiements ainsi que `npm run cf:deploy`. Le porteur a republié via l’import de dossier du tableau de bord sur le même compte, le même Worker et la même origine. Le plan Workers Free a été vérifié sur ce compte. Le coût engagé est de 0 €. [Origine publique](https://jhl.amoni-pro01.workers.dev) · [Preuve de publication](proofs/m07-bis/publication.json)

Le premier import, version `b03454bc-cdd0-4735-a7c3-50ed06adab1a`, a servi les 34 fichiers attendus. Le manifeste et la police WOFF2 étaient servis en `application/octet-stream`. Deux règles `Content-Type` dans le fichier `_headers` du dossier importé ont rétabli les types MIME de référence. Le porteur a importé le dossier corrigé le 12 décembre 2026 à 06:25:34, heure de Paris. La version active `2ea22720-874d-4ddb-8dba-395a53b27f47` reçoit 100 % du trafic. [Règles appliquées](proofs/m07-bis/dashboard-headers.patch) · [En-têtes Static Assets](https://developers.cloudflare.com/workers/static-assets/headers/)

Les 34 fichiers effectivement servis ont le même SHA-256 que ceux reconstruits depuis `v1.0.1`. Le contrôle compare le manifeste, le favicon, Apple Touch, les icônes du manifeste, le Service Worker, les autres ressources, les en-têtes de sécurité et de non-indexation et les réponses 404. Le lot de publication contient 822 402 octets et son inventaire a pour SHA-256 `84bff1fe08d93533c6388e2b31f5bf8876fb9dff75213625c7ec33e30c0e5424`. La recette hébergée passe 22/22. [Preuve HTTP](proofs/m07-bis/web-https.json)

Pour reproduire ce lot avec le tableau de bord, reconstruire le tag `v1.0.1`, appliquer le correctif à `dist/_headers` après le build avec `patch -d dist -p0 < /chemin/vers/dashboard-headers.patch`, puis importer le dossier et comparer les octets servis. Le correctif conserve les 34 fichiers publics et l’identifiant du Service Worker. [Correctif de publication](proofs/m07-bis/dashboard-headers.patch)

Pour un retour Web, sélectionner la version M07 `252dca46-d6f4-458c-adc0-b94c79a6fd76` et comparer l’origine à son inventaire. Le scénario local testé restaure les octets M07 et conserve la base locale. Sur Android, un retour de comportement passe par un code de version supérieur à 3 signé avec le même certificat. [Retour Worker](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/) · [Retour Android](m07-android-release.md#installer-ou-mettre-à-jour)

## Suites et mesures

| Vérification | Résultat |
| --- | --- |
| `npm ci`, `npm run typecheck`, `npm run lint`, `npm test` | Réussis. 90/90 tests Node. |
| `npm run build`, `npm run cf:check`, `npm run test:e2e`, `npm run android:sync` | Réussis. 26/26 parcours Chromium locaux et un scénario de transition entre builds réels. |
| `:app:testDebugUnitTest`, `:app:assembleDebug`, `:app:testM02UnitTest --tests '*PrototypeTimelineTest'`, `:app:assembleRelease` | Réussis. 49/49 JVM et 10/10 historiques. |
| Contrat et sons | 19 fixtures communes. SHA-256 `fbba7d14bcf8d9739d0226d6a51ebc41514e237228faf9fe4855ba3b3813f911`. Sept WAV identiques au build M07. |
| Origine HTTPS | 22/22 parcours Chromium hébergés, nouvelle installation autonome et réouverture hors ligne réussies. |
| GitHub Actions | Web et Android verts sur le commit applicatif et sur l’intégration `2b1f5913fe6382a5659594772819069087d13cbc` de `main`. [CI du commit applicatif](https://github.com/am0nipro01/timer-sport/actions/runs/48932516758) · [CI d’intégration](https://github.com/am0nipro01/timer-sport/actions/runs/48933930314) |

Références de mesure M07 → M07-BIS. Build brut de 797 247 à 822 308 octets, précache de 25 à 27 ressources et de 780 499 à 805 356 octets, APK de 1 270 744 à 1 296 304 octets. Les parcours utilisent Ubuntu WSL2, Node 24.24.0, npm 11.21.3, Temurin 21.0.13.1+2, Gradle 9.9.4, SDK 37.0, Build Tools 36.0.0 et Playwright 1.65.2. La latence acoustique et l’énergie sont non mesurées. Les campagnes physiques retirées en M07 sont non applicables à cette mission. [Référence M07](m07-qualification.md#mesures-et-décisions-de-qualification)

Le premier nom d’icône versionné contenait des points et a été rejeté par le contrôle d’inventaire. Le renommage en `v1-0-1` conserve le contrôle strict des chemins. Le build et les essais de cache ont passé avec les noms définitifs. La première lecture de l’interface Xiaomi a précédé l’affichage de Configuration. Une nouvelle observation a confirmé l’ouverture et les données attendues.
