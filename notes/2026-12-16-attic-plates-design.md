# Attic plate planner — short design

## Why
The owner is lining an attic room ("bod") with Forestia 12 mm tongue-and-groove chipboard
(veggsponplate P2). He needs to know how many plates to buy (1220 or 620 wide, or a mix),
where each piece goes, and how to cut every stock plate with the least waste — and whether
lifting 120 cm plates to the ceiling is worth it vs 60 cm.

## What it is
One self-contained HTML page (three.js from CDN), usable on a phone at the build site.

- 3D room: walls + ceiling with every plate piece drawn in place, coloured by the stock plate
  it is cut from, labelled (A1, C3, R2b …). Poles (studs/rafters) drawn behind. Walls facing
  the camera fade away automatically; orbit below the floor to look up at the ceiling.
- Config panel: all measurements editable, recalculates live, stored locally, JSON export/import.
- Scenario comparison: All 120 · All 60 · Walls 120 + ceiling 60 · Best mix.
  Plates to buy, purchased m², waste %, cost (if prices entered), heaviest ceiling piece (kg).
- Cut list per stock plate: SVG drawing + step text (rip at …, crosscut at …, angled top).
  Clicking a piece highlights it in 3D and vice versa.

## Measurements (defaults)
Coordinates: x along wall A from wall D (0) to wall C (251); y from wall A (0) to wall B (333).
- Wall A (y=0): 33,60,60,60,38 · Wall B (y=333): 20,60,60,60,51 (both listed from the D end)
- Wall C (x=251): 51,60,60,60,60,42 · Wall D (x=0): 41,60,60,60 then door (not plated)
- Height 239 at wall D, 231 at wall C, linear across x (walls A/B get angled tops).
- Rafters run along y. From wall D: 28,60,60,60,43 at the wall-A end; 25,60,60,60,46 at the wall-B end.
- Thick line = outside of pole (room surface), dashed = pole centre. Pole width 4 cm.

## Rules
- Wall plates stand upright; vertical joints on stud centres (pieces = contiguous runs of bays).
- Ceiling plates run across the rafters (long side along x); rows stacked along y; each row
  needs one end joint on a rafter centre (251 > 239). Adjacent rows' joints staggered (toggle).
- Forestia: ≥5 mm clearance to floor, ceiling, corners. Ceiling plated first (toggle), so wall
  height loses plate thickness too. Shorter walls (A, B) butt into the long walls (C, D).
- Coverage width 1200 / 600 (tongue not counted); saw kerf 3 mm; joint tolerance ±1.5 cm.
- Door area on wall D ignored.

## Optimizer
Decisions: per-wall grouping of bays into pieces (≤ stock width + tolerance), per ceiling row
joint rafter and row width. Pieces packed onto stock with a guillotine column packer (rip into
full-length columns, crosscut columns), offcuts shared across all surfaces. Local search with
random restarts. Objective: cost if prices set, else purchased area; then plate count, piece
count, waste.

## Approaches considered
- Single HTML page (chosen): no install, works on phone, easy to publish privately.
- Vite/React project: more structure, needs tooling — overkill for one tool.
- Spreadsheet: no 3D, cut optimization awkward.

## Builder's calls
Prices default empty (web prices found were inconsistent, ~130–220 kr/plate); weight 8.2 kg/m².
