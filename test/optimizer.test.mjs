import { test } from './mini.mjs';
import assert from 'node:assert/strict';
import {
  DEFAULT_CONFIG as cfg, SCENARIOS, wallPieces, wallMasks, studs, ceilingRows, jointOptions,
  ceilingPieces, pack, optimize, rafters,
} from '../src/optimizer.js';

const near = (a, b, e = 0.01) => Math.abs(a - b) <= e;

test('wall A pieces cover 251 minus corner deductions, joints on stud centres', () => {
  const all = (1 << 4) - 1; // joint at every stud
  const ps = wallPieces(cfg, 'A', all, 120);
  const total = ps.reduce((s, p) => s + p.w, 0);
  assert.ok(near(total, 251 - 2 * (0.5 + 1.2)));
  const st = studs(cfg, 'A');
  for (const p of ps.slice(0, -1)) assert.ok(st.some((s) => near(s, p.s1)), `edge ${p.s1} on stud`);
  assert.ok(ps[0].angled && ps[0].hL > ps[0].hR);
  assert.ok(near(ps[0].hL, 239 - 8 * 1.7 / 251 - 0.5 * 2 - 1.2));
});

test('wall D full height pieces, C trimmed to 231', () => {
  const d = wallPieces(cfg, 'D', 0, 240);
  assert.ok(near(d[0].h, 236.8));
  const c = wallPieces(cfg, 'C', 0b11111, 120);
  assert.ok(c.every((p) => near(p.h, 228.8)));
});

test('masks never produce a group wider than plate + tolerance', () => {
  for (const m of wallMasks(cfg, 'C', 60)) {
    for (const p of wallPieces(cfg, 'C', m, 60)) assert.ok(p.w <= 60 + 1e-9);
  }
  // 60-only: every stud must be a joint
  assert.deepEqual(wallMasks(cfg, 'C', 60), [0b11111]);
});

test('ceiling rows cover the room length and pieces fit the stock', () => {
  const rows = ceilingRows(cfg, [120]);
  const total = rows.reduce((s, r) => s + r.w, 0);
  assert.ok(near(total, 333 - 1));
  for (const row of rows) {
    const opts = jointOptions(cfg, row, 239);
    assert.ok(opts.length > 0);
    row.joints = opts[0];
  }
  const ps = ceilingPieces(cfg, rows);
  assert.ok(ps.every((p) => p.h <= 239));
  const rs = rafters(cfg);
  assert.equal(rs.length, 4);
  assert.ok(near(rs[0].xA, 28) && near(rs[0].xB, 25));
});

test('pack places every piece once without overflow', () => {
  const ps = [...wallPieces(cfg, 'A', 0b1111, 120), ...wallPieces(cfg, 'C', 0b11111, 120)];
  const { plates, unplaced } = pack(ps, ['big', 'small'], cfg);
  assert.equal(unplaced.length, 0);
  const placed = plates.flatMap((pl) => pl.columns.flatMap((c) => c.items.map((i) => i.piece.id)));
  assert.equal(placed.length, ps.length);
  assert.equal(new Set(placed).size, ps.length);
  for (const pl of plates) {
    assert.ok(pl.usedW <= pl.cover + 1e-6);
    for (const c of pl.columns) assert.ok(c.used <= pl.length + 1e-6);
  }
});

test('scenarios: all60 uses only 60 plates; results sane', () => {
  for (const sc of SCENARIOS) {
    const r = optimize(cfg, sc, 600);
    assert.equal(r.unplaced.length, 0, sc.key);
    if (sc.key === 'all60') assert.deepEqual(Object.keys(r.byType), ['small']);
    if (sc.key === 'all120') assert.deepEqual(Object.keys(r.byType), ['big']);
    if (sc.key === 'w120c60') assert.ok(r.pieces.filter((p) => p.surface === 'R').every((p) => p.w <= 60));
    assert.ok(r.waste >= 0 && r.waste < 0.5, `${sc.key} waste ${r.waste}`);
    console.log(sc.name, r.byType, 'm2', r.bought.toFixed(2), 'waste', (r.waste * 100).toFixed(1) + '%', 'ceil kg', r.maxCeilKg.toFixed(1), r.warnings);
  }
});
