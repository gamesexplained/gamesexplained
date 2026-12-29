#!/usr/bin/env node
// Hold the hall of fame on discoveries.html (the block ur-hof-port) to the game's own enter_hiscore
// ($17F8), run in the kit's 6502 simulator on the committed listing.json. After each game's end the
// table, the status line's best score and the place must be the same, byte for byte:
// - every score from 0 to 200,000 in steps of 5 on the table the game loads with;
// - 20,000 tables of random scores, most of them close to the new one, with random waves and lives in
//   $24 and $25, which an equal score is compared with once its digits run out;
// - both again with $C0 (CPY) at $181B in place of $C9 (CMP), the correction the page offers, where
//   the place must also be the right one: under every higher score, and above an equal one.
// The rules the page states are held too: a score never goes below a lower one; one that goes above a
// higher one shares with it a pair of digits of 16 or more and every pair before; and the greatest
// loss is 95 points below 160,000 and 9,995 from there to 999,999.
// print_string and enter_letter return at once: they draw, and wait for the stick.
// It exits 1 on any difference.
//   node games/c64/uridium/test_hall_of_fame.js
'use strict';
const path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const { game, differ } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const { CPU } = require(path.join(ROOT, 'kit/cpu/cpu6502.js'));
const g = game(__dirname);
const { urEnterHiscore } = g.run('discoveries.html', 'ur-hof-port', 'urEnterHiscore');
const BASE = g.listing().ram;
BASE[0x191A] = BASE[0xB295] = 0x60;
const LETTERS = [0x52, 0x28, 0x28];                 // the first as set below, and the two dots enter_hiscore puts there
BASE[0x38BC] = LETTERS[0];
const TABLE = [[0x35F0, 0x369F], [0x352A, 0x3536]];

let seed = 20261223;
const r = n => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) % n; };
const put = (M, a, n) => { const s = String(n).padStart(8, '0'); for (let i = 0; i < 4; i++) M[a + i] = parseInt(s.substr(2 * i, 2), 16); };
const pair = (n, i) => +String(n).padStart(8, '0').substr(2 * i, 2);
let cases = 0, misplaced = 0;
const lost = [0, 0];
const fail = msg => { console.log('FAIL - ' + msg); process.exit(1); };

function check(table, score, waves, lives, fixed) {
  const M = BASE.slice();
  if (fixed) M[0x181B] = 0xC0;
  table.forEach((n, i) => put(M, 0x35F0 + 22 * i + 18, n));
  put(M, 0x20, score); M[0x24] = waves; M[0x25] = lives;
  const P = M.slice(), what = `${score} on ${table.join(' ')}, $24 ${waves}, $25 ${lives}${fixed ? ', corrected' : ''}`;
  new CPU(M).call(0x17F8, {}, { maxSteps: 100000 });
  const { place } = urEnterHiscore(P, LETTERS, fixed);
  if (place !== M[0x85]) fail(`${what}: place ${place}, the game's ${M[0x85]}`);
  const at = differ(P, M, TABLE);
  if (at >= 0) fail(`${what}: $${at.toString(16)} is ${P[at]}, the game's ${M[at]}`);
  cases++;
  if (fixed) {
    const right = 1 + table.filter(n => n > score).length;
    if (place !== right) fail(`${what}: corrected, place ${place} and not ${right}`);
    return;
  }
  table.forEach((n, i) => {
    if (i + 1 < place && n < score) fail(`${what}: went below ${n}`);
    if (i + 1 < place || n <= score) return;
    misplaced++;
    let k = 0;
    while (pair(n, k) === pair(score, k) && pair(n, k) < 16) k++;
    if (pair(n, k) !== pair(score, k)) fail(`${what}: went above ${n} with no pair of 16 or more in common`);
    if (n < 1000000) { const b = n < 160000 ? 0 : 1; lost[b] = Math.max(lost[b], n - score); }
  });
}

const LOADED = [12000, 11000, 10000, 9000, 8000, 7000, 6000, 5000];
for (const fixed of [false, true]) {
  for (let n = 0; n <= 200000; n += 5) check(LOADED, n, 0, 0, fixed);
  for (let i = 0; i < 20000; i++) {
    const top = [20000, 160000, 1000000, 10000000][i & 3], score = 5 * r(top / 5);
    const near = [100, 1000, 10000, top];
    const table = Array.from({ length: 8 }, () => r(12) ? Math.min(9999995, Math.max(0, score + 5 * (r(near[r(4)] / 5 * 2) - r(near[r(4)] / 5)))) : score);
    check(table.sort((a, b) => b - a), score, r(3) ? r(16) : r(256), r(10), fixed);
  }
}
// the extremes the page's table gives
check([12395, ...LOADED.slice(0, 7)], 12300, 0, 0, false);
check([169995, ...LOADED.slice(0, 7)], 160000, 0, 0, false);
if (!misplaced) fail('no case put a score above a higher one');
if (lost[0] !== 95 || lost[1] !== 9995) fail(`the greatest losses are ${lost.join(' and ')}, not 95 and 9995`);
console.log(`OK - ${cases} scores entered as the game enters them; ${misplaced} times a score passed a higher one, by at most ${lost[0]} points below 160,000 and ${lost[1]} above`);
