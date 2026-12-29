#!/usr/bin/env node
'use strict';
// Holds music.html's three players against the game's own code. cit-sound's createDriver runs the
// game's drivers over CIT_RANGES only; here they run over the whole listing, started as the game
// starts them: start_music ($C000) and play_music ($C059) for a tune; silence_sound ($0642), the
// city's hum copied as place_monitor copies it, the requests, and play_sound ($0678) for an effect.
// Both must write the same values to the same registers in the same order for 3,000 frames a
// button, with $D41B read alike. The loading tune's driver is not in the listing: it must play for
// 3,000 frames with a note on every voice.
const path = require('path'), ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const kit = require(path.join(ROOT, 'kit/cpu/cpu6502.js')), { CPU } = kit;
const g = game(__dirname), L = g.listing();
const P = g.run('music.html', 'cit-sound', 'createDriver', 'CIT_TUNES', 'CIT_EFFECTS', 'CIT_HUMS', 'CIT_RANGES', 'CIT_LOADER');
const mem = P.CIT_RANGES.map(([a, b]) => [a, Array.from(L.ram.subarray(a, b + 1))]);
let bad = 0, frames = 0; const ends = [], fail = (...w) => { if (bad++ < 10) console.log('DIFFERS', ...w); };
for (const list of [P.CIT_TUNES, P.CIT_EFFECTS, P.CIT_HUMS]) list.forEach((c, t) => {
  const drv = P.createDriver({ mem, list, loader: P.CIT_LOADER }, kit), m = L.ram.slice(); let osc = 0, w = [];
  const cpu = new CPU(m, { port: 0x35, io: { read(a) { if (a === 0xd41b) return osc; throw new Error('read ' + a.toString(16)); }, write(a, v) { w.push(a - 0xd400, v); } } });
  const voices = new Set(); let end = -1, sounded = false;
  if (c.tune !== undefined) cpu.call(0xc000, { a: c.tune });
  else if (!c.loader) {
    cpu.call(0x0642);
    if (c.city !== undefined) for (let i = 0; i < 16; i++) { m[0x4f0 + i] = m[0xf040 + c.city * 32 + i]; m[0x5f0 + i] = m[0xf050 + c.city * 32 + i]; }
    if (c.set) m[c.set[0]] = c.set[1];
    c.req.forEach((r, v) => { m[0x600 + v * 7] = r; });
  }
  drv.init(t);
  for (let f = 0; f < 3000 && end < 0; f++) {
    osc = f * 37 + 11 & 255; drv.readback(0, osc, 0);
    if (!c.loader) cpu.call(c.tune !== undefined ? 0xc059 : 0x678);
    drv.play();
    if (!c.loader && w.join() !== drv.writes.join()) fail(c.name, 'frame', f);
    if (drv.times.length * 2 !== drv.writes.length) fail(c.name, 'times');
    for (let i = 0; i < drv.writes.length; i += 2) if (drv.writes[i] % 7 === 4 && drv.writes[i] < 21 && drv.writes[i + 1] & 1) { voices.add(drv.writes[i]); sounded = true; }
    w = []; frames++; if (!drv.playing()) end = f;
  }
  if (!sounded) fail(c.name, 'silent'); if (c.loader && voices.size !== 3) fail(c.name, 'voices', voices.size);
  ends.push(c.name + ' ' + (end < 0 ? 'plays on' : end + 1));
});
console.log(frames + ' frames: ' + (bad ? bad + ' differences' : 'every write matches; ' + ends.join(', ')));
process.exit(bad ? 1 : 0);
