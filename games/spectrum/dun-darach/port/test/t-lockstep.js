'use strict';
// The whole port in lockstep with the game (kit/spectrum/lockstep.js), from the hand-over at $6908
// through the options screen and seeded games, compared at the start of every tick of the main loop.
//   node test/t-lockstep.js [seed] [passes] [option key, 1 or 4, or -] [room: start at its street door]
const path = require('path');
const lib = require('./lib.js');
const { loadPort } = require('./port.js');
const { Lockstep, describe } = require(path.join(lib.ROOT, 'kit', 'spectrum', 'lockstep.js'));

const STACK = [0x5D80, 0x5E22];
// Never compared: the stack pointer draw_scenery_column keeps at $92D2 to leave its nested lists by
// (LD SP,($92D2)), which the port does not keep, as it keeps no stack
const IGNORE = [[0x92D2, 0x92D3]];
// the main loop's, and each read of LAST_K in the waits for a key (the options, a save's)
const CHECKPOINTS = [0x79B8, 0x79BB, 0x79CE, 0x7A3D, 0x7A40, 0x7A43, 0xAFC5, 0xB00E, 0xB0C5];

function session(o = {}) {
  const m = lib.boot({ sna: o.sna });
  const keys = lib.gateKeys(m);
  // o.makePort: the port to run (the page's, in ../test_play.js), by default port/src's
  const P = o.makePort ? o.makePort(new Uint8Array(65536), {}) : loadPort(new Uint8Array(65536), {});
  const ls = new Lockstep({
    machine: m, port: P, program: P => P.program(), entry: lib.ENTRY, passAt: lib.PASS_AT,
    checkpoints: CHECKPOINTS, halts: [0xB025, 0xB0A0],
    irqs: { 0x0038: P.MASK_INT }, irqBytes: [0x5C78, 0x5C79, 0x5C08, 0x5C3B],
    stack: STACK, ignore: (o.ignore || []).concat(IGNORE),
    timing: o.timing ? st => o.timing(st, P) : undefined, maxFrames: 3000,
  });
  const p = (o.explore === false ? lib.player : lib.explorer)(o.seed || 1, { option: o.option, start: o.start, mirrors: [P.M] });
  const r = ls.run({ passes: o.passes || 1000, onFrame: (f, mm) => { p(f, keys); keys.flush(); if (o.onFrame) o.onFrame(f, mm, ls); },
    onPass: (n, mm, l) => { if (o.onPass) o.onPass(n, mm, l); } });
  return { r, m, P, ls };
}
module.exports = { session, STACK, CHECKPOINTS, IGNORE };
if (require.main === module) {
  const seed = +(process.argv[2] || 1), passes = +(process.argv[3] || 1000);
  const option = process.argv[4] && process.argv[4] !== '-' ? process.argv[4] : undefined;
  // a room's number (the door map test/doors.json gives its street door): start in front of it
  let start;
  if (process.argv[5] !== undefined) start = require('./doors.json')[process.argv[5]];
  const t0 = Date.now(), rooms = new Set();
  const { r, m } = session({ seed, passes, option, start, onFrame: (f, mm) => rooms.add(mm.ram[0xB16D]) });
  const d = describe(r);
  console.log(Array.isArray(d) ? d.join('\n') : d);
  console.log('frames', m.frames, 'seconds', (Date.now() - t0) / 1000, 'rooms', [...rooms].sort((a, b) => a - b).join(' '));
  process.exitCode = r.ok ? 0 : 1;
}
