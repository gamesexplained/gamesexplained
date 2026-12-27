#!/usr/bin/env node
'use strict';
// Holds music.html's two players against the game's own code. oct-sound's createDriver runs the
// game's player over OCT_SOUND only; here it runs over the whole listing, started as the game
// starts it: start_game's reset ($B000), then tune_number and start_tune, or request_effect, and
// play_music with run_effects once a frame, as run_frame calls them. The page's driver calls the
// one of the two that its button needs. Both must write the same values to the same registers in
// the same order until the sound ends.
const path = require('path'), ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js')), kit = require(path.join(ROOT, 'kit/cpu/cpu6502.js'));
const g = game(__dirname), L = g.listing(), P = g.run('music.html', 'oct-sound', 'createDriver', 'OCT_TUNES', 'OCT_EFFECTS', 'OCT_CLAPS', 'OCT_SOUND');
g.sameBlock('oct-sound', 'music.html', 'discoveries.html');
const mem = Array.from(L.ram.subarray(P.OCT_SOUND[0], P.OCT_SOUND[1] + 1));
let bad = 0; const ends = [], fail = (...w) => { if (bad++ < 10) console.log('DIFFERS', ...w); };
for (const list of [P.OCT_TUNES, P.OCT_EFFECTS, P.OCT_CLAPS]) list.forEach((c, t) => {
  const drv = P.createDriver({ mem, list }, kit), m = L.ram.slice(); let w = [], end = -1, gate = false;
  const cpu = new kit.CPU(m, { port: { dir: 0x2F, data: 0x36 }, io: { read(a) { throw new Error('read ' + a.toString(16)); }, write(a, v) { w.push(a - 0xD400, v); } } });
  cpu.call(0xB000); if (c.tune !== undefined) { m[0xB01D] = c.tune; m[0xB020] = 0; cpu.call(0xB017); } else cpu.call(0xB003, { a: c.fx, x: c.x });
  drv.init(t);
  for (let f = 0; f < 6000 && end < 0; f++) {
    if (c.then && f + 1 === c.then[0]) cpu.call(0xB003, { a: c.then[1], x: c.then[2] });
    cpu.call(c.tune !== undefined ? 0xB15D : 0xB009); drv.play();
    if (w.join() !== drv.writes.join()) fail(c.name, 'frame', f, w.join(), drv.writes.join());
    for (let i = 0; i < w.length; i += 2) if (w[i] % 7 === 4 && w[i] < 21 && w[i + 1] & 1) gate = true;
    w = []; if (!drv.playing()) end = f + 1;
  }
  if (!gate) fail(c.name, 'silent'); if (end < 0) fail(c.name, 'never ends'); ends.push(`${c.name} ${end}`);
});
console.log(bad ? bad + ' differences' : 'every write matches; frames: ' + ends.join(', ')); process.exit(bad ? 1 : 0);
