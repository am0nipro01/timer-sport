# JHL 1.0.0 pour Android

| Élément | Valeur |
| --- | --- |
| Nom et paquet installé | JHL · `com.l0rdtek.jhl`, identifiant validé par le porteur |
| Namespace Kotlin | `org.example.intervaltimer.dev` |
| Version | `1.0.0` · `versionCode` 2 |
| Niveaux Android | Minimum 26, cible 37, compilation 37 |
| Variante | `release`, R8, `debuggable=false` |
| Commit applicatif | [`5cdee2bcdac8c051ec1f1c426eb21195c813eff8`](https://github.com/am0nipro01/timer-sport/commit/5cdee2bcdac8c051ec1f1c426eb21195c813eff8) |
| Binaire | `JHL-1.0.0.apk`, 1 270 744 octets |
| SHA-256 APK | `d547c0dffa5c214ec377c5bb5d2660d4579a5645349f44e8acefe71c2e0cd7aa` |
| Certificat | `CN=JHL`, RSA 3 072 bits, v2 vérifiée avec `apksigner` |
| SHA-256 certificat | `a9f2fc7754be88f3188193525dfe844f8081fd5bc7fbf5c133b9e632ffd209a4` |

Le package de développement reste `org.example.intervaltimer.dev` et le diagnostic historique garde son suffixe `.m02`. Les données de chaque package occupent un espace Android propre. La première version stable utilise le code 2, supérieur au code 1 du build de développement précédent. Le manifeste fusionné expose l’activité JHL et garde le service et le récepteur de commandes internes. Il déclare `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_SPECIAL_USE`, `POST_NOTIFICATIONS`, `WAKE_LOCK` et la permission signature générée par AndroidX. L’APK embarque le moteur Kotlin, le plugin Capacitor, 33 fichiers du build Web et sept WAV locaux. [Synthèse binaire](proofs/m07/android-binary.json)

## Reconstruire et signer

Partir du commit applicatif et de son lockfile. Utiliser Node 24.24.0, npm 11.21.3, Temurin 21, le wrapper Gradle et les outils Android de la [configuration de référence](../README.md#android-debug-sous-wsl2). Préparer les artefacts depuis la racine du dépôt.

```bash
npm ci
npm run typecheck
npm run lint
npm test
npm run build
npm run cf:check
npm run android:sync
(cd android && ./gradlew :app:testDebugUnitTest :app:assembleDebug --console=plain)
(cd android && ./gradlew :app:testM02UnitTest --tests '*PrototypeTimelineTest' --console=plain)
```

La configuration attend le chemin du PKCS#12 dans `JHL_SIGNING_STORE` et son mot de passe dans `JHL_SIGNING_PASSWORD`. Le magasin contient l’alias `jhl-release`. Lancer la compilation dans un sous-shell et saisir le mot de passe sans écho depuis le stockage autorisé. La CI construit et teste les variantes de développement indépendamment du keystore de production.

```bash
(
  export JHL_SIGNING_STORE="$HOME/.local/share/jhl/signing/jhl-release.p12"
  read -rsp 'Mot de passe PKCS#12 de JHL ' JHL_SIGNING_PASSWORD
  printf '\n'
  export JHL_SIGNING_PASSWORD
  cd android
  ./gradlew --no-daemon :app:assembleRelease --console=plain
)
```

Valider indépendamment le résultat dans `android/app/build/outputs/apk/release/app-release.apk` avec `apksigner verify --verbose --print-certs`, `apkanalyzer apk summary`, `apkanalyzer manifest debuggable` et `sha256sum`. Comparer le certificat à la valeur ci-dessus et consigner le SHA-256 du nouveau fichier. Pour retrouver les octets distribués, utiliser le fichier de livraison joint à son empreinte. Gradle valide la signature locale et exige les deux variables pour l’APK release. [Signature Android](https://developer.android.com/studio/publish/app-signing)

## Conserver et récupérer la clé

Le JDK a créé le PKCS#12 dédié avec RSA 3 072 bits, `SHA256withRSA` et une validité de 12 000 jours. Le fichier actif est dans `~/.local/share/jhl/signing/` sous WSL, permissions 0700 sur le dossier et 0600 sur le keystore. Une copie de secours comparée par SHA-256 se trouve dans `%LOCALAPPDATA%\JHL\Signing` sous Windows. Le même certificat a été vérifié directement sur cette copie avec `keytool`. Ce dossier à accès restreint contient également l’enveloppe du mot de passe protégée par DPAPI pour le compte Windows du porteur. Le dossier de livraison contient les éléments publics.

Pour restaurer sur ce poste, recopier `jhl-release-backup.p12` comme `jhl-release.p12` dans le dossier WSL privé si le magasin actif est indisponible. Garder les permissions 0700 et 0600. Depuis le même compte Windows, PowerShell charge l’enveloppe en mémoire pour transmettre le mot de passe au processus local de signature par entrée standard. Après `npm run android:sync`, utiliser le chemin WSL du dépôt à la place du chemin d’exemple.

```powershell
$jhlEnvelope = Join-Path $env:LOCALAPPDATA 'JHL\Signing\jhl-signing.dpapi'
$jhlProtected = ConvertTo-SecureString -String ([IO.File]::ReadAllText($jhlEnvelope).Trim())
$jhlRepoWsl = '/chemin/vers/interval-timer-bootstrap'
try {
    [System.Net.NetworkCredential]::new('', $jhlProtected).Password |
        wsl.exe -d Ubuntu --cd $jhlRepoWsl bash .reports/m07/build-signed.sh
    if ($LASTEXITCODE -ne 0) { throw 'Échec de la compilation release JHL.' }
} finally {
    $jhlProtected.Dispose()
}
```

Le script local `.reports/m07/build-signed.sh` lit une ligne d’entrée, retire le caractère de fin de ligne Windows et transmet le résultat à Gradle. Si le dossier de recette local a été retiré, recréer ce script avec le contenu suivant. Adapter les emplacements du JDK et du SDK au poste.

```bash
set -eu
IFS= read -r JHL_SIGNING_PASSWORD
JHL_SIGNING_PASSWORD="$(printf '%s' "$JHL_SIGNING_PASSWORD" | tr -d '\r')"
test -n "$JHL_SIGNING_PASSWORD"
export JHL_SIGNING_PASSWORD
export JHL_SIGNING_STORE="$HOME/.local/share/jhl/signing/jhl-release.p12"
export JAVA_HOME="$HOME/.local/jdk21" ANDROID_HOME="$HOME/Android/Sdk"
cd android
./gradlew --no-daemon :app:assembleRelease --console=plain
```

Pour une récupération sur un autre ordinateur, conserver une copie du PKCS#12 sur un support chiffré distinct et son mot de passe dans un coffre contrôlé par le porteur. L’enveloppe DPAPI dépend du compte et du poste Windows. Les deux copies mises en place en M07 sont locales. Après restauration, vérifier l’empreinte publique du certificat avant de signer une mise à jour. [Conservation de la clé Android](https://developer.android.com/studio/publish/app-signing#secure-key)

## Installer ou mettre à jour

Le dossier Windows `%LOCALAPPDATA%\JHL\Livraison\1.0.0` contient l’APK, son fichier SHA-256 et la notice. Contrôler le fichier sur le PC avec `Get-FileHash -Algorithm SHA256`, puis installer localement. Le porteur peut utiliser le fichier sur le téléphone ou `adb install JHL-1.0.0.apk` depuis un PC autorisé. Valider sur le téléphone l’invite éventuelle d’HyperOS. La fiche de l’application doit afficher JHL 1.0.0.

Une mise à jour conserve `com.l0rdtek.jhl` et le même certificat, avec un `versionCode` croissant. Avec un appareil vérifié et des APK compatibles, `adb install -r` conserve les données du même package. L’ancienne version debug coexiste avec la release et garde ses programmes. Les programmes debug et release sont saisis dans deux espaces distincts. [Identité Android](https://developer.android.com/build/configure-app-module) · [Test et installation avec ADB](https://developer.android.com/tools/adb#appinstall)

Pour revenir à un comportement antérieur après une livraison, reconstruire le code retenu avec le même `applicationId` et la même clé, puis publier un `versionCode` supérieur après qualification. Une désinstallation efface les données locales de ce package. [État de la recette physique](m07-qualification.md#xiaomi-17)
