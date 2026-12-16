// Attic plate planner — geometry, packing and optimisation. Units: cm.
// Room coords: x along wall A from wall D (x=0) to wall C (x=W);
//              y along walls C/D from wall A (y=0) to wall B (y=L); z up.

export const DEFAULT_CONFIG = {
  walls: {
    A: [33, 60, 60, 60, 38],      // y = 0, listed from the D end
    B: [20, 60, 60, 60, 51],      // y = L, listed from the D end
    C: [51, 60, 60, 60, 60, 42],  // x = W, listed from the A end
    D: [41, 60, 60, 60],          // x = 0, listed from the A end; rest = door (not plated)
  },
  heightD: 239,
  heightC: 231,
  raftersAtA: [28, 60, 60, 60, 43], // from wall D, measured near wall A
  raftersAtB: [25, 60, 60, 60, 46], // from wall D, measured near wall B
  pole: 4,
  tolerance: 1.5,
  clearance: 0.5,
  kerf: 0.3,
  thickness: 1.2,
  ceilingFirst: true,
  stagger: true,
  shortWallsButt: true,
  kgPerM2: 8.2,
  stock: {
    big:   { label: '120', name: '12×1220×2390', width: 122, cover: 120, length: 239, price: 349 }, // XL-BYGG Hellvik, Dec 2026
    small: { label: '60',  name: '12×620×2390',  width: 62,  cover: 60,  length: 239, price: null },
  },
  iterations: 2500,
};

export const SCENARIOS = [
  { key: 'all120',  name: 'All 120',                types: ['big'],          wallTypes: ['big'],          ceilTypes: ['big'] },
  { key: 'all60',   name: 'All 60',                 types: ['small'],        wallTypes: ['small'],        ceilTypes: ['small'] },
  { key: 'w120c60', name: 'Walls 120 · ceiling 60', types: ['big', 'small'], wallTypes: ['big'],          ceilTypes: ['small'] },
  { key: 'best',    name: 'Best mix',               types: ['big', 'small'], wallTypes: ['big', 'small'], ceilTypes: ['big', 'small'] },
];

const EPS = 1e-6;
const sum = (a) => a.reduce((s, v) => s + v, 0);
const cumulative = (segs) => { const b = [0]; for (const s of segs) b.push(b[b.length - 1] + s); return b; };

export function roomDims(cfg) {
  const W = sum(cfg.walls.A);
  const L = sum(cfg.walls.C);
  return { W, L };
}

export function heightAt(cfg, x) {
  const { W } = roomDims(cfg);
  return cfg.heightD + (cfg.heightC - cfg.heightD) * (x / W);
}

// Rafter centre lines: [{xA, xB}] (x at y=0 and y=L).
export function rafters(cfg) {
  const a = cumulative(cfg.raftersAtA).slice(1, -1);
  const b = cumulative(cfg.raftersAtB).slice(1, -1);
  const n = Math.min(a.length, b.length);
  const out = [];
  for (let i = 0; i < n; i++) out.push({ xA: a[i], xB: b[i] });
  return out;
}

// Stud centre positions along each wall (internal boundaries of the segment list).
export function studs(cfg, key) {
  return cumulative(cfg.walls[key]).slice(1, -1);
}

// ---------- walls ----------

function wallInfo(cfg, key) {
  const { W, L } = roomDims(cfg);
  const plD = sum(cfg.walls.D);
  const cornerPlated = {
    // is the perpendicular wall plated at [start, end] corner of this wall?
    A: [plD > 0, cfg.walls.C.length > 0],
    B: [plD >= L - 1, cfg.walls.C.length > 0],
    C: [true, true],
    D: [true, false], // far end of D is the door frame
  }[key];
  const isShort = key === 'A' || key === 'B';
  const butts = cfg.shortWallsButt ? isShort : !isShort;
  const ded = cornerPlated.map((p) => cfg.clearance + (butts && p ? cfg.thickness : 0));
  const vded = 2 * cfg.clearance + (cfg.ceilingFirst ? cfg.thickness : 0);
  // map along-wall position s -> room x (for height)
  const xOf = { A: (s) => s, B: (s) => s, C: () => W, D: () => 0 }[key];
  return { ded, vded, xOf, length: sum(cfg.walls[key]) };
}

// All joint masks for a wall whose groups are each <= maxW + tolerance.
export function wallMasks(cfg, key, maxW) {
  const segs = cfg.walls[key];
  const n = segs.length;
  const out = [];
  for (let m = 0; m < 1 << Math.max(0, n - 1); m++) {
    let ok = true, acc = 0;
    for (let i = 0; i < n; i++) {
      acc += segs[i];
      const joint = i === n - 1 || (m >> i) & 1;
      if (joint) { if (acc > maxW + cfg.tolerance + EPS) { ok = false; break; } acc = 0; }
    }
    if (ok) out.push(m);
  }
  return out;
}

