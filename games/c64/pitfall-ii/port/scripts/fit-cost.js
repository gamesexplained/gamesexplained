'use strict';
// The page's pacing (cost.json), from the rows scripts/time-stretches.js writes. Two parts:
// - the main program, fitted by non-negative least squares (Lawson and Hanson's, on the normal
//   equations): each stretch's cycles, less those the video chip took in it (dma, which the page's
//   clock adds for itself) and the busy loops' the port gives as { cycles } (estimate, which the
//   clock runs for itself), as the stretch's own (seg, by the checkpoints or the wait's exit it runs
//   between) plus, for every routine the port called in it, that routine's own cycles a call
//   (call). A stretch that ends at the raster wait's exit is its work and then the wait, which the
//   page's clock runs for itself: its row is its cycles to its first poll (toPoll). A stretch the
//   port polls in (a bare yield: the pause) is left out. Where routines always run together (the
//   start's, a level's set-up) the stretches cannot tell their cycles apart, and the page pays
//   each as it is called, so a wrong share moves the moment the screen and the chips change within
//   the stretch. Each routine's cost is held towards its own cycles on the game (time-stretches.js,
//   self, the video chip's share of each stretch taken out) by a row of its own, weighted at a
//   thousandth of its rows' (PRIOR): the stretches decide where they can, the measurement where
//   they cannot (a label the port does not call is counted to the routine entered before it,
//   which is not always the one the port calls it from, so the measurement is the weaker);
// - the interrupts, by handler and band: the mean of each one's own cycles from the start of
//   its line, the video chip's left out, less the cycles before the processor took it, which the
//   main program's stretch already counts (own: the mean, since a band whose work comes every few
//   frames, the title's top band, takes twice its median on average, and the page pays it every
//   frame), and the writes to the chips of the path most of them took, each at the median of its
//   cycle (writes: [address, cycles from the line's start]).
// Adapted from games/c64/potty-pigeon/port/scripts/fit-cost.js: the stretches of this port that hold
// a loop that polls (the raster waits, the wait for the bands, cold_start's test for PAL) have
// checkpoints on both sides and no work of their own, and are left out as that file leaves out the
// pause; set_state and set_harry_frame are the port's helpers, counted in the state they serve.
// Prints the error of a whole pass (from main_loop, $8478, to the next) and of the interrupts, and
// with --test the same on rows it was not fitted on.
//   node fit-cost.js cost.json rows.jsonl... [--test rows.jsonl]
const fs = require('fs');
const args = process.argv.slice(2);
const ti = args.indexOf('--test');
const test = ti >= 0 ? args.splice(ti, 2)[1] : null;
const out = args.shift();
if (!out || !args.length) { console.log('usage: node fit-cost.js cost.json rows.jsonl... [--test rows.jsonl]'); process.exit(2); }
const PASS = 0x8478;
const read = f => fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));
// what is not a routine's own work: the interrupt flag's changes (where the page's clock changes the
// flag), the port's helpers, and the main program's parts, whose own instructions are the
// stretches' (seg)
const PARTS = ['sei', 'cli', 'irqByte', 'store', 'count', 'rd', 'wr', 'zp', 'zpw', 'adcBCD', 'sbcBCD',
  'main', 'main_loop', 'main_body', 'read_stick', 'wait_frame', 'cold_start', 'setup_sprites_and_irq', 'set_state', 'set_harry_frame'];
const clean = rows => { for (const r of rows) for (const k of PARTS) delete r.calls[k]; return rows; };
const all = clean(args.flatMap(read));
const key = r => r.from.toString(16) + '>' + r.to.toString(16);
const own = r => (r.wait ? r.toPoll.cycles - r.toPoll.dma : r.cycles - (r.dma || 0)) - (r.estimate || 0);

