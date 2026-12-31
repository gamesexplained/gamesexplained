'use strict';
// Two widgets of the How it works tab (how-it-works.html) against the game:
// - block sb-frame, the first frame of a game drawn by the port's start_game and one pass of its
//   main loop, against the game's own code on the kit's 128 (kit/spectrum/machine.js, from the
//   listings' bytes, lib.boot()): start_game ($5C96) called with B 3 and C 0 as new_game calls it,
//   its call to the story ($85C5) returned from at once, and run until the main loop ($8DFE) comes
//   round the second time. Every pixel and attribute of the screen must be the same.
// - sbBlow (block sb-live), the blow the meter gives, against the port's frame_timers ($8472) on the same game a
//   moment later, once Hiro has landed and is free to strike (hiro_free, at the main loop): for
//   each rate 1 to 3, least 0 to 16 and fire held 1 to 40 fiftieths, the blow ($6650), its meter
//   ($69E3) and the meter after ($6645) must be the same.
//   node games/spectrum/switchblade/test_frame.js
const path = require('path');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const lib = require('./port/test/lib.js');
const g = game(__dirname);

let fails = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) fails++; };

const FILES = ['core.js', 'g-draw.js', 'g-irq.js', 'g-move.js', 'g-object.js', 'g-room.js', 'g-sound.js', 'g-sprite.js', 'g-text.js', 'g-title.js', 'g-touch.js'];
for (const f of FILES) g.run('how-it-works.html', 'port/src/' + f, f === 'core.js' ? 'SBPort' : 'SBGroups');
const { sbFrame } = g.run('how-it-works.html', 'sb-frame', 'sbFrame');
const { sbBlow } = g.run('how-it-works.html', 'sb-live', 'sbBlow');
const main = g.listing('parts/main/listing.json').ram;

const M = sbFrame(main, g.json('rom-excerpt.json'));
const m = lib.boot();
m.cpu.push(lib.MAIN_LOOP); m.cpu.setRegs({ b: 3, c: 0, pc: 0x5C96 });
for (let s = 0, round = 0; ; s++) {
  if (s > 5e8) throw new Error('the main loop did not come round');
  if (m.cpu.pc === 0x85C5) { m.cpu.pc = m.cpu.pop(); continue; }
  if (m.cpu.pc === lib.MAIN_LOOP && ++round === 2) break;
  m.step();
}
const scr = m.bank(m.screen);
let pixels = 0, attrs = 0;
for (let a = 0; a < 6144; a++) for (let x = scr[a] ^ M[0x4000 + a]; x; x >>= 1) pixels += x & 1;
for (let a = 6144; a < 6912; a++) if (scr[a] !== M[0x4000 + a]) attrs++;
check(pixels === 0 && attrs === 0, 'the first frame of a game: ' + pixels + ' of 49,152 pixels and ' + attrs + ' of 768 attributes differ from the game\'s');
check(M[0x6BDD] === 4, 'the frame is room 4 (' + M[0x6BDD] + ')');

// the meter: the port's frame_timers with fire held (the cursor keys' 0, row $EFFE bit 0)
const look = new Uint8Array(0x10000), PL = global.SBPort.makePort(look, { in: () => 0xFF, out: () => {} });
let state = null;
for (let s = 0; !state; s++) {
  if (s > 5e8) throw new Error('Hiro was never free to strike');
  if (m.cpu.pc === lib.MAIN_LOOP) { look.set(m.ram); if (PL.hiro_free({}).zf && !(look[0x6602] & 1)) state = look.slice(); }
  m.step();
}
let cases = 0, bad = [];
for (let rate = 1; rate <= 3; rate++) for (let least = 0; least <= 16; least += 2) for (let held = 1; held <= 40; held++) {
  const R = state.slice();
  let fire = false;
  const P = global.SBPort.makePort(R, { in: port => (fire && (port >> 8) === 0xEF) ? 0xFE : 0xFF, out: () => {} });
  R[0x6644] = rate; R[0x6645] = least; R[0x6647] = least; R[0x6650] = 0;
  P.frame_timers({});
  fire = true; for (let f = 0; f < held; f++) P.frame_timers({});
  fire = false; P.frame_timers({});
  const full = Math.min(least + rate * held, 0x20), w = { blow: sbBlow(full), meter: full, after: least };
  cases++;
  if (R[0x6650] !== w.blow || R[0x69E3] !== w.meter || R[0x6645] !== w.after) bad.push([rate, least, held, R[0x6650], R[0x69E3], R[0x6645]].join('/'));
}
check(!bad.length, cases + ' settings of the meter give the blow the game gives' + (bad.length ? ': ' + bad.slice(0, 4).join(' ') : ''));

console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
