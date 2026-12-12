# M06 — Mesures de performance JHL

Référence `ef0449ead609d3649c84b25b20a5d52e2c672ac0`. L’implémentation qualifiée est `7a1dccdc5821df99b6393cd92f69215a851802ef`. Les deux mesures utilisent un build Vite de production et le runtime Workers local. Git conserve séparément la version publique M05. [Qualification](m06-qualification.md) · [Preuves](proofs/m06/)

## Conditions de mesure

| Environnement | Conditions observées |
| --- | --- |
| Chromium local | Chromium 159.0.8154.6, Playwright 1.65.2, Ubuntu 26.04.1 LTS sous WSL2 6.18.33.2, Node 24.24.0, npm 11.21.3, Vite 8.4.2, Motion 15.0.2, Wrangler 4.173.1. Fenêtré dans Xvfb, 390 × 844 px CSS, DPR 1. ANGLE SwiftShader, composition et rasterisation logicielles. Cadence du navigateur proche de 60 Hz. |
| Hôte Windows | Windows 11 build 26300, Ryzen AI 7 350, Radeon 860M, environ 31,1 Gio de RAM utilisable et 15,2 Gio exposés à WSL. Moniteur 1 920 × 1 200 déclaré à 60 Hz. Secteur, batterie à 100 %, profil Haute performance. Température hôte non mesurée. |
| Xiaomi 17 physique | Android 17 API 37, HyperOS 3.0.335.0, WebView 158.0.8127.92, écran 1 220 × 2 656, densité 520 dpi, WebView 375 × 817 px CSS à DPR 3,25. ADB Windows 37.0.1. Branché en USB, économie d’énergie désactivée, 86 % puis 85 %, batterie à 29,1 puis 30,1 °C, statut thermique `0` avant et après. Mode d’écran observé à 120 Hz. Les réglages du téléphone ont été conservés. |
| Android émulé | AVD Windows Android 16 API 36, WebView 133.0.6943.137, 1 080 × 2 400, densité 420 dpi, WebView 412 × 842 px CSS à DPR 2,625, rafraîchissement Android déclaré à 60 Hz, WHPX et SwiftShader. Mode avion pendant les essais, puis restauration. Les profils de l’AVD et du Xiaomi ont des références distinctes. |

Pour chaque état Chromium, trois fenêtres de 2,2 s avec navigateur neuf sont mesurées avant et après. Une passe utilise les compteurs externes CDP et les événements de trace du rendu. Une seconde ajoute `requestAnimationFrame`, un observateur des attributs SVG, Long Tasks et un hook DevTools React. Les deux séries de mesures sont conservées séparément. Le parcours court de 18 s sans sondes dans l’application s’est terminé hors ligne. Le contrôle Vite en développement a atteint l’effort sans Service Worker et sert de contrôle fonctionnel. Les mesures comparatives utilisent exclusivement la production. [Profils](proofs/m06/profils-chromium.json) · [APK](proofs/m06/android.json) · [Parcours sans sondes](proofs/m06/build-et-pwa.json)

Les segments mesurés couvrent Configuration, Programmes, Paramètres, préparation, effort, repos, pause, dernier effort, fin, masquage simulé et mouvement réduit sélectionné au chargement. La matrice inclut les durées, le nombre de tâches longues et les compteurs de rendu par état. Les pourcentages de triage sont rapportés au budget de l’environnement testé. Le seuil de 1,5 × vaut 25 ms à 60 Hz, 16,67 ms à 90 Hz et 12,5 ms à 120 Hz. Les créneaux potentiellement perdus sont estimés par l’arrondi de chaque intervalle rapporté au budget. [Méthode](../scripts/qualify-m06-profile.mjs) · [Mesures](proofs/m06/profils-chromium.json)

## Comparaison de référence

