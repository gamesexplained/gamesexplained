#!/usr/bin/env node
// Hold the Discoveries tab's held flying neck chop (discoveries.html's bb-hold block) to the game's
// own code, run over side 1's listing:
// - BEATS and NEXT, for each of the eight levels and 32 values of ai_counter ($CD): one bout from the
//   walk-on, with back and fire held, through the routines the main loop calls that decide a bout
//   (LOOP), as the game starts it: player 1 from the edge of the arena in the first bout and from his
//   mark (walk_back_x) in the later ones, where walk_off leaves him.
// - The whole game, main loop and interrupts, as the page runs it (bbHoldMachine), from one place that
//   takes four heads and one that loses the first bout: each bout must end as BEATS says and begin
//   where NEXT says.
// It exits 1 on any difference.
//   node games/c64/barbarian/test_hold.js
const path = require('path'), ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const { CPU } = require(path.join(ROOT, 'kit/cpu/cpu6502.js'));
const { Machine } = require(path.join(ROOT, 'kit/c64/machine.js'));
const g = game(__dirname);
const { BB_HOLD, bbHoldMachine } = g.run('discoveries.html', 'bb-hold', 'BB_HOLD', 'bbHoldMachine');
const ram = g.listing('parts/practice/listing.json').ram;
const HELD = 4 | 16;                                           // back (left, for a fighter facing right) and fire
// read_players, computer_moves, animate_fighters, read_poses, decapitate, get_distance, check_hits,
// end_roll_past, walk_on: the main loop's order
const LOOP = [0x84B4, 0x8598, 0x87F1, 0x8627, 0x8F97, 0x87DE, 0x8644, 0x8F6A, 0x8358];
let bad = 0;
const fail = (...w) => { bad++; console.log('DIFFERS', ...w); };

function bout(level, place) {
  const m = ram.slice();
  const io = { read(a) { if (a === 0xDC00) return 0xFF & ~HELD; if (a >= 0xDE00 && a < 0xE000) fail('level', level, 'place', place, 'reads the open bus'); return 0xFF; }, write() {} };
  const cpu = new CPU(m, { port: { dir: 0x2F, data: 0x25 }, io });
  cpu.call(0x8120, {});                                        // reset_fighters
  for (const a of [0xAF, 0xB0, 0xB1, 0xB2, 0xB3, 0xB5, 0xBA, 0xBB, 0xBD]) m[a] = 0;
  m[0xB8] = 0x80; m[0xDD] = m[0xDE] = 0x80;                    // the tune on, so walk_on waits for no fade
  m[0xBE] = level; m[0xCD] = place;
  if (level) m[0x71] = m[0x7F44];
  for (let p = 0; p < 1500; p++) {
    for (const a of LOOP) cpu.call(a, {});
    if (m[0xAF] & 0x80) return { win: !!(m[0xAF] & 1), next: m[0xCD] & 31 };
  }
  fail('level', level, 'place', place, 'no death in 1,500 passes');
  return {};
}
for (let l = 0; l < 8; l++) for (let c = 0; c < 32; c++) {
  const r = bout(l, c);
  if (r.win !== (BB_HOLD.BEATS[l][c] === '1')) fail('BEATS level', l, 'place', c, 'game', r.win);
  if (l < 4 && (r.win ? r.next : -1) !== BB_HOLD.NEXT[l][c]) fail('NEXT level', l, 'place', c, 'game', r.next);
}

// the paths the copy describes
let at = [...Array(32).keys()];
const met = [];
for (let l = 0; l < 4; l++) { at = [...new Set(at.map((c) => BB_HOLD.NEXT[l][c]).filter((c) => c >= 0))]; met.push(at.length); }
const four = [...Array(32).keys()].filter((c) => { for (let l = 0; l < 4; l++) { c = BB_HOLD.NEXT[l][c]; if (c < 0) return false; } return true; });
if (four.length !== 27 || met.join() !== '6,3,3,1' || at[0] !== 27 || BB_HOLD.BEATS[4][27] !== '0') fail('paths', four.length, met, at);

// the whole game, as the page runs it
let bouts = 0;
for (const place of [6, 2]) {
  const m = bbHoldMachine(Machine, ram, place), r = m.ram;
  let l = 0, c = place, over = false, seen = false;
  for (let p = 0; p < 1500 && !over; p++) {
    m.runPasses(1);
    if (!seen && r[0xB4] & 0x80 && !(r[0xAF] & 0x80) && (r[0xBE] !== l || (r[0xCD] & 31) !== c)) fail('machine from', place, 'at level', r[0xBE], 'place', r[0xCD] & 31, 'page', l, c);
    if (r[0xAF] & 0x80 && !seen) {
      seen = true; bouts++;
      const win = !!(r[0xAF] & 1);
      if (win !== (BB_HOLD.BEATS[l][c] === '1')) fail('machine from', place, 'level', l, 'won', win);
      if (!win) over = true; else { c = BB_HOLD.NEXT[l][c]; l++; }
    } else if (!(r[0xAF] & 0x80)) seen = false;
  }
  if (!over || l !== (place === 6 ? 4 : 0)) fail('machine from', place, 'ended at level', l, over);
}
console.log(`256 bouts with back and fire held, and ${bouts} in the whole game from two starts: ` + (bad ? bad + ' differences' : 'every one ends as the page says'));
process.exit(bad ? 1 : 0);
