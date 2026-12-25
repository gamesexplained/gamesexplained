#!/usr/bin/env node
// Holds the Music page's players against the game's own code. nb-sound (createDriver) runs the title
// music and the effects over NB_RANGES only; here the same calls run over the whole listing: silence,
// music_start, then music_play and sound_play once a frame for the tune, as irq_bottom makes them;
// effect_start (or effect_start_at) for an effect's list, then sound_play. Both must write the same
// values to the same registers in the same order, frame by frame: two rounds of the tune, and every
// effect to its end. Checks too that the tune repeats after 3,072 frames.
//   node games/c64/nebulus/test_sound.js
const path = require('path'), ROOT = path.resolve(__dirname, '../../..');
const kit = require(path.join(ROOT, 'kit/cpu/cpu6502.js'));
const g = require(path.join(ROOT, 'kit/scripts/port_check.js')).game(__dirname), L = g.listing();
const { createDriver, NB_RANGES, NB_TUNES, NB_EFFECTS, NB_UNUSED } = g.run('music.html', 'nb-sound', 'createDriver', 'NB_RANGES', 'NB_TUNES', 'NB_EFFECTS', 'NB_UNUSED');
const mem = NB_RANGES.map(([a, b]) => [a, Array.from(L.ram.subarray(a, b + 1))]);
let bad = 0, frames = 0;
for (const list of [NB_TUNES, NB_EFFECTS, NB_UNUSED]) list.forEach((c, t) => {
  const m = L.ram.slice(); let w = [];
  const cpu = new kit.CPU(m, { port: 0x35, io: { read(a) { throw new Error('read ' + a); }, write(a, v) { w.push(a - 0xD400, v); } } });
  const d = createDriver({ mem, list }, kit); d.init(t);
  const log = []; let f = 0;
  for (; f < (c.tune ? 9300 : 2000) && d.playing(); f++) {
    w = [];
    if (!f) { cpu.call(0xF000); if (c.tune) cpu.call(0x3900); else c.on.forEach((e) => c.pitch ? cpu.call(0xF0C4, { a: e, x: 0xFF, y: c.pitch }) : cpu.call(0xF0C0, { a: e })); }
    if (c.tune) cpu.call(0x3906);
    cpu.call(0xF009); d.play(); log.push(String(w));
    if (String(w) !== String(d.writes) && bad++ < 5) console.log('DIFFERS', c.name, 'frame', f);
  }
  frames += f;
  if (c.tune) { for (let i = 3072; i + 3072 < log.length; i++) if (log[i] !== log[i + 3072] && bad++ < 5) console.log('no repeat at', i); }
  else if (f < 2 || f > 500) { bad++; console.log('length', c.name, f); }
});
if (bad) process.exit(1);
console.log('OK -', NB_EFFECTS.length + NB_UNUSED.length, 'effects and the tune,', frames, 'frames');