Les lignes Chromium par état utilisent la médiane des trois fenêtres. Les maxima et nombres d’intervalles retardés regroupent les trois fenêtres. La colonne CPU du thread principal vient de `Performance.getMetrics` et le CPU des processus de `SystemInfo.getProcessInfo`. La mesure tactile relie le `click` tactile de confiance à la première trame qui observe l’état attendu. Elle inclut la cadence de Chromium et le chargement à froid du son à la première séance.

| Indicateur | Avant | Après | Écart | Conclusion |
| --- | ---: | ---: | ---: | --- |
| Cadence `rAF`, effort à 1/8 | 60,00 Hz | 60,00 Hz | 0,00 Hz | 393 intervalles par version. |
| Intervalle médian, effort | 16,7 ms | 16,7 ms | 0,0 ms | Stabilité à la cadence du navigateur. |
| p95, effort / repos | 16,7 / 16,8 ms | 16,7 / 16,7 ms | 0,0 / −0,1 ms | Ordre de grandeur identique. |
| p99 et maximum, effort et repos | 16,8 / 16,8 ms | 16,8 / 16,8 ms | 0,0 ms | 786 intervalles par version, états réunis. |
| Intervalles > 25 ms et créneaux perdus, effort et repos | 0 / 786 et 0 % | 0 / 786 et 0 % | 0 | Objectif proposé de 95 % observé. |
| Rappels `FireAnimationFrame` à 100 % stabilisés | 132 / 2,2 s | 0 / 2,2 s | −132, soit −100 % | Zéro dans les trois répétitions M06. |
| Écritures de chemin SVG à 100 % stabilisés | 0 | 0 | 0 | Aplat de référence. |
| Temps du thread principal à 100 % | 77,7 ms / 2,2 s | 24,5 ms / 2,2 s | −53,2 ms, soit −68,5 % | Gain localisé au dernier effort stabilisé. |
| CPU des processus de rendu à 100 % | 200 ms / 2,2 s | 60 ms / 2,2 s | −140 ms, soit −70 % | Somme des processus de rendu du navigateur de recette. |
| CPU du processus GPU à 100 % | 70 ms / 2,2 s | 0 ms / 2,2 s | −70 ms | Compteur CPU du processus GPU logiciel, granularité de 10 ms. Activité matérielle GPU et watts non mesurés. |
| Tâches du thread principal > 50 ms, fenêtres effort/repos/100 % | 0 | 0 | 0 | Aucun épisode long observé dans les fenêtres nominales. |
| Commits React racine / rendus de `App`, effort | 22 / 0 par 2,2 s | 22 / 0 par 2,2 s | 0 / 0 | Fréquence locale de l’affichage du temps, indépendante des quelque 132 trames de vague. |
| Mémoire JS après GC, cycle 12 | 7,90 Mo | 7,86 Mo | −0,05 Mo | Croissance de chauffe dans les deux versions. Les compteurs de ressources restent bornés. |
| Démarrer, premier état de préparation visible | médiane 13,7 ms, max. 63,9 ms | médiane 14,3 ms, max. 55,2 ms | +0,6 ms / −8,7 ms | 12 actions par version. La dispersion empêche d’attribuer un gain. |
| Fin de la tâche temporelle courte | p95 par essai 2,7–4,0 ms, 51/51 sons soumis | p95 par essai 2,2–3,8 ms, 51/51 sons soumis | Pas de dépassement | Trois séances de 18 s par version, six échéances chacune. |
| Séance de 31:05, erreur médiane / p95 / max. | 2,3 / 3,7 / 3,7 ms | 2,3 / 3,5 / 3,5 ms | 0 / −0,2 / −0,2 ms | Une séance réelle par version, 16 échéances et 64/64 soumissions par séance. Dérive du modèle 0 ms. |
| Build brut / précache | 797 295 / 780 547 o | 797 247 / 780 499 o | −48 / −48 o | 33 fichiers dont 25 ressources précachées. |

