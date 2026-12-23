# Credits: outside data, code and AI use

## Data
| What | Source |
|---|---|
| Tsunami events and gauge arrival times | National Geophysical Data Center / World Data Service: NCEI/WDS Global Historical Tsunami Database. NOAA National Centers for Environmental Information. [doi:10.7289/V5PN93H7](https://doi.org/10.7289/V5PN93H7), accessed Dec 23, 2026 |
| Sea depth | NOAA National Centers for Environmental Information. 2022: ETOPO 2022 15 Arc-Second Global Relief Model (60 arc-second ice-surface file). [doi:10.25921/fd45-gt74](https://doi.org/10.25921/fd45-gt74), accessed Dec 23, 2026 |

The cleaning, the event split, the rule's settings and the score come from my separate data project (`orphanwave`). Its table, scripts, plan and results are copied into `open-data/`, and `npm run open-data:check` proves the copies are unchanged. `npm run import-data` copies in what the page needs. Every score on the page is in `public/data/score.json`, which names the results file and commit it came from.

## Method
Not new. Long waves travel at √(g × depth), and running arrival times backwards from gauges is decades-old practice. The shortest-trip search is Dijkstra's algorithm, written here from scratch.

## Code I did not write
Next.js, React, TypeScript, Vitest, Playwright, axe-core, serve, tsx, ESLint, typescript-eslint, eslint-plugin-react-hooks. NumPy is used only by the import script. Versions are in `package.json`.

## Fonts
Funnel Display and Instrument Sans, through Fontsource.

## AI use
Claude (Anthropic) wrote the code, tests and docs in this repo to my plan, and a separate Claude agent reviewed them. The app itself uses no AI model. It is arithmetic running in the browser.
