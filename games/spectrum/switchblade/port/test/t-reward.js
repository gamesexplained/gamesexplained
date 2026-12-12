'use strict';
// The rewards checked alone against the game's code (check.js), on the moments the sessions pick
// something up (reward, $98B6): with every type of thing in turn (A), each with the panel's
// letters and the Fireblade's count set from a seeded sequence, so that a letter that finishes
// EXTRA or BONUS, the sixteenth piece of the Fireblade, a bullet shield with bare hands and the
// meter's reset shields all come up; and letter ($9997) the same way, each of the ten letters.
const { check, prefetch, entries } = require('./check.js');
const REWARD = 0x98B6;
prefetch([REWARD], { play: 'mix' });
const cases0 = entries(REWARD, -1, { play: 'mix' });
// the panel: each word's letters lit ($47) or not ($42), all five lit some of the time; the
// Fireblade's count 0 to 15, often 15; bare hands some of the time
function panel(c, rnd) {
  for (const word of [0x5AE9, 0x5AF2]) {
    const all = rnd(3) === 0;
    for (let k = 0; k < 5; k++) c.M[word + k] = all || rnd(2) ? 0x47 : 0x42;
  }
  c.M[0x664E] = rnd(2) ? 15 : rnd(16);
  if (!rnd(3)) c.M[0x664B] = 0;
}
let fails = 0, k = 0;
fails += check({ name: 'reward (every type)', entry: REWARD, play: 'mix', cases0, cases: 0x20 * 6, setup: (c, rnd) => {
  c.regs.a = k++ % 0x20;
  panel(c, rnd);
} }).fails;
// letter: HL at the template's second byte, as reward leaves it
fails += check({ name: 'letter (each letter)', entry: 0x9997, play: 'mix', cases0, cases: 10 * 6, setup: (c, rnd) => {
  const t = 7 + k++ % 10;
  c.regs.a = t;
  const tpl = c.M[0x7200 + t * 2] | c.M[0x7201 + t * 2] << 8;
  c.regs.h = (tpl + 1) >> 8; c.regs.l = (tpl + 1) & 255;
  panel(c, rnd);
}, outs: [] }).fails;
process.exitCode = fails ? 1 : 0;
