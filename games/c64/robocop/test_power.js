#!/usr/bin/env node
// Holds the Gameplay page's power bar to the game's code. The page keeps RoboCop's power with
// rcPowerJobs, rcPowerHit and rcPowerFood. This test runs each level's power_damage and
// power_refill on the kit's 6502, over that level's memory as the listing records it, beside the
// page's rcPowerJobs, from 20,000 random states of power, damage waiting and food, and compares
// the three numbers and the death flag $42 after each call. It also reads the instructions that
// store a hit in each level (a bullet, 2 units, and walking into an enemy, 6) and checks that
// levels one and two write the damage (lda #n, sta) and level three adds it (lda #n, clc, adc, sta),
// as the page's rcPowerHit does. It exits 1 on any difference.
//   node games/c64/robocop/test_power.js [page.html]
const path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const { CPU } = require(path.join(ROOT, 'kit/cpu/cpu6502.js'));
const g = game(__dirname);
const page = process.argv[2] ? path.resolve(process.argv[2]) : path.join(__dirname, 'gameplay.html');
const got = g.run(page, 'rc-power', 'RC_POWER_LEVELS', 'rcPowerJobs', 'rcPowerHit', 'rcPowerFood');
const { RC_POWER_LEVELS: LV, rcPowerJobs, rcPowerHit } = got;
let bad = 0;
const fail = (...w) => { if (bad++ < 20) console.log('DIFFERS', ...w); };

// The instructions that store a hit, by level: [address of the lda #n, n]
const HITS = { 1: [[0x9C64, 2]], 2: [[0x9FA7, 2], [0xA016, 6]], 3: [[0x991E, 2], [0x9996, 6]] };
let seed = 12345;
const rnd = n => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; };

for (const level of [1, 2, 3]) {
  const P = LV[level], ram = g.listing(`parts/level-${level}/listing.json`).ram;
  const m = new Uint8Array(0x10000); m.set(ram.slice(0, 0x10000));
  const cpu = new CPU(m, { port: 0x35, io: { read: () => 0, write: () => {} } });
  for (let i = 0; i < 20000; i++) {
    const s = { power: rnd(25), damage: rnd(4) ? rnd(30) : 0, food: rnd(3) ? rnd(20) : 0, dead: false };
    m[P.power] = s.power; m[P.damage] = s.damage; m[P.food] = s.food; m[0x42] = 0;
    for (let c = 0; c < 6; c++) m[0xC098 + c] = 0x61;
    const before = JSON.stringify(s);
    cpu.call(P.damageAt, {}, { maxSteps: 1000 }); cpu.call(P.refillAt, {}, { maxSteps: 1000 });
    rcPowerJobs(s);
    const game = [m[P.power], m[P.damage], m[P.food], m[0x42] ? 1 : 0].join(), port = [s.power, s.damage, s.food, s.dead ? 1 : 0].join();
    if (game !== port) fail('level', level, 'from', before, 'game', game, 'page', port);
  }
  for (const [at, n] of HITS[level]) {
    const b = [...ram.slice(at, at + 9)];
    const lo = P.damage & 255, hi = P.damage >> 8;
    const writes = b[0] === 0xA9 && b[1] === n && b[2] === 0x8D && b[3] === lo && b[4] === hi;
    const adds = b[0] === 0xA9 && b[1] === n && b[2] === 0x18 && b[3] === 0x6D && b[4] === lo && b[5] === hi && b[6] === 0x8D && b[7] === lo && b[8] === hi;
    if (!(P.adds ? adds : writes)) fail('level', level, 'the hit at $' + at.toString(16), 'is not', P.adds ? 'lda #n, clc, adc, sta' : 'lda #n, sta', 'with n =', n);
    const s = { power: 24, damage: 3, food: 0 }; rcPowerHit(level, s, n);
    if (s.damage !== (P.adds ? 3 + n : n)) fail('level', level, 'rcPowerHit');
  }
}
if (bad) { console.log(bad, 'differences'); process.exit(1); }
console.log('OK - 60,000 power updates and 5 hit instructions match the three levels');
