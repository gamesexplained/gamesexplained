'use strict';
// Holds the Discoveries section on Fencing's standings: it runs the game's own scores ($2937) and
// standings_sort ($2A12) on the kit's 6502 over players' records set as bout_over ($2B2E) and
// both_lose ($2D29) leave them, and checks the scores and the order the page states.
const path = require('path');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const { CPU } = require(path.resolve(__dirname, '../../../kit/cpu/cpu6502.js'));
const g = game(__dirname);
const base = g.listing('parts/fencing/listing.json').ram;
const digit = n => 0x30 + n;
// A record is 11 bytes from $1020: the hits each player scored on its owner, then wins, then losses.
function play(mode, fencers, bouts) {
  const m = new Uint8Array(base);
  m[0x1003] = mode; m[0x1004] = fencers;
  for (let i = 0; i < 9 * 11; i++) m[0x1020 + i] = 0x30;
  const rec = (k, j) => 0x1020 + 11 * k + j;
  for (const [a, b, ha, hb, both] of bouts) {
    m[rec(b, a)] = digit(ha); m[rec(a, b)] = digit(hb);
    if (both) { m[rec(a, 10)]++; m[rec(b, 10)]++; continue; }
    const [w, l] = ha > hb ? [a, b] : [b, a];
    m[rec(w, 9)]++; m[rec(l, 10)]++;
  }
  const cpu = new CPU(m, { port: 0x35, io: { read: () => 0, write: () => {} } });
  cpu.call(0x2937, {}, { maxSteps: 1e6 });
  const score = [];
  for (let p = 0; p < fencers; p++) {
    const at = m[0x3BA4 + 2 * p] | m[0x3BA5 + 2 * p] << 8;
    score.push(Number((m[at + 0x18] << 8 | m[at + 0x17]).toString(16)));
  }
  let order = null;
  if (fencers > 1) {
    cpu.pc = 0x2A12; cpu.sp = 0xF0; cpu.run({ until: 0x2A88, maxSteps: 1e6 });
    order = []; for (let i = 0; i < fencers; i++) order.push(m[0x66 + 3 * i]);
  }
  return { score, order };
}
let bad = 0;
const want = (what, got, exp) => {
  if (JSON.stringify(got) !== JSON.stringify(exp)) { bad++; console.log(`${what}: got ${JSON.stringify(got)}, expected ${JSON.stringify(exp)}`); }
};
// Two joysticks: a win 5-h, for each h a loser can score.
const loser = [0, 80, 90, 0, 10];
for (let h = 0; h < 5; h++) want(`winner and loser on ${h}`, play(2, 2, [[0, 1, 5, h]]).score, [120, loser[h]]);
// Both lose: each recorded as hit five times by the other, a loss each, no win.
want('both lose', play(2, 2, [[0, 1, 5, 5, true]]).score, [20, 20]);
// Four players, one bout each pair is not needed: the sort puts the loser on one hit above the loser on four.
const four = play(2, 4, [[0, 1, 5, 1], [2, 3, 5, 4]]);
want('four players scores', four.score, [120, 80, 120, 10]);
want('four players order', four.order.indexOf(1) < four.order.indexOf(3), true);
// One joystick, against the droid (player 8): every lost bout scores 300 and 10 a hit, a double loss 350.
for (let h = 0; h < 5; h++) want(`droid wins 5-${h}`, play(1, 1, [[8, 0, 5, h]]).score, [300 + 10 * h]);
want('droid bout, both lose', play(1, 1, [[0, 8, 5, 5, true]]).score, [350]);
want('droid bout won 5-3', play(1, 1, [[0, 8, 5, 3]]).score, [450]);
if (bad) { console.log(`${bad} wrong`); process.exit(1); }
console.log('fencing scores and standings OK');