function nnls(rows, n) {
  const G = Array.from({ length: n }, () => new Float64Array(n)), h = new Float64Array(n);
  for (const [v, y, w = 1] of rows) for (const [i, a] of v) { h[i] += w * a * y; for (const [j, b] of v) G[i][j] += w * a * b; }
  // each column scaled to a unit diagonal, so that a column of small values is not taken for zero
  const d = Array.from(G, (r, i) => Math.sqrt(r[i]) || 1);
  for (let i = 0; i < n; i++) { h[i] /= d[i]; for (let j = 0; j < n; j++) G[i][j] /= d[i] * d[j]; }
  const solve = S => {
    const m = S.length, A = S.map(i => Float64Array.from(S.map(j => G[i][j]).concat([h[i]])));
    for (let c = 0; c < m; c++) {
      let p = c;
      for (let r = c + 1; r < m; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
      [A[c], A[p]] = [A[p], A[c]];
      if (Math.abs(A[c][c]) < 1e-9) continue;
      for (let r = 0; r < m; r++) if (r !== c) { const f = A[r][c] / A[c][c]; if (f) for (let k = c; k <= m; k++) A[r][k] -= f * A[c][k]; }
    }
    return S.map((_, i) => Math.abs(A[i][i]) < 1e-9 ? 0 : A[i][m] / A[i][i]);
  };
  const x = new Float64Array(n), S0 = new Set();
  const grad = () => h.map((v, i) => v - G[i].reduce((s, g, j) => s + g * x[j], 0));
  for (let it = 0; it < 3 * n; it++) {
    const w = grad(), tol = 1e-6 * Math.max(1, ...w.map(Math.abs));
    let best = -1;
    for (let i = 0; i < n; i++) if (!S0.has(i) && w[i] > tol && (best < 0 || w[i] > w[best])) best = i;
    if (best < 0) break;
    S0.add(best);
    for (let inner = 0; inner < 4 * n; inner++) {
      const S = [...S0].sort((a, b) => a - b), z = solve(S);
      if (z.every(v => v > 0)) { S.forEach((i, k) => { x[i] = z[k]; }); break; }
      let alpha = 1;
      S.forEach((i, k) => { if (z[k] <= 0) alpha = Math.min(alpha, x[i] / (x[i] - z[k])); });
      S.forEach((i, k) => { x[i] += alpha * (z[k] - x[i]); if (x[i] <= 1e-9) { x[i] = 0; S0.delete(i); } });
    }
  }
  return x.map((v, i) => v / d[i]);
}
const round = v => Math.round(v * 10) / 10;
const median = a => { const s = a.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
const mean = a => a.reduce((s, v) => s + v, 0) / a.length;

// The main program
const model = { seg: {}, call: {}, irq: {} };
const work = all.filter(r => !r.polls && (!r.wait || r.toPoll));
const fns = [...new Set(work.flatMap(r => Object.keys(r.calls)))].sort();
const segs = [...new Set(work.map(key))].sort();
const idx = new Map(fns.map((f, i) => [f, i]));
segs.forEach((s, i) => idx.set('@' + s, fns.length + i));
// each routine's own cycles a call on the game, the video chip's share of each stretch left out
const PRIOR = 0.001;
const selfC = {}, selfN = {}, sq = {};
for (const r of all) {
  const keepShare = r.cycles > 0 ? 1 - (r.dma || 0) / r.cycles : 1;
  for (const [k, v] of Object.entries(r.self || {})) selfC[k] = (selfC[k] || 0) + v * keepShare;
  for (const [k, v] of Object.entries(r.calls)) selfN[k] = (selfN[k] || 0) + v;
}
for (const r of work) for (const [k, v] of Object.entries(r.calls)) sq[k] = (sq[k] || 0) + v * v;
const priors = fns.filter(f => selfN[f] && selfC[f] !== undefined).map(f => [[[idx.get(f), 1]], selfC[f] / selfN[f], PRIOR * sq[f]]);
const x = nnls(work.map(r => [Object.entries(r.calls).map(([k, c]) => [idx.get(k), c]).concat([[idx.get('@' + key(r)), 1]]), own(r)]).concat(priors),
  fns.length + segs.length);
segs.forEach(s => { const v = x[idx.get('@' + s)]; if (v > 0) model.seg[s] = round(v); });
fns.forEach(f => { const v = x[idx.get(f)]; if (v > 0) model.call[f] = round(v); });
for (const s of segs) if (!(s in model.seg)) model.seg[s] = 0;

// The interrupts, by handler and band
const irqRows = args.flatMap(f => fs.existsSync(f + '.irq') ? read(f + '.irq') : []);
const byKey = {};
for (const r of irqRows) (byKey[r.key] || (byKey[r.key] = [])).push(r);
for (const [k, rs] of Object.entries(byKey)) {
  if (k === 'other' || k === 'nmi') continue;
  const paths = {};
  for (const r of rs) { const p = r.writes.map(w => w[0]).join(','); (paths[p] || (paths[p] = [])).push(r); }
  const top = Object.values(paths).sort((a, b) => b.length - a.length)[0];
  model.irq[k] = { own: round(mean(rs.map(r => r.own - (r.late || 0)))), writes: top[0].writes.map((w, i) => [w[0], median(top.map(r => r.writes[i][1]))]) };
}

const callCost = (m, calls) => Object.entries(calls).reduce((s, [k, v]) => s + (m[k] || 0) * v, 0);
const q = (e, f) => (e[Math.floor(f * (e.length - 1))] * 100).toFixed(1) + '%';
const summary = e => {
  e.sort((a, b) => a - b);
  return e.length + ', error median ' + q(e, 0.5) + ', 10th percentile ' + q(e, 0.1) + ', 90th ' + q(e, 0.9) +
    ', mean size ' + (e.reduce((s, v) => s + Math.abs(v), 0) / e.length * 100).toFixed(1) + '%';
};
function errors(rows, irqs) {
  const e = [];
  let c = 0, p = 0, ok = true, st = null;
  const missing = new Set();
  for (const r of rows) {
    if (r.st !== st) { st = r.st; c = p = 0; ok = false; }
    if (r.from === PASS) { if (c && ok) e.push((p - c) / c); c = p = 0; ok = true; }
    if (r.polls || (r.wait && !r.toPoll)) { ok = false; continue; }
    if (!(key(r) in model.seg)) missing.add(key(r));
    c += own(r);
    p += (model.seg[key(r)] || 0) + callCost(model.call, r.calls);
  }
  const ei = [];
  const missingIrq = new Set();
  for (const r of irqs) {
    if (r.key === 'other' || r.key === 'nmi') continue;
    const m = model.irq[r.key];
    if (!m) { missingIrq.add(r.key); continue; }
    ei.push((m.own - (r.own - (r.late || 0))) / (r.own - (r.late || 0)));
  }
  return 'passes ' + summary(e) + '; interrupts ' + summary(ei) +
    (missing.size ? '; stretches with no cost: ' + [...missing].join(' ') : '') +
    (missingIrq.size ? '; interrupts with no cost: ' + [...missingIrq].join(' ') : '');
}
console.log('fitted on ' + work.length + ' stretches: ' + errors(all, irqRows));
if (test) {
  const t = clean(read(test));
  console.log('not fitted on: ' + errors(t, fs.existsSync(test + '.irq') ? read(test + '.irq') : []));
}
fs.writeFileSync(out, JSON.stringify(model) + '\n');
console.log('wrote ' + out + ': ' + Object.keys(model.call).length + ' routines, ' + Object.keys(model.seg).length + ' stretches, ' +
  Object.keys(model.irq).length + ' interrupt bands');
