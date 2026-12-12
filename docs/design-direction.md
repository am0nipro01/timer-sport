# Direction artistique de JHL

## Identité M07-BIS

Le monogramme fusionnant J, H et L, fourni par le porteur, est la référence officielle de JHL à partir de la version 1.0.1. Le tracé vectoriel suit l’image de 1 254 × 1 254 px. Le noir et le blanc sont des aplats. Les icônes réutilisent ce tracé avec centrage et marges adaptées au support. La petite icône de notification utilise la silhouette blanche sur fond transparent et Android applique sa teinte système. [Mission](../missions/M07-BIS.md) · [SVG maître](../public/identity/jhl.svg) · [PNG transparent](../public/identity/jhl-transparent.png) · [Planche](proofs/m07-bis/declinaisons.png)

Le script `node scripts/generate-jhl-identity.mjs` produit le favicon, les PNG et la ressource de tracé commune aux VectorDrawable, avec Chromium installé pour Playwright. La planche montre les marges du favicon, des icônes Apple et PWA, et des ressources Android. La mesure utilise un cercle sûr de rayon 40 % pour l’icône maskable et une zone de 66 dp pour la couche adaptative Android. [Mesures](proofs/m07-bis/identite.json) · [Masques du manifeste](https://www.w3.org/TR/appmanifest/#icon-masks) · [Icônes adaptatives Android](https://developer.android.com/develop/ui/views/launch/icon_design_adaptive)

## Référence M04-BIS

Le porteur a validé la référence visuelle jointe à M04-BIS après avoir rejeté le rendu M04. Le téléphone de gauche guide Configuration et celui de droite guide Entraînement. La copie de travail et les comparaisons côte à côte sont conservées dans `.reports/m04-bis/reference/`. Les captures JHL sont publiables. L’illustration d’origine reste locale, ses droits de redistribution n’ayant pas été établis. La planche M04 reste disponible dans le rapport historique. [Mission M04-BIS](../missions/M04-BIS.md) · [Qualification M04](m04-qualification.md)

La configuration reprend le fond `#F2F1F6`, les surfaces `#FFFFFF`, le titre noir et le démarrage bas avec la durée à droite. Les séries occupent une surface blanche et les durées deux rangées contiguës. Les libellés de phase restent vert et orange. Minuteur, Programmes et Paramètres utilisent la barre inférieure. L’entraînement occupe toute la fenêtre et la barre disparaît. [Captures Configuration et Entraînement](proofs/m04-bis/screenshots/)

| Mesure dans la référence | Observation |
| --- | --- |
| Image jointe | 1 242 × 840 px. Les contenus recadrés hors barre système mesurent environ 290 × 572 px à gauche et 292 × 572 px à droite. |
| Configuration | Les blocs font environ 261 px de large, soit 90 % de l’écran utile. Le titre commence vers le premier vingtième de la hauteur. Démarrer commence vers 80 %. |
| Entraînement | Les pixels blancs de `00:07` occupent environ 212 px de largeur et 53 px de hauteur. L’axe du chronomètre est proche de la moitié de la hauteur utile. La commande principale commence vers 84 %. |
| Aplats échantillonnés | Fond `#F2F1F6` en (175, 170), blanc `#FFFFFF` en (170, 300), vert supérieur `#4C953F` en (1030, 270) et vert inférieur `#63C050` en (1000, 540). Coordonnées dans l’image d’origine. |

## Typographie

Inter remplace Manrope. Le zéro d’Inter est plus large à hauteur comparable, et ses contreformes restent distinctes avec le poids fort vu dans la référence. L’espace autour du deux-points peut être réduit tout en gardant `00:07` lisible. Le poids 700 sert au chronomètre et aux chiffres de configuration, 400 à 650 aux textes secondaires. Les valeurs utilisent les chiffres tabulaires. La famille exacte de la référence reste inconnue. [Inter sur Google Fonts](https://fonts.google.com/specimen/Inter) · [WOFF2 local](../public/fonts/inter-latin.woff2) · [SIL OFL 1.1](../public/fonts/OFL-Inter.txt)

La planche comparative utilise les mêmes textes et règles typographiques pour les trois familles. Les mesures de largeur tabulaire à 58 px en poids 600 reprises du banc Chromium M04 sont de 38 px pour Inter, 36 px pour Manrope et 35 px pour Plus Jakarta Sans. Manrope donne un zéro plus ovale, Plus Jakarta Sans produit un groupe plus compact. Le WOFF2 Latin d’Inter pèse 48 368 octets et couvre les graisses 400 à 700 et les accents FR/EN/ES utilisés. [Planche M04-BIS](proofs/m04-bis/screenshots/typographie.png) · [Mesures historiques](proofs/m04/screenshots/typographie.png)

## Entraînement et mouvement

| Phase | Supérieur | Inférieur |
| --- | --- | --- |
| Préparation | `#24599C` | `#4C98ED` |
| Effort | `#4C953F` | `#63C050` |
| Repos | `#A64C1C` | `#F39840` |

Deux chemins SVG animés en sinus partagent un pas de 32 échantillons, des opacités 0,45 et 0,88 et un déphasage de 1,7 radian. Sous le creux de l’onde, le même aplat inférieur continue jusqu’au bas de l’écran. L’amplitude est `11 × min(1, niveau × 10, (1 − niveau) × 10)` en pixels CSS. Le haut de la vague se trouve à `hauteur × (1 − niveau)`. Le coefficient 0,065 par image de la démonstration devient `1 − 0,935^(delta / (1000 / 60))` pour préserver la même vitesse à 60 et 120 Hz. Le SVG suit la taille réelle, sans surface bitmap à dimensionner selon le DPR. Motion interpole les couleurs sur 260 ms et transmet les valeurs aux chemins sans rendu React à chaque image. [Code de la vague](../src/jhl/ui/workout-wave.tsx) · [Motion Values](https://motion.dev/docs/react-motion-value) · [useAnimationFrame](https://motion.dev/docs/react-use-animation-frame)

Le snapshot fixe le niveau à zéro pendant la préparation, puis à la série courante divisée par le total. Le repos garde le niveau associé. La pause arrête le mouvement. Un saut demandé en pause affiche immédiatement la nouvelle série avec un niveau immobile. Au retour visible, la vague rejoint le snapshot courant. Le mouvement réduit montre une ligne immobile et les couleurs de la phase. [Scénarios Web](../e2e/design.e2e.mjs) · [Mouvement réduit dans Motion](https://motion.dev/docs/react-use-reduced-motion)

Le chronomètre, le restant en haut et les deux indications discrètes en bas sont composés en blanc directement sur les aplats de phase, sans contour ni ombre autour des caractères, selon la correction du porteur. JHL conserve une seule commande d’avance, un bouton Pause plus large et un en-tête asymétrique avec l’arrêt à gauche. [Contrastes et comparaison](m04-bis-qualification.md)

## Célébration de fin M07-TER

L’aperçu officiel Confetti montre une gerbe centrale ascendante, des pastilles, des rectangles et des rubans multicolores qui tournent, puis une retombée progressive. JHL interprète ce mouvement sur un canevas placé derrière le contenu de réussite. Le titre « Séance terminée » et le bouton de retour gardent leur place et leur priorité visuelle. Les 72 particules suivent des trajectoires individuelles sur 2,85 s au maximum. Le canevas laisse passer les interactions et disparaît à la fin de l’effet ou à la sortie de l’écran. [Démo publique](https://examples.motion.dev/react/confetti) · [Rendu JHL](../src/jhl/ui/workout-confetti.tsx)

Le catalogue réserve les sources de cet exemple à Motion+. L’implémentation JHL utilise le planificateur public `frame` de Motion avec Canvas 2D. La fin fraîche d’une séance visible déclenche l’effet, sous réserve de la préférence de mouvement. En mouvement réduit, JHL affiche la réussite et conserve le signal sonore. [Catalogue officiel](https://motion.dev/examples/react-confetti) · [API Motion](https://motion.dev/docs/frame) · [Qualification](m07-ter-qualification.md)

## Composants

shadcn/ui fournit les boutons, dialogues, menus et champ de saisie du projet. SmoothUI fournit le Duration Picker sous licence MIT, présenté dans un Dialog shadcn/ui. Motion est l’unique bibliothèque d’animation. Les glyphes d’action sont issus de Lucide et les drapeaux sont locaux. [Inventaire et provenance](m04-bis-component-inventory.md)
