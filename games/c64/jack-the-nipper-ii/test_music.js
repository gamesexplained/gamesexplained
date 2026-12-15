'use strict';
// The music player on how-it-works.html (the block jack-music) against the game's own driver: for
// every one of the 26 tunes, the page's createDriver and start_tune ($E000) then music_play ($E003)
// called directly on the listing's memory give the same writes to the SID, in the same order,
// frame by frame, until the tune ends, and the page's driver says the tune has ended (playing())
// on the frame tune_playing ($E006) goes to 0. stop() turns the three gates off and ends the tune.
const path = require('path');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const C64Cpu = require(path.resolve(__dirname, '../../../kit/cpu/cpu6502.js'));
const g = game(__dirname);
const { createDriver } = g.run('how-it-works.html', 'jack-music', 'createDriver');
const L = g.listing();
const mem = L.ram.slice(0xE000, 0xF200);
let fails = 0, frames = 0;
const list = Array.from({ length: 26 }, (_, t) => t);
const d = createDriver({ mem, list }, C64Cpu);
for (const t of list) {
  // the SID as the chip answers: a register it does not answer reads as the last value written
  const m = L.ram.slice(), got = [];
  let bus = 0;
  const cpu = new C64Cpu.CPU(m, { port: 0x35, io: { read: (a) => ((a & 0x1F) >= 0x1B ? 0 : bus), write(a, v) { if (a >= 0xD400 && a < 0xD419) got.push(a & 0x1F, v); bus = v; } } });
  cpu.call(0xE000, { a: t, x: 0, y: 0, d: 0 }, { maxSteps: 100000 });
  d.init(t);
  let f = 0, init = got.splice(0);
  for (; f < 4000; f++) {
    d.play();
    if (m[0xE006]) cpu.call(0xE003, { d: 0 }, { maxSteps: 100000 });
    const want = init.concat(got.splice(0)); init = [];
    const page = Array.from(d.writes);
    if (want.join() !== page.join()) { console.log(`FAIL tune ${t} frame ${f}: the game writes ${want.join(' ')}, the page ${page.join(' ')}`); fails++; break; }
    if (!d.playing() !== !m[0xE006]) { console.log(`FAIL tune ${t} frame ${f}: tune_playing ${m[0xE006]}, playing() ${d.playing()}`); fails++; break; }
    if (!m[0xE006]) break;
  }
  frames += f;
  if (f >= 4000) { console.log(`FAIL tune ${t}: still playing after 4000 frames`); fails++; }
}
d.init(0); d.play(); d.play(); d.stop();
if (d.playing() || [4, 11, 18].some((r) => d.sid[r] & 1)) { console.log('FAIL stop() leaves a gate on or the tune playing'); fails++; }
console.log(`${list.length} tunes, ${frames} frames compared, ${fails} failures`);
process.exit(fails ? 1 : 0);
