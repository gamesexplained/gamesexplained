'use strict';
// Holds the sounds the pages play (their copies of /* port/flagman.js */, g.sub) to the game's own
// routines: each flag's tone, the miss's two tones and the 100 points fanfare's four are run once by
// the port and once by the game's code on the kit's SM5A, from the listing's bytes, entered where the
// game enters them (the call table's entry for a routine called with TRS alone, the routine itself
// for one called with SSR and TRS, at a later step with A set for the miss and the fanfare), and the
// two must switch the buzzer pin (R1) the same number of times, at the same moments counted from
// the start, to the cycle.
const path = require('path');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const { romFromListing, physical } = require(path.resolve(__dirname, '../../../kit/gnw/lockstep.js'));
const SM5A = require(path.resolve(__dirname, '../../../kit/gnw/sm5a.js'));
const g = game(__dirname);
g.sameBlock('port/flagman.js');
const { FlagmanPort } = g.run('how-it-works.html', 'port/flagman.js', 'FlagmanPort');
const rom = romFromListing(g.listing().ram);
const RET = physical(0x7FE);
// each sound: the port's routine, and the game's entries in turn, as [address, A]
const SOUNDS = [
  ['tone_flag_1', [[0x435, 0]]], ['tone_flag_2', [[0x433, 0]]], ['tone_flag_3', [[0x120, 0]]], ['tone_flag_4', [[0x10D, 0]]],
  ['miss_tone_once', [[0x121, 12], [0x436, 13]]],
  ['fanfare_once', [[0x10E, 12], [0x121, 12], [0x434, 11], [0x436, 13]]],
];
let fails = 0;
for (const [name, entries] of SOUNDS) {
  const pe = []; const P = FlagmanPort({ buzz: (level, T) => pe.push([level, T]) });
  const t0 = P.T; P.sub[name](); const plen = P.T - t0;
  const m = new SM5A(rom); m.ram.fill(0);
  const ge = []; m.onBuzzer = (level, clocks) => ge.push([level, clocks]);
  const c0 = m.cycles, k0 = m.clocks;
  for (const [entry, a] of entries) {
    m.acc = a; m.pc = physical(entry); m.cb = entry >> 10; m.rsub = true; m.stack = RET; m.skip = false; m.halt = false;
    let n = 0; while (m.pc !== RET && n++ < 200000) m.step();
  }
  const glen = m.cycles - c0;
  // the machine counts clocks, two to a cycle
  const pt = pe.map(([l, T]) => l + '@' + (T - t0)), gt = ge.map(([l, c]) => l + '@' + (c - k0) / 2);
  const same = pt.length === gt.length && pt.every((x, i) => x === gt[i]) && plen === glen;
  if (!same) fails++;
  console.log((same ? 'ok   ' : 'FAIL ') + name + ': ' + pe.length + ' edges in ' + plen + ' cycles' + (same ? '' : ' (the game: ' + ge.length + ' edges in ' + glen + ' cycles; port ' + pt.slice(0, 6).join(' ') + ', game ' + gt.slice(0, 6).join(' ') + ')'));
}
console.log(fails ? fails + ' FAILED' : 'all ok');
process.exit(fails ? 1 : 0);
