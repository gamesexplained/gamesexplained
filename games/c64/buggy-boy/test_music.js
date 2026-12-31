#!/usr/bin/env node
// Hold the Music page's music and effect players against the game's own code. The page's
// bb-music block (createDriver) runs the driver over the bytes in BB_DRIVER_RANGES only. Here the same
// calls run on the kit's simulator over the whole listing: sound_reset ($C800), then play_tune ($C803)
// with the tune, or play_effect ($C806) with the effect; then update_tune ($C812) or update_effect
// ($C809) once a frame, 3,000 times or until the tune or effect ends. Both must write the same SID
// registers with the same values in the same order, at the same cycles. Every tune and effect must
// sound (a gate on with a pitch, the volume above 0); every tune must end; stop() must turn every gate
// off. It exits 1 on any difference.
//   node games/c64/buggy-boy/test_music.js
const path = require('path'), ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const kit = require(path.join(ROOT, 'kit/cpu/cpu6502.js')), { CPU } = kit;
const g = game(__dirname);
const { createDriver, BB_TUNES, BB_SFX, BB_DRIVER_RANGES } = g.run('music.html', 'bb-music', 'createDriver', 'BB_TUNES', 'BB_SFX', 'BB_DRIVER_RANGES');
const L = g.listing();
const isolated = require('vm').runInNewContext('(' + createDriver + ')', {});
const N = 3000;
let bad = 0;
const fail = (...w) => { if (bad++ < 10) console.log('DIFFERS', ...w); };
const mem = BB_DRIVER_RANGES.map(([a, b]) => [a, Array.from(L.ram.subarray(a, b + 1))]);
const report = [];
for (const list of [BB_TUNES, BB_SFX]) list.forEach((c, t) => {
  const m = L.ram.slice(); m.fill(0, 0x02, 0x400);
  const sid = new Uint8Array(25);
  let w = [], tm = [], st = 0;
  const io = {
    read(a) { throw new Error('read $' + a.toString(16)); },
    write(a, v) { if (a >= 0xD419 && a < 0xD420) return; if (a >= 0xD400 && a < 0xD419) { sid[a - 0xD400] = v; w.push(a - 0xD400, v); tm.push(cpu.cycles - st); return; } throw new Error('write $' + a.toString(16)); },
  };
  const cpu = new CPU(m, { port: 0x35, io });
  cpu.call(0xC800, {});
  if (c.sfx) cpu.call(0xC806, { a: c.sfx }); else cpu.call(0xC803, { a: c.tune });
  const drv = isolated({ mem, list }, kit);
  if (c.engine) {                                  // the same speeds, read from the page's frames, through the game's own code
    const other = new CPU(L.ram.slice(), { port: 0x35, io: { read: () => 0xFF, write(a, v) { if (a < 0xD419) w.push(a - 0xD400, v); } } });
    w = []; other.call(0xC800, {}); other.call(0xC80C, {});
    drv.init(t);
    if (w.join() !== drv.writes.join()) fail(c.name, 'start');
    const pitches = []; let f = 0;
    for (; f < 1300 && drv.playing(); f++) {
      drv.play();
      if (!drv.playing()) break;
      const p = drv.sid[8] << 8 | drv.sid[7]; pitches.push(p);
      if (drv.sid[15] * 256 + drv.sid[14] !== 2 * p) fail(c.name, 'frame ' + f + ': the second voice is not an octave up');
    }
    const top = Math.max(...pitches.slice(0, 390)), after = pitches[402];
    if (top !== 165 * 16 || after !== 82 * 16 || Math.max(...pitches) !== 165 * 16) fail(c.name, 'pitches', top, after, Math.max(...pitches));
    // each frame's note is what the game's routine makes of the speed: run it on every speed in both gears
    for (const high of [0, 1]) for (let v = 0; v <= 226; v++) { w = []; other.m[0x0337] = v; other.m[0x0338] = high; other.call(0xC80F, {}); const h = high ? v >> 1 : v, want = h >> 4 ? h * 16 : 0x50, last = {}; for (let i = 0; i < w.length; i += 2) last[w[i]] = w[i + 1]; if ((last[8] << 8 | last[7]) !== want) fail(c.name, 'speed ' + v); }
    drv.stop();
    report.push(c.name.split(':')[0] + ' ' + f + ' frames');
    return;
  }
  drv.init(t);
  if (w.join() !== drv.writes.join()) fail(c.name, 'start', w.join(), '|', drv.writes.join());
  let sounded = false, frames = 0;
  for (let f = 0; f < N && drv.playing(); f++) {
    w = []; tm = []; st = cpu.cycles;
    cpu.call(c.sfx ? 0xC809 : 0xC812, {});
    drv.play();
    frames++;
    const dw = drv.writes.join();
    // the page stops a finished tune or effect with silence_all, which the game's own loop does not call
    if (drv.playing() && w.join() !== dw) fail(c.name, 'frame ' + f, w.join(), '|', dw);
    if (drv.playing() && tm.join() !== drv.times.join()) fail(c.name, 'times, frame ' + f);
    for (const v of [0, 1, 2]) if ((sid[4 + 7 * v] & 1) && (sid[7 * v] | sid[1 + 7 * v] << 8) && (sid[24] & 15)) sounded = true;
  }
  if (!sounded) fail(c.name, 'makes no sound');
  if (!c.sfx && !c.loops && drv.playing()) fail(c.name, 'never ends');
  drv.stop();
  if ([4, 11, 18].some((r) => drv.sid[r] & 1)) fail(c.name, 'a gate is still on after stop');
  report.push(c.name.split(':')[0] + ' ' + frames + ' frames');
});
console.log((BB_TUNES.length + BB_SFX.length) + ' buttons: ' + (bad ? bad + ' differences' : 'every write matches the game\'s code; ' + report.join('; ')));
process.exit(bad ? 1 : 0);
