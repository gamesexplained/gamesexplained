'use strict';
// Holds Discoveries #penalty-life: hit_person's 500-point penalty ($2FB7, after its tune) and draw_hud
// ($2981), run on the kit's 6502. A drop below a multiple of 100,000 gives a life; one that stays
// above does not; the score stops at zero.
const path = require('path'), assert = require('assert');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const { CPU } = require(path.resolve(__dirname, '../../../kit/cpu/cpu6502.js'));
const base = game(__dirname).listing('parts/main/listing.json').ram;
const bcd = n => parseInt(String(n), 16);
function penalty(score) {
  const m = new Uint8Array(base), h = Math.floor(score / 100);
  m[0x9D] = bcd(Math.floor(h / 10000) % 100); m[0x9E] = bcd(Math.floor(h / 100) % 100); m[0x9F] = bcd(h % 100); m[0xA0] = 0;
  m[0xF6] = m[0x9E] & 0xF0; m[0x44] = 3; m[0x04] = 0x00; m[0x05] = 0xC0;
  const cpu = new CPU(m, { port: 0x35, io: { read: () => 0, write: () => {} } });
  cpu.call(0x2FB7, {}, { maxSteps: 1e5 }); cpu.call(0x2981, {}, { maxSteps: 1e5 });
  const dec = v => (v >> 4) * 10 + (v & 15);
  return { score: (dec(m[0x9D]) * 10000 + dec(m[0x9E]) * 100 + dec(m[0x9F])) * 100, lives: m[0x44] };
}
let n = 0;
for (let s = 0; s <= 400000; s += 100) {
  const r = penalty(s), after = Math.max(0, s - 500);
  assert.equal(r.score, after, `score from ${s}`);
  const crossed = Math.floor(after / 100000) !== Math.floor(s / 100000);
  assert.equal(r.lives, crossed ? 4 : 3, `lives from ${s}`);
  n++;
}
console.log(`PASS: ${n} penalties; a life on each drop below a multiple of 100,000`);
