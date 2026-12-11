# Contrat temporel M01 — version 1

La [mission M01](../missions/M01.md) adopte les règles de configuration, de progression, de commande et de signal décrites ici. La fenêtre de fraîcheur de **250 ms, borne incluse**, et les budgets de latence du [roadmap](roadmap.md) restent provisoires jusqu'aux mesures M02.

## Plan de séance

`createPlan(config)` reçoit `series` et les durées `preparation`, `work` et `rest`. Chaque durée est un objet `{ hours, minutes, seconds }` avec des entiers dans les plages 0–23, 0–59 et 0–59. `series` est un entier de 1 à 99. Une préparation omise vaut 5 s. Préparation et repos acceptent 0 s, l'effort commence à 1 s. La validation couvre tous les champs fournis, y compris le repos d'une séance à une seule série. La fonction renvoie `null` pour une entrée invalide.

Le total en millisecondes est `préparation + séries × effort + (séries − 1) × repos`. Il est plafonné à 86 400 000 ms incluses. Le plan immuable omet les durées nulles et le repos après le dernier effort. Chaque phase réelle contient `index` à partir de 0, `kind`, `series` à partir de 1, `startsAtMs` relatif au plan et `durationMs`. La préparation indique la série 1. Le repos indique la série qui vient de se terminer. [Plan TypeScript](../src/timer/plan.ts)

## Horloge et mises à jour

`TimerEngine` reçoit une fonction qui retourne des millisecondes monotones entières. `createWebTimer()` lui fournit `webNowMs()`, qui prend la partie entière de `performance.now()`. L'horloge de calendrier reste indépendante. Une instance neuve commence à `idle`, y compris au rechargement. [Moteur](../src/timer/timer.ts) · [Adaptateur Web](../src/timer/web-clock.ts)

- `getSnapshot()` consulte la dernière publication sans lecture de l'horloge. `refresh()` actualise la séance. `dispatch(command)` actualise puis arbitre la commande dans la même opération synchrone. Les deux opérations lisent exactement une fois l'horloge. Une lecture décroissante, non entière ou hors de la plage sûre déclenche une erreur avant mutation. La plage réserve l'espace nécessaire aux calculs de durée et de fraîcheur.
- Une phase est active jusqu'à son échéance exclusive. Quand une échéance est atteinte, l'entrée suivante part de cette échéance, même si le callback arrive plus tard. Une seule actualisation peut ainsi traverser plusieurs phases. La reprise pose une nouvelle échéance à `nowMs + phaseRemainingMs`.
- `nextWakeAtMs` désigne la prochaine échéance de phase ou le prochain repère sonore à traiter. L'appelant programme le réveil en calculant le délai à partir de la même horloge. Au réveil et au retour visible, il appelle `refresh()`. L'interface peut rafraîchir plus souvent son affichage. La continuité pendant la suspension Web, la veille ou le verrouillage iPhone dépend de la plateforme.
- La mise à jour réunit `snapshot`, `transitions` dans l'ordre et `signals` valides. Une transition contient `sessionId`, `atMs`, `cause`, `status` et `phaseIndex` de destination. Les transitions automatiques ont pour cause `deadline`, datée de l'échéance théorique. Les transitions manuelles datent du traitement de la commande.

## Commandes et concurrence

L'émetteur attribue les `commandId` strictement croissants sur la durée de vie du moteur, à partir de 1. Les commandes portent aussi le `sessionId` lu dans le snapshot. Le moteur compare l'identifiant de séance avant celui de commande. Un identifiant de commande égal ou inférieur au dernier accepté pour arbitrage donne `staleCommand`. Un rejet métier sur la bonne séance consomme l'identifiant. Un identifiant d'une autre séance ou une commande déclarée mal formée ne le consomme pas.

