# Front end

The look and the building blocks of the WealthLab interface: the design direction, the tokens and the
shell. Tokens live in `src/styles.css`; components in `src/app/shared/ui/`.

## Direction

WealthLab is a lab for futures: one plan that forks into up to four scenarios and thousands of simulated
markets. The interface is quiet and exact (cool paper, ink, tabular figures) so the one loud thing, the
**multiverse** of coloured futures, carries the identity. The logo is that idea: one line forking into
four.

- **Spend boldness once**: the four scenario colours appear wherever futures are compared (charts,
  chips, legend). Everything else is ink on paper with one accent.
- **Numbers are the content**: tabular figures everywhere money is shown; large figures set in the
  display face; every result sits next to its assumptions.
- **No decoration that is not information**: no gradient washes, no identical card grids; panels have a
  border only where they group something.

## Tokens

| Token                               | Light                             | Dark                              | Use                               |
| ----------------------------------- | --------------------------------- | --------------------------------- | --------------------------------- |
| `bg`                                | `#f3f6f3`                         | `#0e191f`                         | page                              |
| `surface`                           | `#ffffff`                         | `#15232b`                         | panels, sidebar                   |
| `surface-2`                         | `#e9eee9`                         | `#1c2d36`                         | hover, table stripes              |
| `line`                              | `#d2dad3`                         | `#2a3d47`                         | dividers                          |
| `line-strong`                       | `#76847a`                         | `#71878f`                         | field borders (3:1)               |
| `ink` / `ink-2`                     | `#15212b` / `#4a5862`             | `#e6eeea` / `#a5b5b2`             | text / secondary text             |
| `accent`                            | `#17695e`                         | `#5fc9b4`                         | primary action, active navigation |
| `positive` / `negative` / `warning` | `#17695e` / `#b3261e` / `#7f5400` | `#5fc9b4` / `#ff8f85` / `#e9b44c` | gains, losses, notices            |
| `s1`–`s4`                           | verdigris, indigo, amber, rose    | lighter tints                     | the four scenarios                |
| `focus`                             | `#1a5fd0`                         | `#8ab4ff`                         | focus ring (2 px)                 |

Type: **Bricolage Grotesque** (display, headings, large figures) and **Public Sans** (text, tables), both
self-hosted variable fonts from `@fontsource-variable` (Latin and Latin Extended for Polish). The scale is
a major third (1.25) from 16 px.

## Shell

- Wide screens: a sticky sidebar (logo, navigation, theme and language), content up to 80 rem wide.
- Small screens: a top bar and the same navigation in a modal `<dialog>` (focus moves in, Escape closes,
  focus returns to the button).
- A skip link, one `<h1>` per page (`wl-page-header`), a footer with the local-only note and the
  not-advice disclaimer on every page.
- Theme: system, light or dark, stored in `localStorage` and applied before the first paint by
  `public/theme-init.js` (an external file, so the CSP needs no inline script).
