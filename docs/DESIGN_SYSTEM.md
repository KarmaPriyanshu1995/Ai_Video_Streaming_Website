# Website design system

Applies to `apps/web`. The idea: the site is a dark room with one lamp on. The home page's scene is a sample prompt ("Baarish wali chai") built as a real 3D set, which then comes apart into the five lines of that prompt.

## Colours: three

| Name | Hex | Share | Used for |
| --- | --- | --- | --- |
| Ink | `#0B1A1F` | about 60% | The room: page background, text on light areas |
| Surface | `#F1E7D3` | about 30% | Text, the lit screen on the home page |
| Accent | `#F4B23E` | about 10% | Main buttons, active states, highlights, warnings |

`panel`, `raised`, `muted`, `soft`, `line` and `accentLit` are mixes of these three, not new colours. All are set at the top of `src/app/globals.css`.

## Fonts: two

- **Rozha One** for headings and large numbers (`font-display`). It has one weight.
- **Mukta** for everything else (`font-sans`), in 400 and 600.

Both include Devanagari, so Hindi titles use the same fonts.

## Spacing and type

Gaps, paddings and margins come only from `8, 16, 24, 32, 48, 64, 96, 128`. Tailwind is limited to these, so `p-5` or `mt-3` has no effect.

| Class | Size | For |
| --- | --- | --- |
| `text-hero` | `clamp(56px, 9vw, 124px)` | One headline per screen |
| `text-section` | `clamp(36px, 5vw, 64px)` | Section and page titles |
| `text-lead` | `clamp(20px, 2.2vw, 30px)` | The line under a headline |
| `text-title` | 24px | Card titles |
| `text-body` | 18px | Reading text |
| `text-ui` | 16px | Buttons, forms, dense lists |
| `text-label` | 14px | Labels (`label` adds uppercase and letter spacing) |

## Changing things

- **Brand name:** set `NEXT_PUBLIC_SITE_NAME` on the website's host and redeploy, or edit `src/lib/site.ts`.
- **Colours:** the three values at the top of `src/app/globals.css`, then the mixes under them. `src/app/icon.tsx` and `src/app/opengraph-image.tsx` have the hex values written out.
- **Fonts:** `src/app/fonts.ts`.
- **Home page sections:** `src/components/HomeScreen.tsx` lists them in order; each is a file in `src/components/home`.
- **Hero pictures:** files in `public/home`. To use your own photograph, replace `hero-wide.webp`, `hero-wide-1400.webp` and `hero-tall.webp` (and the two `hero-close` ones), then set the `rim` values in `home/Hero.tsx`, which say where the steam rises. A depth file is a grey picture where nearer is lighter; plain mid-grey works and turns the depth effect off.
- **The sample prompt and its five parts:** `src/components/home/prompt.ts`.

The pictures are made by `scripts/hero-scene`. See the top of `render.py`.

## Motion

GSAP and ScrollTrigger drive the home page; `home/scene.ts` draws the hero with a small WebGL shader. Without WebGL the same pictures move with CSS. With "reduce motion" on, nothing is pinned and every view is shown still.
