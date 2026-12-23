'use strict';
// The page's pacing, measured on the game: the tests' players (test/lockstep.js, with its forced
// sessions) on the kit's C64, each instruction's cycles put down to the listing's routine that holds
// it, and that to the port's function for it. The cycles the video chip takes are left out, and so
// are the turns of the main program's two loops that wait for the raster, since the page's clock adds
// both as they come. The routines that count their own cycles (P.TIMED, src/g-bands.js) have no row.
// Writes cost.json: each function's mean cycles a call, { call: { name: cycles } }. A call is the
// port's, as the lockstep counts them.
//   node time-routines.js [out.json] [frames a session, default 5000]
const fs = require('fs');
const { run } = require('../test/lockstep.js');
const { loadPort } = require('../test/port.js');
const F = loadPort(), P = F.makePort(new Uint8Array(65536), {});
const L = require('../../listing.json');
// the port's functions that hold several of the listing's routines, or a part of one, by the address
// each part starts at
const PARTS = {
  icon_blink: [0x0895, 0x08BC], ship_icon_test: [0x2BD7], paused_step: [0x9A80], turn_start: [0x3E37], boss_step: [0x99CA], enemy_ai_step: [0x9A15],
  hazard_rows_step: [0x952F], hazard_rows_spawn: [0x2096], hazard_frames_bottom: [0x949F, 0x9504], hazard_frames_top: [0x94D7, 0x9512], sfx_queue_play: [0x9DA3], sfx_voice: [0x042A], sfx_play_frame: [0x052C],
  music_begin: [0xBDF2], music_play: [0xBE1F, 0xBE33, 0xBF9D], music_note: [0xBE79, 0xBF74], music_instrument: [0xBF1E], music_vibrato: [0xBFCF], music_bend: [0xBFB1, 0xC075], music_out: [0xC204],
  enemy_fire_shot: [0x932D], enemy_fire_bomb: [0x938B], enemy_fire_launch: [0x9360], enemy_hit: [], weapon_hit: [0x2B67], banner_letter: [0x3B88], banner_draw_step: [0x3C5C], shape_mirror: [0x965F, 0x96EF],
  weapon_hit_mark: [],
};
const owner = new Array(65536).fill(null), own = new Map(), calls = new Map();
const marks = new Map();
for (const i of L.index) if (i.k === 'routine' && typeof P[i.n] === 'function') marks.set(i.a, i.n);
for (const [n, as] of Object.entries(PARTS)) for (const a of as) marks.set(a, n);
const copies = (name, from, size, n) => { for (let k = 0; k < n; k++) marks.set(from + k * size, name); };
copies('draw_enemy_shot', 0x25D5, 82, 6); copies('draw_enemy_bomb', 0x2841, 219, 2); copies('bullet_move', 0x2CCB, 122, 7); copies('move_enemy_shot', 0x3021, 85, 6); copies('move_enemy_bomb', 0x321F, 171, 2);
for (let k = 0; k < 7; k++) {
  const b = 0x82CC + k * 488;
  marks.set(b, 'enemy_move'); marks.set(b + 0x30, 'enemy_next_leg'); marks.set(b + 0xBC, 'enemy_move'); marks.set(b + 0x151, 'enemy_vanish'); marks.set(b + 0x16E, 'enemy_hit'); marks.set(b + 0x1BE, 'enemy_move');
}
marks.set(0x17C9, 'main'); marks.set(0x17E0, 'game_entry'); marks.set(0x099D, 'bullet_move'); marks.set(0x2B7C, 'weapon_hit'); marks.set(0x2B5C, 'enemies_hit_by_weapons'); marks.set(0x2CC4, 'weapon_hit'); marks.set(0x8000, null); marks.set(0x3FE3, 'play_frame_tail');
let now = null;
const code = new Set(L.records.filter(r => r.t === 'code').map(r => r.a));
for (let a = 0; a < 65536; a++) { if (marks.has(a)) now = marks.get(a); if (code.has(a)) owner[a] = now; }
const POLL = new Set([0x17C9, 0x17CC, 0x17CE, 0x17D3, 0x17D6, 0x17D8, 0x17DA]);
const add = (m, k, v) => m.set(k, (m.get(k) || 0) + v);
const lost = new Map();

const frames = +(process.argv[3] || 5000), t0 = Date.now();
for (const kind of ['idle', 'one', 'two', 'keys', 'music', 'armed', 'stages', 'late', 'odd', 'bullets', 'shop', 'names', 'turns']) {
  const out = run({ kind, seed: 5, frames, prepare(m) {
    let stolen = 0;
    const dma = m.dmaCatchUp, st = m.cpu.step;
    m.dmaCatchUp = function () { const c = this.cpu.cycles; dma.call(this); stolen += this.cpu.cycles - c; };
    m.cpu.step = function () {
      const a = this.pc, c = this.cycles, s = stolen, r = st.apply(this, arguments);
      if (!POLL.has(a)) { const n = owner[a]; if (n) add(own, n, this.cycles - c - (stolen - s)); else add(lost, a, 1); }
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
for (const n of calls.keys()) if (!own.get(n) && !P.TIMED.has(n)) console.log('NOTE: ' + n + ' is called in the port and has no cycles');
if (lost.size) console.log('NOTE: no function for the code at ' + [...lost.keys()].sort((a, b) => a - b).map(a => a.toString(16)).join(' '));
for (const n of P.TIMED) if (own.get(n)) console.log('timed ' + n.padEnd(24) + ' ' + (own.get(n) / (calls.get(n) || 1)).toFixed(1));
console.log(Object.entries(model.call).slice(0, 30).map(([n, c]) => n + ' ' + c).join(', '));
console.log(((Date.now() - t0) / 1000).toFixed(0) + ' s');
if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(model) + '\n');
