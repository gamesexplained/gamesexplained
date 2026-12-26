'use strict';
// Holds the time limits the How it works page shows (section 03: the bar times it writes in its
// script, B for Game B by the score's tens digit and A for Game A) to the game: Game B started on the
// kit's SM5A from the listing's bytes and on the page's port, the score's tens digit set as the first
// number shows, and the time between two bars measured on both. They must agree with each other within
// 2 cycles (the port is looked at between its blocks, the chip between its instructions; that the two
// keep the same time to the cycle is test_play.js's lockstep) and with the page's figure to the
// millisecond. Game A's bar is measured the same way.
const path = require('path'), fs = require('fs');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const { romFromListing } = require(path.resolve(__dirname, '../../../kit/gnw/lockstep.js'));
const SM5A = require(path.resolve(__dirname, '../../../kit/gnw/sm5a.js'));
const g = game(__dirname);
g.sameBlock('port/flagman.js');
const { FlagmanPort } = g.run('how-it-works.html', 'port/flagman.js', 'FlagmanPort');
const rom = romFromListing(g.listing().ram);
const page = fs.readFileSync(path.join(__dirname, 'how-it-works.html'), 'utf8');
const B = JSON.parse(page.match(/const B = (\[[^\]]*\]), A = ([\d.]+);/)[1]), A = +page.match(/const B = \[[^\]]*\], A = ([\d.]+);/)[1];
const HZ = 16384;
// a machine with keys: start the game, set the tens as the bars first fill, and time two bars
function chip() { const m = new SM5A(rom); m.alpha = 1; m.beta = 1; return { M: m.ram, T: () => m.cycles, run: n => m.run(n), key: (r, k) => { m.rows[r] = k; } }; }
function port() { const st = [0, 0, 0]; const P = FlagmanPort({ keys: rows => (rows & 2 ? st[1] : 0) | (rows & 4 ? st[2] : 0) }); return { M: P.M, T: () => P.T, run: n => P.runFor(n), key: (r, k) => { st[r] = k; } }; }
function barTime(x, gameKey, tens) {
  x.run(HZ); x.key(2, 1); x.run(1.3 * HZ); x.key(2, 0); x.run(HZ); x.key(2, gameKey); x.run(0.3 * HZ); x.key(2, 0);
  let set = false, last = x.M[0x3b], times = [];
  const end = x.T() + 30 * HZ;
  while (x.T() < end && times.length < 5) {
    x.run(1);
    if (!set && x.M[0x3b] === 5) { x.M[6] = tens; set = true; }
    const b = x.M[0x3b]; if (b !== last && b < 5) times.push(x.T()); last = b;
  }
  // the bars from 4 to 3, 3 to 2 and 2 to 1 (the last, to 0, ends on another path), the shortest: a bar
  // that a clock second falls in also adds the second
  return Math.min(times[1] - times[0], times[2] - times[1], times[3] - times[2]);
}
let fails = 0;
for (let t = 0; t <= 6; t++) {
  const c = barTime(chip(), 2, t), p = barTime(port(), 2, t), s = c / HZ;
  const ok = Math.abs(c - p) <= 2 && Math.abs(s - B[t]) < 0.0015;
  if (!ok) fails++;
  console.log((ok ? 'ok   ' : 'FAIL ') + 'Game B at ' + t * 10 + '-' + (t < 6 ? t * 10 + 9 : 99) + ': a bar ' + c + ' cycles (' + s.toFixed(4) + ' s), the port ' + p + ', the page ' + B[t]);
}
{
  const c = barTime(chip(), 4, 0), p = barTime(port(), 4, 0), s = c / HZ, ok = Math.abs(c - p) <= 2 && Math.abs(s - A) < 0.0015;
  if (!ok) fails++;
  console.log((ok ? 'ok   ' : 'FAIL ') + 'Game A: a bar ' + c + ' cycles (' + s.toFixed(4) + ' s), the port ' + p + ', the page ' + A);
}
console.log(fails ? fails + ' FAILED' : 'all ok');
process.exit(fails ? 1 : 0);
