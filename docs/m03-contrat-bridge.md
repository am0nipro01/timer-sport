# Contrat du bridge Capacitor M03

La future UI React utilise `createTimerClient()`. Le Web instancie le moteur TypeScript, son planificateur et son lecteur Web Audio. Capacitor Android charge le plugin `IntervalTimer`. L’adaptateur Android charge uniquement le plugin Capacitor. Toute erreur d’accès au bridge remonte à l’appelant. [Interface TypeScript](../src/app-timer/timer-client.ts) · [Sélection de la plateforme](../src/app-timer/create-client.ts)

## Opérations

| Opération | Entrée et résultat |
| --- | --- |
| `getSnapshot()` | Résout les échéances déjà atteintes dans le service s’il est actif, puis retourne l’état publié. |
| `start` | `authority`, `sessionId`, `observedRevision` et la configuration M01. Termine après promotion du service et préchargement local des sept WAV. |
| `pause`, `resume`, `confirmStop` | `authority` et `sessionId` observés. Conserver l’identité de séance au moment de proposer la confirmation d’arrêt. |
| `skip` | Ajoute `observedPhaseIndex`, l’indice de la phase observée par l’UI. |
| `addListener("snapshot", callback)` | Observe les états immuables publiés. Le handle retourné permet de retirer l’abonnement avec `remove()`. |
| `requestNotificationPermission()` | Peut ouvrir la demande système Android API 33+. Retourne `{ enabled }` selon l’autorisation effective au niveau de l’application. Le canal peut aussi être masqué par le système ou les réglages. |

Les commandes bien formées retournent `{ commandId, result, state }`. Les résultats métier correspondent au contrat M01. Une enveloppe mal formée rejette la promesse avec `invalidCommand`. Un démarrage, préchargement ou fonctionnement natif interrompu rend une erreur explicite. Le service peut publier un retour à `idle` avec `failure` lors d'une destruction inattendue avec processus encore vivant. [Résultats M01](m01-contrat-temporel.md#commandes-et-concurrence) · [Sérialisation](../android/app/src/main/kotlin/org/example/intervaltimer/dev/runtime/TimerWire.kt)

L’état est `{ authority, sequence, snapshot, failure }`. Le snapshot reprend les champs M01, dont les millisecondes entières et les valeurs nulles explicites. Les signaux et transitions restent internes à Android. Le service journalise les transitions et gère le lecteur natif. Capacitor et la notification passent par la même file native sur le looper principal. Les commandes venant de l’activité reçoivent un numéro du processus. Les actions de notification vérifient en plus la génération, la phase, l’époque d’invalidation et l’action affichée dans le jeton avant d’entrer dans l’arbitrage. Le PendingIntent est immuable et à usage unique.

## Identités et cycle de vie

- `authority` délimite la durée de vie du moteur, avec un identifiant aléatoire du processus et un compteur de générations. `revision` augmente dans cette génération. `sequence` augmente sur la vie du processus et commande l’ordre entre générations.
- `commandId` augmente sur la vie du processus. Une commande de démarrage appliquée fournit le nouvel identifiant de séance. Comparer les identifiants seulement avec l’autorité observée.
- Après une fin ou un arrêt normal, un miroir en mémoire conserve le dernier état terminal. Il permet de dater le prochain démarrage, même si le service a fini de s’arrêter. Une nouvelle instance du moteur commence à la révision 0 avant sa première publication.
- Fermer ou recréer une activité ne modifie pas l’autorité du service. Après la mort du processus, un force-stop ou un redémarrage du téléphone, une nouvelle ouverture démarre en `idle`. Le service utilise `START_NOT_STICKY` et n’a aucun état de séance sur disque.

## Reconnexion et horloges

L’adaptateur s’abonne avant la première lecture. Capacitor achemine `addListener` puis `getSnapshot` sur la file du plugin. Les publications reçues avant la réponse sont prises en compte et la publication de plus grande séquence reste affichée. Dans la même génération, une révision déjà observée est ignorée. À la reprise de l’activité, le plugin relit le service et transmet l’état. Le retour visible de la page et le bouton de recette utilisent aussi `synchronize()`. Une WebView recréée réinstalle l’abonnement. [Adaptateur Android](../src/app-timer/android-client.ts)

`deadlineMs` et `nextWakeAtMs` se rapportent à `elapsedRealtime()` sur Android. L’affichage optionnel entre snapshots part de `phaseRemainingMs` et du `performance.now()` relevé à la réception. Il calcule uniquement un texte interpolé, et la publication suivante recale cet affichage.
