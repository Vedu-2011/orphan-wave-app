# Orphan Wave
Finds where a past tsunami started, using only the times it reached each tide gauge. Everything runs in the browser.

**For past waves only. In a real event follow official warnings.**

```
npm install
npm run dev          # http://localhost:3160
npm test             # solver, data and command-line tests
npm run lint
npm run e2e          # builds, then runs the browser tests
```

## Pages
- `/` finds the 1946 wave, or any other: `/?wave=<id>`. You can also hide a wave yourself and break a gauge's clock.
- `/waves` lists every wave with its miss, and compares the app with two simple guesses.
- `/misses` shows every test wave that came out more than 1,000 km off, and why.
- `/how` is one worked example to check with a calculator.

## On your own list of gauges
```
npm run find -- examples/alaska-1946.csv map.svg
```
The CSV starts with the line `gauge,latitude,longitude,time`. Times can be:
- minutes: `174`
- hours and minutes: `2:54`. Past midnight keep counting: `26:30`
- UTC dates: `1946-04-01T15:23Z`. The wave must be at least 30 days old

Only the gaps between the times matter. End the map's name in `.svg` for a picture or `.geojson` for map software. `examples/kuril-1995.csv` is a wave the tool gets badly wrong while sounding sure.

## What is where
- `src/engine/`: wave speed, trip times, the search, and when to say "Can't tell"
- `cli/`: the command-line tool. Same solver, same settings
- `src/components/`, `src/app/`: the globe, the charts and the pages
- `public/data/`: made by `npm run import-data`, never edited by hand. File shapes: [docs/CONTRACT.md](docs/CONTRACT.md)
- `scripts/check-trips.ts`: checks the tool's trip times against the published ones
- [docs/CREDITS.md](docs/CREDITS.md): data, code and AI use
