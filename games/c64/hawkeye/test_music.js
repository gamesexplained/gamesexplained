'use strict';
// Holds music.html's players, the game's own code on the kit's 6502 over the committed listings:
// the resident player's tunes 1, 3 and 4 end and tunes 0, 2, 5 and the six level tunes loop; the
// six level tunes differ from each other and play on the first voice alone; a bass choice changes
// what the loading part's player writes, and the effects choice only with leads 0-2; the monster show's tune ends;
// the 26 sound effects each sound on voices 2 and 3 alone, and all but effect 4 end.
const path = require('path');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const kit = require(path.resolve(__dirname, '../../../kit/cpu/cpu6502.js'));
const g = game(__dirname);
const { createDriver, HK_LEVELS, HK_MIX } = g.run('music.html', 'createDriver', 'createDriver', 'HK_LEVELS', 'HK_MIX');
const R = g.listing('parts/resident/listing.json'), L = g.listing('parts/loading/listing.json'), S = g.listing('parts/monsters/listing.json');
let bad = 0;
const check = (ok, msg) => { if (!ok) { console.log('FAIL ' + msg); bad++; } };
function run(data, n, limit) {
  const d = createDriver(data, kit), all = [];
  d.init(n); all.push(d.writes.join(','));
  let f = 0; while (d.playing() && f < limit) { d.play(); all.push(d.writes.join(',')); f++; }
  return { frames: f, playing: d.playing(), writes: all.join(';') };
}
const game_ = { kind: 'game', ram: R.ram, levels: HK_LEVELS };
const ENDS = { 1: 577, 3: 129, 4: 382 };
for (let t = 0; t < 12; t++) {
  const r = run(game_, t, 3000);
  if (ENDS[t]) check(!r.playing && r.frames === ENDS[t], `tune ${t} ends after ${r.frames} frames, ${ENDS[t]} expected`);
  else check(r.playing, `tune ${t} stops after ${r.frames} frames; it loops in the game`);
}
{ // level 1's bytes are the ones the resident listing holds, taken while level 1 was loaded
  const h = HK_LEVELS[0]; let same = true;
  for (let i = 0; i < 282; i++) if (parseInt(h.substr(2 * i, 2), 16) !== R.ram[i < 6 ? 0x7B2C + i : i < 262 ? 0x8FBF + i : 0x8475 + i - 262]) same = false;
  check(same, 'HK_LEVELS[0] differs from the resident listing at $7B2C, $8FC5 and $8475');
}
const lv = new Set(); for (let t = 6; t < 12; t++) lv.add(run(game_, t, 600).writes);
for (let t = 6; t < 12; t++) { const d = createDriver(game_, kit); d.init(t); let other = false;
  for (let f = 0; f < 3000; f++) { d.play(); const w = d.writes; for (let k = 0; k < w.length; k += 2) if (w[k] >= 7 && w[k] <= 20 && f > 0) other = true; }
  check(!other, `level tune ${t - 5} writes to the second or third voice`); }
// every level tune is heard: the volume is up and the first voice's envelope holds a level
// (level 4's tune was silent while its pattern addresses at $8475 were level 1's)
for (let t = 6; t < 12; t++) { const d = createDriver(game_, kit); d.init(t); let vol = 0, env = 0;
  for (let f = 0; f < 600; f++) { if (f) d.play(); const w = d.writes;
    for (let k = 0; k < w.length; k += 2) { if (w[k] === 0x18) vol = w[k + 1] & 15; if (w[k] === 6 && w[k + 1] >> 4) env = 1; } }
  check(vol > 0 && env, `level tune ${t - 5} sets volume ${vol} and no sustain: it would be silent`); }
check(lv.size === 6, `the six level tunes give ${lv.size} different SID streams`);
const mix = { kind: 'mix', ram: L.ram };
const a = run(mix, HK_MIX(6, 3, 1, 6), 3000), b = run(mix, HK_MIX(0, 3, 1, 6), 3000), c = run(mix, HK_MIX(6, 3, 1, 0), 3000);
check(a.playing && b.playing && c.playing, 'the mixer stops within 3,000 frames');
check(a.writes !== b.writes, 'a bass choice changes nothing');
check(a.writes === c.writes, 'with lead 3 the effects choice changes what is played; music.html says it does not');
check(run(mix, HK_MIX(6, 1, 1, 6), 3000).writes !== run(mix, HK_MIX(6, 1, 1, 0), 3000).writes, 'with lead 1 the effects choice changes nothing');
const s = run({ kind: 'show', ram: S.ram }, 0, 20000);
check(!s.playing && s.frames === 17444, `the monster show's tune ends after ${s.frames} frames, 17,444 expected`);
// the 26 sound effects: each gates a voice on, only voices 2 and 3, and all but effect 4 end by
// themselves (effect 4 has a part of length $FF and runs until the five-second stop)
for (let n = 0; n < 26; n++) {
  const d = createDriver({ kind: 'sfx', ram: R.ram }, kit); d.init(n); let f = 0, gate = false, voice1 = false;
  while (d.playing() && f < 400) { d.play(); f++; const w = d.writes;
    for (let k = 0; k < w.length; k += 2) { if ((w[k] === 11 || w[k] === 18) && (w[k + 1] & 1)) gate = true; if (w[k] < 7) voice1 = true; } }
  check(gate, `effect ${n} never gates a voice on`);
  check(!voice1, `effect ${n} writes to the first voice`);
  check(n === 4 ? f === 250 : f < 250, `effect ${n} ran ${f} frames`);
}
console.log(bad ? `${bad} failure(s)` : 'ok - the game tunes, level tunes, mixer, monster show and sound effects play as music.html says');
process.exit(bad ? 1 : 0);
