#!/usr/bin/env node
// Hold music.html's effects player (the lb-sfx block, createLbSfxDriver) against the game's own code.
// The page starts each effect with sound_init ($A8E4) and the effect's routine, then once a frame
// tick_timers ($089B) and step_holed_jingle ($AA47). Here the same calls run on the kit's simulator
// over the listing's memory, and both sides must write the same values to the same sound registers
// in the same order on every frame. Every effect must open a gate. It also checks that record 9 of
// sound_instruments, the one sfx_beep ($AB79) plays, is all zeros, as the Sound and Discoveries
// tabs say. createLbSfxDriver is made from its source text alone, as the AudioWorklet makes it.
const path = require('path'), vm = require('vm'), ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const kit = require(path.join(ROOT, 'kit/cpu/cpu6502.js')), { CPU } = kit;
const g = game(__dirname);
const B = g.run('music.html', 'lb-sfx', 'createLbSfxDriver', 'LB_SFX');
const make = vm.runInNewContext('(' + B.createLbSfxDriver.toString() + ')', { atob: s => Buffer.from(s, 'base64').toString('binary') });
const L = g.listing();
const ram = Buffer.from(L.ram).toString('base64');
let bad = 0;
const fail = (...w) => { if (bad++ < 10) console.log('DIFFERS', ...w); };
if (L.ram.slice(0xA879 + 72, 0xA879 + 80).some(v => v)) fail('record 9 of sound_instruments is not empty');
B.LB_SFX.forEach(([name, at], t) => {
  const m = new Uint8Array(L.ram), w = [];
  let bus = 0;
  const io = {
    read(a) { return a >= 0xD400 && a < 0xD800 ? bus : 0; },
    write(a, v) { if (a >= 0xD400 && a < 0xD800) { const r = (a - 0xD400) & 31; bus = v; if (r < 25) w.push(r, v); } },
  };
  const cpu = new CPU(m, { port: { dir: 0x2F, data: 0x35 }, io });
  const call = a => cpu.call(a, {}, { maxSteps: 200000 });
  const drv = make({ ram, list: B.LB_SFX }, kit);
  drv.init(t);
  m.fill(0, 0xC011, 0xC041); m[0xA973] = 0; m[0xC163] = 8; m[0xC06B] = 0x1B;
  call(0xA8E4); call(at);
  if (w.join() !== drv.writes.join()) fail(name, 'start', w.join(), '|', drv.writes.join());
  let gates = w.some((v, i) => i % 2 === 0 && [4, 11, 18].includes(v) && (w[i + 1] & 1));
  for (let f = 0; f < 100; f++) {
    w.length = 0; drv.readback(0, 0, bus); drv.play();
    call(0x089B); call(0xAA47);
    if (w.join() !== drv.writes.join()) fail(name, 'frame ' + f, w.join(), '|', drv.writes.join());
  }
  if (!gates) fail(name, 'opened no gate');
});
console.log(`${B.LB_SFX.length} effects, 100 frames each: ` + (bad ? bad + ' differences' : 'every write matches the game\'s code, and record 9 is empty'));
process.exit(bad ? 1 : 0);
