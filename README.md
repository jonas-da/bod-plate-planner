# Bod Plate Planner

**Live:** https://jonas-da.github.io/bod-plate-planner/

Plans how to line a small attic room ("bod") with Forestia 12 mm tongue-and-groove wall chipboard
(12×1220×2390 or 12×620×2390 mm): how many plates to buy, where every piece goes (3D view) and how to cut each plate.
All measurements can be changed on the page. Norwegian, English and German.

*Planlegger kledning av boden med Forestia veggsponplater: hvor mange plater du må kjøpe, hvor hvert stykke skal sitte (3D) og hvordan hver plate kappes.*

## How it works

- `src/optimizer.js`: room geometry, layout of the pieces (wall joints on stud centres, ceiling end joints on roof poles),
  packing pieces onto plates, and a search that compares "all 120", "all 60", "walls 120 / ceiling 60" and "best mix".
- `src/i18n.js`: UI text in Norwegian, English and German.
- `index.html`: the page (three.js for 3D).

## Build and test

```bash
./build-pages.sh          # writes the GitHub Pages site to docs/
node test/optimizer.test.mjs
```

Edit `index.html` and `src/`, then run `./build-pages.sh` before committing. GitHub Pages serves `docs/`.
