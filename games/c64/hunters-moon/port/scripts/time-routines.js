'use strict';
// The page's pacing, measured on the game: the test's players (test/lockstep.js, with its forced
// sessions) on the kit's C64, each instruction's cycles put down to the port's routine it belongs to.
// A routine's own cycles are those from its label to its RTS, the routines it calls left out: a JSR to a
// label of the port's begins one, a jump or a branch to another at the same depth of the stack moves on
// to that one, and the stack climbing above where one began ends it. The cycles the video chip takes are
// left out, and so are the turns of the loops that wait for the beam: the page's clock adds both as they
// come. What the port counts as it goes (P.tick) is taken off its routine's, so that a call and its ticks
// come to what the game's took.
// Writes cost.json: each routine's cycles a call (call), the main program's own between two checkpoints
// (seg), and for the routines whose work varies a cost for each piece the port counts (COUNTS), fitted
// by least squares: '#worker' and so on. A routine whose longest call is far over its mean is named.
//   node time-routines.js [out.json] [frames a session, default 4000]
const fs = require('fs');
const { run } = require('../test/lockstep.js');
const { loadPort } = require('../test/port.js');
const F = loadPort(), P = F.makePort(new Uint8Array(65536), {});
const L = require('../../listing.json');
const at = new Map();
for (const i of L.index) if (typeof P[i.n] === 'function' && !at.has(i.a)) at.set(i.a, i.n);
const COUNTS = {
  cells_erase: { erase: [0x3547] }, cells_place: { place: [0x35BB], placed: [0x35BE] },
  workers: { workers_on: [0x2C48], worker: [0x2C69], lay: [0x2CB7] }, workers_home: { home: [0x2DE9] },
  gates_emit: { gates_on: [0x305F] }, flyers_move: { flyers_on: [0x3141], flyer: [0x314E] },
  shot_hit: { hit: [0x29CD], hit_row: [0x29E7] }, bricks_crumble: { crumble_on: [0x3EDC] }, render: { render_on: [0x95B3, 0x9750] },
  starcells: { starcells_on: [0x32C2], starcell: [0x3315] }, message: { line: [0x80E9, 0x811F, 0x815E, 0x8194, 0x81E2] },
};
const READ = {};
const countAt = new Map();
for (const [name, c] of Object.entries(COUNTS)) for (const [k, as] of Object.entries(c)) for (const a of as) countAt.set(a, [name, k]);
const PER = { line: 11 };                          // an address passed so many times a piece
// the handlers that count every cycle themselves, since their writes race the beam
const EXACT = new Set(['irq_play', 'title_irq', 'sprites_top', 'sprites_bottom', 'sprites_panel_xc', 'sprites_y', 'sprites_ship', 'sprites_blast',
  'end_irq', 'end_mux', 'end_mux_next', 'end_mux_done']);
const POLL = new Set([0x377E, 0x3781, 0x3783, 0x4323, 0x4326, 0x4328]);   // the waits for the beam
const CP = new Set([...F.CHECKPOINTS, ...F.WAITS]);
const own = new Map(), times = new Map(), longest = new Map(), seg = new Map(), samples = new Map(), ticks = new Map();
const add = (m, k, v) => m.set(k, (m.get(k) || 0) + v);
// the cycles the port counts, put down to the label's routine it counts them in
const labels = new Set(at.values());
function ticked(Q) {
  const stack = [];
  for (const k of labels) if (!F.GEN.has(k)) { const f = Q[k]; Q[k] = function (...a) { stack.push(k); try { return f.apply(this, a); } finally { stack.pop(); } }; }
  Q.io.tick = n => { if (stack.length) add(ticks, stack[stack.length - 1], n); };
}

