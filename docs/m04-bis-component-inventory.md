# Inventaire M04-BIS

## shadcn/ui

Primitives New York V4 Radix installées en M04 et réutilisées depuis `97903b91d8979ecdd76eec04261b1885cd2bb81d`. Les variantes Tailwind et les surcharges CSS appartiennent à JHL. Les déclarations intégrées sont sous licence MIT pour shadcn/ui et Radix. [Licence shadcn/ui](../public/licenses/shadcn-MIT.txt) · [Licence Radix](../public/licenses/Radix-MIT.txt)

| Composant | Source New York V4 | Usage et personnalisation |
| --- | --- | --- |
| Button | [Registre](https://ui.shadcn.com/r/styles/new-york-v4/button.json) · [JHL](../src/components/ui/button.tsx) | Commandes de série et de durée, barre inférieure, départ, pause, arrêt et actions de programme. Cibles d’au moins 44 px. Variantes et surfaces adaptées à JHL. Radix Slot 1.5.3. |
| Input | [Registre](https://ui.shadcn.com/r/styles/new-york-v4/input.json) · [JHL](../src/components/ui/input.tsx) | Nombre de séries éditable sans cadre et nom des programmes. |
| Dialog | [Registre](https://ui.shadcn.com/r/styles/new-york-v4/dialog.json) · [JHL](../src/components/ui/dialog.tsx) | Création et édition de programme, sélecteur SmoothUI. Déclencheur Radix ajouté à l’enveloppe existante. Surface neutre et courte apparition Motion. Radix Dialog 1.3.4. |
| Alert Dialog | [Registre](https://ui.shadcn.com/r/styles/new-york-v4/alert-dialog.json) · [JHL](../src/components/ui/alert-dialog.tsx) | Arrêt confirmé et suppression. Focus initial sur Annuler, bouton destructif et retour du focus. Radix Alert Dialog 1.2.4. |
| Dropdown Menu | [Registre](https://ui.shadcn.com/r/styles/new-york-v4/dropdown-menu.json) · [JHL](../src/components/ui/dropdown-menu.tsx) | Actions de programme et options radio de langue et d’apparence. Drapeaux SVG locaux et coches Lucide. Radix Dropdown Menu 2.2.4. |

Les groupes de configuration et la liste de programmes utilisent des éléments sémantiques et une surface commune. Le composant Card de M04 est retiré. Le catalogue et le registre ont été consultés directement. [Catalogue](https://ui.shadcn.com/docs/components) · [Registre](https://ui.shadcn.com/docs/registry) · [MCP shadcn](https://ui.shadcn.com/docs/mcp)

## SmoothUI

| Composant | Source et version | Usage et personnalisation |
| --- | --- | --- |
| Duration Picker | [Documentation](https://smoothui.dev/docs/components/duration-picker) · [Registre JSON officiel](https://smoothui.dev/r/duration-picker.json) · [Code JHL](../src/components/smoothui/duration-picker/index.tsx) | Effort et repos dans Configuration ainsi que dans les programmes. Saisie et glissement segmentés, commandes clavier, report par incrément, chiffre animé, annulation et validation via Dialog. |
| Licence | [MIT Eduardo Calvo](https://github.com/educlopez/smoothui/blob/main/LICENSE) · [Licence embarquée](../public/licenses/SmoothUI-MIT.txt) | Les fichiers distribués incluent l’avis de licence. |

Import effectué avec `npm exec --yes --package=shadcn@4.24.1 -- shadcn add https://smoothui.dev/r/duration-picker.json --path src/components/smoothui/duration-picker --yes`. Le CLI a créé un seul fichier, initialement identique au contenu `files[0].content`. SHA-256 du registre importé `2b1e927de4ee2b9cd04d8d2b0c2eb4b8b5fe9e35e693aa07f23cfc20e250977c`. La réponse brute est conservée localement dans `.reports/m04-bis/registry/`. La seule dépendance déclarée est Motion, déjà présente en 15.0.2. React 19.3.1, Tailwind 4.3.5 et le verrou npm existants ont suffi.

L’adaptation remplace la cible `div` du segment par un champ numérique natif superposé au rendu animé et conserve le tampon de frappe, les flèches, Home/End et la valeur en secondes. Le glissement prend le pointeur après détection d’un geste horizontal, avec `touch-action: pan-y` pour le défilement. Les libellés et les erreurs sont traduits. La saisie directe hors limites est signalée. Le dialogue permet de valider les segments et la durée totale avec le contrat JHL. L’implémentation de la vague et les dispositions appartiennent à JHL. [Recette](m04-bis-qualification.md)

## Motion et Lucide

Motion React 15.0.2 anime la vague SVG et ses couleurs, l’apparition des écrans et dialogues, l’appui sur les commandes principales, le libellé de phase, les chiffres SmoothUI et la réussite. Le mouvement réduit supprime l’ondulation et les transitions de l’écran d’entraînement. [Documentation Motion](https://motion.dev/docs/react)

Lucide React 1.90.0 fournit les icônes de minuterie, signet, paramètres, plus, moins, lecture, pause, avance, arrêt, menus, thème et fin. [Lucide](https://lucide.dev/) · [Licence ISC](../public/licenses/Lucide-ISC.txt)
