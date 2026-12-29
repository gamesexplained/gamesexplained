'use strict';
// The page's pacing, measured on the game: the test's players (test/lockstep.js, with its forced
// sessions) on the kit's NTSC C64, each instruction's cycles put down to the port's routine it
// belongs to. A routine's own cycles are those from its label (or the place in ALSO) to its RTS, the
// routines it calls left out: a JSR to a label of the port's begins one, a jump or a branch to
// another at the same depth of the stack moves on to that one, and the stack climbing above where
// one began ends it. The cycles the video chip takes are left out, and so are the turns of the busy
// waits, whose time the port gives. The port's generators have no row: their cycles go to the
// stretch between two checkpoints (seg). A routine whose work varies has its units counted (COUNTS:
// the addresses the game passes once a unit) and fitted by least squares: '#line' and so on.
//   node time-routines.js [out.json] [frames a session, default 5000]
const fs = require('fs');
const { run } = require('../test/lockstep.js');
const { loadPort } = require('../test/port.js');
const F = loadPort(), P = F.makePort(new Uint8Array(65536), {}), L = require('../../listing.json');
const at = new Map();
for (const i of L.index) if (typeof P[i.n] === 'function' && !at.has(i.a)) at.set(i.a, i.n);
// where the game runs into a routine that is one of its own in the port, or out of one
const ALSO = { 0x7917: 'strip_lines', 0x7C84: 'draw_shape', 0x7D80: 'wipe_monitor', 0x7DC2: 'monitor_off', 0x7DCE: 'monitor_edges', 0x8BBA: 'draw_map', 0x942B: 'draw_clock', 0x9439: 'draw_clock' };
for (const [a, n] of Object.entries(ALSO)) at.set(+a, n);
const COUNTS = {
  strip_lines: { line: [0x794C], shape_byte: [0x7984], spy_byte: [0x79BB], side_byte: [0x7971, 0x79E4] },
  restore_lines: { box_line: [0x7A6F], box_byte: [0x7AA8] }, bake_spy: { baked_byte: [0x7AF1] },
  draw_shape: { object_line: [0x7CE4, 0x7D2F], object_byte: [0x7D01, 0x7D45] },
  mirror_shape: { mirror_pair: [0x867F] }, unpack_rows: { packed: [0x8498], zero: [0x84C8] }, draw_text: { letter: [0xA1A7] },
  draw_trail: { trail: [0x8AD1] }, draw_map: { place: [0x8C26] }, wipe_monitor: { wiped: [0x7D9A, 0x7DA7] }, draw_line: { point: [0x7BF6] },
  build_embassy: { room: [0x7F43, 0x7FCF], furnish: [0x804E], hide: [0x812F] }, route_search: { step: [0xAA22], round: [0xAA17] },
  route_to_waypoints: { way: [0xAB15] }, cpu_look_around: { look: [0xA6B3] }, final_score: { second: [0x89BF] }, mark_block: { cell: [0x8319] },
  build_spy_sprite: { sprite: [0x92B7], turned: [0x932D] },
};
const WAIT = new Set();                            // the waits' loops: delay's, delay_long's and end_of_turn's, the pause's and the raster's
for (const [a, b] of [[0x8DAB, 0x8DB2], [0x8DC2, 0x8DCD], [0x7104, 0x7109], [0x6727, 0x673E], [0x8E4F, 0x8E5E], [0x8E97, 0x8EA0]]) for (let i = a; i <= b; i++) WAIT.add(i);
const starts = new Set(L.records.filter(r => r.t === 'code').map(r => r.a)), countAt = new Map();
for (const [name, c] of Object.entries(COUNTS)) for (const [k, as] of Object.entries(c)) for (let a of as) { while (!starts.has(a)) a--; countAt.set(a, [name, k]); }
for (const a of at.keys()) if (!starts.has(a)) throw new Error('no instruction at $' + a.toString(16));
const CP = new Set(F.CHECKPOINTS);
const own = new Map(), times = new Map(), longest = new Map(), seg = new Map(), samples = new Map();
const add = (m, k, v) => m.set(k, (m.get(k) || 0) + v);