export function wallPieces(cfg, key, mask, maxW) {
  const segs = cfg.walls[key];
  const n = segs.length;
  const { ded, vded, xOf, length } = wallInfo(cfg, key);
  const pieces = [];
  let start = 0, acc = 0, idx = 1;
  for (let i = 0; i < n; i++) {
    acc += segs[i];
    const joint = i === n - 1 || (mask >> i) & 1;
    if (!joint) continue;
    const end = start + acc;
    const s0 = start === 0 ? ded[0] : start;
    const s1 = Math.abs(end - length) < EPS ? end - ded[1] : end;
    const w = Math.min(s1 - s0, maxW);
    const hL = heightAt(cfg, xOf(s0)) - vded;
    const hR = heightAt(cfg, xOf(s0 + w)) - vded;
    pieces.push({
      id: key + idx++, surface: key, w, h: Math.max(hL, hR), hL, hR,
      s0, s1: s0 + w, z0: cfg.clearance, angled: Math.abs(hL - hR) > 0.05,
      area: w * (hL + hR) / 2,
    });
    start = end; acc = 0;
  }
  return pieces;
}

// ---------- ceiling ----------

export function ceilingSpan(cfg) {
  const { W, L } = roomDims(cfg);
  const d = cfg.clearance + (cfg.ceilingFirst ? 0 : cfg.thickness);
  return { x0: d, x1: W - d, y0: d, y1: L - d };
}

const slopeFactor = (cfg) => {
  const { W } = roomDims(cfg);
  return Math.sqrt(1 + ((cfg.heightD - cfg.heightC) / W) ** 2);
};

// Rows from wall A towards wall B. widths: cover width per full row; last row ripped to remainder.
export function ceilingRows(cfg, widths) {
  const span = ceilingSpan(cfg);
  const total = span.y1 - span.y0;
  const rows = [];
  let y = span.y0, i = 0;
  while (total - (y - span.y0) > 0.05) {
    const want = widths[Math.min(i, widths.length - 1)];
    const w = Math.min(want, span.y1 - y);
    rows.push({ y0: y, y1: y + w, w, cover: want });
    y += w; i++;
    if (i > 200) break;
  }
  return rows;
}

// joint option = array of rafter indices (sorted). Valid when every piece <= stock length.
export function jointOptions(cfg, row, stockLength) {
  const rs = rafters(cfg);
  const { L } = roomDims(cfg);
  const span = ceilingSpan(cfg);
  const k = slopeFactor(cfg);
  const ym = (row.y0 + row.y1) / 2;
  const xs = rs.map((r) => r.xA + (r.xB - r.xA) * (ym / L));
  const out = [];
  for (let m = 0; m < 1 << rs.length; m++) {
    const idx = rs.map((_, i) => i).filter((i) => (m >> i) & 1);
    const cuts = [span.x0, ...idx.map((i) => xs[i]), span.x1];
    let ok = true;
    for (let j = 1; j < cuts.length; j++) if ((cuts[j] - cuts[j - 1]) * k > stockLength + EPS) ok = false;
    if (ok) out.push(idx);
  }
  out.sort((a, b) => a.length - b.length);
  return out;
}

export function ceilingPieces(cfg, rows) {
  const rs = rafters(cfg);
  const { L } = roomDims(cfg);
  const span = ceilingSpan(cfg);
  const k = slopeFactor(cfg);
  const pieces = [];
  rows.forEach((row, r) => {
    const xAt = (i, y) => rs[i].xA + (rs[i].xB - rs[i].xA) * (y / L);
    const ym = (row.y0 + row.y1) / 2;
    const cuts = [span.x0, ...row.joints.map((i) => xAt(i, ym)), span.x1];
    for (let j = 1; j < cuts.length; j++) {
      const x0 = cuts[j - 1], x1 = cuts[j];
      const h = (x1 - x0) * k;
      pieces.push({
        id: `R${r + 1}${String.fromCharCode(97 + j - 1)}`, surface: 'R', row: r,
        w: row.w, h, hL: h, hR: h, x0, x1, y0: row.y0, y1: row.y1, angled: false,
        area: row.w * h,
        // skew of the rafter across this row (for the cut note)
        skew: j < cuts.length - 1 ? Math.abs(xAt(row.joints[j - 1], row.y1) - xAt(row.joints[j - 1], row.y0)) : 0,
      });
    }
  });
  return pieces;
}

// ---------- packing ----------

