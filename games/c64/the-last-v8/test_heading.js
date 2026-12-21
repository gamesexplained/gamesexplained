'use strict';
// Holds controls.html's heading widget (v8Heading) against the game's own routines run on the kit's
// 6502 over the listing's memory: for every pair of speeds from -40 to 40 on each axis, the four
// speeds are stored at $0350-$0353 and car_heading ($0365) is set to a marker, then
// heading_quadrant ($1496) is called and, when it returns Y = 1, heading_divide ($14D6) and
// heading_angle ($1538), as update_heading ($13E2) does over its two passes. The heading the game
// leaves in $0365 must be the page's, the marker included when the car stands still.
const path = require('path');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const { CPU } = require(path.resolve(__dirname, '../../../kit/cpu/cpu6502.js'));
const g = game(__dirname);
const { v8Heading } = g.run('controls.html', 'v8-heading', 'v8Heading');
const ram = g.listing().ram;
let bad = 0, n = 0;
for (let x = -40; x <= 40; x++) for (let y = -40; y <= 40; y++) {
  const m = ram.slice();
  const cpu = new CPU(m, { port: 0x36, io: { read: () => 0, write: () => {} } });
  const r = x > 0 ? x : 0, l = x < 0 ? -x : 0, d = y > 0 ? y : 0, u = y < 0 ? -y : 0;
  m[0x0350] = r; m[0x0351] = l; m[0x0352] = d; m[0x0353] = u; m[0x0365] = 0x77;
  const q = cpu.call(0x1496, {}, { maxSteps: 1e5 });
  if (cpu.y === 1) { cpu.call(0x14D6, {}, { maxSteps: 1e6 }); cpu.call(0x1538, {}, { maxSteps: 1e6 }); }
  const want = m[0x0365], got = v8Heading(ram, r, l, d, u, 0x77);
  n++;
  if (want !== got) { if (bad < 10) console.log(`speeds x ${x} y ${y}: game ${want}, page ${got}`); bad++; }
}
console.log(bad ? `${bad} of ${n} differ` : `all ${n} pairs of speeds agree with the game`);
process.exit(bad ? 1 : 0);