function watch(m) {
  const stack = [];
  let last = m.cpu.cycles, stolen = 0, seen = 0, entry = 0, lastCp = 0x6600, segOwn = 0, prev = -1;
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
    if (!WAIT.has(prev)) { if (top) { top.c += dt; if (F.GEN.has(top.name) && !inIrq()) segOwn += dt; } else segOwn += dt; }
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
      const k = lastCp.toString(16) + '>' + a.toString(16);
      add(seg, k, segOwn); add(seg, '#' + k, 1);
      lastCp = a; segOwn = 0;
    }
  };
}
const frames = +(process.argv[3] || 5000), t0 = Date.now();
for (const [kind, seed] of [['idle', 1], ['one', 1], ['one', 5], ['one', 3], ['two', 4], ['two', 8], ['keys', 2], ['armed', 2], ['trapped', 3], ['escape', 1], ['late', 2], ['fight', 2], ['rich', 2], ['lost', 5], ['bombs', 1]]) {
  const out = run({ kind, seed, frames: kind === 'idle' ? 15000 : frames, watch });
  if (!out.res.ok) throw new Error(kind + ' is out of step');
}
// least squares, a unit the sessions never met (or met only beside another) left at nothing
function fit(rows, keys) {
  const n = keys.length + 1, G = Array.from({ length: n }, () => new Float64Array(n)), h = new Float64Array(n);
  for (const [c, cnt] of rows) { const v = [1].concat(keys.map(k => cnt[k] || 0)); for (let i = 0; i < n; i++) { h[i] += v[i] * c; for (let j = 0; j < n; j++) G[i][j] += v[i] * v[j]; } }
  const free = i => Math.abs(G[i][i]) > 1e-6 * rows.length;
  for (let c = 0; c < n; c++) for (let r = 0; r < n; r++) if (r !== c && free(c)) { const f = G[r][c] / G[c][c]; for (let k = 0; k < n; k++) G[r][k] -= f * G[c][k]; h[r] -= f * h[c]; }
  return Array.from(h, (v, i) => (free(i) ? v / G[i][i] : 0));
}
const model = { call: {}, seg: {} }, r1 = v => Math.round(v * 10) / 10;
for (const [name, c] of own) {
  if (F.GEN.has(name) || name === 'irq') continue;
  const mean = c / times.get(name);
  if (name === 'irq_handler') { console.log('irq_handler: ' + mean.toFixed(1) + ' cycles, which it counts itself (src/g-irq.js)'); continue; }
  model.call[name] = r1(mean);
  if (!COUNTS[name] && longest.get(name) - mean > 1000) console.log('NOTE: ' + name + ': mean ' + mean.toFixed(0) + ', longest ' + longest.get(name));
}
for (const [name, rows] of samples) {
  const keys = Object.keys(COUNTS[name]);
  let x = fit(rows, keys);
  // the same count at every call, or a single call: put it all down to the units
  if (keys.length === 1 && x[1] === 0) x = [0, rows.reduce((t, r) => t + r[0], 0) / rows.reduce((t, r) => t + (r[1][keys[0]] || 0), 0)];
  model.call[name] = r1(x[0]);
  keys.forEach((k, i) => { model.call['#' + k] = Math.round(x[i + 1] * 100) / 100; });
  const off = Math.max(...rows.map(([c, n]) => Math.abs(c - x[0] - keys.reduce((s, k, i) => s + (n[k] || 0) * x[i + 1], 0))));
  console.log(name + ': ' + model.call[name] + ' cycles, ' + keys.map(k => model.call['#' + k] + ' a ' + k).join(', ') + ', over ' + rows.length + ' calls, at most ' + off.toFixed(0) + ' out');
}
model.call['#idle'] = 7 * 1284 - 1;                // end_of_turn's wait: seven times 256 turns
for (const [k, c] of seg) if (k[0] !== '#') model.seg[k] = r1(c / seg.get('#' + k));
const top = [...own].sort((a, b) => b[1] - a[1]).slice(0, 25);
for (const [n, c] of top) console.log(n.padEnd(30) + times.get(n) + ' times, mean ' + (c / times.get(n)).toFixed(1) + ', longest ' + longest.get(n));
console.log(JSON.stringify(model.seg), ((Date.now() - t0) / 1000).toFixed(0) + ' s');
if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(model) + '\n');
