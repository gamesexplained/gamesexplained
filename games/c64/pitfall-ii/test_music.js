#!/usr/bin/env node
// Hold the How it works page's music and sound-effect players against the game's own code. index.html's
// pf-music block (createDriver) runs the game's code over the bytes in PF_DRIVER_RANGES only. Here the
// same path runs on the kit's simulator over the whole listing, with zero page cleared as cold_start
// clears it: the voices' envelopes and volume ($843B-$8455), game_mode $80, pal_flag 1, tune_no, then
// start_tune ($958E), and for an effect play_sfx ($9697); then music_tick ($95D2) once a frame, or for
// an effect sfx_tick ($96D3), 3,000 times. Both must write the same SID registers with the same values
// in the same order, and the same cycles within each call. Every tune must sound (a gate on with a
// pitch and the volume above 0) and move on; every effect must sound and end; stop() must turn every
// gate off. It exits 1 on any difference.
//   node games/c64/pitfall-ii/test_music.js
const path = require('path'), ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const kit = require(path.join(ROOT, 'kit/cpu/cpu6502.js')), { CPU } = kit;
const g = game(__dirname);
const { createDriver, PF_TUNES, PF_SFX, PF_DRIVER_RANGES } = g.run('index.html', 'pf-music', 'createDriver', 'PF_TUNES', 'PF_SFX', 'PF_DRIVER_RANGES');
const L = g.listing();
const isolated = require('vm').runInNewContext('(' + createDriver + ')', {});
const N = 3000;
let bad = 0;
const fail = (...w) => { if (bad++ < 10) console.log('DIFFERS', ...w); };
const mem = PF_DRIVER_RANGES.map(([a, b]) => [a, Array.from(L.ram.subarray(a, b + 1))]);
const report = [];
for (const [list, kind] of [[PF_TUNES, 'tune'], [PF_SFX, 'sfx']]) list.forEach((c, t) => {
  const m = L.ram.slice(); m.fill(0, 0x02, 0x100);
  const sid = new Uint8Array(25);
  let w = [], tm = [], st = 0;
  const io = {
    read(a) { throw new Error('read $' + a.toString(16)); },
    write(a, v) { if (a >= 0xD400 && a < 0xD419) { sid[a - 0xD400] = v; w.push(a - 0xD400, v); tm.push(cpu.cycles - st); return; } throw new Error('write $' + a.toString(16)); },
  };
  const cpu = new CPU(m, { port: 0x06, io });
  m[0x02] = 0x80; m[0x0C] = 1;
  cpu.pc = 0x843B; cpu.run({ until: 0x8456 });
  m[0x70] = c.sfx ? 4 : c.tune;
  cpu.call(0x958E, {});
  if (c.sfx) cpu.call(0x9697, { a: c.sfx });
  const drv = isolated({ mem, list }, kit);
  drv.init(t);
  if (w.join() !== drv.writes.join()) fail(c.name, 'start', w.join(), '|', drv.writes.join());
  let sounded = false, calls = 0, ended = false;
  for (let f = 0; f < N; f++) {
    if (c.sfx && !m[0x71]) { ended = true; break; }
    w = []; tm = []; st = cpu.cycles;
    cpu.call(c.sfx ? 0x96D3 : 0x95D2, {});
    drv.play();
    if (w.join() !== drv.writes.join()) fail(c.name, 'frame ' + f, w.join(), '|', drv.writes.join());
    if (tm.join() !== drv.times.join()) fail(c.name, 'times, frame ' + f, tm.join(), '|', drv.times.join());
    if (w.length) calls++;
    for (const v of [0, 1, 2]) if ((sid[4 + 7 * v] & 1) && (sid[7 * v] | sid[1 + 7 * v] << 8) && (sid[24] & 15)) sounded = true;
  }
  if (!sounded) fail(c.name, 'makes no sound');
  if (c.sfx && !ended) fail(c.name, 'never ends');
  if (c.sfx && drv.playing()) fail(c.name, 'the player is not told the effect ended');
  drv.stop();
  if ([4, 11, 18].some((r) => drv.sid[r] & 1)) fail(c.name, 'a gate is still on after stop');
  if (drv.playing()) fail(c.name, 'still playing after stop');
  report.push(c.name.split(':')[0] + ' ' + calls + ' frames with writes');
});
console.log((PF_TUNES.length + PF_SFX.length) + ' buttons: ' + (bad ? bad + ' differences' : 'every write matches the game\'s code; ' + report.join('; ')));
process.exit(bad ? 1 : 0);
