# Credits: outside data, code and AI use

## Data
| What | Source |
|---|---|
| Tsunami events and gauge arrival times | National Geophysical Data Center / World Data Service: NCEI/WDS Global Historical Tsunami Database. NOAA National Centers for Environmental Information. [doi:10.7289/V5PN93H7](https://doi.org/10.7289/V5PN93H7), accessed Dec 23, 2026 |
| Sea depth | NOAA National Centers for Environmental Information. 2022: ETOPO 2022 15 Arc-Second Global Relief Model (60 arc-second ice-surface file). [doi:10.25921/fd45-gt74](https://doi.org/10.25921/fd45-gt74), accessed Dec 23, 2026 |
| Land colour in the picture of the globe | NASA Earth Observatory, Blue Marble Next Generation (public domain), accessed Dec 24, 2026 |
| Coastlines in the picture of the globe | Natural Earth, 1:10m land and minor islands (public domain), accessed Dec 24, 2026 |

The mountains on the globe are the land heights of the same ETOPO 2022 file. `scripts/bake-land.py` softens the NASA colours, and the light on the slopes is worked out in the page. On a computer with no graphics chip the light is already in the picture (`scripts/bake-drawn.py`). All of this is only the picture: the solver still takes land and sea from `public/data/`.

The magnifier's sharp sea-floor tiles (`public/look/near`) are cut from the same ETOPO 2022 file by `scripts/bake-near.py`. The solver does not read them. The coastlines are kept as distances to the coast (`scripts/bake-coast.py`, `scripts/shrink-coast.py`), so the page can draw them as clean lines at any zoom.

The small waves, sparkle and foam on the sea are made up to look like water (`scripts/bake-water.py` and the page's own drawing code). They are not data.

The cleaning, the event split, the rule's settings and the score come from my separate data project (`orphanwave`). Its table, scripts, plan and results are copied into `open-data/`, and `npm run open-data:check` proves the copies are unchanged. `npm run import-data` copies in what the page needs. Every score on the page is in `public/data/score.json`, which names the results file and commit it came from.

## Method
Not new. Long waves travel at √(g × depth), and running arrival times backwards from gauges is decades-old practice. The shortest-trip search is Dijkstra's algorithm, written here from scratch.

## Code I did not write
Next.js, React, TypeScript, Vitest, Playwright, axe-core, serve, tsx, ESLint, typescript-eslint, eslint-plugin-react-hooks. NumPy is used by the import script. The scripts that make the globe pictures also use NumPy, SciPy, h5py, Pillow, sharp and `cwebp`. Versions are in `package.json`.

## Fonts
Schibsted Grotesk, through Fontsource.

## AI use
Claude (Anthropic) wrote the code, tests and docs in this repo to my plan, and a separate Claude agent reviewed them. The app itself uses no AI model. It is arithmetic running in the browser.