function watch(m) {
  let stack = [], last = m.cpu.cycles, stolen = 0, seen = 0, entry = 0, lastCp = null, segOwn = 0, prev = -1;
  const inIrq = () => stack.some(f => f.irq);
  const close = f => {
    add(own, f.name, f.c);
    if (!(longest.get(f.name) >= f.c)) longest.set(f.name, f.c);
    if (COUNTS[f.name]) { if (!samples.has(f.name)) samples.set(f.name, []); samples.get(f.name).push([f.c, f.n || {}]); }
  };
  const dma = m.dmaCatchUp;
  m.dmaCatchUp = function () { const c = this.cpu.cycles; dma.call(this); stolen += this.cpu.cycles - c; };
  const take = m.take;
  m.take = function (v) { const c = this.cpu.cycles; take.call(this, v); entry += this.cpu.cycles - c; };
  return a => {
    const cpu = m.cpu, sp = cpu.sp;
    let top = stack[stack.length - 1] || null;
    const dt = cpu.cycles - last - (stolen - seen) - entry;
    last = cpu.cycles; seen = stolen;
    if (!POLL.has(prev)) { if (top) { top.c += dt; if (F.GEN.has(top.name) && !inIrq()) segOwn += dt; } else segOwn += dt; }
    prev = a;
    if (entry) {
      while (stack.length && stack[stack.length - 1].sp < sp) close(stack.pop());
      const f = { name: at.get(a) || 'irq', sp, c: entry, irq: true };
      stack.push(f); add(times, f.name, 1); entry = 0;
      return;
    }
    while (stack.length && stack[stack.length - 1].sp < sp) close(stack.pop());
    top = stack[stack.length - 1] || null;
    const name = at.get(a);
    if (name !== undefined && !(top && top.sp === sp && top.name === name)) {
      const irq = top ? top.irq : false;
      if (top && top.sp === sp) close(stack.pop());
      stack.push({ name, sp, c: 0, irq }); add(times, name, 1); top = stack[stack.length - 1];
    }
    const counted = countAt.get(a);
    if (counted && top) { let f = null; for (let i = stack.length - 1; i >= 0 && !f; i--) if (stack[i].name === counted[0]) f = stack[i]; if (f) { f.n = f.n || {}; f.n[counted[1]] = (f.n[counted[1]] || 0) + 1 / (PER[counted[1]] || 1); } }
    if (CP.has(a) && !inIrq()) {
      if (lastCp !== null) { const k = lastCp.toString(16) + '>' + a.toString(16); add(seg, k, segOwn); add(seg, '#' + k, 1); }
      lastCp = a; segOwn = 0;
    }
  };
}
const frames = +(process.argv[3] || 4000), t0 = Date.now();
for (const kind of ['idle', 'one', 'two', 'setup', 'scores', 'levels', 'any', 'bonus', 'cells', 'roam', 'engines', 'hits', 'ending']) {
  const out = run({ kind, seed: 5, frames, watch, setup: ticked });
  if (!out.res.ok) throw new Error(kind + ' is out of step');
}
function fit(rows, keys) {
  const n = keys.length + 1, G = Array.from({ length: n }, () => new Float64Array(n)), h = new Float64Array(n);
  for (const [c, cnt] of rows) { const v = [1].concat(keys.map(k => cnt[k] || 0)); for (let i = 0; i < n; i++) { h[i] += v[i] * c; for (let j = 0; j < n; j++) G[i][j] += v[i] * v[j]; } }
  for (let c = 0; c < n; c++) for (let r = 0; r < n; r++) if (r !== c && G[c][c]) { const f = G[r][c] / G[c][c]; for (let k = 0; k < n; k++) G[r][k] -= f * G[c][k]; h[r] -= f * h[c]; }
  return Array.from(h, (v, i) => (G[i][i] ? v / G[i][i] : 0));
}
const model = { call: {}, seg: {} }, r1 = v => Math.round(v * 10) / 10;
for (const [name, c] of own) {
  if (F.GEN.has(name) || name === 'irq') continue;
  if (EXACT.has(name)) { console.log('EXACT ' + name + ': the game ' + (c / times.get(name)).toFixed(1) + ' cycles, the port ' + ((ticks.get(name) || 0) / times.get(name)).toFixed(1)); continue; }
  const mean = Math.max(0, (c - (ticks.get(name) || 0)) / times.get(name));
  model.call[name] = r1(mean);
  if (!COUNTS[name] && longest.get(name) - c / times.get(name) > 1500) console.log('NOTE: ' + name + ': mean ' + mean.toFixed(0) + ', longest ' + longest.get(name));
}
for (const [name, rows] of samples) {
  const keys = Object.keys(COUNTS[name]), x = READ[name] || fit(rows, keys);
  if (name === 'render') x[1] -= (ticks.get(name) || 0) / rows.reduce((n, [, c]) => n + (c.render_on > 0 ? 1 : 0), 0);
  model.call[name] = Math.max(0, r1(x[0]));
  keys.forEach((k, i) => { model.call['#' + k] = Math.round(x[i + 1] * 100) / 100; });
  console.log(name + ': ' + model.call[name] + ' cycles, ' + keys.map(k => model.call['#' + k] + ' a ' + k).join(', ') + ', over ' + rows.length + ' calls');
}
for (const [k, c] of seg) if (k[0] !== '#') model.seg[k] = r1(c / seg.get('#' + k));
const top = [...own].sort((a, b) => b[1] - a[1]).slice(0, 25);
for (const [n, c] of top) console.log(n.padEnd(30) + times.get(n) + ' times, mean ' + (c / times.get(n)).toFixed(1) + ', longest ' + longest.get(n));
console.log(JSON.stringify(model.seg), ((Date.now() - t0) / 1000).toFixed(0) + ' s');
if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(model) + '\n');
