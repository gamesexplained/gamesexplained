#!/usr/bin/env node
// Holds music.html's effects player (the lw-sfx block, createSfxDriver) against the game's own code.
// The page carries only the effects engine ($F886-$FC94); here the same calls run on the kit's
// simulator over the whole of the game part's listing: sound_init ($F889), play_sound ($F88C) with
// X = the effect and Y = its voice, then sound_update ($F88F) once a frame until every voice is
// silent. Both must write the same values to the same SID registers in the same order every
// frame, and every effect must open a gate. It also checks the page's list against the game:
// each effect it says the game plays is asked for by a call to play_sound with that X and Y, the
// three it says are never played are asked for by none, and effect 0 ends at once.
// createSfxDriver is made from its source text alone, as the AudioWorklet makes it.
//   node games/c64/lethal-weapon/test_sfx.js
const path = require('path'), vm = require('vm'), ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const kit = require(path.join(ROOT, 'kit/cpu/cpu6502.js')), { CPU } = kit;
const g = game(__dirname);
g.sameBlock('lw-sfx');
const B = g.run('music.html', 'lw-sfx', 'createSfxDriver', 'LW_SFX', 'LW_SFX_CODE');
const make = vm.runInNewContext('(' + B.createSfxDriver.toString() + ')', { atob: s => Buffer.from(s, 'base64').toString('binary') });
const L = g.listing('parts/game/listing.json');
let bad = 0, frames = 0;
const fail = (...w) => { if (bad++ < 10) console.log('DIFFERS', ...w); };
if (Buffer.from(B.LW_SFX_CODE, 'base64').compare(Buffer.from(L.ram.slice(0xF886, 0xFC95)))) fail('the page\'s engine bytes are not the listing\'s');
// every LDX #x / LDY #y / JSR play_sound in the game's code
const calls = new Set(), starts = new Set((L.listing.records || L.listing).filter(r => r.m).map(r => r.a));
for (let a = 0x0800; a < 0xFFF0; a++) {
  const m = L.ram;
  if (m[a] === 0xA2 && m[a + 2] === 0xA0 && m[a + 4] === 0x20 && m[a + 5] === 0x8C && m[a + 6] === 0xF8 && starts.has(a) && starts.has(a + 2) && starts.has(a + 4)) calls.add(m[a + 1] + ',' + m[a + 3]);
}
B.LW_SFX.forEach(([name, x, y], t) => {
  const never = /Never/.test(name);
  if (never && [...calls].some(c => +c.split(',')[0] === x)) fail(name, 'is called by the game');
  if (!never && !calls.has(x + ',' + y)) fail(name, 'no call to play_sound with X=' + x + ' Y=' + y);
  const m = L.ram.slice(); let w = [], bus = 0;
  const io = { read(a) { if (a >= 0xD400 && a < 0xD800) return bus; throw new Error('read $' + a.toString(16)); },
               write(a, v) { if (a >= 0xD400 && a < 0xD800) { const r = a & 0x1F; bus = v; if (r < 25) w.push(r, v); return; } throw new Error('write $' + a.toString(16)); } };
  const cpu = new CPU(m, { port: 0x35, io });
  const drv = make({ code: B.LW_SFX_CODE, list: B.LW_SFX }, kit);
  drv.init(t);
  cpu.call(0xF889, { a: 0, x: 0, y: 0 }, { maxSteps: 200000 }); cpu.call(0xF88C, { a: 0, x, y }, { maxSteps: 200000 });
  if (w.join() !== drv.writes.join()) fail(name, 'start');
  let gate = w.some((v, i) => i % 2 === 0 && [4, 11, 18].includes(v) && (w[i + 1] & 1));
  for (let f = 0; f < 600 && (m[0xFA50] | m[0xFA51] | m[0xFA52]); f++) {
    w = []; drv.readback(0, 0, bus); drv.play(); cpu.call(0xF88F, { a: 0, x: 0, y: 0 }, { maxSteps: 200000 }); frames++;
    gate = gate || w.some((v, i) => i % 2 === 0 && [4, 11, 18].includes(v) && (w[i + 1] & 1));
    if (w.join() !== drv.writes.join()) { fail(name, 'frame ' + f, w.join(), '|', drv.writes.join()); break; }
  }
  if (drv.playing()) fail(name, 'still playing after the game\'s engine stopped');
  if (!gate) fail(name, 'opened no gate');
});
// effect 0: a lone end mark
{ const m = L.ram.slice(); const cpu = new CPU(m, { port: 0x35, io: { read: () => 0, write() {} } });
  cpu.call(0xF889, {}, { maxSteps: 200000 }); cpu.call(0xF88C, { x: 0, y: 0 }, { maxSteps: 200000 });
  cpu.call(0xF88F, {}, { maxSteps: 200000 });
  if (m[0xFA50] | m[0xFA51] | m[0xFA52]) fail('effect 0 is still playing after one frame'); }
console.log(`${B.LW_SFX.length} effects, ${frames} frames, ${calls.size} kinds of call to play_sound: ` + (bad ? bad + ' differences' : 'every write matches the game\'s code'));
process.exit(bad ? 1 : 0);