// Guillotine column packing: rip stock into full-length columns, crosscut columns into pieces.
export function pack(pieces, typeKeys, cfg, strategy = 'small') {
  const types = typeKeys.map((k) => ({ key: k, ...cfg.stock[k] }));
  const kerf = cfg.kerf;
  const order = [...pieces].sort((a, b) => b.w - a.w || b.h - a.h);
  const plates = [];
  const unplaced = [];
  for (const p of order) {
    let best = null;
    for (const pl of plates) {
      for (const col of pl.columns) {
        const need = col.used + (col.items.length ? kerf : 0) + p.h;
        if (col.w >= p.w - EPS && need <= pl.length + EPS) {
          const score = (col.w - p.w) * 1000 + (pl.length - need);
          if (!best || score < best.score) best = { score, pl, col };
        }
      }
    }
    if (!best) {
      for (const pl of plates) {
        const x = pl.usedW + (pl.columns.length ? kerf : 0);
        if (x + p.w <= pl.cover + EPS && p.h <= pl.length + EPS) {
          const score = 1e6 + (pl.cover - x - p.w);
          if (!best || score < best.score) best = { score, pl, newCol: x };
        }
      }
    }
    if (!best) {
      const fits = types.filter((t) => t.cover >= p.w - EPS && t.length >= p.h - EPS);
      if (!fits.length) { unplaced.push(p); continue; }
      fits.sort((a, b) => (strategy === 'small' ? a.cover - b.cover : b.cover - a.cover));
      const t = fits[0];
      const pl = { type: t.key, cover: t.cover, length: t.length, width: t.width, usedW: 0, columns: [] };
      plates.push(pl);
      best = { pl, newCol: 0 };
    }
    if (best.newCol !== undefined) {
      const col = { x: best.newCol, w: p.w, used: 0, items: [] };
      best.pl.columns.push(col);
      best.pl.usedW = best.newCol + p.w;
      best.col = col;
    }
    const y = best.col.used + (best.col.items.length ? kerf : 0);
    best.col.items.push({ piece: p, y });
    best.col.used = y + p.h;
  }
  // downgrade big plates that only use a small plate's width
  if (typeKeys.includes('small')) {
    const s = cfg.stock.small;
    for (const pl of plates) {
      if (pl.type !== 'small' && pl.usedW <= s.cover + EPS && pl.columns.every((c) => c.used <= s.length + EPS)) {
        Object.assign(pl, { type: 'small', cover: s.cover, length: s.length, width: s.width });
      }
    }
  }
  return { plates, unplaced };
}

// ---------- evaluation & search ----------

function scenarioWidths(cfg, sc) {
  const wallMax = Math.max(...sc.wallTypes.map((k) => cfg.stock[k].cover));
  const rowWidths = sc.ceilTypes.map((k) => cfg.stock[k].cover);
  const stockLength = Math.min(...sc.types.map((k) => cfg.stock[k].length));
  return { wallMax, rowWidths, stockLength };
}

export function evaluate(cfg, sc, decision) {
  const { wallMax } = scenarioWidths(cfg, sc);
  const pieces = [];
  for (const key of ['A', 'B', 'C', 'D']) pieces.push(...wallPieces(cfg, key, decision.walls[key], wallMax));
  pieces.push(...ceilingPieces(cfg, decision.rows));
  let bestPack = null;
  for (const strat of ['small', 'large']) {
    const pk = pack(pieces, sc.types, cfg, strat);
    const sc0 = packScore(cfg, pk, sc.types);
    if (!bestPack || lexLess(sc0, bestPack.score)) bestPack = { ...pk, score: sc0 };
  }
  const score = [bestPack.unplaced.length, ...bestPack.score, pieces.length];
  return { scenario: sc, decision, pieces, plates: bestPack.plates, unplaced: bestPack.unplaced, score };
}

function hasPrices(cfg, keys) { return keys.every((k) => Number.isFinite(cfg.stock[k].price) && cfg.stock[k].price > 0); }

// Score in kroner only when every plate type this option may buy has a price,
// so solutions inside one option are never compared kroner-vs-m².
function packScore(cfg, pk, types) {
  const cost = hasPrices(cfg, types)
    ? sum(pk.plates.map((p) => cfg.stock[p.type].price))
    : sum(pk.plates.map((p) => p.cover * p.length)) / 1e4; // m² as fallback
  return [Math.round(cost * 100) / 100, pk.plates.length];
}

function lexLess(a, b) {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if ((a[i] ?? 0) < (b[i] ?? 0) - 1e-9) return true;
    if ((a[i] ?? 0) > (b[i] ?? 0) + 1e-9) return false;
  }
  return false;
}

// simple seeded RNG so results are stable for the same config
function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 1e9) / 1e9; };
}

