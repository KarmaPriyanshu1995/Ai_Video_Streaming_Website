# Project skills

Skills copied from other projects and reviewed before they were added.

## Testing, release and SEO skills

Four skills copied from ECC (https://github.com/affaan-m/everything-claude-code)
at commit 7764fe5576f6f9bafc03b2d89421a3c3fa4cf9a3, MIT license in `ECC-LICENSE`.

- `browser-qa`: check pages in a real browser, on phone and desktop sizes
- `click-path-audit`: find buttons that do nothing or end in the wrong state
- `production-audit`: what could break before a release
- `seo`: page titles, sitemap, structured data, speed

Changed from the original: references to tools, agents and skills that are not
in this project were removed. ECC's hooks, scripts, agents and installer were
not copied. These files are text only and do not update by themselves.

## Testing method skills

Copied on 2027-01-02 and reviewed before they were added. Text only, no hooks or scripts. Stars
are GitHub's count on that day.

| Skill | Source and commit | Stars | License |
| --- | --- | --- | --- |
| `test-driven-development`, `systematic-debugging`, `verification-before-completion` | https://github.com/obra/superpowers `522986dabe61efd8bee711a6ffe30df679cf6195` | 347,001 | MIT |
| `black-box-test-design` (there: `istqb-test-design-techniques`) | https://github.com/PramodDutta/qaskills `880116f8d846643248643dd2828b4bc26ceaeb7b` | 263 | MIT |
| `test-everything` | written for this project: plan, test, fix, retest, report with `npm run test:all` | | |

Changed from the originals: the rule to delete code written before its test became "undo it, watch
the test fail, put it back"; commands are this project's; the helper scripts, the plugin's
session hook and a third-party command line tool were left out. Few well-starred projects teach
black box test design, so that one was chosen for its text, not its stars.

## Design skills

Copied on 2027-01-01 and reviewed before they were added. No hooks or
installers. Text only, except `hallmark`, which has two local Node scripts. They
do not update by themselves.

| Skill | Source and commit | License |
| --- | --- | --- |
| `design-taste-frontend`, `taste-copywriting` | https://github.com/Leonxlnx/taste-skill `033b4aa63209158a6a8dd90c8a20bc2e782efbca` | MIT |
| `image-to-code` | https://github.com/Leonxlnx/imagegen-skills `beb16b0d0f4dae9a6f5cb04ea41e97b93a54ab8e` | MIT |
| `awesome-design-md` (own SKILL.md, two brand files) | https://github.com/VoltAgent/awesome-design-md `990a5dcc995de6690a4af28ad65c2cad0b2eb475` | MIT |
| `web-design-guidelines` | https://github.com/vercel-labs/agent-skills `18e8440f8e9eebe072fe1617bf19af957e942a97` | MIT (stated in its README) |
| `playwright-cli` | https://github.com/microsoft/playwright-cli `030f1f2d2e9462631507ec8a4957d79d5f9ae5c5` | Apache-2.0 |
| `hallmark` | https://github.com/Nutlope/hallmark `04977e15f3dfd6ee4b74c887dac3eb52665d6c92` | MIT |
| `unslop` | https://github.com/heydamir/unslop `86c7e48a902b3ebab404a79489efdf16ae068773`, by Damir Sokolovsky (@heydamir) | CC BY 4.0 |

Changed from the originals:

- `design-taste-frontend`: its Stop hook, scripts, pictures and layout library (over 100 MB) were left out, with the steps that need them.
- `image-to-code`: a note at the top limits paid picture generation.
- `web-design-guidelines`: the step about rebuilding a zip was removed.
- `playwright-cli`: install steps, attaching to a person's own browser, pull request uploads and the extra reference files were left out; a note for cloud sessions was added. Its `allowed-tools` line, which skipped permission prompts, was removed.
- `awesome-design-md`: a step that ran an unpinned package was removed from the Pinterest file.
- `hallmark`: hooks, installers, tests, image generation, the screenshot scripts, the theme pictures and the photo library were left out; a note at the top of SKILL.md says what to do instead.
- `unslop`: the story video part, its scripts and three pictures were left out.

Licenses are in `licenses/`.

## Looked at and not installed

- Hairline (`@lucasmarkes/hairline`, MIT): animated line figures for React. Add it to `apps/web`, pinned (0.5.1 was current on 2027-01-01), when a page really uses a figure.
- Astryx (`@astryxdesign/core`, MIT): a beta component system built on StyleX. The site uses Tailwind, so it would be a second styling system.
- 21st.dev: a hosted connector, not a skill. It needs the owner's own sign-in.
- `webapp-testing` (https://github.com/anthropics/skills, 214,300 stars): Playwright from Python. The same is done here by `playwright-cli`, `browser-qa` and `scripts/browser-check.mjs`.
- https://github.com/addyosmani/agent-skills (127,898 stars): its testing, accessibility and security skills repeat what the ones above and `production-audit` say.
