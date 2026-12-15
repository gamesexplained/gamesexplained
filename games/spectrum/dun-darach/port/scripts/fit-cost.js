'use strict';
// The page's pacing, fitted on the game (scripts/time-stretches.js): from the hand-over through the
// options screen and seeded play in the streets and in rooms of every kind. Each stretch's T-states
// (less the beeper's, which the port counts itself, P.T, and the waits for the next frame, which
// the port yields) as the stretch's own (seg, by the checkpoints it runs between) plus, for every
// routine the port called in it, that routine's own T-states (call), and for each count of the work
// inside them (P.N) its own, none below zero (non-negative least squares, Lawson and Hanson's, on
// the normal equations). A stretch that polls (the options screen's wait for a key, one read a
// stretch) is left out, and so is one that ends at a HALT's exit (the pause after a save's header):
// the page's clock runs those turns and that wait for itself. The interrupt (the ROM's, at
// $0038) is fitted on the interrupts of every stretch: its own T-states each time (irq). Prints the
// error of a whole tick, and with --test the same on rows it was not fitted on.
//   node fit-cost.js out.json rows.jsonl... [--test rows.jsonl,...] [--fixed '#count=T,...']
// cost.json was made, from the game folder, with W=work:
//   node port/scripts/fit-cost.js port/cost.json $W/rows/s{1,2,3,4,5,6,7,8,9,10,13}.jsonl --test $W/rows/s11.jsonl,$W/rows/s12.jsonl
const fs = require('fs');
const args = process.argv.slice(2);
const ti = args.indexOf('--test');
const test = ti >= 0 ? args.splice(ti, 2)[1] : null;
const fi = args.indexOf('--fixed');
const FIXED = Object.fromEntries((fi >= 0 ? args.splice(fi, 2)[1] : '').split(',').filter(Boolean).map(kv => kv.split('=')).map(([k, v]) => [k, +v]));
const out = args.shift();
if (!out || !args.length) { console.log("usage: node fit-cost.js out.json rows.jsonl... [--test rows.jsonl,...] [--fixed '#count=T,...']"); process.exit(2); }
const lines = f => fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));
const read = f => lines(f).filter(r => !r.summary && !r.polls && !r.halt);
const rows = args.flatMap(read);
const sums = args.flatMap(f => lines(f).filter(r => r.summary));
const median = a => { const s = a.slice().sort((p, q) => p - q); return s[s.length >> 1]; };
const key = r => r.from.toString(16) + '>' + r.to.toString(16);
const fns = [...new Set(rows.flatMap(r => Object.keys(r.calls)))].filter(k => !(k in FIXED)).sort();
const fixedCost = r => Object.entries(FIXED).reduce((s, [k, v]) => s + v * (r.calls[k] || 0), 0);
const segs = [...new Set(rows.map(key))].sort();
const idx = new Map(fns.map((f, i) => [f, i]));
segs.forEach((s, i) => idx.set('@' + s, fns.length + i));
// Non-negative least squares on rows of [[column, value]...] against y: the normal equations, then
// Lawson and Hanson's active set, each step's least squares by Gaussian elimination with partial
// pivoting.
function nnls(data, n) {
  const G = Array.from({ length: n }, () => new Float64Array(n)), h = new Float64Array(n);
  for (const { v, y } of data) for (const [i, a] of v) { h[i] += a * y; for (const [j, b] of v) G[i][j] += a * b; }
  function solve(S) {
    const m = S.length, A = S.map(i => Float64Array.from(S.map(j => G[i][j]).concat([h[i]])));
    for (let c = 0; c < m; c++) {
      let p = c;
      for (let r = c + 1; r < m; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
      [A[c], A[p]] = [A[p], A[c]];
      if (Math.abs(A[c][c]) < 1e-9) continue;
      for (let r = 0; r < m; r++) if (r !== c) { const f = A[r][c] / A[c][c]; if (f) for (let k = c; k <= m; k++) A[r][k] -= f * A[c][k]; }
    }
    return S.map((_, i) => Math.abs(A[i][i]) < 1e-9 ? 0 : A[i][m] / A[i][i]);
  }
  const x = new Float64Array(n), P = new Set();
  const grad = () => h.map((v, i) => v - G[i].reduce((s, g, j) => s + g * x[j], 0));
  for (let it = 0; it < 3 * n; it++) {
    const w = grad(), tol = 1e-6 * Math.max(1, ...w.map(Math.abs));
    let best = -1;
    for (let i = 0; i < n; i++) if (!P.has(i) && w[i] > tol && (best < 0 || w[i] > w[best])) best = i;
    if (best < 0) break;
    P.add(best);
    for (;;) {
      const S = [...P].sort((a, b) => a - b), z = solve(S);
      if (z.every(v => v > 0)) { S.forEach((i, k) => { x[i] = z[k]; }); break; }
      let alpha = 1;
      S.forEach((i, k) => { if (z[k] <= 0) alpha = Math.min(alpha, x[i] / (x[i] - z[k])); });
      S.forEach((i, k) => { x[i] += alpha * (z[k] - x[i]); if (x[i] <= 1e-9) { x[i] = 0; P.delete(i); } });
    }
  }
  return x;
}
// The stretches that end in the main loop's wait for the frame (the tick, $7A43, to the next pass or
// back to the options) have no T-states of their own: the page pays a stretch's own at its end,
// after the wait, which would make every pass late, while it pays each routine as it is called. A
// count the same in every tick (the twelve characters stepped) would otherwise go either way
const WAITS = new Set(['7a43>7a3d', '7a43>79b8']);
const x = nnls(rows.map(r => ({ y: r.cycles - fixedCost(r),
  v: Object.entries(r.calls).filter(([k]) => !(k in FIXED)).map(([k, c]) => [idx.get(k), c])
    .concat(WAITS.has(key(r)) ? [] : [[idx.get('@' + key(r)), 1]]) })), fns.length + segs.length);
// The interrupt: each one's own T-states (irq), fitted on the stretches' interrupts, the polling
// stretches' too (no count of its work: the ROM's routine does much the same each frame)
const irqRows = args.flatMap(f => lines(f).filter(r => !r.summary && r.irq && r.irq.n));
const ik = [...new Set(irqRows.flatMap(r => Object.keys(r.irq).filter(k => k[0] === '#')))].sort();
const xi = nnls(irqRows.map(r => ({ y: r.irq.t, v: [[0, r.irq.n]].concat(ik.map((k, i) => [i + 1, r.irq[k] || 0])) })), ik.length + 1);
const model = { seg: {}, call: {}, irq: irqRows.length ? Math.round(xi[0]) : median(sums.map(s => s.irq)), irqN: {} };
ik.forEach((k, i) => { if (xi[i + 1] > 0) model.irqN[k] = Math.round(xi[i + 1] * 10) / 10; });
// every stretch a session met is in the model, at 0 when the fit gives it nothing of its own and when
// it only ever polled, whose turns the page's clock runs for itself: the page's test fails on a
// stretch the model does not name, which no session measured
segs.forEach(s => { const v = x[idx.get('@' + s)]; model.seg[s] = v > 0 ? Math.round(v * 10) / 10 : 0; });
for (const r of args.flatMap(f => lines(f).filter(r => !r.summary))) if (!(key(r) in model.seg)) model.seg[key(r)] = 0;
fns.forEach(f => { const v = x[idx.get(f)]; if (v > 0) model.call[f] = Math.round(v * 10) / 10; });
Object.assign(model.call, FIXED);
// each whole tick (from the main loop's blit, $7A3D, to the next) as the model has it
function passes(rs) {
  const e = [];
  let c = 0, p = 0;
  for (const r of rs) {
    if (r.from === 0x7A3D && c) { e.push((p - c) / c); c = p = 0; }
    c += r.cycles;
    p += (model.seg[key(r)] || 0) + Object.entries(r.calls).reduce((s, [k, v]) => s + (model.call[k] || 0) * v, 0);
  }
  e.sort((a, b) => a - b);
  const q = f => (e[Math.floor(f * (e.length - 1))] * 100).toFixed(1) + '%';
  return e.length + ' passes, error median ' + q(0.5) + ', 10th percentile ' + q(0.1) + ', 90th ' + q(0.9) +
    ', mean size ' + (e.reduce((s, v) => s + Math.abs(v), 0) / e.length * 100).toFixed(1) + '%';
}
console.log('fitted on ' + rows.length + ' stretches: ' + passes(rows));
const held = test ? test.split(',').flatMap(read) : null;
if (test) console.log('not fitted on: ' + passes(held));
fs.writeFileSync(out, JSON.stringify(model) + '\n');
// the interrupts as the model has them, against the game's, over each stretch's
function irqError(rs) {
  let g = 0, p = 0;
  for (const r of rs) { if (!r.irq || !r.irq.n) continue; g += r.irq.t; p += model.irq * r.irq.n + ik.reduce((s, k) => s + (model.irqN[k] || 0) * (r.irq[k] || 0), 0); }
  return g ? ((p - g) / g * 100).toFixed(1) + '%' : 'none';
}
console.log('the interrupts: ' + irqError(rows) + (test ? ', not fitted on ' + irqError(held) : ''));
console.log('wrote ' + out + ': ' + Object.keys(model.call).length + ' routines, ' + Object.keys(model.seg).length + ' stretches; the interrupt ' +
  model.irq + ' T-states, and ' + JSON.stringify(model.irqN));
