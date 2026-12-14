'use strict';
// The book's question at the start of part 2, and WHY ME typed at it, on the game's own code (the
// kit's Spectrum with SkoolKit's ROM) beside the port (test/lockstep.js): a position saved in part 1
// and the same position made one of part 2 with the question due (Q1: flag 58, the part, 1, and flag
// 233 bit 1 (SETB 233 2), which the start of part 2 sets, Process 2 entry 16), loaded; a wrong word given, then
// WHY ME. Prints what the game prints.
//   node test/whyme.js [48|128]
const L = require('./lockstep.js');
const { makeMachine, Tape } = require('./machine.js');
const lib = require('./lib.js');
const model = +process.argv[2] || 48;
const tape = new Tape(lib.wl.FILES);
const m = makeMachine({ model, tape });
const save = tape.save.bind(tape);
tape.save = (flag, bytes) => {
  save(flag, bytes);
  if (tape.saves.FRED && !tape.saves.Q1) {
    const h = Uint8Array.from(tape.saves.FRED.header), b = Uint8Array.from(tape.saves.FRED.bytes);
    h.set([0x51, 0x31, 0x20, 0x20], 1);
    b[58] = 1; if (process.env.START) b[221] |= 0x80; else b[233] |= 2;
    tape.saves.Q1 = { header: h, bytes: b };
  }
};
let out = '';
m.hooks[0x81D2] = mm => { const a = mm.cpu.a; out += a === 13 ? '\n' : a >= 32 && a < 127 ? String.fromCharCode(a) : ''; };
const lines = (process.env.LINES || 'save tape|fred|n|load tape|q1|sleep|why me|look').split('|').map(s => s + '\n');
const r = L.run({ model, machine: m, tape, lines, craft: false, maxFrames: 9000 });
console.log(out.slice(-+(process.env.TAIL || 3000)));
console.log('--- ' + (r.res.ok ? 'identical' : 'PARTED') + ', frames', m.frames, 'tape:', tape.log.slice(0, 8).join(', '));