| Commande | Effet |
|---|---|
| `start` | Fournit `config`, le `sessionId` observé et `observedRevision`. Elle s'applique depuis `idle`, `finished` ou `stopped`. En `idle`, l'identifiant observé vaut `null`. Un démarrage appliqué prend son `commandId` comme nouvel identifiant de séance. |
| `pause` | Fige la phase atteinte, sa série et son restant exact. À une frontière, l'échéance a priorité et la pause fige la nouvelle phase. |
| `resume` | Reprend dans la phase figée à partir du restant mémorisé. |
| `skip` | Fournit `observedPhaseIndex`. La destination est le premier effort en préparation ou l'effort suivant depuis un effort intermédiaire ou un repos. Depuis un effort, le repos intermédiaire est sauté aussi. En pause, la destination est identique et reste en pause. Le dernier effort et les états `idle`, `finished`, `stopped` rendent le saut indisponible. |
| `confirmStop` | Arrête la séance active ou en pause sur l'identifiant confirmé. La demande et la confirmation visuelles relèvent de M04. |

`skip` renvoie `stalePhase` si la phase observée diffère de la phase courante ou si l'opération vient de franchir une échéance vers une autre phase. Un indice anticipé ne peut donc pas provoquer un second changement au même traitement. Une nouvelle commande émise après lecture de la phase publiée peut s'appliquer au même instant monotone. De même, un `start` doit viser la révision déjà observée en état terminal. Il reçoit `staleStart` si l'opération vient de terminer la séance ou si la révision a changé.

| `commandResult` | Signification |
|---|---|
| `null` | Actualisation seule |
| `applied` | Commande appliquée |
| `invalidCommand` | Enveloppe ou champ de commande invalide, ou type inconnu |
| `invalidConfiguration` | Configuration de démarrage invalide |
| `wrongSession` | Identifiant de séance différent de l'identifiant courant |
| `staleCommand` | Duplicata ou identifiant plus ancien |
| `staleStart` / `stalePhase` | État observé devenu obsolète pour le démarrage ou le saut |
| `unavailable` | Commande indisponible dans cet état |

Une commande rejetée conserve les transitions et signaux issus de la résolution des échéances. Par exemple, une confirmation d'arrêt traitée exactement à la fin laisse la fin automatique et son signal éventuel.

## Snapshot

- `sessionId`, `revision`, `status` et `signalEpoch` identifient la publication. La révision part de 0 et augmente d'une unité par opération qui change le snapshot, sur toute la vie du moteur. Une consultation ou une opération sans changement retourne la même publication. Une pause ou un arrêt confirmé augmente `signalEpoch`, remis à 0 au démarrage.
- `plan` et `phase` donnent les objets immuables. `plan` vaut `null` en `idle`. `phase` vaut `null` en `idle` ou `finished`. L'état `paused` conserve sa phase et `stopped` conserve celle atteinte à l'arrêt. `deadlineMs` et `nextWakeAtMs` sont disponibles dans les états actifs `preparation`, `work` et `rest`. `canSkip` indique si la phase publiée admet un saut.
- `plannedMs` égale toujours `elapsedActiveMs + skippedMs + remainingMs`. Le temps actif grandit pendant les phases actives. Un saut ajoute à `skippedMs` la distance sur le plan entre la position actuelle et l'entrée de l'effort cible. La progression exacte vaut `progressMs / plannedMs` pour une séance, où `progressMs = elapsedActiveMs + skippedMs`. En `idle` les totaux valent 0. En `finished` le restant est nul. En `stopped` les valeurs restent figées.
- `phaseRemainingMs` représente le restant de la phase. Les champs `phaseRemainingSeconds` et `remainingSeconds` arrondissent respectivement le restant de phase et celui de séance à la seconde supérieure quand il est positif.

## Signaux sémantiques

| Phase | Repères |
|---|---|
| Préparation | `prepCountdown` à 3, 2 et 1 s restantes si ces repères existent. Un repère peut coïncider avec l'entrée. |
| Effort intermédiaire | `workStarted` à l'entrée, puis `workCountdown` aux repères strictement postérieurs à l'entrée. |
| Repos | `restStarted` à l'entrée, puis `restCountdown` aux repères strictement postérieurs à l'entrée. |
| Dernier effort | `workStarted` à l'entrée, puis `finalWorkCountdown` aux repères strictement postérieurs à l'entrée. |
| Fin | `finished` à l'échéance du dernier effort. |

