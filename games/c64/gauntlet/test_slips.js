'use strict';
// Three slips the Discoveries page describes, shown on the game's own code: a game for two on the
// kit's C64 (port/test/lib.js), and single routines on its 6502.
// - Whoever eats the poison, player one pays for it.
// - A ghost's touch takes what the byte ghost_damage + (player OR direction) holds, whatever the
//   ghost's level: the page's figures are those bytes.
// - A generator destroyed that takes the score past 1,600, 1,800 or 1,900 sets off a potion's blast.
//   node games/c64/gauntlet/test_slips.js
const path = require('path');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const g = game(__dirname), lib = require('./port/test/lib.js'), { N } = lib;
const { CPU } = require(path.join(lib.REPO, 'kit/cpu/cpu6502.js'));
const at = new Map(g.json('parts/game/listing.json').index.map(i => [i.n, i.a]));
let fails = 0;
const check = (ok, what) => { if (!ok) fails++; console.log((ok ? 'ok   ' : 'FAIL ') + what); };

// ---- the poison
for (const eater of [0, 1]) {
  const m = lib.boot({ random: 5 }), M = m.ram, health = () => [0, 1].map(p => M[N.health_hi + p]);
  let before = null, ate = false;
  const ready = () => M[N.player_state] === 1 && M[N.player2_state] === 1 && M[N.pass_count] > 60;
  m.hooks[at.get('pickups')] = () => {             // the pass's look at what each player touched
    if (before || !ready()) return false;
    const cell = 0x0C21 + [...M.subarray(0x0C21, 0x0FDE)].indexOf(0);
    M[cell] = 0x31; M[N.player_under + eater] = M[N.level_name + eater] = 0x31;
    M[0xC0 + 2 * eater] = cell; M[0xC1 + 2 * eater] = cell >> 8;
    for (const p of [0, 1]) { M[N.player_powers + p] = M[N.potions_held + p] = 0; M[N.health_hi + p] = 0x20; M[N.health_lo + p] = 0x50; }
    before = health();
    return false;
  };
  m.hooks[at.get('poison_health')] = () => { ate = true; return false; };
  for (let f = 0; f < 1500 && !ate; f++) { m.joy1 = f % 40 < 20 && !M[N.player_state] ? 0x0F : 0x1F; m.joy = M[N.player_state] && !M[N.player2_state] && f % 40 < 20 ? 0x0F : 0x1F; m.runFrames(1); }
  m.runFrames(3);
  const now = health();
  check(ate && now[0] === 0x1F && now[1] === 0x20, 'player ' + (eater + 1) + ' eats the poison: the hundreds go from 20 and 20 to ' + now.map(x => x.toString(16)).join(' and '));
}

// ---- a ghost's touch
{
  const page = g.read('discoveries.html'), said = JSON.parse(page.match(/const TOUCH = (\{.*?\});/)[1]), got = {};
  for (const [dir, bits] of Object.entries({ up: 14, down: 13, left: 11, right: 7, 'up and left': 10, 'up and right': 6, 'down and left': 9, 'down and right': 5 })) {
    got[dir] = [];
    for (const p of [0, 1]) {
      const all = [];
      for (const level of [0, 1, 2]) {
        const M = lib.memory(), cpu = new CPU(M, { port: 0x35, io: { read: () => 0, write: () => {} } });
        M[0x0580] = level << 6; M[at.get('scratch')] = bits; M[N.health_hi + p] = 0x20; M[N.health_lo + p] = 0;
        cpu.call(at.get('ghost_touch'), { x: p, y: 0 });
        const bcd = a => 10 * (M[a] >> 4) + (M[a] & 15);
        all.push(2000 - 100 * bcd(N.health_hi + p) - bcd(N.health_lo + p));
      }
      if (new Set(all).size !== 1) check(false, 'the touch depends on the ghost\'s level: ' + all);
      got[dir].push(all[0]);
    }
  }
  check(JSON.stringify(got) === JSON.stringify(said), 'a ghost\'s touch, by the way the ghost goes to its player: ' + JSON.stringify(got));
}

// ---- the generator and the potion: from where a shot has taken a generator's last strength ($A8E5)
{
  const sets = [];
  for (let thousands = 0; thousands < 100; thousands++) for (const last of [0x90, 0x95]) {
    const M = lib.memory(), cpu = new CPU(M, { port: 0x35, io: { read: () => 0, write: () => {} } });
    const mid = (thousands / 10 | 0) << 4 | thousands % 10;
    M[N.score_lo] = last; M[N.score_mid] = mid; M[N.score_hi] = 0; M[N.blast_owner] = 0;
    M[0x8C] = 0x21; M[0x8D] = 0x0D; M[0x0D21] = 0x20;
    cpu.call(0xA8E5, { x: 2, y: 0 });
    if (M[N.blast_owner]) sets.push(100 * thousands + 100);
  }
  const said = [...new Set(sets)];
  check(said.join() === '1600,1800,1900', 'a generator shot sets off a blast as the score reaches ' + said.join(', ') + ' (of every hundred below 10,000)');
}
console.log(fails ? 'FAIL: ' + fails : 'ok');
process.exitCode = fails ? 1 : 0;
