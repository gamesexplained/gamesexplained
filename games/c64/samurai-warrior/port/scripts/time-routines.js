'use strict';
// The page's pacing, measured on the game: the kit's C64 (with the video chip's stolen cycles and
// the CIA timers) from the cold start, through the title and the demo, a game played by the test
// player (test/lib.js, bot) to its end, the high-score table and the title again, then every
// area 0-17 started from the title and played with Usagi kept alive (as scripts/gen-states.js
// keeps him), with the pause pressed now and then; each instruction's cycles put down to the
// routine of the port it belongs to. The port has a routine for each label the game enters, so a
// routine's own cycles are those from its label to its RTS (or RTI), the routines it calls left
// out: a JSR to a label begins one, a jump or a branch to another label at the same depth of the
// stack moves on to that one (a tail call: the interrupts' self-modified JMPs), one back to the
// routine's own label is a turn of the call under way, and the stack climbing above where one
// began ends it. An interrupt begins its handler's routine, its seven cycles of entry with it, and
// the routines it interrupted stand still until its RTI; one interrupt may come inside another
// (the raster handlers let the timers' in, and CIA 2's NMIs come whenever they fall). The cycles
// the video chip takes from the processor are left out: the page's clock adds them as the beam
// passes (page/runtime.js).
// Writes cost.json: each routine's mean cycles a time it is entered (call), and the main program's
// own between two checkpoints (seg); the sound driver's are counted on its 6502 core as it runs on
// the page, so its instructions cost nothing here. A routine whose cost follows the work it is
// given, as the port counts it (P.N, or P.NI in an interrupt), is fitted by least squares as its
// own cycles and each count's ('#tile_char'), the game's counted where each unit of the work
// begins (COUNTS, [address, units]). A routine costed by its mean whose longest call is more than
// 1,000 cycles over it is named: on the page that call runs short, and its work wants counting.
// The turns of the main program's polling loops (POLL) are left out of the stretches: on the page
// a turn moves the clock to the next line and pays the routines it called.
//   node time-routines.js [out.json] [frames per area, default 1500]
const fs = require('fs'), path = require('path');
const lib = require('../test/lib.js');
const standin = require('../test/standin.js');
const { loadPort } = require('../test/port.js');
const { KEY } = lib;

const SW = loadPort();
const P = SW.makePort(new Uint8Array(65536), {});
const GENERATOR = Object.getPrototypeOf(function* () {}).constructor;
const names = standin.labels(), at = new Map();
for (const [name, a] of names) if (typeof P[name] === 'function') at.set(a, name);
at.set(0x4CD4, 'cmd_branch');
const main = P.GEN;
// the work counted, at the instructions each unit of it begins with (an address and the units it
// stands for)
const COUNTS = {
  fig_spawn: { slot_test: [[0x543B, 1]] },
  object_draw: { object_part: [[0x5742, 1]] },
  tile_column: { tile_char: [[0x57CF, 1], [0x57E9, 3]] },
  multiply: { multiply_step: [[0x58D2, 1]] },
  layers_draw: { layer_restart: [[0x59DE, 1], [0x59F4, 1], [0x5A0A, 1], [0x5A20, 1], [0x5A36, 1], [0x5A4C, 1], [0x5A62, 1]] },
  colours_scroll: { colour_row: [[0x5BB5, 1], [0x5BFA, 1], [0x5C3A, 1], [0x5C7A, 1], [0x5CBE, 1]] },
  pages_swap: { page_swap: [[0x6730, 1]] },
  text_print: { text_char: [[0x3B20, 1]] },
  message_colours_restore: { colour_byte: [[0x5CFE, 1]] },
  word_next: { word_turn: [[0x6133, 1], [0x614A, 1]] },
  timers_start_irq: { timers_start_wait: [[0x43F3, 1]] },
  // a piece is always 63 bytes, so of its bytes only the copied are counted: a repeated byte's
  // cycles are in the call's own
  piece_unpack: { piece_unpack_plain: [[0x471A, 1]], piece_unpack_runs: [[0x4748, 1]], piece_unpack_copy: [[0x4757, 1]] },
  piece_unpack_flip: { piece_unpack_flip_runs: [[0x47AE, 1]], piece_unpack_flip_copy: [[0x47C6, 1]] },
};
const countAt = new Map();
for (const [name, c] of Object.entries(COUNTS)) for (const [k, as] of Object.entries(c)) for (const [a, u] of as) countAt.set(a, [name, k, u]);
const samples = new Map();
const CP = new Set(P.CHECKPOINTS);
// the main program's polling loops: main_loop's wait for the frame count, game_pause's wait for
// F7, title_irq_install's and frames3_wait's for the title's counters, keys_released_wait,
// hiscore_enter's wait for fire or a key, name_enter's wait for the keys to be let go (its wait for a
// key counts its turns, each a checkpoint) and cmd_face's wait for line $B3
const POLL = new Set([0x3869, 0x386B, 0x3930, 0x3933, 0x3935, 0x397A, 0x397C, 0x3C18, 0x3C1B, 0x3C1D, 0x3C1F,
  0x3C21, 0x3C28, 0x3C2A, 0x3DD2, 0x3DD5, 0x3DD7, 0x3DDA, 0x3DDC, 0x3DDF, 0x3DE1, 0x3DE3, 0x3DE5, 0x3DE7, 0x3DE9,
  0x3DEB, 0x3DED, 0x3E99, 0x3E9C, 0x3E9F, 0x3EA1, 0x4E18, 0x4E1B, 0x4E1D]);