Les mesures du thread principal dans l’effort animé varient de 152,9 à 164,7 ms par fenêtre avant et de 147,8 à 194,0 ms après. La dispersion se recoupe et les intervalles `rAF` restent stables. La contre-épreuve intercalée A/B/B/A retrouve à 100 % les valeurs 70,2 et 74,1 ms pour la référence, 26,8 et 25,3 ms pour M06. Dans l’effort animé, ce second passage donne 152,4–160,7 ms et 146,0–146,2 ms. Au repos animé, il donne 138,3–139,5 ms et 139,1–149,5 ms. Aucun ralentissement reproductible de la cadence active n’apparaît dans ces fenêtres. Le gain CPU démontré reste celui de l’extrémité stabilisée. La peinture à ce niveau provient principalement du texte temporel. Pendant l’effort animé, les deux chemins sont mis à jour à chaque image et les SVG déclenchent des peintures. La trace distingue les événements du thread principal et le compteur CPU du processus graphique. Elle fournit des mesures de logiciel sur cette machine. [Données par état et répétition](proofs/m06/profils-chromium.json)

## Vague, 60 et 120 Hz

En préparation, la cible de 0 % s’affiche en aplat. Au dernier effort, l’ancien `useAnimationFrame` restait abonné après l’arrivée à 100 % et la fin du changement de couleur. Les Motion Values du chemin restaient stables, ce qui explique le compteur de zéro mutation SVG malgré les réveils. M06 conserve le planificateur partagé Motion et annule son rappel quand le niveau est à une extrémité et la transition chromatique terminée. Une nouvelle cible ou palette réinscrit le rappel. Pause, masquage, mouvement réduit et démontage libèrent l’abonnement. [Implémentation](../src/jhl/ui/workout-wave.tsx) · [Planificateur Motion](https://motion.dev/docs/frame) · [Motion Values](https://motion.dev/docs/react-motion-value)

Le protocole à pas contrôlés applique 16,67 ms, 8,33 ms et un changement de 60 vers 120 Hz pendant l’animation. Sur chaque version, après une amorce commune de 16,67 ms, à +400 ms le niveau affiché vaut environ 10,17 % en route vers 12,5 % et l’angle vaut 0,320 rad. Le passage au vert complet apparaît sur le premier échantillon utile à 266,7 ms. Un intervalle isolé de 33,33 ms conserve les mêmes valeurs à temps égal. Avec 80 ms, Motion 15 borne le delta à 40 ms et le graphique prend du retard, puis se stabilise. Les échéances du moteur reposent sur leurs horloges natives. [Échantillons](proofs/m06/frequences-simulees.json)

Sur le Xiaomi à écran 120 Hz, les fenêtres de 1,8 s donnent avant et après un repos à médiane 8,3 ms et p95 8,4 ms sur 217 intervalles par version, et un effort 1/2 à médiane 16,6 ms et p95 16,7 ms sur 109 intervalles par version. La préparation et la dernière série mélangent des intervalles proches de 8,3 et 16,7 ms. Il s’agit d’observations physiques sur ce téléphone avec cadence adaptative, une fenêtre par état et par APK. Sur l’AVD, le p95 logiciel de l’effort est de 49,9 puis 33,4 ms. Les retards de l’AVD sont consignés comme résultats d’émulation. Aucune conclusion d’énergie sur batterie ou de performance GPU physique ne découle de ces essais. [Rafraîchissement Android](proofs/m06/android.json)

## Mémoire et interactions

Le protocole alterne douze parcours complets, six fins et six arrêts, avec navigation, ouverture/validation du sélecteur, modification des séries, pause, reprise et saut. Après chaque cycle, Chrome collecte les ordures puis relève la mémoire JS et les compteurs DOM. Les deux versions gardent 125 nœuds et 346 écouteurs DOM à chaque retour au repos. Dans chaque version, 18 contextes audio sont créés et fermés, 12 observations ResizeObserver commencent et se terminent, deux ports de statut PWA sont ouverts et fermés, et 18 sentinelles Wake Lock sont obtenues et libérées par la vraie API Chromium. [Cycles et latences par commande](proofs/m06/memoire-et-toucher.json)

La contre-épreuve prolonge chaque version à 24 cycles et relève trois instantanés de tas. Le JS après GC évolue de 6,73 à 7,89 puis 8,12 Mo pour la référence, et de 6,72 à 7,89 puis 8,11 Mo pour M06 aux cycles 1, 12 et 24. La croissance ralentit et la catégorie V8 `code` représente l’essentiel de l’augmentation des instantanés. De 12 à 24, la taille superficielle classée `object` reste à 151 984 octets, les chaînes évoluent de 32 octets au plus et les nœuds et écouteurs restent stables. Cela concorde avec une chauffe du code dans le navigateur. Les ressources instrumentées sont libérées et aucun indice de fuite de séance n’est apparu dans ce protocole borné. Les instantanés bruts restent locaux. [Contre-épreuve](proofs/m06/memoire-et-toucher.json)

Dans la version de travail, les médianes de clic à état observable sont de 13,0 ms pour Pause, 13,1 ms pour Reprendre, 14,2 ms pour le passage, 14,2 ms pour le sélecteur et 13,5 ms pour l’arrêt confirmé. Le simulateur tactile Chromium et ADB répondent à des injections contrôlées. L’entrée doigt du porteur et l’écoute TalkBack restent des vérifications distinctes. [Mesures](proofs/m06/memoire-et-toucher.json) · [Entrées natives](proofs/m06/android.json)

## Build et choix d’optimisation

Le chunk principal passe de 514 390 à 514 342 octets. L’avertissement Vite à 500 kB persiste. Un plugin local `generateBundle` compatible Rolldown mesure la longueur des modules rendus avant la minification globale. Dans la reconstruction d’analyse, les contributions dominantes sont React et son ordonnanceur (~563 k caractères), Motion (~332–335 k), Radix et Floating UI (~198 k), puis JHL (~115 k). Les contributions SmoothUI intégrées au dépôt (~12 k), Lucide (~9 k) et adaptateurs PWA (~5 k) sont présentes dans les chunks. Ces longueurs de modules indiquent des ordres de grandeur et diffèrent d’une ventilation exacte du JavaScript minifié. Le précache inclut 48 368 octets de police Inter et 113 588 octets de WAV. Les sept fichiers de l’APK sont identiques aux sources. [Inventaire HTTP et analyse des modules](proofs/m06/build-et-pwa.json)

Le graphe du build conserve l’import différé du moteur Web et les points d’entrée de Motion. L’analyse des modules rendus ne montre aucun module émis en double dans les chunks. Le Service Worker vérifie l’empreinte des fichiers et inclut les noms renouvelés des chunks. La récursion de hachage du graphe a renouvelé plusieurs noms à partir de la modification de la vague. [Build et mises à jour](proofs/m06/build-et-pwa.json)

| Choix | Décision et preuve |
| --- | --- |
| Terminer le rappel à une extrémité stable | Retenu. La trace passe de 132 à zéro rappel en 2,2 s au dernier effort. Le nouveau parcours E2E échoue sur M05 avec 18 rappels en 300 ms et passe sur M06. |
| Remplacer le SVG, mettre les courbes en cache ou réduire les échantillons | Écarté. La cadence nominale satisfait l’objectif et les chemins aux extrémités sont déjà stables. Le risque graphique excède le gain établi. |
| Ajouter une couche de mémoïsation React ou changer la période du chronomètre | Écarté. Le profil de `App` pendant l’ondulation relève zéro rendu. Le texte temporel garde son interpolation locale. |
| Découper le gros chunk, ajouter `LazyMotion` ou retirer des sons ou la police | Écarté. L’avertissement concerne la taille du chunk. Le précache complet est qualifié et le profil ne démontre aucun bénéfice de cadence de ces modifications. |

Le retrait technique de l’optimisation se fait avec `git revert 7a1dccdc5821df99b6393cd92f69215a851802ef`, puis reconstruction et recette du cache. Les traces lourdes, captures pleine matrice et diagnostics restent dans `.reports/m06/`. [Chemins et format des preuves](proofs/m06/)
