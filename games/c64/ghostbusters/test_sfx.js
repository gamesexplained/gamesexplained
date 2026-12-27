#!/usr/bin/env node
// Hold the Music page's sound-effect player (reference/gb-sfx.js) to the game's own code: each of
// the five effects started by sfx_start ($3D24) and played by sfx_tick ($3BE9), once a frame, on
// kit/cpu/cpu6502.js with the game's bytes from listing.json, against the port, every write to
// the SID in order, every frame, until the effect ends. Also checks which effects the game starts
// and where (the JSR sfx_start sites and the Y each loads), as the Music page lists them.
//   node games/c64/ghostbusters/test_sfx.js
const fs = require('fs'), path = require('path'), assert = require('assert');
const { CPU } = require('../../../kit/cpu/cpu6502.js');
const { createSfxDriver } = require('./reference/gb-sfx.js');
const listing = JSON.parse(fs.readFileSync(path.join(__dirname, 'listing.json'), 'utf8'));
const ram = new Uint8Array(65536);
for (const r of listing.records) if (r.b) ram.set(r.b, r.a);
const data = { base: 0x3D5C, mem: Array.from(ram.subarray(0x3D5C, 0x3EBA)), freqHi: ram[0xEA83], loops: ram[0xEA7F] };

const frames = [];
for (let n = 0; n < 5; n++) {
  const M = ram.slice(), got = [];
  const io = { read: () => 0, write: (a, v) => { if (a >= 0xD400 && a < 0xD420) got.push(a - 0xD400, v); } };
  const cpu = new CPU(M, { port: 0x35, io });
  M[0xE8] = 0;                                     // sfx_ptr_hi: no effect playing
  cpu.call(0x3D24, { y: n });
  const d = createSfxDriver(data);
  d.init(n);
  assert.deepStrictEqual(d.writes.slice(2), got, `effect ${n}: sfx_start's writes`);
  let f = 0;
  while (M[0xE8] !== 0 && f < 2000) {
    got.length = 0;
    cpu.call(0x3BE9);
    d.play();
    assert.deepStrictEqual(d.writes, got, `effect ${n}, frame ${f}: the writes`);
    assert.strictEqual(d.playing(), M[0xE8] !== 0, `effect ${n}, frame ${f}: still playing`);
    f++;
  }
  assert(f < 2000, `effect ${n} ends`);
  frames.push(f);
}
// the game starts effects 0, 2 and 3, each from one place, and never 1 or 4
const starts = [];
for (let a = 0x0800; a < 0xFFF0; a++)
  if (ram[a] === 0x20 && ram[a + 1] === 0x24 && ram[a + 2] === 0x3D && ram[a - 2] === 0xA0) starts.push([a, ram[a - 1]]);
assert.deepStrictEqual(starts.map(([a, y]) => [a.toString(16), y]), [['7867', 2], ['8218', 0], ['867c', 3]]);
console.log(`OK - sound effects: 5 effects (${frames.join(', ')} frames) match sfx_start and sfx_tick write for write; the game starts 0, 2 and 3`);
