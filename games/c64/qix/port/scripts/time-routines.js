'use strict';
// The page's pacing, measured on the game: the tests' players (test/lockstep.js, with its forced
// sessions) on the kit's C64, each instruction's cycles put down to the listing's routine that holds
// it, and that to the port's function for it. The cycles the video chip takes are left out, and so
// are the turns of the loops that wait for the raster, the interrupt or the stick, since the page's
// clock adds both as they come. The handlers that count their own cycles (P.TIMED, src/g-irq.js)
// have no row. Writes each function's mean cycles a call, { call: { name: cycles } }, a call being
// the port's, as the lockstep counts them; and the turns of $163F's wait at the end of a level, in
// raster lines (src/g-flow.js, LEVEL_WAIT).
//   node time-routines.js [out.json] [frames a session, default 5000]
const fs = require('fs');
const { run } = require('../test/lockstep.js');
const { loadPort } = require('../test/port.js');
const F = loadPort(), P = F.makePort(new Uint8Array(65536), {});
const L = require('../../listing.json');
// the port's functions that hold a part of a routine, or several, by the address each part starts at
const PARTS = {
  line_step: [0xA663], line_all_step: [0xAB05], fill_seek: [0xABD7, 0xAC0A], fill_column: [0xABF3, 0xAC24], fill_start: [0xAD42], finish_pixel: [0xB26F],
  merge_column: [0x8886, 0x88C4, 0xC625], rebuild_page: [0x901B], swap_player_state: [0x8FD5], switch_player: [0x8FF4],
  round_start: [0x8A24], fill_done: [0x8A60], qix_step: [0x8A73], burst_delay: [0xA865], burst_frame: [0xA871], burst_place: [0xA88C], burst_replay_frame: [0xA709], burst_replay: [0xA771],
  title_unpack: [0xC6BE], title_colours: [0xC6D2], menu_colour_copy: [0xC7A0],
  irq_play: [0x81D9], irq_music: [0x1688], shuffle_turn: [0x16D5], fill_edge_test_empty: [0xA92D], split_edge_test: [0xB13A], edge_step_test: [0xB45D], wait_frames: [0x1A74], sound_off: [0x87E3],
  music_frame: [0xE000], music_voice: [0xE114, 0xE35A, 0xE5A2], voice_read: [0xE276, 0xE4BC, 0xE704], music_command: [0xE854], unwind_pixel: [],
};
const marks = new Map();
for (const i of L.index) if (i.k === 'routine' && typeof P[i.n] === 'function') marks.set(i.a, i.n);
for (const [n, as] of Object.entries(PARTS)) for (const a of as) marks.set(a, n);
const POLL = new Uint8Array(65536);
for (const [a, b] of [[0x163F, 0x1653], [0x1657, 0x1665], [0x1A7F, 0x1A88], [0x1C66, 0x1C6F], [0x805E, 0x806B], [0x8095, 0x809B], [0x80B0, 0x80C0], [0x810D, 0x8113], [0x81DF, 0x81F2], [0x81FE, 0x8205], [0x87E7, 0x87F0], [0x8AA1, 0x8AA4], [0x9053, 0x9057], [0xC4A6, 0xC4AF], [0x19C8, 0x19CC]]) POLL.fill(1, a, b + 1);
const owner = new Array(65536).fill(null), own = new Map(), calls = new Map();
const code = new Set(L.records.filter(r => r.t === 'code').map(r => r.a));
for (let a = 0x1688; a < 0x16BD; a++) code.add(a);
for (let a = 0, now = null; a < 65536; a++) { if (marks.has(a)) now = marks.get(a); if (code.has(a)) owner[a] = now; }
const add = (m, k, v) => m.set(k, (m.get(k) || 0) + v);
const lost = new Map(), waits = [];

const frames = +(process.argv[3] || 5000), t0 = Date.now();
for (const kind of ['idle', 'cut', 'one', 'two', 'practice', 'still', 'levels', 'hints', 'far', 'sparx', 'split', 'chase', 'scores2', 'levels2']) {
  const out = run({ kind, seed: 5, frames: kind === 'idle' ? 2 * frames : frames, prepare(m) {
    let stolen = 0, began = 0;
    const dma = m.dmaCatchUp, st = m.cpu.step;
    m.dmaCatchUp = function () { const c = this.cpu.cycles; dma.call(this); stolen += this.cpu.cycles - c; };
    m.cpu.step = function () {
      const a = this.pc, c = this.cycles, s = stolen, r = st.apply(this, arguments);
      if (a === 0x163B) began = c;
      if (a === 0x1654) waits.push((c - began) / 63);
      if (!POLL[a]) { const n = owner[a]; if (n) add(own, n, this.cycles - c - (stolen - s)); else add(lost, a, 1); }
      return r;
    };
  }, count: n => add(calls, n, 1) });
  if (!out.res.ok) throw new Error(kind + ' is out of step');
}
const model = { call: {} };
for (const [n, c] of [...own].sort((a, b) => b[1] - a[1])) {
  if (P.TIMED.has(n) || n === 'main') continue;
  if (!calls.get(n)) { console.log('NOTE: ' + n + ' ran ' + c + ' cycles in the game and was never called in the port'); continue; }
  model.call[n] = Math.round(c / calls.get(n) * 10) / 10;
}
console.log('no cycles of their own: ' + [...calls.keys()].filter(n => !own.get(n) && !P.TIMED.has(n)).join(' '));
if (lost.size) console.log('NOTE: no function for the code at ' + [...lost.keys()].sort((a, b) => a - b).map(a => a.toString(16)).join(' '));
for (const n of P.TIMED) if (own.get(n)) console.log('timed ' + n.padEnd(24) + ' ' + (own.get(n) / (calls.get(n) || 1)).toFixed(1));
const total = [...own.values()].reduce((a, b) => a + b, 0);
console.log([...own].sort((a, b) => b[1] - a[1]).slice(0, 45).map(([n, c]) => n + ' ' + model.call[n] + ' (' + (100 * c / total).toFixed(1) + '%)').join(', '));
if (waits.length) console.log('the wait at the end of a level: ' + waits.map(w => w.toFixed(0)).join(' ') + ' lines');
console.log(((Date.now() - t0) / 1000).toFixed(0) + ' s');
if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(model) + '\n');
