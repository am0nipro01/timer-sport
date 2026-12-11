# Recette M02 — Web et Xiaomi 17

## Préparer le build

Sous WSL2, reprendre Node 24.24.0, npm 11.21.3, JDK 21 et le SDK Android Linux de [M00](m00-qualification.md). Le JDK, le SDK et les outils de recette peuvent être installés à des emplacements différents.

~~~bash
npm ci
npm run typecheck
npm run lint
npm test
npm run build
export JAVA_HOME="$HOME/.local/jdk21"
export ANDROID_HOME="$HOME/Android/Sdk"
npm run android:sync
(cd android && ./gradlew :app:assembleDebug :app:testDebugUnitTest --console=plain --no-daemon)
~~~

`android/app/build/outputs/apk/debug/app-debug.apk` est le diagnostic `org.example.intervaltimer.dev.m02`. Le suffixe debug permet de l’installer à côté du socle M00/M01. L’activité native utilise les sons de l’APK. Le seul accès Web du protocole est le serveur d’aperçu local sur le poste de recette.

## Mesurer le Web

Le scénario court utilise une préparation de 3 s, 60 efforts de 1 s et 59 repos de 1 s, soit 122 s, 120 transitions à échéance et 123 signaux. Le scénario long utilise une préparation de 5 s, 61 efforts de 30 s et 60 repos de 30 s, soit 60 min 35 s, 122 transitions à échéance et 488 signaux.

~~~bash
export M02_CHROMIUM=/chemin/vers/chromium
node scripts/qualify-web.mjs short
M02_HEADFUL=1 node scripts/qualify-web.mjs controls
M02_HEADFUL=1 node scripts/qualify-web.mjs long
~~~

`M02_HEADFUL=1` utilise une fenêtre graphique. Le banc ouvre un profil temporaire, exécute un vrai clic sur le bouton et coupe le réseau de l’onglet après le décodage. Pour `long`, garder l’onglet du diagnostic visible pendant les 60 min 35 s et le poste éveillé. Pour `controls`, le banc ouvre un deuxième onglet et revient au diagnostic. Un affichage Xvfb suffit pour ce test de visibilité. `M02_NO_SANDBOX=1` est disponible pour l’instance de recette isolée sur un hôte WSL où la sandbox Chromium est indisponible. Le serveur et le port de débogage écoutent uniquement en boucle locale. Exécuter le build avant de lancer les bancs et éviter de reconstruire pendant leur chargement.

Le diagnostic manuel est disponible sur `/diagnostic-m02.html` dans l’aperçu Vite. Conserver un relevé de navigateur, mode de fenêtre, OS, sortie audio et conditions d’alimentation. Les traces brutes et synthèses produites par le banc vont dans `.reports/m02/`. Un passage hors ligne lors d’une séance active couvre l’autonomie après préchargement. L’installation hors ligne et le démarrage sans réseau relèvent de la recette PWA.

## Connecter le Xiaomi 17

