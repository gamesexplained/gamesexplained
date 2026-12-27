'use strict';
// Holds the sounds the How it works page plays (its copy of /* port/ball.js */, g.sub) to the
// game's own routines: each of the five is run once by the port and once by the game's code on the
// kit's SM5A, from the listing's bytes, and the two must switch the buzzer pin (R1) the same number
// of times, at the same moments counted from the start, to the cycle.
const path = require('path');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const { romFromListing, physical } = require(path.resolve(__dirname, '../../../kit/gnw/lockstep.js'));
const SM5A = require(path.resolve(__dirname, '../../../kit/gnw/sm5a.js'));
const g = game(__dirname);
g.sameBlock('port/ball.js');
const { BallPort } = g.run('how-it-works.html', 'port/ball.js', 'BallPort');
const rom = romFromListing(g.listing().ram);
const RET = physical(0x3BF);
// each sound: the port's routine, and where the game's code enters it (the call table's entry for a
// helper the caller reaches with TRS, the routine itself for one reached with SSR and TRS)
const SOUNDS = [['outer_beep', 0x436], ['middle_beep', 0x434], ['inner_beep', 0x437], ['catch_sound', 0x09B], ['crash_sound', 0x29E]];
let fails = 0;
for (const [name, entry] of SOUNDS) {
  const pe = []; const P = BallPort({ buzz: (level, T) => pe.push([level, T]) });
  const t0 = P.T; P.sub[name](); const plen = P.T - t0;
  const m = new SM5A(rom); m.ram.fill(0);
  const ge = []; m.onBuzzer = (level, clocks) => ge.push([level, clocks]);
  m.pc = physical(entry); m.cb = entry >> 10; m.rsub = true; m.stack = RET; m.skip = false; m.halt = false;
  const c0 = m.cycles, k0 = m.clocks; let n = 0; while (m.pc !== RET && n++ < 100000) m.step();
  const glen = m.cycles - c0;
  // the machine counts clocks, two to a cycle
  const pt = pe.map(([l, T]) => l + '@' + (T - t0)), gt = ge.map(([l, c]) => l + '@' + (c - k0) / 2);
  const same = pt.length === gt.length && pt.every((x, i) => x === gt[i]) && plen === glen;
  if (!same) fails++;
  console.log((same ? 'ok   ' : 'FAIL ') + name + ': ' + pe.length + ' edges in ' + plen + ' cycles' + (same ? '' : ' (the game: ' + ge.length + ' edges in ' + glen + ' cycles; port ' + pt.slice(0, 6).join(' ') + ', game ' + gt.slice(0, 6).join(' ') + ')'));
}
console.log(fails ? fails + ' FAILED' : 'all ok');
process.exit(fails ? 1 : 0);
