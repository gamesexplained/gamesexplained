'use strict';
// Holds index.html's port of the game's period, chefPeriod (game_start $02D2, after_point $0500), to
// the chip: the game, rebuilt from listing.json, runs on the kit's SM5A from a score set just below
// each ten, from 0 to 999 and past it, and after each point the period it leaves in $00 and $01 must be
// the port's for that score, reached from the same period the port gives the score before.
const path = require('path');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const g = game(__dirname);
const { chefPeriod } = g.run('index.html', 'speed', 'chefPeriod');
g.lib('sm5a'); const SM5A = globalThis.SM5A;
const L = g.listing(), step = pl => ((pl >> 1 ^ pl) & 1 ? 0 : 0x20) | (pl >> 1 & 0x1f);
const order = []; let pl = 0; for (let i = 0; i < 63; i++) { order.push(pl); pl = step(pl); }
const rom = new Uint8Array(0x740), phys = [];
for (let page = 0; page < 29; page++) for (let i = 0; i < 64; i++) {
  const p = page * 64 + (i < 63 ? order[i] : 0x3f); rom[p] = L.ram[page * 64 + i]; phys[page * 64 + i] = p;
}
const m = new SM5A(rom); m.alpha = 1; m.beta = 1;
const HZ = 16384;
m.run(HZ); m.rows[2] = 1; m.run(1.2 * HZ); m.rows[2] = 0; m.run(HZ); m.rows[2] = 4; m.run(0.3 * HZ); m.rows[2] = 0; m.run(2 * HZ);
const base = m.save();
// catch_point ($0240) adds the point; run it on a copy with the score and the period set, to the game's loop ($02EF)
let cases = 0, bad = 0;
for (let s = 0; s < 1000; s++) {
  const c = SM5A.load(rom, base); c.alpha = 1; c.beta = 1; c.halt = false;
  const p = chefPeriod(s);
  c.ram[0x40] = Math.floor(s / 100); c.ram[0x41] = Math.floor(s / 10) % 10; c.ram[0x42] = s % 10;
  c.ram[0x00] = p >> 4; c.ram[0x01] = p & 15; c.ram[0x3a] &= ~1; c.ram[0x3c] = 0;
  c.pc = phys[0x0240]; c.skip = false; c.rsub = false;
  let n = 0; c.step(); while (c.pc !== phys[0x02EF] && n++ < 200000) c.step();
  const got = c.ram[0x00] * 16 + c.ram[0x01], want = chefPeriod(s + 1);
  cases++; if (got !== want) { bad++; if (bad < 5) console.log('after ' + (s + 1) + ' points the chip has ' + got + ', the port ' + want); }
}
console.log(cases + ' scores, ' + bad + ' differ');
if (bad || cases < 1000) process.exit(1);
