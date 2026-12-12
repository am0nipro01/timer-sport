# M07-BIS — Identité visuelle JHL 1.0.1

**PARTIAL.** Le monogramme est intégré aux deux builds et la CI de la branche est verte. L’APK signé a été installé sur le Xiaomi 17 physique avec conservation des données. Cloudflare a refusé la republication via la session Wrangler M07. L’origine publique sert encore le build M07. [Mission](../missions/M07-BIS.md) · [Preuves](proofs/m07-bis/)

## Identité et limites visuelles

La référence fournie mesure 1 254 × 1 254 px. Son SHA-256 est `9b6dc01a087bc5019536cbaf05b1c292f76459411f86d37e9845c4a5edbcfc20`. Le contour combine des droites et des courbes de Bézier calées sur les bords mesurés. Au même format, les deux masques binaires occupent le même cadre. Ils se recouvrent à 99,9135 % en intersection sur union. Sur le contour rasterisé, la distance bidirectionnelle mesurée a un p95 de 0 px et un maximum de 1 px. Les couleurs de sortie sont noir et blanc en aplat. [SVG maître](../public/identity/jhl.svg) · [PNG transparent](../public/identity/jhl-transparent.png) · [Mesures et empreintes](proofs/m07-bis/identite.json)

Le favicon est lisible à 16 et 32 px. L’icône Apple Touch de 180 px, les icônes PWA de 192 et 512 px et les icônes Android classiques ont été comparées à la source. Le pixel utile le plus éloigné du centre de l’icône maskable est à 38,07 % du côté, sous la limite W3C de 40 %. Le rayon maximal mesuré de la couche adaptative est de 31,97 dp sur le canevas de 108 dp, dans la zone de sécurité de 66 dp. Les icônes classiques et les deux masques PWA ont été inspectés dans la planche. [Planche](proofs/m07-bis/declinaisons.png) · [Masques W3C](https://www.w3.org/TR/appmanifest/#icon-masks) · [Icônes adaptatives Android](https://developer.android.com/develop/ui/views/launch/icon_design_adaptive)

Le diff laisse identiques les moteurs, le code des écrans M04-BIS, les actions de notification, le Service Worker et les sept WAV. Les sept fichiers JS et CSS du build M07 ont les mêmes octets. Les icônes adaptatives carrée et ronde pointent toutes deux vers la couche JHL remplacée. La ressource de petite notification utilise le même tracé en silhouette monochrome, sur fond transparent.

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
- Chrome bureau 144 et ultérieur peut proposer la validation du nouveau monogramme dans le menu de la PWA. Chrome Android peut attendre un nouveau contrôle de manifeste et les conditions de mise à jour du WebAPK. Le délai des raccourcis Safari existants et le rendu sur iPhone physique restent à observer en M08. [Chrome bureau](https://developer.chrome.com/blog/improvements-to-web-app-updates) · [Chrome Android](https://web.dev/articles/manifest-updates#updates_on_chrome_for_android)

## Publication Cloudflare

Wrangler 4.173.1 retrouve le compte M07 et la portée `workers_scripts (write)`. Les lectures des versions et déploiements sont refusées par l’API, ainsi que `npm run cf:deploy` sur `jhl`. Le tableau de bord authentifié confirme Workers Free et la version M07 `252dca46-d6f4-458c-adc0-b94c79a6fd76` à 100 %. Son déploiement historique est `fff4c566-616d-45b7-a063-a03f3e8d4689`. Après le refus, la comparaison HTTPS a de nouveau obtenu les octets M07. Le coût engagé est de 0 €. [Origine publique](https://jhl.amoni-pro01.workers.dev) · [Contrôle de publication](proofs/m07-bis/publication.json)

La recette HTTPS M07-BIS et les 22 parcours hébergés sont conditionnés par la remise en service de l’accès de publication et la présence du nouveau précache sur l’origine publique. Pour un retour Web après publication, le scénario testé restaure les octets M07 et conserve la base locale. Sur Android, un éventuel retour de comportement passe par un nouveau code de version supérieur à 3 signé avec le même certificat. [Retour Worker](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/) · [Retour Android](m07-android-release.md#installer-ou-mettre-à-jour)

## Suites et mesures

| Vérification | Résultat |
| --- | --- |
| `npm ci`, `npm run typecheck`, `npm run lint`, `npm test` | Réussis. 90/90 tests Node. |
| `npm run build`, `npm run cf:check`, `npm run test:e2e`, `npm run android:sync` | Réussis. 26/26 parcours Chromium locaux et un scénario de transition entre builds réels. |
| `:app:testDebugUnitTest`, `:app:assembleDebug`, `:app:testM02UnitTest --tests '*PrototypeTimelineTest'`, `:app:assembleRelease` | Réussis. 49/49 JVM et 10/10 historiques. |
| Contrat et sons | 19 fixtures communes. SHA-256 `fbba7d14bcf8d9739d0226d6a51ebc41514e237228faf9fe4855ba3b3813f911`. Sept WAV identiques au build M07. |
| GitHub Actions | Web et Android verts sur le commit applicatif de la PR. [CI](https://github.com/am0nipro01/timer-sport/actions/runs/48932516758) |

Références de mesure M07 → M07-BIS. Build brut de 797 247 à 822 308 octets, précache de 25 à 27 ressources et de 780 499 à 805 356 octets, APK de 1 270 744 à 1 296 304 octets. Les parcours utilisent Ubuntu WSL2, Node 24.24.0, npm 11.21.3, Temurin 21.0.13.1+2, Gradle 9.9.4, SDK 37.0, Build Tools 36.0.0 et Playwright 1.65.2. La latence acoustique et l’énergie sont non mesurées. Les campagnes physiques retirées en M07 sont non applicables à cette mission. [Référence M07](m07-qualification.md#mesures-et-décisions-de-qualification)

Le premier nom d’icône versionné contenait des points et a été rejeté par le contrôle d’inventaire. Le renommage en `v1-0-1` conserve le contrôle strict des chemins. Le build et les essais de cache ont passé avec les noms définitifs. La première lecture de l’interface Xiaomi a précédé l’affichage de Configuration. Une nouvelle observation a confirmé l’ouverture et les données attendues.
