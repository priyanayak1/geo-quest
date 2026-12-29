# Contributing

GeoQuest is built by **Priya** ([@priyanayak1](https://github.com/priyanayak1)) and **Sebastian** ([@sebastianjc2](https://github.com/sebastianjc2)). It combines GeoQuest and GeoAtlas into one app. This page explains how we work together.

## Quick start
```bash
npm install
npm run dev      # http://localhost:5173/geo-quest/
npm test         # vitest
npm run build    # production build into dist/
```

## How changes get in
1. **Branch** off `main`: `feat/silhouettes`, `fix/map-zoom`, `data/brazil-capitals`.
2. Keep PRs **small**: one feature or fix each.
3. Open a **pull request**. CI runs tests, the build and a data-size check.
4. **Green CI = merge.** No approval needed. If you want a second pair of eyes, ask in the PR.
5. Merging to `main` deploys to GitHub Pages automatically (about 1 minute; hard refresh to see it).

`main` is protected: no direct pushes and no force pushes. Everything goes through PRs.

## Folder map
| Folder | What lives there |
|---|---|
| `index.html`, `js/main.js`, `js/router.js` | App shell, tab bar, sheets, routes (`#/capitals`, `#/map`, …) |
| `js/views/<mode>.js` + `css/views/<mode>.css` | One file per screen. A view is `export default function render(root, ctx) { …; return cleanup }` |
| `js/components/` | Shared UI: `geoMap` (zoomable map + satellite), `globe`, `quizRunner`, `ui` (chips, start bar, flags, 🔊) |
| `js/engine/` | Pure logic with no DOM: question builders, fuzzy matching, SRS, game rules. **Test these.** |
| `js/data/` | Countries, subdivisions, rivers, Krillion prompts, packs |
| `js/store/progress.js` | Saved progress (`localStorage` key `geoquest-v1`) |
| `public/geo/` | Map shapes (GeoJSON) |
| `scripts/` | Data-prep scripts that regenerate `public/geo/*` and `js/data/*` |
| `tests/` | Vitest tests |
| `atlas-import/` | **Temporary** read-only copy of the original GeoAtlas code, used for porting. Deleted when porting is done. Don't edit. |

## Adding a quiz mode (recipe)
1. Write the question logic in `js/engine/` and add a test in `tests/`.
2. Create `js/views/<mode>.js`. Use `pageHead` + `optionGroup` + `startBar` for the setup screen, then `quizSession(root, showSetup).start({ title, quizKey, build })` to play. Return a cleanup function.
3. Add a route in `js/router.js` (with its group: `learn`, `play` or `me`) and a tile on Home.
4. Record answers with `store.recordAnswer('<prefix>:<id>', grade)` so the mode feeds spaced repetition and Review. Then teach `questionFromKey` the new prefix.

### Progress key prefixes
| Prefix | Example |
|---|---|
| `capital:` / `capitalrev:` | `capital:FRA` |
| `map:<map>:` / `mapname:<map>:` | `map:us:TX` |
| `flag:` / `flagrev:` | `flag:JPN` |
| `river:` | `river:nile` |
| `naming:` `silhouette:` `neighbors:` `city:` `landmark:` `phys:<kind>:` | new modes |

Never rename an existing prefix: it would wipe people's progress.

## Adding a region map
1. **Shapes:** put a TopoJSON file at `public/geo/<key>.json` with one object called `units` and ISO 3166-2 ids (e.g. `BR-SP`). The 7 GeoAtlas maps (`br au cn de es jp pr`) are already converted by `scripts/prep_regions.mjs`, and their names, aliases and label points are in `js/data/regionUnits.json`.
2. **Register it:** add an entry to `REGIONS` in `js/data/subdivisions.js` (`country`, `unitLabel`, `unitPlural`, `rot`, `lang`, emoji, colour) and list its units with capitals in `SUBDIVISIONS`.
3. **Check:** run `npm test`. `tests/regions.test.js` fails if a unit has no shape or no capital. The map, capitals, Progress and pronunciation then pick it up automatically.

## Phone checklist (every UI PR)
- Check at **390px wide** and on desktop.
- No sideways scrolling.
- Tap targets ≥ 44px.
- The Next/Start bar never covers content.
- Attach a phone screenshot to the PR.

## Style
- Plain JS modules with JSDoc where it helps. No frameworks.
- Build DOM with `h()` from `js/lib/dom.js`, never `innerHTML` with user text.
- CSS variables live in `css/tokens.css`; per-screen CSS lives in `css/views/`.

## Renaming the app
1. Change `VITE_APP_NAME` in `.env`.
2. Change `name`/`short_name` in `public/manifest.webmanifest`.
3. Rename the repo on GitHub (Settings → General) and update `repo` in `js/config.js` and `base` in `vite.config.js`. GitHub redirects the old repo URL.

## Credits
- **GeoQuest:** Priya Nayak.
- **GeoAtlas:** Sebastian Caballero. The original commits are kept in this repo's history.
