'use strict';
// A save's name of ten letters, on the game's own code (the kit's Spectrum with SkoolKit's ROM)
// beside the port (test/lockstep.js): BRIEF typed, the position saved to tape under NAME, then a
// step north and back. Prints what the game prints after the save, and F(29), the player's switches.
//   NAME=abcdefghij node test/tenletter.js [48|128]
const L = require('./lockstep.js');
const { makeMachine, Tape } = require('./machine.js');
const lib = require('./lib.js');
const model = +process.argv[2] || 48;
const tape = new Tape(lib.wl.FILES);
const m = makeMachine({ model, tape });
let out = '';
m.hooks[0x81D2] = mm => { const a = mm.cpu.a; out += a === 13 ? '\n' : a >= 32 && a < 127 ? String.fromCharCode(a) : ''; };
const name = process.env.NAME || 'abcdefghij';
const lines = (process.env.LINES || ' |brief|save tape|' + name + '|n|n|s').split('|').map(s => s === ' ' ? s : s + '\n');
const r = L.run({ model, machine: m, tape, lines, craft: false, maxFrames: 6000 });
console.log(out.slice(-+(process.env.TAIL || 1500)));
console.log('--- ' + (r.res.ok ? 'identical' : 'PARTED') + ', F(29) $' + m.ram[0x8C93 + 29].toString(16) + ', header byte $7E36 $' + m.ram[0x7E36].toString(16) + ', tape: ' + tape.log.slice(0, 6).join(', '));
