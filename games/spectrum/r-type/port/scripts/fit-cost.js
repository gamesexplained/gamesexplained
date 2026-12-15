'use strict';
// The page's pacing, fitted on the game (scripts/time-stretches.js): the battery's sessions. Each
// stretch's T-states (less the wait for the third frame's turns and the T-states the port counts
// itself, P.T) as the stretch's own (seg, by the checkpoints it runs between) plus, for every
// routine the port called in it, that routine's own T-states (call), and for each count of the
// work inside them (P.N: characters, rows, cells, scrolled and cleared bytes, each level routine
// an alien ran) its own, none below zero (non-negative least squares, Lawson and Hanson's, on the
// normal equations). A stretch that polls holds the pause or a key being defined, which the page's
// clock runs for itself, and a stretch that ends at a HALT holds the wait for the interrupt: both
// are left out of the fit, and the second costs only its calls on the page. The interrupt ($BE23)
// is fitted on the interrupts of every stretch: its own T-states each time (irq) and each slot
// routine's (irqN), over what the port counts in it itself (the beeper's loops, P.Tirq). Prints
// the error of a whole pass, and with --test the same on rows it was not fitted on.
//   node fit-cost.js out.json rows.jsonl... [--test rows.jsonl,...]
// cost.json was made, from the game folder, with W=work/rows (README.md):
//   for n in 1 2 ... 13; do node port/scripts/time-stretches.js $W/s$n.jsonl $n; done
//   node port/scripts/fit-cost.js port/cost.json $W/s{1,2,3,5,6,7,8,9,10,11,13}.jsonl --test $W/s4.jsonl,$W/s12.jsonl
const fs = require('fs');
const args = process.argv.slice(2);
const ti = args.indexOf('--test');
const test = ti >= 0 ? args.splice(ti, 2)[1] : null;
const out = args.shift();
if (!out || !args.length) { console.log('usage: node fit-cost.js out.json rows.jsonl... [--test rows.jsonl,...]'); process.exit(2); }
const lines = f => fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));
const HALTS = new Set([0xFDEC, 0x8189]);
const fitted = r => !r.polls && !HALTS.has(r.to);
const all = args.flatMap(lines);
const rows = all.filter(fitted);
const key = r => r.from.toString(16) + '>' + r.to.toString(16);
const fns = [...new Set(rows.flatMap(r => Object.keys(r.calls)))].sort();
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
const x = nnls(rows.map(r => ({ y: r.cycles,
  v: Object.entries(r.calls).map(([k, c]) => [idx.get(k), c]).concat([[idx.get('@' + key(r)), 1]]) })), fns.length + segs.length);
// the interrupt: its own T-states each time (irq) and each slot routine's (irqN), over the port's
const irqRows = all.filter(r => r.irq && r.irq.n);
const ik = [...new Set(irqRows.flatMap(r => Object.keys(r.irq).filter(k => k[0] === '#')))].sort();
const xi = nnls(irqRows.map(r => ({ y: r.irq.t - r.irq.T, v: [[0, r.irq.n]].concat(ik.map((k, i) => [i + 1, r.irq[k] || 0])) })), ik.length + 1);
const model = { seg: {}, call: {}, irq: Math.round(xi[0]), irqN: {} };
ik.forEach((k, i) => { if (xi[i + 1] > 0) model.irqN[k] = Math.round(xi[i + 1] * 10) / 10; });
// every stretch a session met is in the model, at 0 when the fit gives it nothing of its own, when
// it only ever polled (the page's clock runs those turns for itself) and when it ends at a HALT:
// the page's test fails on a stretch the model does not name, which no session measured
segs.forEach(s => { const v = x[idx.get('@' + s)]; model.seg[s] = v > 0 ? Math.round(v * 10) / 10 : 0; });
for (const r of all) if (!(key(r) in model.seg)) model.seg[key(r)] = 0;
fns.forEach(f => { const v = x[idx.get(f)]; if (v > 0) model.call[f] = Math.round(v * 10) / 10; });
// each pass of the main loop as the model has it, interrupts in, against the game's: the frames
// it took, which is what the page shows (a pass lasts until the third interrupt after its start,
// or until its work is done when that is later)
const FRAME = 69888;
function cost(r) { return (model.seg[key(r)] || 0) + Object.entries(r.calls).reduce((s, [k, v]) => s + (model.call[k] || 0) * v, 0); }
function irqCost(r) { return r.irq && r.irq.n ? model.irq * r.irq.n + r.irq.T + Object.entries(model.irqN).reduce((s, [k, v]) => s + v * (r.irq[k] || 0), 0) : 0; }
function passes(rs) {
  const e = [], ef = [];
  for (const r of rs) {
    if (r.from !== 0x8649 || r.to !== 0x8649) continue;
    const g = r.cycles + (r.irq ? r.irq.t : 0), p = cost(r) + irqCost(r);
    e.push((p - g) / g);
    // the pass's frames: at least three; the work's end in frames when it is longer
    const fr = v => Math.max(3, Math.ceil(v / FRAME * 10) / 10);
    ef.push(fr(p) - fr(g));
  }
  e.sort((a, b) => a - b); ef.sort((a, b) => a - b);
  const q = (a, f, k = 100, d = 1) => (a[Math.floor(f * (a.length - 1))] * k).toFixed(d);
  return e.length + ' passes, error median ' + q(e, 0.5) + '%, 10th percentile ' + q(e, 0.1) + '%, 90th ' + q(e, 0.9) +
    '%, mean size ' + (e.reduce((s, v) => s + Math.abs(v), 0) / e.length * 100).toFixed(1) + '%; frames a pass, page less game: mean ' +
    (ef.reduce((s, v) => s + v, 0) / ef.length).toFixed(3) + ', 10th percentile ' + q(ef, 0.1, 1, 2) + ', 90th ' + q(ef, 0.9, 1, 2);
}
console.log('fitted on ' + rows.length + ' stretches: ' + passes(rows));
const held = test ? test.split(',').flatMap(lines) : null;
if (test) console.log('not fitted on: ' + passes(held.filter(fitted)));
fs.writeFileSync(out, JSON.stringify(model) + '\n');
function irqError(rs) {
  let g = 0, p = 0;
  for (const r of rs) { if (!r.irq || !r.irq.n) continue; g += r.irq.t; p += irqCost(r); }
  return g ? ((p - g) / g * 100).toFixed(1) + '%' : 'none';
}
console.log('the interrupts: ' + irqError(all) + (test ? ', not fitted on ' + irqError(held) : ''));
console.log('wrote ' + out + ': ' + Object.keys(model.call).length + ' routines and counts, ' + Object.keys(model.seg).length + ' stretches; the interrupt ' +
  model.irq + ' T-states, and ' + JSON.stringify(model.irqN));
