'use strict';
// The Play page's pacing (cost.json), from the rows time-stretches.js writes: each stretch between
// two checkpoints, less what the page pays as it comes (the T-states the port yields as { tstates }
// or hands it through P.spend, and its polling turns, a line each, which the page runs for
// itself), as the sum of the stretch's own T-states (seg, by the checkpoints it runs between, the
// main loop's own instructions), each routine's T-states a call (call) and each count's of the
// work inside the routines whose time follows it (P.N, port/src/core.js: '#row16' and the rest),
// fitted on every stretch at once by least squares with none below zero. The routines that wait
// for a key are charged nothing: the page runs their waiting turns. Prints how far each whole pass,
// as the model has it, is from the game's, and with --test the same for rows it was not fitted on.
// (The rows also hold each routine's own T-states as kit/cpu/profile.js measures them, self, which
// a page cannot charge as they stand: the code a routine runs after a call returns, under a label
// the port does not call, is counted to the routine it called.)
//   node fit-cost.js cost.json rows.jsonl... [--test rows.jsonl...]
const fs = require('fs');
const args = process.argv.slice(2);
const ti = args.indexOf('--test');
const tests = ti >= 0 ? args.splice(ti).slice(1) : [];
const out = args.shift();
if (!out || !args.length) { console.log('usage: node fit-cost.js cost.json rows.jsonl... [--test rows.jsonl...]'); process.exit(2); }
const read = f => fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));
const rows = args.flatMap(read);
const LINE = 224, PASS = 0x9D7B;
// the routines that wait for a key, whose time is their waiting turns, and the program itself
const WAITS = new Set(['start', 'main_loop', 'menu_screen', 'check_menu_keys', 'choose_keys', 'ask_yes_no', 'escaped']);

// least squares with none below zero (Lawson and Hanson's active set, on the normal equations)
function nnlsNormal(G, h) {
  const n = h.length;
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
  const x = new Float64Array(n), P = new Set();
  for (let it = 0; it < 3 * n; it++) {
    const w = h.map((v, i) => v - G[i].reduce((s, g, j) => s + g * x[j], 0)), tol = 1e-6 * Math.max(1, ...w.map(Math.abs));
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
  return Array.from(x);
}

const key = r => r.from.toString(16) + '>' + r.to.toString(16);
const paid = r => r.estimate + Object.values(r.spent || {}).reduce((s, v) => s + v, 0) + r.polls * LINE;
const feats = r => {
  const v = [['@' + key(r), 1]];
  for (const [k, c] of Object.entries(r.calls || {})) if (c && !WAITS.has(k)) v.push([k, c]);
  for (const [k, c] of Object.entries(r.N || {})) if (c) v.push(['#' + k, c]);
  return v;
};
// A stretch that polls holds a wait for a key, which the page runs for itself in time with the
// keys: it is left out of the fit, so that what its routines cost comes from the stretches where
// they run without one (a cost the fit put in the wait would be paid at the wrong moment, and the
// game would come out of the wait early). Its own T-states are what is left once they are paid.
const fitted = rows.filter(r => !r.polls);
const index = new Map();
for (const r of fitted) for (const [k] of feats(r)) if (!index.has(k)) index.set(k, index.size);
const n = index.size, G = Array.from({ length: n }, () => new Float64Array(n)), h = new Float64Array(n);
for (const r of fitted) {
  const v = feats(r).map(([k, c]) => [index.get(k), c]), y = r.tstates - paid(r);
  for (const [i, a] of v) { h[i] += a * y; for (const [j, b] of v) G[i][j] += a * b; }
}
const x = nnlsNormal(G, h);
const model = { seg: {}, call: {} };
for (const [k, i] of index) {
  // every stretch measured has a cost, 0 included: the page counts one it has none for as unmeasured
  const v = Math.max(0, Math.round(x[i] * 10) / 10);
  if (k[0] === '@') model.seg[k.slice(1)] = v; else if (v > 0) model.call[k] = v;
}
// what a row costs on the page, and the stretches that poll given what is left of theirs
const calls = r => Object.entries(r.calls || {}).reduce((s, [k, v]) => s + (model.call[k] || 0) * v, 0) +
  Object.entries(r.N || {}).reduce((s, [k, v]) => s + (model.call['#' + k] || 0) * v, 0);
const left = {};
for (const r of rows) if (r.polls && !(key(r) in model.seg)) { const l = left[key(r)] = left[key(r)] || [0, 0]; l[0] += r.tstates - paid(r) - calls(r); l[1]++; }
for (const [k, [t, n]] of Object.entries(left)) model.seg[k] = Math.max(0, Math.round(t / n * 10) / 10);
const cost = r => (model.seg[key(r)] || 0) + paid(r) + calls(r);
// each whole pass, from the main loop's head to the next, as the model has it against the game
function passes(rs) {
  const e = [];
  let c = 0, p = 0;
  for (const r of rs) {
    if (r.from === PASS && c) { e.push((p - c) / c); c = p = 0; }
    c += r.tstates; p += cost(r);
  }
  e.sort((a, b) => a - b);
  const q = f => (e[Math.floor(f * (e.length - 1))] * 100).toFixed(1) + '%';
  const mean = e.reduce((s, v) => s + v, 0) / e.length;
  return e.length + ' passes, error median ' + q(0.5) + ', 10th percentile ' + q(0.1) + ', 90th ' + q(0.9) + ', mean ' + (mean * 100).toFixed(2) + '%';
}
console.log('fitted on ' + rows.length + ' stretches: ' + passes(rows));
for (const f of tests) console.log('not fitted on, ' + f + ': ' + passes(read(f)));
fs.writeFileSync(out, JSON.stringify(model) + '\n');
console.log('wrote ' + out + ': ' + Object.keys(model.call).length + ' routines and counts, ' + Object.keys(model.seg).length + ' stretches');
