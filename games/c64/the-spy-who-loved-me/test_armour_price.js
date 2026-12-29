'use strict';
// Holds Discoveries #armour-price: the chart's spyArmourPrice against show_item's own arithmetic
// ($44BC-$44CA in the overlay) run on the kit's 6502 for every armour value.
const path = require('path'), assert = require('assert');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const { CPU } = require(path.resolve(__dirname, '../../../kit/cpu/cpu6502.js'));
const g = game(__dirname);
const { spyArmourPrice } = g.run('discoveries.html', 'spyArmourPrice', 'spyArmourPrice');
const ram = g.listing('parts/overlay/listing.json').ram;
for (let a = 0; a < 256; a++) {
  const m = new Uint8Array(ram); m[0x96F0] = a;
  const cpu = new CPU(m, { port: 0x35, io: { read: () => 0, write: () => {} } });
  cpu.pc = 0x44BC; cpu.sp = 0xF0; cpu.run({ until: 0x44CD, maxSteps: 100 });
  const v = m[0x40C9];
  assert.equal(spyArmourPrice(a), (v >> 4) * 10 + (v & 15), `armour ${a}`);
}
console.log('PASS: 256 armour prices match show_item');
