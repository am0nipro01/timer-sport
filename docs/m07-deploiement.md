# M07 — Publication Web de JHL 1.0.0

| Élément | Valeur |
| --- | --- |
| Origine publique et Worker | [JHL](https://jhl.amoni-pro01.workers.dev) · `jhl` |
| Offre et coût engagé | Workers Free · 0 € |
| Publication | 12 décembre 2026 à 02:46:27, Europe/Paris |
| Commit applicatif déployé | [`5cdee2bcdac8c051ec1f1c426eb21195c813eff8`](https://github.com/am0nipro01/timer-sport/commit/5cdee2bcdac8c051ec1f1c426eb21195c813eff8) |
| SHA-256 inventaire | `e36275fe80e7402a80a0ea0c38311765fdf8ce6500a7fe12cf87c07f5dff3da0` |
| Version Cloudflare | `252dca46-d6f4-458c-adc0-b94c79a6fd76` · 100 % du trafic |
| Déploiement Cloudflare | `fff4c566-616d-45b7-a063-a03f3e8d4689` |
| Ancienne version | M05 `4adac5d4-081d-4761-a0c2-d3592a669c93` |

Le profil Chrome demandé et `wrangler whoami` désignent le même compte. Le tableau de bord a affiché **Free** comme offre courante et Wrangler a confirmé la permission `workers_scripts:write`. Le déploiement utilise les Static Assets de `dist/` et la configuration `wrangler.jsonc` existante. Le passage de version a transmis sept fichiers nouveaux ou modifiés. [Preuve de publication](proofs/m07/deployment.json) · [Facturation Static Assets](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/)

## Reconstruire et vérifier

Relever le SHA Git et utiliser les versions Node/npm du dépôt. Exécuter `npm ci`, `npm run build`, `npm run cf:check` et les suites du [rapport de qualification](m07-qualification.md). Contrôler l’origine de préproduction avec `npm run cf:preview` et `node scripts/check-pwa-build.mjs http://127.0.0.1:8787`. Conserver l’empreinte d’inventaire et l’identifiant du Service Worker. Pour refaire le passage A → B → A, reconstruire `6a4c9101321238e72d61d53d79dc65aad05493bd` dans un espace distinct et passer son `dist/` à `JHL_TEST_PREVIOUS_BUILD` pour `e2e/pwa-update.e2e.mjs`.

Après validation du compte par `npm exec -- wrangler whoami`, exécuter `npm run cf:deploy`. Relever la version active, le déploiement et le pourcentage courant avec `npm exec -- wrangler deployments status --name jhl --json`. `deployments list` fournit l’historique. Vérifier l’URL publique avec le contrôleur d’inventaire, les parcours Playwright hébergés et le script d’installation en profil neuf. [Commandes existantes](m05-deploiement.md#reproduire-et-publier-une-version)

## Recette HTTPS

HTTPS renvoie 200 en HTTP/2. Le nom du certificat correspond à l’origine et TLS 1.3 a été négocié. Le contrôle automatisé compare les 25 réponses de précache et le Service Worker au build qualifié, avec les MIME, la politique CSP, les en-têtes de sécurité, le `noindex, nofollow` et les règles de cache. Les 32 fichiers publics sont identiques au build. Les chemins de diagnostic, de règles `_headers` et d’artefacts privés testés renvoient 404. Vingt-deux parcours Chromium hébergés passent. Le profil neuf installe JHL et le rouvre hors ligne en mode autonome. [Inventaire](proofs/m07/http-build.json) · [Installation](proofs/m07/install.json) · [Essai hors ligne](proofs/m07/offline.json)

## Retour arrière

Si une régression Web est confirmée, vérifier la version active puis restaurer la version M05 sur le seul Worker JHL.

```bash
npm exec -- wrangler deployments status --name jhl --json
npm exec -- wrangler rollback 4adac5d4-081d-4761-a0c2-d3592a669c93 --name jhl
```

Vérifier ensuite le nouveau déploiement et comparer les réponses à l’inventaire M05 reconstruit, `9dc5a2ab69a2eee95f2011160582091188f9e0a4002c7afd27ccd8dc44166fcc`. Si Cloudflare a expiré la version, reconstruire puis republier ce build. Les sessions contrôlées par le Service Worker en place poursuivent leurs échéances. Après la séance, fermer les fenêtres JHL pour laisser le navigateur activer la version en attente. L’origine et la base IndexedDB `jhl` gardent les programmes et préférences. Ce retour a été exercé localement sur les deux builds. [Politique de retour Cloudflare](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/) · [Preuve de transition](proofs/m07/update.json)
