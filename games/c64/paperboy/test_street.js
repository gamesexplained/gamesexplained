#!/usr/bin/env node
// Walk the street on both implementations. Start at the first top-of-frame
// pass, then keep the bike upright so every strip and every path is reached.
'use strict';
const assert = require('assert');
const { game, differ } = require('../../../kit/scripts/port_check.js');
globalThis.C64Cpu = require('../../../kit/cpu/cpu6502.js');
globalThis.C64Machine = require('../../../kit/c64/machine.js');
const g = game(__dirname);
const { pb } = g.run('how-it-works.html', 'pb-game', 'pb');
const { streetPort } = g.run('play.html', 'port/street.js', 'streetPort');
const start = pb.start(g.listing().ram).ram;
const ref = Buffer.from(start), js = Buffer.from(start);
const cpu = new C64Cpu.CPU(ref, { port: 0x34 }), street = streetPort(js, {});
const expected = ref.subarray(512), actual = js.subarray(512);
let calls = 0, hits = 0, pieces = new Set(), seed = 23;
const roll = limit => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) % limit;
function check(a) {
  // sort_sprites leaves carry set for check_rider_hit. Only the 6502 leaves
  // return addresses on its stack, so compare zero page and $0200 onwards.
  cpu.call(a, { p: 0x25, sp: 255 });
  street[a]();
  calls++;
  if (!expected.equals(actual) || !ref.subarray(0, 256).equals(js.subarray(0, 256))) {
    const d = differ(ref, js, [[0, 255], [512, 65535]]);
    assert.fail('Call ' + calls + ' at $' + a.toString(16) + ' differs at $' + d.toString(16)
      + ': expected ' + ref[d] + ', got ' + js[d]);
  }
}
for (const day of [0, 6]) {
  ref.set(start); js.set(start);
  for (let d = 0; d <= day; d++) {
    ref[0x107c] = js[0x107c] = d;
    check(0x107d);
  }
  check(0x11f0);
  for (let n = 0; pb.row({ram: ref}) < 965; n++) {
    assert(n < 9000);
    const speed = 1 + roll(2), fraction = roll(256), x = 45 + roll(275);
    const papers = roll(4), y = 75 + roll(130);
    for (const m of [ref, js]) {
      m[0x35c1] = fraction; m[0x35c2] = speed;
      m[0x36fb] = x; m[0x36fc] = x >> 8; m[0x36ff] = y;
      m[0x36f4] = papers & 1; m[0x36f5] = papers >> 1;
      m[0x359b] = 0;
    }
    check(0x2b39);
    check(0x17de);
    check(0x3c67);
    check(0x119b);
    hits += js[0x359b];
    for (let i = 0; i < js[0x35d3] - js[0x3e96]; i++) pieces.add(js[0x3f54 + i]);
  }
}
// A restart advances the strip ring eight pixels per pass with the screen blanked.
ref.set(start); js.set(start);
ref[0x35c2] = js[0x35c2] = 8;
ref[0x358f] = js[0x358f] = 1;
for (let i = 0; i < 650; i++) check(0x2b39);
// The finish advances past Sunday. Its extra list starts inside the saved
// tables at $0610, ending with the fourth byte ($ff).
ref[0x107c] = js[0x107c] = 7;
check(0x107d);
assert.strictEqual(js[0x1091] | js[0x1092] << 8, 0x610);
assert(pieces.size > 75 && hits > 0, pieces.size + ' pieces, ' + hits + ' hits');
console.log('Paperboy street: ' + calls + ' calls agree, ' + pieces.size + ' pieces, ' + hits + ' hits');
