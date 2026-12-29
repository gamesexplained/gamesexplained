'use strict';
// The page's pacing, measured on the game: the test's players (test/lockstep.js, with its forced
// sessions) on the kit's C64, each instruction's cycles put down to the port's routine it belongs
// to. A routine's own cycles are those from its label to its RTS, the routines it calls left out: a
// JSR to a label of the port's begins one, a jump or a branch to another at the same depth of the
// stack moves on to that one, and the stack climbing above where one began ends it. The cycles the
// video chip takes are left out, and so are the turns of the loops that wait for the raster, since
// the page's clock adds both as they come. The handlers count their own (P.tick, src/g-irq.js and
// g-speech.js), so they have no row; irq_frame_top is costed here but for the 11 cycles
// P.interrupt counts.
// Writes cost.json: each routine's mean cycles a call (call), the main program's own between two
// checkpoints (seg), and the work the port counts (COUNTS), fitted by least squares: '#cell' and so
// on. A routine whose longest call is far over its mean is named.
//   node time-routines.js [out.json] [frames a session, default 5000]
const fs = require('fs');
const { run } = require('../test/lockstep.js');
const lib = require('../test/lib.js');
const { loadPort } = require('../test/port.js');
const F = loadPort(), P = F.makePort(new Uint8Array(65536), {});
const L = require('../../listing.json');
const at = new Map();
for (const i of L.index) if (typeof P[i.n] === 'function' && !at.has(i.a)) at.set(i.a, i.n);
const HANDLERS = new Set(Object.values(P.IRQS).filter(n => n !== 'irq_frame_top').concat('speech_irq'));
const slots = n => Array.from({ length: 9 }, (_, i) => n + 0x34 * i);
const COUNTS = { build_fighter_sprites: { cell: slots(0x3956) }, bitmap_unpack: { unpack_literal: [0x17EC], unpack_byte: [0x17F7], unpack_run: [0x1800], run_byte: [0x1815] },
  clear_backdrop_bitmap: { clear_page: [0x1F33] } };
// four backdrops are too few to fit these: their cycles read off the code
const READ = { bitmap_unpack: [95, 34, 16, 48, 11], clear_backdrop_bitmap: [23, 2570] };
// a branch inside bitmap_unpack, though the port has a function for it
at.delete(0x1800);
const countAt = new Map();
for (const [name, c] of Object.entries(COUNTS)) for (const [k, as] of Object.entries(c)) for (const a of as) countAt.set(a, [name, k]);
const POLL = new Set([0x1A96, 0x1A99, 0x1A9B, 0x1E38, 0x1E3B, 0x1E3D, 0x1E58, 0x1E5B, 0x1E5D, 0x1361, 0x1364, 0x1366,
  0x21CA, 0x21CD, 0x21CF, 0x21D1, 0x21D4, 0x21D6, 0x14E0, 0x14E3, 0x14E5, 0x14E7, 0x14EA, 0x14EC]);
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
    // the top-of-frame handler gone over to the speech, as P.interrupt has it before it starts
    if (a === 0x31F7 && top && top.name === 'irq_frame_top') { top.name = 'irq'; add(times, 'irq_frame_top', -1); }
    if (entry) {
      while (stack.length && stack[stack.length - 1].sp < sp) close(stack.pop());
      const f = { name: at.get(a) || 'irq', sp, c: entry, irq: true };
      stack.push(f); add(times, f.name, 1); entry = 0;
      return;
    }
    // F5 and the game's starts leave return addresses behind, so the stack page goes round
    if (stack.length > 60) stack = [];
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
const frames = +(process.argv[3] || 5000), t0 = Date.now();
for (const kind of ['idle', 'one', 'two', 'keys', 'ace', 'high', 'names', 'ties', 'levels', 'bull', 'loser']) {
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
  model.call[name] = r1(name === 'irq_frame_top' ? mean - 11 : mean);
  if (!COUNTS[name] && longest.get(name) - mean > 1000) console.log('NOTE: ' + name + ': mean ' + mean.toFixed(0) + ', longest ' + longest.get(name));
}
for (const [name, rows] of samples) {
  const keys = Object.keys(COUNTS[name]), x = READ[name] || fit(rows, keys);
  model.call[name] = r1(x[0]);
  keys.forEach((k, i) => { model.call['#' + k] = Math.round(x[i + 1] * 100) / 100; });
  console.log(name + ': ' + model.call[name] + ' cycles, ' + keys.map(k => model.call['#' + k] + ' a ' + k).join(', ') + ', over ' + rows.length + ' calls');
}
// the game enters its dispatcher again for each order, the port once for them all
model.call['#order'] = model.call.music_order_dispatch; delete model.call.music_order_dispatch;
for (const [k, c] of seg) if (k[0] !== '#') model.seg[k] = r1(c / seg.get('#' + k));
const top = [...own].sort((a, b) => b[1] - a[1]).slice(0, 25);
for (const [n, c] of top) console.log(n.padEnd(30) + times.get(n) + ' times, mean ' + (c / times.get(n)).toFixed(1) + ', longest ' + longest.get(n));
console.log(JSON.stringify(model.seg), ((Date.now() - t0) / 1000).toFixed(0) + ' s');
if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(model) + '\n');