const FRAMES = +(process.argv[3] || 1500);
const m = lib.boot();
const own = new Map(), times = new Map(), seg = new Map();
const add = (map, k, v) => map.set(k, (map.get(k) || 0) + v);
const per = new Map();        // each routine's own cycles a time, for the spread
// the frames of routines under way, innermost last: { name, sp, c, irq }
const stack = [];
let last = m.cpu.cycles, stolen = 0, seen = 0, entry = 0, top = null, lastCp = null, segOwn = 0, prev = -1, polled = -1;
// the sound driver's code, whose cycles the page counts on its core
const DRIVEN = new Uint8Array(65536);
DRIVEN.fill(1, 0xE000, 0xF000);
const catchUp = m.dmaCatchUp;
m.dmaCatchUp = function () { const c = this.cpu.cycles; catchUp.call(this); stolen += this.cpu.cycles - c; };
const take = m.take;
m.take = function (v) { const c = this.cpu.cycles; const r = take.call(this, v); entry += this.cpu.cycles - c; return r; };
const longest = new Map();
function close(f) {
  add(own, f.name, f.c);
  if (!(longest.get(f.name) >= f.c)) longest.set(f.name, f.c);
  if (COUNTS[f.name]) { if (!samples.has(f.name)) samples.set(f.name, []); if (samples.get(f.name).length < 200000) samples.get(f.name).push([f.c, f.n || {}]); }
  if (!per.has(f.name)) per.set(f.name, []);
  if (per.get(f.name).length < 4000) per.get(f.name).push(f.c);
}
function inIrq() { for (let i = stack.length - 1; i >= 0; i--) if (stack[i].irq) return true; return false; }
const executed = new Proxy({}, { set(t, k) {
  const a = +k, cpu = m.cpu, sp = cpu.sp;
  const dt = prev >= 0 && DRIVEN[prev] ? 0 : cpu.cycles - last - (stolen - seen) - entry;
  last = cpu.cycles; seen = stolen; prev = a;
  if (top) { top.c += dt; if (main.has(top.name) && !inIrq() && !POLL.has(polled)) segOwn += dt; }
  polled = a;
  if (entry) {
    // an interrupt: the handler's routine begins, its entry with it, above whatever it interrupted
    const f = { name: at.get(a) || 'irq', sp, c: entry, irq: true };
    stack.push(f); top = f; add(times, f.name, 1);
    entry = 0;
    return true;
  }
  // the routines the stack has climbed out of (an RTI climbs out of its handler)
  while (stack.length && stack[stack.length - 1].sp < sp) close(stack.pop());
  top = stack[stack.length - 1] || null;
  if (DRIVEN[a]) return true;
  const name = at.get(a);
  if (name !== undefined && !(top && top.sp === sp && top.name === name)) {
    const irq = top && top.sp === sp ? top.irq : inIrq();
    if (top && top.sp === sp) close(stack.pop());
    const f = { name, sp, c: 0, irq };
    stack.push(f); top = f; add(times, name, 1);
  }
  const counted = countAt.get(a);
  if (counted && top && top.name === counted[0]) { top.n = top.n || {}; top.n[counted[1]] = (top.n[counted[1]] || 0) + counted[2]; }
  if (CP.has(a) && !inIrq()) {
    if (lastCp !== null) add(seg, lastCp.toString(16) + '>' + a.toString(16), segOwn), add(seg, '#' + lastCp.toString(16) + '>' + a.toString(16), 1);
    lastCp = a; segOwn = 0;
  }
  return true;
} });
const run = m.cpu.run;
m.cpu.run = function (o) { return run.call(this, Object.assign({}, o, { executed })); };
const t0 = Date.now();
const tap = (k, n = 4) => { m.press(k); m.runFrames(n); m.release(k); m.runFrames(6); };
const fire = () => { m.joy = 0x1F & ~16; m.runFrames(4); m.joy = 0x1F; m.runFrames(4); };
// the title and the demo
m.runFrames(2500);
// a game as the test player plays it, Usagi's health held at 1 so that it ends, with karma enough
// for the table (300) as it does, the name left to time out, the table shown and the title again
{
  const play = lib.bot(11);
  let over = 0;
  m.hooks[0x38A8] = () => { if (!over++) { m.ram[0xCA] = 0x03; m.ram[0xC9] = 0; m.ram[0xCB] = 0; } return false; };
  // F1 ends the demo; at the title it switches practice ($DE, the start-up's) to a game
  tap(KEY.F1); m.runFrames(30); tap(KEY.F1); m.runFrames(20); fire();
  for (let f = 0; f < 12000 && !over; f++) { if (m.ram[0x2714] > 1) m.ram[0x2714] = 1; play(m); m.runFrames(1); }
  m.joy = 0x1F; m.runFrames(1500);
  delete m.hooks[0x38A8];
  if (!over) throw new Error('the game never ended');
}
// every area, Usagi kept alive, F7 pressed twice a run (the pause, then on)
let area = -1;
m.hooks[0x3858] = () => { if (area >= 0) { m.ram[0xAC] = area; area = -1; } return false; };
for (let a = 0; a < 18; a++) {
  const play = lib.bot(31 * a + 5);
  tap(KEY.F1, 4); m.runFrames(20);
  area = a; fire();
  for (let f = 0; f < FRAMES; f++) {
    if (m.ram[0x2714] < 5 && m.ram[0x2714] > 0) m.ram[0x2714] = 5;
    if (f === 700) { tap(KEY.F7); m.runFrames(30); tap(KEY.F7); }
    play(m); m.runFrames(1);
  }
  process.stderr.write('area ' + a + ' done, ' + ((Date.now() - t0) / 1000).toFixed(0) + ' s\n');
}
while (stack.length) close(stack.pop());

