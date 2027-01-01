# Cinerasa design

The look of the public website (`apps/web`). Read this before changing a page.

**Theme:** editorial, like a film magazine. Large squeezed headings, hairlines in place of boxes,
pictures in place of decoration, and prompts set like a typed film script. Light by choice: the
pictures carry the colour.

## Colours

One accent and neutrals. Names are the Tailwind colours in `apps/web/tailwind.config.ts`.

| Name | Value | Use |
| --- | --- | --- |
| `accent` | `#C4361B` | The one action a page is for, the chosen tab, prices, the mark. 5.4:1 on white |
| `ink` | `#111215` | Text, heavy rules, other filled buttons, dark sections |
| `inkMuted` | `#4A4A52` | Second-level text |
| `inkLight` | `#63636B` | Notes. The lightest grey allowed for text |
| white, `alabaster`, `sand` | `#FFFFFF` `#F6F6F7` `#EDEDEF` | Backgrounds |
| `stoneBorder`, `borderStrong` | ink at 12% and 28% | Hairlines, outlines |
| `danger` | `#B42318` | Errors and removing things. Nothing else |

## Type

Two families, both in the repository (`apps/web/src/app/fonts`).

- **Anek** (Latin and Devanagari): headings at width 82, weight 700 (`font-display`, set on
  `h1` to `h3`). Text at normal width, 400 to 600.
- **Courier Prime** (`script`): prompt text only. If it is in Courier, it is a prompt.

Sizes: 13, 15, 17 (text), 19, 22, 28, 36, 48, 64, and larger only for the home page headline.
Nothing under 13px.

## Space and shape

- Steps of 4, 8, 12, 16, 24, 32, then 48, 64, 96, 128 between sections.
- `wrap` is the page width: 1280px, with 16px sides on phones and 32px above.
- Corners are 3 to 8px. Only the bottom sheet has 12px. Nothing is a pill except round icon buttons and switches.
- A block starts with a heavy rule (`border-t-2 border-ink`), rows are split by a hairline. Cards have no box: the picture is the card.
- Shadows only under things that float: menus and sheets.

## Parts

Classes in `globals.css`: `btn`, `btn btn-accent`, `btn btn-line`, `tab` (with `aria-pressed`),
`field`, `link`, `script`, `wrap`.

- One `btn-accent` per view or per item for sale.
- `brand/Mark`: the mark, upright strips cut to a play button.
- `brand/Threads`: hairlines that lean away from the mouse. Only in the hero, empty states and the
  footer. Still on touch screens and with reduced motion.
- `EmptyState`, `LoadError`, `Skeleton`: every list has all three.

## Do

- Left-align. Say what the person gets in the heading.
- Use real numbers, names and prompts only.
- Give every field a label, every icon button a name, every touch target 44px.
- Keep text on hairline backgrounds at full contrast.

## Don't

- No gradients, glass (only the header has a little), glow or zoom on hover.
- No small label above a heading, no badges, no emoji.
- No rows of three equal cards to explain the product.
- No invented numbers, reviews or logos.
- No third font, no second accent.
