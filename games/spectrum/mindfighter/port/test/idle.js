'use strict';
// The story's time limit on the game's own code beside the port (test/lockstep.js): the lines typed
// (LINES, '|' between them; a line without its ENTER is typed and left), then nothing until frame
// UNTIL. Prints each frame at which the game printed "Time passed." and flag 48 there.
//   LINES='' UNTIL=40000 node test/idle.js [48|128]
const L = require('./lockstep.js');
const { makeMachine, Tape } = require('./machine.js');
const lib = require('./lib.js');
const model = +process.argv[2] || 48;
const tape = new Tape(lib.wl.FILES);
const m = makeMachine({ model, tape });
let out = '', last = 0;
const F = n => m.ram ? m.ram[0x8C93 + n] : m.read(0x8C93 + n);
m.hooks[0x81D2] = mm => {
  const a = mm.cpu.a;
  out += a === 13 ? '\n' : a >= 32 && a < 127 ? String.fromCharCode(a) : '';
  if (out.endsWith('Time passed.')) { console.log('frame', mm.frames, '+' + (mm.frames - last), 'F48', F(48), 'F49', F(49).toString(2)); last = mm.frames; }
};
const lines = (process.env.LINES || '').split('|').filter(s => s.length).map(s => s.endsWith('~') ? s.slice(0, -1) : s + '\n');
const until = +(process.env.UNTIL || 40000);
const r = L.run({ model, machine: m, tape, lines, craft: false, maxFrames: 20000, until,
  onLine: () => { last = m.frames; } });
console.log(out.slice(-+(process.env.TAIL || 1500)));
console.log('--- ' + (r.res.ok ? 'identical' : 'PARTED') + ', frames', m.frames);
