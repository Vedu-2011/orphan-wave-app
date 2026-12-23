# Orphan Wave
Finds where a past tsunami started, using only the times it reached each tide gauge. Everything runs in the browser.

**For past waves only. In a real event follow official warnings.**

```
npm install
npm run dev          # http://localhost:3160
npm test             # solver tests
npm run e2e          # builds, then runs the browser tests
```
- `src/engine/`: wave speed, trip times, the search, and when to say "Can't tell"
- `src/components/`: the globe and the screen
- `public/data/`: made by `npm run import-data`, never edited by hand. File shapes: [docs/CONTRACT.md](docs/CONTRACT.md)
- [docs/CREDITS.md](docs/CREDITS.md): data, code and AI use