Les repères de compte à rebours sont 3, 2 et 1 s. La priorité à l'entrée d'un effort ou d'un repos de 3, 2 ou 1 s donne respectivement deux, un ou zéro bip après le signal d'entrée. Chaque signal porte `id`, `sessionId`, `revision` du résultat, `signalEpoch`, `phaseIndex`, `type`, `countdownSeconds` (ou `null`), `scheduledAtMs` sur l'horloge monotone et `validForMs`. L'identifiant est `sessionId:phaseIndex:type:repère`, avec 0 pour une entrée ou la fin. `finished` porte l'indice de l'effort final.

- Les repères atteints sont consommés une seule fois, même en cas d'expiration. Le moteur rend au plus le plus récent qui appartient à la phase retenue et vérifie `scheduledAtMs <= nowMs <= scheduledAtMs + validForMs`. Un repère de phase cesse d'être valide à l'échéance ou au changement de phase. Pour la fin, la fenêtre reste applicable dans l'état `finished`.
- Une pause ou un arrêt appliqué rend le résultat silencieux et invalide toute lecture en attente. Un repère déjà atteint lors de la pause reste consommé, même si la pause a empêché sa remise. Une reprise ordinaire recale les repères encore à venir. Un saut en pause laisse les repères de la nouvelle phase à traiter lors de la reprise, dont son entrée.
- En M02, publier le snapshot avant de remettre le signal au lecteur. Au début effectif de la lecture, `isSignalCurrent(signal, snapshot, nowMs)` vérifie la séance, la révision, l'époque d'invalidation, la phase et la fenêtre avec l'instant monotone courant. L'intégration déduplique aussi sur `id` pour les remises répétées. Les bips d'une phase abandonnée ou expirée restent silencieux. Le moteur rend des signaux sémantiques. [Signaux TypeScript](../src/timer/signals.ts)

## Fixtures portables

La [fixture JSON v1](../test/fixtures/temporal-v1.json) contient `version` et une liste `cases`. Les listes `planFields`, `snapshotFields`, `transitionFields` et `signalFields` donnent l'ordre des colonnes des tableaux, avec des nombres entiers, des chaînes, des booléens et `null`.

1. Construire un moteur neuf à horloge virtuelle pour chaque `id`. Pour `config`, comparer le plan aux lignes de `plan`, ou à `null` si la configuration est invalide. L'indice de phase est l'indice de ligne.
2. À chaque `step`, fixer l'horloge à `atMs` et conserver l'ordre du fichier, notamment pour des instants égaux. Une étape sans `command` appelle `refresh()`. Une commande `start` reçoit la `config` du scénario.
3. Comparer `expect.result` et la ligne `expect.snapshot`. Son `phaseIndex` est la projection de `snapshot.phase.index` ou `null`. `snapshot.plan` est le plan du scénario lorsqu'une séance existe. Comparer ensuite les tableaux ordonnés `expect.transitions` et `expect.signals`, y compris les tableaux vides.

Les attentes sont écrites à partir du contrat et des échéances théoriques. Le [banc TypeScript](../test/timer-fixtures.test.mjs) rejoue les lignes et compare les sorties. M03 devra rejouer ces mêmes données avec des millisecondes `Long` sur une horloge Android monotone incluant la veille profonde. La stratégie de réveil et les seuils Android restent à qualifier sur appareil.

## Preuves et reprises

- Les résultats, la mesure déterministe et les limites physiques sont consignés dans la [qualification M01](m01-qualification.md).
- M02 doit confronter la fenêtre de 250 ms, les rejets et la déduplication à l'audio réel. Le prototype doit distinguer l'écart de callback, le déclenchement audio et le début audible. Les essais Android au premier plan, en arrière-plan et écran verrouillé, ainsi que l'énergie, le focus et Bluetooth, suivent les [pistes de qualification M02](m01-contrat-propose.md#faisabilité-et-protocole-m02).
- M03 doit vérifier la parité Kotlin sur les fixtures, sérialiser les commandes dans l'autorité native et publier snapshot et signaux dans l'ordre. Le pont fait relire le snapshot à la reconnexion. L'autorité native gère le temps et les sons pour la séance Android.
