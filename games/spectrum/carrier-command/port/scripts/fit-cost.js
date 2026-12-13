'use strict';
// The page's pacing, fitted on the game (scripts/time-stretches.js): from the hand-over through
// the manual's word and the title into play, and from the moments of play in work/states. Each stretch's
// T-states as the stretch's own (seg, by the checkpoints it runs between, or a checkpoint and the
// HALT's exit) plus, for every routine the port called in it, that routine's own T-states (call),
// none below zero (non-negative least squares, Lawson and Hanson's, on the normal equations), as
// Castle Master's port does it. The turns of a waiting loop are already out of each row's T-states
// (the page's clock runs them for itself from the port's yields). Each interrupt is a row too
// (from 'irq'): its T-states to its EI as the stretch 'irq>irq' plus its routines and counts, fitted
// with the rest, so that the page knows when one runs past the next frame's start. Prints the
// error of a whole pass and of each interrupt, and with --test the same on rows it was not fitted
// on.
//   node fit-cost.js out.json rows.jsonl... [--test rows.jsonl]
const fs = require('fs');
const args = process.argv.slice(2);
const ti = args.indexOf('--test');
const test = ti >= 0 ? args.splice(ti, 2)[1] : null;
const out = args.shift();
if (!out || !args.length) { console.log('usage: node fit-cost.js out.json rows.jsonl... [--test rows.jsonl]'); process.exit(2); }
const lines = f => fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));
const read = f => lines(f).filter(r => !r.summary);
const rows = args.flatMap(read);
const key = r => r.from.toString(16) + '>' + r.to.toString(16);
const fns = [...new Set(rows.flatMap(r => Object.keys(r.calls)))].sort();
const segs = [...new Set(rows.map(key))].sort();
const idx = new Map(fns.map((f, i) => [f, i]));
segs.forEach((s, i) => idx.set('@' + s, fns.length + i));
const n = fns.length + segs.length;
// the normal equations
const G = Array.from({ length: n }, () => new Float64Array(n)), h = new Float64Array(n);
for (const r of rows) {
  const v = Object.entries(r.calls).map(([k, c]) => [idx.get(k), c]).concat([[idx.get('@' + key(r)), 1]]);
  for (const [i, a] of v) { h[i] += a * r.cycles; for (const [j, b] of v) G[i][j] += a * b; }
}
// the least squares on the columns in set S, by Gaussian elimination with partial pivoting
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
const model = { seg: {}, call: {} };
segs.forEach(s => { const v = x[idx.get('@' + s)]; if (v > 0) model.seg[s] = Math.round(v * 10) / 10; });
fns.forEach(f => { const v = x[idx.get(f)]; if (v > 0) model.call[f] = Math.round(v * 10) / 10; });
// each whole pass (from the main loop's head, $8715, to the next) as the model has it
const modelled = r => (model.seg[key(r)] || 0) + Object.entries(r.calls).reduce((s, [k, v]) => s + (model.call[k] || 0) * v, 0);
const spread = e => {
  e.sort((a, b) => a - b);
  const q = f => (e[Math.floor(f * (e.length - 1))] * 100).toFixed(1) + '%';
  return 'error median ' + q(0.5) + ', 10th percentile ' + q(0.1) + ', 90th ' + q(0.9) +
    ', mean size ' + (e.reduce((s, v) => s + Math.abs(v), 0) / e.length * 100).toFixed(1) + '%';
};
// each interrupt (rows from 'irq'), and whether it ran on past the next frame's start as the game's
// did (the next interrupt lost) by the model: the frame's 70,908 T-states, less the few the
// interrupt may start after the frame's start
function interrupts(rs) {
  const e = [], FRAME = 70908, AT = 12;
  let wrong = 0, n = 0;
  for (const r of rs) {
    if (r.from !== 'irq') continue;
    const p = modelled(r);
    e.push((p - r.cycles) / r.cycles);
    n++;
    if ((r.cycles + AT > FRAME) !== (p + AT > FRAME)) wrong++;
  }
  return n ? n + ' interrupts, ' + spread(e) + '; ' + wrong + ' run past the next frame where the game\'s did not, or the other way' : 'no interrupts';
}
function passes(rs) {
  const e = [];
  let c = 0, p = 0;
  rs = rs.filter(r => r.from !== 'irq');
  for (const r of rs) {
    if (r.from === 0x8715 && c) { e.push((p - c) / c); c = p = 0; }
    c += r.cycles;
    p += (model.seg[key(r)] || 0) + Object.entries(r.calls).reduce((s, [k, v]) => s + (model.call[k] || 0) * v, 0);
  }
  e.sort((a, b) => a - b);
  const q = f => (e[Math.floor(f * (e.length - 1))] * 100).toFixed(1) + '%';
  return e.length + ' passes, error median ' + q(0.5) + ', 10th percentile ' + q(0.1) + ', 90th ' + q(0.9) +
    ', mean size ' + (e.reduce((s, v) => s + Math.abs(v), 0) / e.length * 100).toFixed(1) + '%';
}
console.log('fitted on ' + rows.length + ' rows: ' + passes(rows) + '; ' + interrupts(rows));
if (test) { const t = read(test); console.log('not fitted on: ' + passes(t) + '; ' + interrupts(t)); }
fs.writeFileSync(out, JSON.stringify(model) + '\n');
console.log('wrote ' + out + ': ' + Object.keys(model.call).length + ' routines, ' + Object.keys(model.seg).length + ' stretches; the interrupt\'s own ' +
  (model.seg['irq>irq'] || 0) + ' T-states');
