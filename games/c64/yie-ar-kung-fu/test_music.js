'use strict';
// Holds the music player's driver (yar-music) to the game's own calls. The game's side starts each
// tune as start_bout_tune does and makes one call a frame, on the kit's 6502 from listing.json; the
// player's side is createDriver from its source text alone, as the worklet makes it. Every write to
// the sound chip must be the same, in order, for every tune and effect; the loops the page gives must
// repeat write for write; and every button must be heard.
const path = require('path'), assert = require('assert'), vm = require('vm');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const C64Cpu = require(path.resolve(__dirname, '../../../kit/cpu/cpu6502.js'));
const g = game(__dirname);
const P = g.run('how-it-works.html', 'yar-music', 'yarDriver', 'YAR_TAPE', 'YAR_TUNES', 'YAR_LOOPS', 'YAR_EFFECTS', 'yarBytes');
g.lib('sid');
const L = g.listing(), tape = P.yarBytes(P.YAR_TAPE);
assert.strictEqual(tape.length, 0xD00);
const make = vm.runInNewContext('(' + P.yarDriver + ')', {});
const all = P.YAR_TUNES.concat(P.YAR_EFFECTS);
let frames = 0, compared = 0;
all.forEach(([cmd, name], i) => {
  const d = make({ drv: L.ram.slice(0x8000, 0x9DFD), tape, list: all.map(t => t[0]) }, C64Cpu);
  const loop = P.YAR_LOOPS[cmd], N = loop ? loop.from + 2 * loop.period : 3000;
  // the game's side
  const m = L.ram.slice(); let w = [];
  if (cmd === 'tape') m.set(tape, 0xA000);
  const cpu = new C64Cpu.CPU(m, { port: 0x35, io: { read: () => 0, write: (a, v) => { if (a < 0xD419) w.push(a - 0xD400, v); } } });
  if (cmd === 'tape') { w.push(0x18, 15); cpu.call(0xA000, {}); }
  else for (const [y, x] of [[2, 0], [8, 7], [6, 15], [cmd, 0]]) cpu.call(0x8000, { a: 0, x, y });
  d.init(i);
  const heard = [], E = globalThis.C64Sid.engine(), chip = E.createSID(8000, {});
  let loud = 0, over = false, f = 0;
  for (; f < N && !over; f++) {
    if (cmd === 'tape') cpu.call(0xA04E, {}); else { cpu.call(0x8000, { a: 0, x: 0, y: 0 }); }
    d.play();
    assert.deepStrictEqual(Array.from(d.writes), w, `${name}, frame ${f}`);
    assert.strictEqual(d.times.length * 2, d.writes.length);
    compared += w.length / 2; heard.push(w.join()); w = [];
    for (let k = 0; k < d.writes.length; k += 2) chip.write(d.writes[k], d.writes[k + 1]);
    chip.skip(19656);
    loud = Math.max(loud, ...chip.V.map(v => v.env));
    if (!d.playing()) over = true;
    assert.ok(d.sid[0x18] & 15 || over, `${name}, frame ${f}: the chip's volume is 0`);
  }
  frames += f;
  assert(loud > 20, name + ' is silent');
  if (loop) { assert(!over, name + ' ended'); for (let k = loop.from; k < loop.from + loop.period; k++) assert.strictEqual(heard[k], heard[k + loop.period], `${name} does not repeat at ${k}`); }
  else if (cmd !== 0x2E && cmd !== 0x22) assert(over, name + ' does not end');
  d.stop(); assert(!d.playing());
});
console.log(`ok - ${all.length} tunes and effects, ${frames} frames, ${compared} writes the same as the game's`);
