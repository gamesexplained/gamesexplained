'use strict';
// The page's pacing, measured on the game: the test's players (test/lockstep.js, with its forced
// sessions) on the kit's C64, each instruction's cycles put down to the port's routine it belongs
// to. A routine's own cycles are those from its label to its RTS, the routines it calls left out: a
// JSR to a label of the port's begins one, a jump or a branch to another at the same depth of the
// stack moves on to that one, and the stack climbing above where one began ends it. The cycles the
// video chip takes are left out, and so are the turns of the loops that wait, since the page's clock
// adds both as they come. HANDLERS count their own (P.tick), so they have no row.
// Writes cost.json: each routine's mean cycles a call (call), the main program's own between two
// checkpoints (seg), and the work the port counts (COUNTS), fitted by least squares: '#column' and so
// on. A routine whose longest call is far over its mean is named.
//   node time-routines.js [out.json] [frames a session, default 4000]
const fs = require('fs');
const { run } = require('../test/lockstep.js');
const lib = require('../test/lib.js');
const { loadPort } = require('../test/port.js');
const F = loadPort(), P = F.makePort(new Uint8Array(65536), {});
const L = require('../../listing.json');
const at = new Map();
for (const i of L.index) if (typeof P[i.n] === 'function' && !at.has(i.a)) at.set(i.a, i.n);
// parts of the game's long routines that are routines of the port's
for (const [a, n] of [[0x22E6, 'fire'], [0x23E0, 'move_shots'], [0x15DC, 'scroll_down'], [0x1712, 'swap_screens'], [0x3908, 'animate_lid'], [0x3922, 'lid_open'], [0x3942, 'animate_objects'],
  [0x38C7, 'animate_explosion'], [0x3834, 'animate_monitor'], [0x06B0, 'start_effect'], [0xA614, 'read_title_stick']]) if (typeof P[n] !== 'function') throw new Error('no ' + n); else at.set(a, n);
// the interrupts and what follows the beam count their own cycles
const HANDLERS = new Set([...Object.values(P.IRQS), 'frame_update', 'multiplex_sprites', 'multiplex_next', 'end_multiplexing', 'draw_panel_bars', 'draw_title_bars']);
const COUNTS = { draw_window_a: { column: [0xA015] }, draw_window_b: { column: [0xA18F] } };
const READ = { draw_window_b: [4, 647] };             // always ten columns: as the other's
const countAt = new Map();
for (const [name, c] of Object.entries(COUNTS)) for (const [k, as] of Object.entries(c)) for (const a of as) countAt.set(a, [name, k]);
// the loops of the main program that wait, whose turns the page's clock makes itself
const POLL = new Set();
for (const [a, b] of [[0x319F, 0x31A3], [0x3353, 0x3357], [0x33AF, 0x33B3], [0x33BB, 0x33BF], [0x33DD, 0x33DF], [0xA411, 0xA417], [0xA441, 0xA44B], [0xA453, 0xA456], [0xAD53, 0xAD67], [0xB3D4, 0xB3DA],
  [0xB422, 0xB434], [0xB452, 0xB457], [0xB1E4, 0xB1ED], [0xB265, 0xB276], [0xB278, 0xB2A0], [0xB2AB, 0xB2AE], [0xB2B0, 0xB2B4], [0xB2BA, 0xB2BE], [0xB091, 0xB0AD]]) for (let x = a; x <= b; x++) POLL.add(x);
const CP = new Set(F.CHECKPOINTS);
const own = new Map(), times = new Map(), longest = new Map(), seg = new Map(), samples = new Map();
const add = (m, k, v) => m.set(k, (m.get(k) || 0) + v);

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
    if (counted && top) { let f = null; for (let i = stack.length - 1; i >= 0 && !f; i--) if (stack[i].name === counted[0]) f = stack[i]; if (f) { f.n = f.n || {}; f.n[counted[1]] = (f.n[counted[1]] || 0) + 1; } }
    if (CP.has(a) && !inIrq()) {
      if (lastCp !== null) { const k = lastCp.toString(16) + '>' + a.toString(16); add(seg, k, segOwn); add(seg, '#' + k, 1); }
      lastCp = a; segOwn = 0;
    }
  };
}
const frames = +(process.argv[3] || 4000), t0 = Date.now();
for (const kind of ['idle', 'keys', 'play', 'probe', 'still', 'cities', 'lifts', 'weapons', 'dealt', 'aim', 'carried', 'scores', 'deeper']) {
  const out = run({ kind, seed: 5, frames, watch });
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
  if (F.GEN.has(name) || HANDLERS.has(name) || name === 'irq') continue;
  const mean = c / times.get(name);
  model.call[name] = r1(mean);
  if (!COUNTS[name] && longest.get(name) - mean > 1000) console.log('NOTE: ' + name + ': mean ' + mean.toFixed(0) + ', longest ' + longest.get(name));
}
for (const [name, rows] of samples) {
  const keys = Object.keys(COUNTS[name]), x = READ[name] || fit(rows, keys);
  model.call[name] = r1(x[0]);
  keys.forEach((k, i) => { model.call['#' + k] = Math.round(x[i + 1] * 100) / 100; });
  console.log(name + ': ' + model.call[name] + ' cycles, ' + keys.map(k => model.call['#' + k] + ' a ' + k).join(', ') + ', over ' + rows.length + ' calls');
}
for (const [k, c] of seg) if (k[0] !== '#') model.seg[k] = r1(c / seg.get('#' + k));
// the screen before a city sets its last colours as the last bar ends, and the waits take up the rest
model.seg['b0b0>b0b0'] = 0;
// the title set up from the loader's hand-over, as after a game
model.seg['1000>a3f2'] = model.seg['31a5>a3f2'];
const top = [...own].sort((a, b) => b[1] - a[1]).slice(0, 25);
for (const [n, c] of top) console.log(n.padEnd(30) + times.get(n) + ' times, mean ' + (c / times.get(n)).toFixed(1) + ', longest ' + longest.get(n));
console.log(JSON.stringify(model.seg), ((Date.now() - t0) / 1000).toFixed(0) + ' s');
if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(model) + '\n');
