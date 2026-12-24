#!/usr/bin/env node
'use strict';
// Holds music.html's players to the game's own code. n42-sound runs the driver over N42_RANGES only;
// here it runs over the whole listing, started as the game starts it: a tune by its own routine, then
// run_sound ($E96E) once a frame; an effect by its number in $EA06 with every voice off. Both must write
// the same values to the same registers in the same order, every button must sound, the three tunes must
// play on past their loop, and every effect must end.
const path = require('path'), ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const kit = require(path.join(ROOT, 'kit/cpu/cpu6502.js')), { CPU } = kit;
const g = game(__dirname), L = g.listing();
const P = g.run('music.html', 'n42-sound', 'createDriver', 'N42_RANGES', 'N42_TUNES', 'N42_SFX', 'N42_CUT');
const mem = P.N42_RANGES.map(([a, b]) => [a, Array.from(L.ram.subarray(a, b + 1))]);
let bad = 0, frames = 0; const ends = [], fail = (...w) => { if (bad++ < 10) console.log('DIFFERS', ...w); };
for (const list of [P.N42_TUNES, P.N42_SFX, P.N42_CUT]) list.forEach((c, t) => {
  const drv = P.createDriver({ mem, list }, kit), m = L.ram.slice(); let w = [], end = 0; const gates = new Set();
  const cpu = new CPU(m, { port: 0x35, io: { read() { return 0; }, write(a, v) { if (a >= 0xd400 && a <= 0xd418) w.push(a - 0xd400, v); } } });
  cpu.call(c.at || 0xee3a); if (c.sfx) { m[0xe09b] = m[0xe09c] = 0; m[0xea06] = c.sfx; }
  drv.init(t);
  for (let f = 1; f <= 9000 && !end; f++) {
    cpu.call(0xe96e); drv.play(); frames++;
    if (w.join() !== drv.writes.join()) { fail(c.name, 'frame', f); break; }
    if (drv.times.length * 2 !== w.length || drv.times.some((x, i) => i && x < drv.times[i - 1])) fail(c.name, 'times');
    for (let i = 0; i < w.length; i += 2) if (w[i] % 7 === 4 && w[i] < 21 && w[i + 1] & 1) gates.add(w[i]);
    w = []; if (!drv.playing()) end = f;
  }
  if (!gates.size) fail(c.name, 'silent'); if (c.sfx && !end) fail(c.name, 'never ends'); if (c.at && gates.size < 2) fail(c.name, 'voices', gates.size);
  ends.push(c.name + ' ' + (end ? end + ' frames' : 'plays on'));
});
console.log(frames + ' frames: ' + (bad ? bad + ' differences' : 'every write matches; ' + ends.join(', ')));
process.exit(bad ? 1 : 0);
