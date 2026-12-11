# Direction artistique d’Interval Timer

Référence de conception pour M04 et M06. Le contrat temporel v1 reste la source métier. [Contrat M01](m01-contrat-temporel.md)

## Interface

- Application sportive, premium, minimaliste et mobile-first. Trois écrans principaux, Configuration, Entraînement et Programmes.
- shadcn/ui entièrement personnalisé avec Tailwind CSS. Motion pour les animations.
- Manrope proposée et Lucide recommandée. Embarquer les polices et les icônes localement. Utiliser des chiffres à largeur constante pour le chronomètre.
- Boutons capsules et circulaires, grandes cibles tactiles et thèmes clair et sombre.
- Confirmer visuellement Manrope, Lucide, la disposition et la palette définitive en M06.

| Phase | Dégradé indicatif |
| --- | --- |
| Préparation | `#24599C` et `#4C98ED` |
| Effort | `#32713D` et `#65BE4D` |
| Repos | `#A64C1C` et `#F39840` |

## Vague validée

Reproduire la démonstration interactive validée par le porteur. Deux couches ondulantes se superposent avec une ondulation douce et continue. Le remplissage monte du bas vers le haut. Un dégradé vertical identifie la phase et la couleur évolue progressivement. Le chronomètre domine au centre et la série en cours apparaît dessous. Suspendre l’animation de progression en pause et jouer l’animation de réussite uniquement en état `finished`.

La hauteur cible vaut `série actuelle / nombre total de séries`. Pour huit séries, la deuxième donne 25 %, la cinquième 62,5 % et la huitième 100 %. Le repos conserve le niveau de la série associée. Un niveau de 0 % est recommandé en préparation.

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
