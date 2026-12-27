'use strict';
// Holds the speed chart on the How it works page (its copy of /* port/ball.js */: set_period and
// slow_start, g.sub) to the game's own code: for every score from 0 to 9999, in Game A and in Game B,
// the port's two routines and the game's (set_period at $0500, then slow_start at $0680, run on the
// kit's SM5A from the listing's bytes) must leave the same period in period_lo and period_hi
// ($26, $27). It also holds the facts the page states: 30 at 0 in Game A, 25 at 5, 17 at 10, 3 at
// 390 and 8 at 400 and at 1,000; 18 at 0 in Game B; never below 3.
const path = require('path');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const { romFromListing, physical } = require(path.resolve(__dirname, '../../../kit/gnw/lockstep.js'));
const SM5A = require(path.resolve(__dirname, '../../../kit/gnw/sm5a.js'));
const g = game(__dirname);
const { BallPort } = g.run('how-it-works.html', 'port/ball.js', 'BallPort');
const rom = romFromListing(g.listing().ram);
const RET = physical(0x3BF);
function chip(score, key) {
  const m = new SM5A(rom); m.ram.fill(0); m.ram[0x2a] = key;
  String(score).padStart(4, '0').split('').forEach((d, i) => { m.ram[4 + i] = +d; });
  for (const entry of [0x500, 0x680]) {
    m.pc = physical(entry); m.cb = 1; m.rsub = true; m.stack = RET; m.skip = false; m.halt = false;
    let n = 0; while (m.pc !== RET && n++ < 1000) m.step();
  }
  return m.ram[0x27] * 16 + m.ram[0x26];
}
function port(score, key) {
  const P = BallPort({}); P.M[0x2a] = key;
  String(score).padStart(4, '0').split('').forEach((d, i) => { P.M[4 + i] = +d; });
  P.sub.set_period(); P.sub.slow_start(); return P.M[0x27] * 16 + P.M[0x26];
}
let fails = 0, low = 99;
for (const [name, key] of [['Game A', 4], ['Game B', 2]]) {
  let bad = 0;
  for (let s = 0; s < 10000; s++) { const a = port(s, key), b = chip(s, key); if (a !== b) { if (bad++ < 3) console.log('FAIL ' + name + ' at ' + s + ': port ' + a + ', game ' + b); } low = Math.min(low, a); }
  fails += bad; console.log((bad ? 'FAIL ' : 'ok   ') + name + ': the period for every score from 0 to 9999' + (bad ? ', ' + bad + ' differ' : ''));
}
const want = [[0, 4, 30], [5, 4, 25], [10, 4, 17], [100, 4, 16], [390, 4, 3], [400, 4, 8], [1000, 4, 8], [0, 2, 18], [300, 2, 15], [30, 4, 15]];
for (const [s, key, p] of want) { const a = port(s, key); if (a !== p) { fails++; console.log('FAIL ' + (key === 4 ? 'Game A' : 'Game B') + ' at ' + s + ': period ' + a + ', the page says ' + p); } }
if (low !== 3) { fails++; console.log('FAIL the lowest period is ' + low + ', the page says 3'); }
console.log(fails ? fails + ' FAILED' : 'all ok');
process.exit(fails ? 1 : 0);
