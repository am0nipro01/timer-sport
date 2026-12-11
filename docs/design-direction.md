# Direction artistique de JHL

JHL utilise un logo typographique original à lettres noires sur fond blanc. Le dessin du J, du H et du L est tracé en courbes vectorielles. Les déclinaisons conservent le monogramme centré. La variante favicon agrandit optiquement le mot-symbole pour 16 et 32 px. L’icône adaptative conserve ses tracés à l’intérieur du cercle sûr de 66 dp sur un calque de 108 dp. [Logo SVG](../public/identity/jhl.svg) · [Planche de contrôle](proofs/m04/screenshots/identite.png) · [Documentation Android](https://developer.android.com/develop/ui/views/launch/icon_design_adaptive)

## Références étudiées

- **Seconds Pro, Runloop.** Le grand compte à rebours et la couleur rendent l’intervalle identifiable de loin. JHL place le temps actif, le restant et la prochaine phase ensemble sous le chronomètre. [Présentation Seconds Pro](https://apps.apple.com/us/app/seconds-pro-interval-timer/id363978811) · [Visuels Runloop](https://www.runloop.com/seconds-interval-timer/press-kit/)
- **SmartWOD.** Les captures mettent le chrono et le numéro de série au premier niveau, y compris sur un écran distant. JHL donne la priorité à ces deux informations dans sa zone Entraînement. [SmartWOD Box Timer](https://smartwod.app/box-timer)
- **Chronomètre Apple Watch.** Le mode numérique conserve une lecture nette sur un petit cadran. Les libellés et les chiffres de JHL restent distincts sur les fenêtres étroites. [Guide Apple Watch](https://support.apple.com/en-ph/guide/watch/-apd0d5883fca/watchos)

## Comparatif typographique

Même specimen Chromium pour chaque famille Google Fonts, avec `00:09`, `02:45`, `01:23:59`, les chiffres isolés 0, 6, 8 et 9, et des accents français et espagnols. Chiffres à 58 px et graisse 600. Chaque extrait WOFF2 Latin couvre **400 à 700**, contient les accents vérifiés et relève de la licence **SIL Open Font License 1.1**. Le tableau mesure les fichiers effectivement comparés et la largeur des dix chiffres avec `tabular-nums`. [Planche de comparaison](proofs/m04/screenshots/typographie.png)

| Police | WOFF2 Latin | Chiffres à 58 px | Observation sur la planche |
| --- | ---: | --- | --- |
| [Manrope](https://fonts.google.com/specimen/Manrope) | 24 532 octets | 36 px constants | Zéro ovale, courbes ouvertes sur 6 et 9, boucles du 8 distinctes. Les chiffres gardent de l’espace en graisse moyenne. |
| [Sora](https://fonts.google.com/specimen/Sora) | 25 284 octets | 39 px constants | Chiffres plus larges et plus denses, ponctuation carrée. |
| [Plus Jakarta Sans](https://fonts.google.com/specimen/Plus+Jakarta+Sans) | 27 348 octets | 35 px constants | Ensemble compact et rond, chiffre 1 marqué et boucles plus rapprochées. |
| [Urbanist](https://fonts.google.com/specimen/Urbanist) | 27 752 octets | 18 à 35 px | Zéro très géométrique. Les changements de chiffres déplacent la composition. |
| [Inter](https://fonts.google.com/specimen/Inter) | 48 368 octets | 38 px constants | Chiffres ouverts et lisibles, ponctuation plus neutre. |

**Manrope** sert à la fois au chronomètre et aux libellés. La graisse 560 du chrono préserve les ouvertures et la largeur tabulaire stabilise les changements de chiffre. Le fichier Latin est le plus léger de l’échantillon et contient notamment É, À, œ, ñ, ü, ¿ et ¡. La lisibilité a été contrôlée en navigateur et sur l’AVD. Une lecture pendant un effort physique relève de la recette matérielle. [WOFF2](../public/fonts/manrope-latin.woff2) · [Licence embarquée](../public/fonts/OFL-Manrope.txt)

## Composants et interaction

- Primitives issues du registre officiel shadcn/ui **New York V4** et adaptées aux tokens JHL. Button, Input, Card, Dialog, Alert Dialog et Dropdown Menu, dont les options radio du sélecteur de langue. Radix gère modalité, navigation des menus et focus. Les icônes de commande utilisent Lucide. [Composants](https://ui.shadcn.com/docs/components) · [MCP shadcn](https://ui.shadcn.com/docs/mcp) · [Registre](https://ui.shadcn.com/docs/registry) · [Licences embarquées](../public/licenses/)
- Le MCP shadcn était absent des outils de la session. Le catalogue et le registre ont été consultés directement. Drawer et Tooltip ont été étudiés. Le dialogue modal et les libellés accessibles des commandes couvrent les interactions retenues.
- SmoothUI Duration Picker est sous licence MIT et utilise React, Motion et Tailwind. Le code étudié applique `touch-action: none` aux segments, active le glissement horizontal et simule la saisie par évènements clavier sur des `div`. Les champs texte segmentés de JHL ouvrent le clavier numérique mobile et laissent défiler la page. Les limites et les libellés sont propres à chaque segment, avant validation du plan global M01. [Documentation SmoothUI](https://smoothui.dev/docs/components/duration-picker) · [Code du registre](https://smoothui.dev/r/duration-picker.json) · [Licence MIT](https://github.com/educlopez/smoothui/blob/main/LICENSE)
- Le sélecteur utilise trois SVG locaux. Les boutons visibles sont des capsules ou des cercles. La configuration et les actions principales restent au premier plan avec le mouvement réduit.
- Les tokens clairs et sombres vivent dans [la feuille de style](../src/index.css). La zone Entraînement possède une couche de fond indépendante, un chrono centré, le numéro de série et une indication statique. [Contrat M01](m01-contrat-temporel.md)

| Phase | Dégradé de la démonstration M06 |
| --- | --- |
| Préparation | `#24599C` et `#4C98ED` |
| Effort | `#32713D` et `#65BE4D` |
| Repos | `#A64C1C` et `#F39840` |

## Vague validée

Reproduire la démonstration interactive validée par le porteur. Deux couches ondulantes se superposent avec une ondulation douce et continue. Le remplissage monte du bas vers le haut. Un dégradé vertical identifie la phase et la couleur évolue progressivement. Le chronomètre domine au centre et la série en cours apparaît dessous. Suspendre l’animation de progression en pause et jouer l’animation de réussite uniquement en état `finished`.

La hauteur cible vaut `série actuelle / nombre total de séries`. Pour huit séries, la deuxième donne 25 %, la cinquième 62,5 % et la huitième 100 %. Le repos conserve le niveau de la série associée. La préparation fixe le niveau à 0 %. La dernière série peut remplir 100 % pendant la phase active.

## Paramètres de la démonstration

Le Canvas de référence trace deux courbes sinusoïdales et un dégradé vertical.

```js
level += (target - level) * 0.065

const y = height * (1 - level)
const amp = 11 * Math.min(1, level * 10, (1 - level) * 10)

const waveY =
  y + amp * Math.sin(
    x / width * Math.PI * 2 +
    time / 1300 +
    layer * 1.7
  )
```

Les opacités valent 0,45 et 0,88. Le DPR du Canvas est borné à 2. Le dégradé relie les deux couleurs de la phase. L’amplitude diminue près de 0 % et 100 %. En M06, ajuster l’implémentation à la fréquence de rafraîchissement, aux tailles réelles, à la consommation et à `prefers-reduced-motion` en préservant le rendu validé. Le premier rendu de la vague relève de M06.
