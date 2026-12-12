'use strict';
// The Play page's pacing, fitted on the game (time-stretches.js): each stretch's T-states, less
// those the port counts itself (its sound and wait loops, which the page runs exactly), as the
// stretch's own (seg, by the checkpoints it runs between) plus, for every routine the port called
// in it, that routine's own T-states (call), and for each count of the work inside them (P.N) its
// own, none below zero (non-negative least squares, Lawson and Hanson's, on the normal equations,
// as Driller's port fits its own). A stretch with a turn of the pause's wait in it is left out:
// the page's clock runs those turns a line at a time. Prints the error of a whole pass (LOOP,
// $870E, to the next), and with --test the same on rows it was not fitted on.
//   node fit-cost.js out.json rows.jsonl... [--test rows.jsonl,...]
// cost.json was made, from the game folder, with W=work/rows, the session play-6 held back:
//   for s in demo play-1 play-2 play-3 play-4 play-5 play-6 cheat-1 kempston-1 tour-1 idle break; do
//     node port/scripts/time-stretches.js $W/$s.jsonl $s
//   done
//   node port/scripts/fit-cost.js port/cost.json $W/{demo,play-1,play-2,play-3,play-4,play-5,cheat-1,kempston-1,tour-1,idle,break}.jsonl \
//     --test $W/play-6.jsonl
const fs = require('fs');
const LOOP = 0x870E;
const args = process.argv.slice(2);
const ti = args.indexOf('--test');
const test = ti >= 0 ? args.splice(ti, 2)[1] : null;
const out = args.shift();
if (!out || !args.length) { console.log('usage: node fit-cost.js out.json rows.jsonl... [--test rows.jsonl,...]'); process.exit(2); }
const lines = f => fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));
const all = args.flatMap(lines);
const rows = all.filter(r => !r.polls);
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
const model = { seg: {}, call: {} };
// every stretch a session met is in the model, at 0 when the fit gives it nothing of its own: the
// page's test fails on a stretch the model does not name, which no session measured
segs.forEach(s => { const v = x[idx.get('@' + s)]; model.seg[s] = v > 0 ? Math.round(v * 10) / 10 : 0; });
for (const r of all) if (!(key(r) in model.seg)) model.seg[key(r)] = 0;
fns.forEach(f => { const v = x[idx.get(f)]; if (v > 0) model.call[f] = Math.round(v * 10) / 10; });
const cost = r => (model.seg[key(r)] || 0) + Object.entries(r.calls).reduce((s, [k, v]) => s + (model.call[k] || 0) * v, 0);
// each whole pass (from the main loop's head to the next) as the model has it, its loops included
function passes(rs) {
  const e = [];
  let c = 0, p = 0;
  for (const r of rs) {
    if (r.from === LOOP && c) { e.push((p - c) / c); c = p = 0; }
    if (r.polls) { c = p = 0; continue; }
    c += r.cycles + r.loopT;
    p += cost(r) + r.loopT;
  }
  e.sort((a, b) => a - b);
  const q = f => (e[Math.floor(f * (e.length - 1))] * 100).toFixed(2) + '%';
  return e.length + ' passes, error median ' + q(0.5) + ', 1st percentile ' + q(0.01) + ', 99th ' + q(0.99) +
    ', mean size ' + (e.reduce((s, v) => s + Math.abs(v), 0) / e.length * 100).toFixed(2) + '%';
}
// the whole session's time as the model has it, against the game's
function total(rs) {
  let g = 0, p = 0;
  for (const r of rs) { if (r.polls) continue; g += r.cycles + r.loopT; p += cost(r) + r.loopT; }
  return ((p - g) / g * 100).toFixed(2) + '% over ' + (g / 69888).toFixed(0) + ' frames';
}
console.log('fitted on ' + rows.length + ' stretches: ' + passes(rows) + '; in all ' + total(rows));
if (test) { const held = test.split(',').flatMap(lines); console.log('not fitted on: ' + passes(held) + '; in all ' + total(held)); }
fs.writeFileSync(out, JSON.stringify(model) + '\n');
console.log('wrote ' + out + ': ' + Object.keys(model.call).length + ' routines and counts, ' + Object.keys(model.seg).length + ' stretches');
