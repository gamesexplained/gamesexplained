'use strict';
// The page's pacing, measured on the game: the tests' players (test/lockstep.js, with its forced
// sessions) on the kit's C64, each instruction's cycles put down to the port's function for the
// routine that holds it. The cycles the video chip takes are left out, and so are the turns of the
// loops that wait (POLL), since the page's clock adds both as they come. The handlers and what counts
// its own cycles (P.TIMED, src/g-irq.js) have no row.
// Writes cost.json: each function's mean cycles a call, { call: { name: cycles } }. A call is the
// port's, as the lockstep counts them.
//   node time-routines.js [out.json] [frames a session, default 5000]
const fs = require('fs');
const { run } = require('../test/lockstep.js');
const { loadPort } = require('../test/port.js');
const F = loadPort(), P = F.makePort(new Uint8Array(65536), {});
const L = require('../../listing.json');
// where the port has a function for a part of one of the listing's routines, or one for several: the
// address from which the code is its, up to the next one here or the next routine the port has
const PARTS = {
  0x0AE6: null, 0x0AED: null, 0x0B07: null, 0x162C: 'play_frame', 0x1642: 'draw_pickup', 0x1662: 'play_frame', 0x17CA: 'find_shot_glyph', 0x17F4: 'move_player_shot', 0x181D: 'draw_shot', 0x1851: 'move_player_shots',
  0x185B: 'move_player_shot', 0x187F: 'move_enemy_shot', 0x18A3: 'draw_shot', 0x18D5: 'move_enemy_shots', 0x18DF: 'move_enemy_shot', 0x19D6: 'check_shots', 0x19FB: 'shots_hit_plane', 0x1A53: 'shots_hit_small',
  0x1ADF: 'shots_hit_bomber', 0x1B4E: 'shots_hit_medium', 0x1BEB: 'giant_cells', 0x1C9C: 'check_bullets_and_pickup', 0x1EBF: 'set_row_source', 0x1ED0: 'piece_ahead', 0x1EE4: 'set_row_source', 0x1F08: 'advance_map',
  0x1F69: 'draw_landscape_row', 0x20E8: 'read_controls', 0x219F: null, 0x2259: 'move_wingman', 0x22F6: 'place_wingman', 0x2327: 'move_wingmen', 0x232D: 'move_wingman', 0x23CA: 'place_wingman', 0x2511: 'draw_small', 0x2572: 'explode_small', 0x25C4: 'draw_small',
  0x263C: 'explode_big', 0x2693: 'show_big', 0x2744: 'draw_medium', 0x27BE: 'show_medium', 0x2881: 'draw_mediums', 0x2895: 'explode_giant', 0x2901: 'show_giant', 0x29D1: 'move_enemies', 0x29E1: 'move_enemy',
  0x2B7D: 'track_player', 0x2B91: 'enemy_fires', 0x2C45: 'move_enemies', 0x2C97: 'next_wave', 0x2CEF: 'load_enemy', 0x2D4C: 'next_wave', 0x80AE: 'wait_x', 0x80B1: 'stage_select', 0x80DE: 'wait_x', 0x849E: 'insert_score',
  0x84F9: 'enter_name_frame', 0x869C: 'move_credit_colours', 0x86F6: 'take_off_step', 0x87FD: 'take_off_frame', 0x8CCE: 'wait_x', 0x8CE6: 'show_stage_bonus', 0xE1C8: 'step_vibrato', 0xE2B2: 'voice_byte', 0xE6A0: 'drum_done',
  0xE6BB: 'step_drum', 0xE930: 'run_command', 0xE99B: 'use_voice', 0xEA1C: 'start_sfx',
};
const owner = new Array(65536).fill(null), own = new Map(), calls = new Map(), marks = new Map();
for (const i of L.index) if (typeof P[i.n] === 'function') marks.set(i.a, i.n);
for (const [a, n] of Object.entries(PARTS)) marks.set(+a, n);
let now = null;
const code = new Set(L.records.filter(r => r.t === 'code').map(r => r.a));
for (let a = 0; a < 65536; a++) { if (marks.has(a)) now = marks.get(a); if (code.has(a)) owner[a] = now; }
// the main loop's turns with nothing to do, the delay loop, a paused frame's, the name entry's
const POLL = new Set([0x1628, 0x162A, 0x1668, 0x166A, 0x1684]);
for (const [a, b] of [[0x0C6E, 0x0C7F], [0x0AB6, 0x0AC2], [0x218D, 0x2198], [0x8B64, 0x8B6D], [0x8B7C, 0x8B80]]) for (let x = a; x <= b; x++) POLL.add(x);
const add = (m, k, v) => m.set(k, (m.get(k) || 0) + v);

const frames = +(process.argv[3] || 5000), t0 = Date.now();
for (const kind of ['idle', 'play', 'pause', 'select', 'safe', 'sharp', 'giants', 'pickups', 'hot', 'deaths', 'scores']) {
  const out = run({ kind, seed: 5, frames: kind === 'pickups' ? 2 * frames : frames, prepare(m) {
    let stolen = 0;
    const dma = m.dmaCatchUp, st = m.cpu.step;
    m.dmaCatchUp = function () { const c = this.cpu.cycles; dma.call(this); stolen += this.cpu.cycles - c; };
    m.cpu.step = function () {
      const a = this.pc, c = this.cycles, s = stolen, r = st.apply(this, arguments);
      if (!POLL.has(a) && owner[a]) add(own, owner[a], this.cycles - c - (stolen - s));
      return r;
    };
  }, count: n => add(calls, n, 1) });
  if (!out.res.ok) throw new Error(kind + ' is out of step');
}
const model = { call: {} };
for (const [n, c] of [...own].sort((a, b) => b[1] - a[1])) {
  if (P.TIMED.has(n)) continue;
  if (!calls.get(n)) { console.log('NOTE: ' + n + ' ran ' + c + ' cycles in the game and was never called in the port'); continue; }
  model.call[n] = Math.round(c / calls.get(n) * 10) / 10;
}
for (const n of calls.keys()) if (!own.get(n) && !P.TIMED.has(n)) console.log('NOTE: ' + n + ' is called in the port and has no cycles');
for (const n of P.TIMED) if (own.get(n)) console.log('timed ' + n.padEnd(24) + ' ' + (own.get(n) / (calls.get(n) || 1)).toFixed(1));
console.log(Object.entries(model.call).slice(0, 40).map(([n, c]) => n + ' ' + c).join(', '));
console.log(((Date.now() - t0) / 1000).toFixed(0) + ' s');
if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(model) + '\n');
