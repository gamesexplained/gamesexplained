'use strict';
// Holds the page's port of the hit test (yar-blow: test_player_attack, points_touch and the start of
// land_player_blow) to the game's own code, run on the listing's bytes in the kit's simulator: every
// attack against every opponent in every pose, both ways round, over 50 distances and three heights,
// as shipped and with the four bytes the table lacks set to 1.
const path = require('path'), assert = require('assert');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const { CPU } = require(path.resolve(__dirname, '../../../kit/cpu/cpu6502.js'));
const g = game(__dirname), { text, pages } = g.sameBlock('yar-blow');
const { yarBlow } = g.run(pages[0], 'yar-blow', 'yarBlow');
const base = g.listing().ram;
const MOVES = [0x06, 0x0A, 0x11, 0x12, 0x14, 0x15, 0x16, 0x18, 0x19, 0x1A], DEAD = [0x14, 0x15, 0x16, 0x1A];
const OPP = [0, 1, 2, 4, 5, 6, 7, 9, 10, 11, 13, 14];
let n = 0; const got = { none: 0, miss: 0, hit: 0, clash: 0 }, dead = { shipped: 0, repaired: 0 };
for (const repaired of [false, true]) for (let o = 0; o < 10; o++) {
  const ram = base.slice();
  if (repaired) for (const m of DEAD) ram[0x1B29 + m] = 1;
  ram[0xA07E] = o; ram[0] = 0x2F; ram[1] = 0x35;
  // load_opponent copies the record's 223 bytes to $B65C, where the test reads it
  for (let i = 0; i < 223; i++) ram[0xB65C + i] = ram[0x1000 + 256 * o + i];
  let seen;
  const cpu = new CPU(ram, { port: 0x35, io: { read: () => 0, write: () => {} } });
  const stop = r => c => { seen = r; return true; };
  // the routine ends at one of three places: a hit, a clash, or its return
  const hooks = { 0xA659: stop('hit'), 0xA6DF: stop('clash') };
  for (const move of MOVES) for (const om of OPP) for (const left of [0, 1]) for (let d = 0; d < 50; d++) for (const up of [0, 12, 26]) {
    const fly = [0x06, 0x11, 0x19].includes(move);
    const q = { move, left, opponent: o, oppMove: om, x: 70, y: 196 - (fly ? up : 0), oppX: left ? 70 - d : 70 + d, oppY: 196 - (fly ? 0 : up >> 1) };
    ram[0xA03F] = move; ram[0xA040] = move; ram[0xA051] = 0; ram[0xA04D] = left; ram[0xA041] = om; ram[0xA067] = 0;
    ram[0xA092] = q.x; ram[0xA091] = q.y; ram[0xA094] = q.oppX; ram[0xA093] = q.oppY;
    seen = null;
    cpu.call(0xA515, {}, { hooks });
    const p = yarBlow(ram, q), theirs = seen || (ram[0x1B29 + move] ? 'miss' : 'none');
    assert.strictEqual(p.result, theirs, JSON.stringify({ repaired, q, p }));
    got[theirs]++; n++;
    if (DEAD.includes(move) && theirs === 'hit') dead[repaired ? 'repaired' : 'shipped']++;
  }
}
assert(got.hit > 5000 && got.clash > 500 && got.miss > 5000, JSON.stringify(got));
assert.strictEqual(dead.shipped, 0, 'the four attacks never land as shipped');
assert(dead.repaired > 1000, 'and do with their bytes set');
console.log(`ok - ${n} cases agree (${JSON.stringify(got)}); the four dead attacks land ${dead.shipped} times as shipped, ${dead.repaired} repaired`);