Dans **Paramètres > À propos du téléphone > Informations détaillées**, toucher plusieurs fois **Version de l’OS** si les options développeur sont masquées. Dans **Paramètres supplémentaires > Options pour les développeurs**, activer **Débogage USB**. Brancher un câble de données, déverrouiller le téléphone et accepter la clé RSA du poste. L’ADB Windows suffit pour installer l’APK compilé sous WSL. [Options développeur Xiaomi](https://www.mi.com/global/support/faq/details/KA-168765/) · [Documentation ADB](https://developer.android.com/tools/adb)

~~~powershell
$apk = Resolve-Path 'android/app/build/outputs/apk/debug/app-debug.apk'
adb devices -l
adb install $apk.Path
adb shell am start -n org.example.intervaltimer.dev.m02/org.example.intervaltimer.dev.diagnostic.DiagnosticActivity
~~~

Utiliser `adb install -r $apk.Path` pour mettre à jour ce même diagnostic. Accepter le dialogue d’installation HyperOS lorsqu’il apparaît. Sur Wi-Fi, placer le poste et le téléphone sur le même réseau, ouvrir **Débogage sans fil > Associer avec un code**, puis saisir `adb pair ADRESSE:PORT_ASSOCIATION` et entrer le code dans le terminal. Lorsque la découverte automatique échoue, saisir `adb connect ADRESSE:PORT_CONNEXION` avec le port affiché sur l’écran principal du débogage sans fil. Les diagnostics matériels se font avec un seul appareil ADB sélectionné. [Association sans fil](https://developer.android.com/tools/adb#connect-to-a-device-over-wi-fi)

## Mesurer Android

Relever le modèle, l’OS/API, la version HyperOS et la WebView présente, même si le diagnostic est natif. Noter le mode d’énergie et d’optimisation de l’application, l’alimentation, le niveau de batterie et sa température, le délai de mise en veille, la permission de notification, la sortie et le volume multimédia. Pour la coexistence, noter l’application musicale et choisir si possible un morceau local. Conserver les réglages identiques entre répétitions d’une même condition.

| Condition | Manipulation et critère |
|---|---|
| Premier plan | Scénario court, haut-parleur et maintien écran cochés. Vérifier l’écran après le délai d’extinction configuré, puis la libération du flag en pause, fin et arrêt. Répéter en conditions nominales. |
| Permission de notification | À partir d’Android 13, refuser la permission ou la révoquer **uniquement pour ce diagnostic**. Contrôler que le service tourne, que son entrée est absente du tiroir et que l’activité garde ses commandes. Réautoriser, constater l’apparition dans le tiroir et essayer les commandes Pause et Reprendre. |
| Pause et reprise | Mettre en pause avec le verrou CPU activé. Vérifier que le restant est figé, que le flux est silencieux, que le verrou CPU est libéré, puis que la reprise recale les échéances et ne rejoue aucun bip consommé. Refaire par la notification. |
| Arrêt et erreur | Annuler le dialogue d’arrêt une fois puis confirmer sur la même séance. Contrôler silence, retrait de la notification et absence de nouveaux callbacks, de service actif et de verrou CPU après libération. Lors d’une erreur de chargement, contrôler le retrait du service et l’erreur locale. |
| Autre app au premier plan | Démarrer depuis le diagnostic visible puis basculer vers Paramètres ou une application musicale. Relever la notification, les commandes et les sons pendant les échéances. |
| Écran éteint et verrouillé | Après le démarrage visible, éteindre volontairement avec le bouton Marche/Arrêt. Vérifier dans la trace les états `interactive=false` et `device_locked=true`. Distinguer un rallumage de l’affichage du déverrouillage de l’appareil. |
| Énergie | Alterner deux séries identiques avec/sans verrou CPU, écran éteint, batterie hors USB, sortie audio et réglages fixes. Comparer les retards, les signes de suspension, le temps de possession du verrou et le compteur de charge. Répéter dans le même état énergétique et prévoir une période de référence écran éteint sans séance. |
| Séance longue | Sur batterie, lancer `60 min 35 s`, verrouiller le Xiaomi, laisser la séance atteindre sa fin naturelle et récupérer la trace. Mesurer les transitions verrouillées, la fin et la remise de tous les signaux attendus. |
| Musique, focus et routage | Écouter les bips et le retour du volume de la musique sur haut-parleur puis sur Bluetooth. Changer de sortie en cours de séance et vérifier le prochain bip. Sur une interruption qui retire ou refuse le focus, relever le résultat du focus et écouter le silence pendant la perte, puis contrôler la restauration et l’absence de reprise d’un bip ancien. |
| Ressources | Après chaque essai, contrôler l’absence de service, de verrou et de focus du diagnostic. Ne changer que la permission de cette application dans l’essai consacré au refus. |

Les essais d’énergie se font batterie non alimentée et sans interrogation USB continue. Avec USB, les relevés de charge décrivent un appareil en charge. HyperOS peut restreindre les activités d’arrière-plan selon les réglages d’économie d’énergie. Comparer les conditions à réglage constant avant de conclure à un effet OEM. [Économiseur Xiaomi](https://www.mi.com/uk/support/article/KA-33239/) · [PowerKeeper HyperOS](https://dev.mi.com/xiaomihyperos/documentation/detail?pId=1628)

Lire le journal filtré du diagnostic. Pour éviter la rotation de Logcat sur une séance longue hors USB, on peut lancer une capture temporaire sur l’appareil avant de le débrancher. Choisir un chemin neuf sous `/data/local/tmp`, noter le PID retourné, puis l’arrêter après la récupération de la trace.

~~~powershell
adb shell 'nohup logcat -b main -v raw -s IntervalM02:I "*:S" -f /data/local/tmp/interval-m02-recette.log </dev/null >/dev/null 2>&1 & echo $!'
adb pull /data/local/tmp/interval-m02-recette.log .reports/m02/android-recette.log
adb shell kill PID_DE_LA_CAPTURE
~~~

~~~bash
python3 scripts/summarize-android-m02.py .reports/m02/android-recette.log
python3 scripts/summarize-android-m02.py .reports/m02/android-recette.log --run IDENTIFIANT_LOCAL --condition verrouille_sans_usb
~~~

Commandes de diagnostic complémentaires, à filtrer sur l’application de recette avant de partager leurs résultats. Conserver les relevés bruts hors Git.

~~~powershell
adb shell dumpsys activity services org.example.intervaltimer.dev.m02
adb shell dumpsys webviewupdate | Select-String 'Current WebView package'
adb shell dumpsys power | Select-String 'mWakefulness|:M02'
adb shell dumpsys audio | Select-String 'AudioHardening.*org.example.intervaltimer.dev.m02'
adb shell dumpsys battery | Select-String 'powered|level:|temperature:|Charge counter:'
~~~

## Lire les mesures

- Échéance, entrée du callback, publication, remise du signal et appel à la source utilisent la même horloge monotone sur chaque plateforme. Pour chaque série nominale, comparer les transitions au plan théorique calculé indépendamment. La dérive est l’écart du modèle et la latence est l’écart du traitement à cette échéance.
- Retenir N, minimum, médiane, p95 au rang supérieur et maximum. Les budgets provisoires au premier plan sont p95 ≤ 100 ms et maximum ≤ 250 ms, avec dérive du modèle nulle et zéro signal nominal manquant ou dupliqué. Garder les retards et pertes intentionnels de la recette de suspension hors de l’échantillon nominal.
- Compter séparément repères attendus, signaux remis, signaux soumis à l’API audio, lecture audible observée et résultats non mesurés. Un `onended` Web atteste la fin du nœud. Un identifiant de flux `SoundPool` atteste une soumission acceptée. Une mesure du début audible demande une capture extérieure synchronisée. Pour une observation à l’oreille, indiquer uniquement ce que la personne a entendu.
- Android utilise `elapsedRealtime()` pour les échéances et le `Handler` attend sur une base d’uptime. La variation de `elapsedRealtime − uptime` entre les callbacks indique du temps passé en suspension. Établir le budget verrouillé à partir de répétitions sur batterie et suivre la consommation à conditions comparables. `charge_uah` est le compteur de charge restant, à interpréter avec la durée, l’état d’alimentation et la température.
