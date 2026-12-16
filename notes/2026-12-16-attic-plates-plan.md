# Attic Plate Planner Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One-page 3D tool that lays out Forestia plates on the attic walls/ceiling, compares 120/60/mixed purchases and prints a cut list.

**Architecture:** Pure ES module `optimizer.js` (geometry → pieces → packing → local search) shared by node tests and the page. `index.html` holds config UI, three.js scene and cut-list SVGs, importing the module.

**Tech Stack:** Vanilla JS (ES modules), three@0.160.0 via jsdelivr importmap, node:test.

**Spec:** `notes/2026-12-16-attic-plates-design.md`

## Global Constraints
- Units cm. Stock 1220×2390 (coverage 120) and 620×2390 (coverage 60), 1.2 thick.
- Clearance 0.5 to floor/ceiling/corners; kerf 0.3; tolerance 1.5; pole 4; 8.2 kg/m².
- Defaults exactly as in the spec's Measurements section.

## Review Focus
- Segment that is wider than the stock (e.g. 61 with 60 stock): allowed within tolerance, else that wall reports "cannot cover" instead of crashing.
- Empty / non-numeric config fields: last valid result stays, field marked invalid.
- Ceiling row where no rafter gives both pieces ≤ 239: warn, not hang.
- Prices empty → objective falls back to purchased area; cost column shows "–".
- Every piece placed exactly once (sum of placed pieces = generated pieces).

---

### Task 1: Optimizer module
**Files:** Create `src/optimizer.js`, Test `test/optimizer.test.mjs`
**Interfaces (Produces):**
- `DEFAULT_CONFIG` object
- `wallPieces(cfg, wallKey, grouping, maxW) -> Piece[]`; `Piece = {id, surface, w, h, hL, hR, x0, x1, y0?, rowW?, angled}`
- `ceilingPieces(cfg, rows) -> Piece[]`, rows = `[{w, joint}]`
- `pack(pieces, stockTypes, cfg) -> {plates:[{type, columns:[{x, w, items:[{piece, y}]}]}], }`
- `evaluate(cfg, scenario, decision) -> Result` ; `optimize(cfg, scenario, iters) -> Result`
- `SCENARIOS` = all120, all60, walls120ceil60, bestMix
- [ ] Tests: wall A default grouping sums to 251 − deductions; each piece edge on a stud centre; pack places every piece once and no column overflows plate width/length; all60 uses only 620 stock; ceiling pieces ≤ 239 and joint on rafter.
- [ ] Implement, run `node --test test/`, PASS.

### Task 2: Page
**Files:** Create `index.html`
- [ ] Config panel (wall lists, heights, rafters, plate data, prices, toggles), live recompute (debounced 250 ms), localStorage + JSON export/import.
- [ ] three.js scene: studs/rafters, pieces coloured per stock plate with label textures, auto-hide walls facing camera, ceiling hidden from above.
- [ ] Scenario table + cut list SVG per plate; click piece ↔ highlight.
- [ ] Verify in browser pane: no console errors, numbers match node output.