const model = { call: {}, seg: {} };
const rows = [];
for (const [name, c] of own) {
  const n = times.get(name) || 1, f = P[name];
  const gen = f instanceof GENERATOR;
  const v = per.get(name) || [];
  const mean = c / n, sd = Math.sqrt(v.reduce((s, x) => s + (x - mean) ** 2, 0) / Math.max(1, v.length));
  rows.push({ name, n, mean, sd, total: c, gen });
  if (!gen && mean > 0 && typeof f === 'function') model.call[name] = Math.round(mean * 10) / 10;
}
// the routines that follow their work: own cycles and each count's, by least squares
function fit(rows, keys) {
  const n = keys.length + 1, G = Array.from({ length: n }, () => new Float64Array(n)), h = new Float64Array(n);
  for (const [c, cnt] of rows) {
    const v = [1].concat(keys.map(k => cnt[k] || 0));
    for (let i = 0; i < n; i++) { h[i] += v[i] * c; for (let j = 0; j < n; j++) G[i][j] += v[i] * v[j]; }
  }
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(G[r][c]) > Math.abs(G[p][c])) p = r;
    [G[c], G[p]] = [G[p], G[c]]; [h[c], h[p]] = [h[p], h[c]];
    for (let r = 0; r < n; r++) if (r !== c && G[c][c]) { const f = G[r][c] / G[c][c]; for (let k = c; k < n; k++) G[r][k] -= f * G[c][k]; h[r] -= f * h[c]; }
  }
  return Array.from(h, (v, i) => (G[i][i] ? v / G[i][i] : 0));
}
for (const [name, rs] of samples) {
  const keys = Object.keys(COUNTS[name]), x = fit(rs, keys);
  model.call[name] = Math.round(Math.max(0, x[0]) * 10) / 10;
  keys.forEach((k, i) => { model.call['#' + k] = Math.round(Math.max(0, x[i + 1]) * 100) / 100; });
  const err = rs.map(([c, cnt]) => Math.abs(model.call[name] + keys.reduce((s, k) => s + model.call['#' + k] * (cnt[k] || 0), 0) - c) / c);
  err.sort((a, b) => a - b);
  console.log(name + ': ' + model.call[name] + ' cycles and ' + keys.map(k => model.call['#' + k] + ' a ' + k).join(', ') + '; over ' + rs.length +
    ' calls the error is at most ' + (err[err.length - 1] * 100).toFixed(2) + '%, ' + (err[Math.floor(err.length / 2)] * 100).toFixed(2) + '% in the middle');
}
for (const r of rows) {
  if (r.gen || COUNTS[r.name] || longest.get(r.name) - r.mean <= 1000) continue;
  console.log('NOTE: ' + r.name + ' is costed by its mean, ' + r.mean.toFixed(1) + ' cycles, and its longest call took ' + longest.get(r.name) + ': count its work (COUNTS)');
}
model.call['#sound'] = 1;
for (const [k, c] of seg) if (k[0] !== '#') { const v = c / seg.get('#' + k); if (v > 0) model.seg[k] = Math.round(v * 10) / 10; }
rows.sort((a, b) => b.total - a.total);
console.log('in ' + ((Date.now() - t0) / 1000).toFixed(0) + ' s; the video chip took ' + stolen + ' cycles');
for (const r of rows.slice(0, 70)) console.log(r.name.padEnd(28) + String(r.n).padStart(9) + ' times' + r.mean.toFixed(1).padStart(10) + ' mean' + r.sd.toFixed(1).padStart(10) + ' sd' + (r.total / 1e6).toFixed(2).padStart(9) + 'M' + (r.gen ? '  (waits)' : ''));
if (process.argv[2]) { fs.writeFileSync(process.argv[2], JSON.stringify(model) + '\n'); console.log('wrote ' + process.argv[2] + ': ' + Object.keys(model.call).length + ' routines'); }
