#!/usr/bin/env node
'use strict';
// Holds music.html's players to the game's own code. rr-sound runs the driver over RR_RANGES only; here
// play_music ($EC2C) runs over the whole listing, asked for each tune and effect as the game asks. A read of the sound chip gives the last byte written to it, as
// the chip's bus does: the driver sets the gate with INC on the control register. Both must
// write the same values to the same registers in the same order. Every button must start a note with a waveform, the landscape
// tunes must play on past their loop, and the other tunes and every effect must end.
const path = require('path'), ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const kit = require(path.join(ROOT, 'kit/cpu/cpu6502.js')), { CPU } = kit;
const g = game(__dirname), L = g.listing();
const P = g.run('music.html', 'rr-sound', 'createDriver', 'RR_RANGES', 'RR_TUNES', 'RR_SFX', 'RR_CUT');
const mem = P.RR_RANGES.map(([a, b]) => [a, Array.from(L.ram.subarray(a, b + 1))]);
let bad = 0, frames = 0; const ends = [], fail = (...w) => { if (bad++ < 10) console.log('DIFFERS', ...w); };
for (const list of [P.RR_TUNES, P.RR_SFX, P.RR_CUT]) list.forEach((c, t) => {
  const drv = P.createDriver({ mem, list }, kit), m = L.ram.slice(); let w = [], end = 0, bus = 0; const third = []; const gates = new Set();
  const cpu = new CPU(m, { port: 0x35, io: { read(a) { return a >= 0xd400 && a <= 0xd418 ? bus : 0; }, write(a, v) { if (a >= 0xd400 && a <= 0xd418) w.push(a - 0xd400, bus = v); } } });
  if (c.tune) m[0xec03] = c.tune; else { m[0xec04] = 0x80; m[0xecd6] = 0; m[0xec13] = c.sfx; }
  drv.init(t);
  for (let f = 1; f <= 9000 && !end; f++) {
    cpu.call(0xec2c); drv.play(); frames++;
    if (w.join() !== drv.writes.join()) { fail(c.name, 'frame', f); break; }
    for (let i = 0; i < w.length; i += 2) if (w[i] % 7 === 4 && w[i] < 21 && w[i + 1] & 1 && w[i + 1] & 0xf0) { gates.add(w[i]); if (w[i] === 18) third.push(f); }
    w = []; if (!drv.playing()) end = f;
  }
  if (!gates.size) fail(c.name, 'silent'); if (c.sfx && !end) fail(c.name, 'never ends');
  if (c.tune && third.some(f => f > 3 && (!end || f < end - 5))) fail(c.name, 'a tune used voice 3');
  if (c.tune && !!end === [1, 4, 14, 25].includes(c.tune)) fail(c.name, end ? 'ends' : 'never ends');
  ends.push(c.name + ' ' + (end ? end : 'plays on'));
});
console.log(frames + ' frames: ' + (bad ? bad + ' differences' : 'every write matches; ' + ends.join(', ')));
process.exit(bad ? 1 : 0);
