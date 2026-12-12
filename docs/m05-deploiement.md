# M05 — Déploiement Web JHL

## État de publication

| Élément | Valeur |
| --- | --- |
| URL publique | [JHL](https://jhl.amoni-pro01.workers.dev) |
| Worker | `jhl` sur `amoni-pro01.workers.dev` |
| Compte | Compte Cloudflare du porteur, concordance du tableau de bord et de `wrangler whoami` vérifiée le 12/12/2026 |
| Plan | Workers Free, affiché comme plan courant |
| Coût engagé | 0 € |
| Déployé le | 12/12/2026 à 00:55:45, Europe/Paris |
| Version Cloudflare | `4adac5d4-081d-4761-a0c2-d3592a669c93` à 100 % |
| Déploiement Cloudflare | `9a542051-5160-4209-874c-2f2bf54dd4b8` |
| SHA Git déployé | [`6a4c9101321238e72d61d53d79dc65aad05493bd`](https://github.com/am0nipro01/timer-sport/commit/6a4c9101321238e72d61d53d79dc65aad05493bd) |
| SHA-256 de l’inventaire du build | `9dc5a2ab69a2eee95f2011160582091188f9e0a4002c7afd27ccd8dc44166fcc` |
| Recette hébergée | HTTPS vérifié, 21 parcours Chromium réussis, installation autonome et Wake Lock natif qualifiés. [Preuves](proofs/m05/hosted/) |

La [mission M05](../missions/M05.md) autorise cette publication Web. Le tableau de bord du compte a montré le sous-domaine `amoni-pro01.workers.dev` et une recherche `jhl` sans résultat. Avant publication, la liste des déploiements Wrangler a confirmé l’absence de ce Worker sur le compte (code Cloudflare 10007). La session Wrangler initiale avait une autorisation Pages. Une nouvelle session OAuth dédiée au même compte est confirmée avec `workers_scripts:write` et les lectures du compte et de l’utilisateur. Le profil de travail local est isolé de la session Pages.

Cloudflare sert `dist/` comme Static Assets. JHL utilise la navigation par fragment d’URL à la racine. Le traitement des chemins manquants garde la réponse HTTP 404. La configuration ne provisionne aucun runtime applicatif, stockage, domaine payant ni service de facturation. Cloudflare annonce les requêtes vers les ressources statiques gratuites et sans limite de volume. Les 32 fichiers chargés respectent le plafond Free de 20 000 fichiers par version et 25 MiB par fichier. Le plus grand fichier chargé est le JavaScript principal d’environ 514 kB. [Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/get-started/) · [Facturation](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/) · [Limites](https://developers.cloudflare.com/workers/platform/limits/#static-assets)

Les chemins d’assets Vite portent une empreinte et autorisent une mise en cache HTTP d’un an. Le document, le manifeste, le Service Worker et les ressources aux chemins stables sont revalidables. La CSP accepte les styles intégrés appliqués par Motion et Radix, avec scripts, polices, médias et connexions de même origine. Le framing est interdit, le réveil de l’écran est autorisé pour JHL et la réponse indique `noindex`. L’adresse publiée est accessible directement à tout visiteur. [En-têtes Static Assets](https://developers.cloudflare.com/workers/static-assets/headers/)

## Reproduire et publier une version

1. Partir d’un commit qualifié avec un état Git propre. Relever `git rev-parse HEAD`. Utiliser le Node et le npm de `README.md`.
2. Exécuter `npm ci`, `npm run build` et `npm run cf:check`. Conserver l’empreinte SHA-256 de l’inventaire émise par le contrôle et le SHA Git. Le contrôle vérifie les empreintes des fichiers précachés, leurs types binaires et le manifeste.
3. Démarrer `npm run cf:preview`, puis exécuter `node scripts/check-pwa-build.mjs http://127.0.0.1:8787`. Exécuter aussi `npm run test:e2e` et vérifier la CI.
4. Confirmer le compte avec `npm exec -- wrangler whoami`, son offre Free, le sous-domaine, le nom `jhl` et la provenance du Worker lors d’une republication. Si le jeton OAuth est absent ou limité à Pages, employer `npm exec -- wrangler login --scopes user:read account:read workers_scripts:write` dans le profil Chrome du porteur. Conserver l’authentification dans le profil Wrangler local, hors dépôt. [OAuth Wrangler](https://developers.cloudflare.com/workers/wrangler/commands/general/#login)
5. Exécuter `npm run cf:deploy` sur les octets qualifiés. Relever l’URL HTTPS, la date et l’ID version annoncé. Exécuter `npm exec -- wrangler deployments list --name jhl` pour relever l’ID du déploiement et sa version active.
6. Sur un profil navigateur neuf, exécuter `node scripts/check-pwa-build.mjs "$URL_JHL"` et `JHL_TEST_ORIGIN="$URL_JHL" npm run test:e2e -- e2e/pwa.e2e.mjs e2e/timer.e2e.mjs e2e/interface.e2e.mjs e2e/programs.e2e.mjs e2e/design.e2e.mjs`. Le premier contrôle compare les octets servis au build local, vérifie les MIME et en-têtes et exige une connexion HTTPS valide lorsque l’URL l’utilise. Le second contrôle l’application et le cache avec Chromium. Pour l’installation dans une fenêtre réelle sous Linux, lancer `xvfb-run -a node scripts/qualify-pwa-install.mjs "$URL_JHL"`. Pour conserver des preuves de la recette, renseigner `JHL_PWA_PROOFS` et `JHL_SCREENSHOTS` avec des répertoires dédiés.

La recette sur une connexion TLS 1.3 valide compare les 25 ressources de précache et le Service Worker aux octets qualifiés. Les chemins d’assets absents, le diagnostic M02 et le fichier de configuration HTTP renvoient 404. La publication sur l’origine HTTPS conserve exactement les octets du build local. Le commit documentaire qui suit contient les rapports et preuves de production. La reconstruction du même contenu applicatif est comparée à cette empreinte lors de la clôture. [Contrôle HTTP](proofs/m05/hosted/http-build.json) · [Capture autonome](proofs/m05/hosted/standalone.png)

## Retour arrière

Relever le déploiement actuel et choisir l’identifiant **de version** stable dans le tableau de bord de `jhl` ou via `wrangler deployments list --name jhl`. Associer cette version à son commit et à son empreinte dans ce rapport. Lancer `npm exec -- wrangler rollback <id-version> --name jhl` pour remettre cette version sur tout le trafic. Vérifier le nouvel ID de déploiement et relancer la recette sur le build de la version restaurée. Si Cloudflare a expiré la version, reconstruire son commit avec son lockfile, comparer l’empreinte attendue et republier le build contrôlé. [Retours arrière Workers](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/)

Une PWA déjà ouverte continue sur le Worker qui contrôle ses fenêtres. Le retour apparaît comme une nouvelle installation de Service Worker et attend que toutes les fenêtres contrôlées par l’ancien soient fermées. Après une séance, fermer les onglets et fenêtres JHL, puis rouvrir JHL. Une éviction navigateur peut demander une visite connectée pour préparer à nouveau l’application. Conserver la même origine et la base IndexedDB `jhl` pour garder les programmes et préférences. Le scénario A → B → A a été exercé localement. [Recette M05](m05-qualification.md) · [Preuves](proofs/m05/)