export function optimize(cfg, sc, iterations = cfg.iterations ?? 2500) {
  const { wallMax, rowWidths, stockLength } = scenarioWidths(cfg, sc);
  const warnings = [];
  const masks = {};
  for (const key of ['A', 'B', 'C', 'D']) {
    masks[key] = wallMasks(cfg, key, wallMax);
    if (!masks[key].length) {
      // warnings are { code, ...params }; the page translates them (see src/i18n.js, keys w_<code>)
      warnings.push({ code: 'wallTooWide', wall: key, w: wallMax });
      masks[key] = [(1 << Math.max(0, cfg.walls[key].length - 1)) - 1];
    }
  }
  const rand = rng(12345);
  const pick = (arr) => arr[Math.floor(rand() * arr.length)];

  const buildRows = (widthChoice, seeds) => {
    const rows = ceilingRows(cfg, widthChoice);
    let prev = null;
    rows.forEach((row, r) => {
      const opts = jointOptions(cfg, row, stockLength);
      if (!opts.length) { row.joints = []; row.invalid = true; prev = null; return; }
      const minJ = opts[0].length;
      let cand = opts.filter((o) => o.length === minJ);
      if (cfg.stagger && prev) {
        const st = cand.filter((o) => !o.some((i) => prev.includes(i)));
        if (st.length) cand = st;
      }
      row.joints = cand[Math.floor(seeds[r % seeds.length] * cand.length) % cand.length];
      prev = row.joints;
    });
    return rows;
  };

  const randomDecision = () => {
    const walls = {};
    for (const k of Object.keys(masks)) walls[k] = pick(masks[k]);
    const n = Math.ceil(roomDims(cfg).L / Math.min(...rowWidths)) + 1;
    const widths = Array.from({ length: n }, () => pick(rowWidths));
    return { walls, widths, jointSeed: Array.from({ length: n }, () => rand()) };
  };
  const cache = new Map();
  const run = (d) => {
    const key = JSON.stringify(d);
    if (cache.has(key)) return cache.get(key);
    const res = evaluate(cfg, sc, { walls: d.walls, rows: buildRows(d.widths, d.jointSeed) });
    cache.set(key, res);
    return res;
  };

  let best = null;
  const restarts = 6;
  const per = Math.max(50, Math.floor(iterations / restarts));
  for (let r = 0; r < restarts; r++) {
    let cur = randomDecision();
    let curRes = run(cur);
    for (let it = 0; it < per; it++) {
      const next = { walls: { ...cur.walls }, widths: [...cur.widths], jointSeed: [...cur.jointSeed] };
      const move = rand();
      if (move < 0.4) { const k = pick(Object.keys(masks)); next.walls[k] = pick(masks[k]); }
      else if (move < 0.7) { const i = Math.floor(rand() * next.widths.length); next.widths[i] = pick(rowWidths); }
      else { const i = Math.floor(rand() * next.jointSeed.length); next.jointSeed[i] = rand(); }
      const res = run(next);
      if (!lexLess(curRes.score, res.score)) { cur = next; curRes = res; }
    }
    if (!best || lexLess(curRes.score, best.score)) best = curRes;
  }
  best.warnings = warnings;
  if (best.decision.rows.some((r) => r.invalid)) warnings.push({ code: 'ceilRow' });
  if (best.unplaced.length) warnings.push({ code: 'unplaced', n: best.unplaced.length, ids: best.unplaced.map((p) => p.id).join(', ') });
  return summarize(cfg, best);
}

export function summarize(cfg, res) {
  const byType = {};
  for (const p of res.plates) byType[p.type] = (byType[p.type] || 0) + 1;
  const bought = sum(res.plates.map((p) => p.cover * p.length)) / 1e4;
  const used = sum(res.pieces.map((p) => p.area)) / 1e4;
  const typesUsed = Object.keys(byType);
  const priced = typesUsed.length && hasPrices(cfg, typesUsed);
  const cost = priced ? sum(res.plates.map((p) => cfg.stock[p.type].price)) : null;
  const ceil = res.pieces.filter((p) => p.surface === 'R');
  const maxCeilKg = ceil.length ? Math.max(...ceil.map((p) => (p.w * p.h) / 1e4 * cfg.kgPerM2)) : 0;
  const plateKg = Object.fromEntries(Object.entries(cfg.stock).map(([k, s]) => [k, (s.width * s.length) / 1e4 * cfg.kgPerM2]));
  return {
    ...res, byType, bought, used, waste: bought ? 1 - used / bought : 0, cost, maxCeilKg, plateKg,
    warnings: res.warnings || [],
  };
}

export function optimizeAll(cfg) {
  return SCENARIOS.map((sc) => optimize(cfg, sc));
}
