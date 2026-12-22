#!/usr/bin/env node
// Holds the Discoveries page's fire-bug scene to the game's code. The page decides which enemy
// fires with rcEnemyFires; this test runs the routines it copies, level three's enemy_fire $9522
// and level two's $9BBB, on the kit's 6502 over each level's memory as the listing records it,
// with three enemies reloaded (reload $5B,x = 1), armed ($61,x = 0) and at X $30, $58 and $80, for
// every Y of the first enemy from 0 to 255 and Y $40 and $90 for the other two (the page's scene),
// and again with the other two at every Y and the first fixed. An enemy fired when the routine
// set its reload again instead of counting it out. It exits 1 on any difference.
//   node games/c64/robocop/test_fire_bug.js [page.html]
const path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const { CPU } = require(path.join(ROOT, 'kit/cpu/cpu6502.js'));
const g = game(__dirname);
const page = process.argv[2] ? path.resolve(process.argv[2]) : path.join(__dirname, 'discoveries.html');
const { rcEnemyFires } = g.run(page, 'rcEnemyFires', 'rcEnemyFires');
const ROUTINE = { 3: 0x9522, 2: 0x9BBB };
const RAM = { 3: g.listing('parts/level-3/listing.json').ram, 2: g.listing('parts/level-2/listing.json').ram };
const XS = [0x30, 0x58, 0x80];
let bad = 0, runs = 0, fired = 0;

function gameFires(level, ys, x) {
  const m = new Uint8Array(0x10000);
  m.set(RAM[level].slice(0, 0x10000));
  m[0x42] = 0;
  ys.forEach((y, i) => { m[0x2F + i] = y; m[0x33 + i] = XS[i]; m[0x61 + i] = 0; m[0x5B + i] = 1; });
  for (let a = 0x0730; a < 0x0750; a++) m[a] = 0;            // every bullet slot free
  if (level === 3) m[0xA61C] = 0;                            // no ED-209 on screen
  const cpu = new CPU(m, { port: 0x35, io: { read: () => 0, write: () => {} } });
  cpu.call(ROUTINE[level], { x }, { maxSteps: 200000 });
  return m[0x5B + x] !== 1 && m[0x5B + x] !== 0 ? true : m[0x5B + x] === 0 ? 'counted out' : false;
}
function check(level, ys) {
  const zp = new Uint8Array(256);
  ys.forEach((y, i) => { zp[0x2F + i] = y; zp[0x33 + i] = XS[i]; zp[0x61 + i] = 0; zp[0x5B + i] = 1; });
  for (let x = 0; x < 3; x++) {
    const want = gameFires(level, ys, x), got = rcEnemyFires(level, zp, x);
    runs++; if (want === true) fired++;
    if (want === 'counted out' || got !== want) {
      if (bad++ < 20) console.log('DIFFERS level', level, 'ys', ys.map(v => v.toString(16)).join(','), 'enemy', x + 1, 'game', want, 'page', got);
    }
  }
}
for (const level of [3, 2]) {
  for (let y = 0; y < 256; y++) check(level, [y, 0x40, 0x90]);
  for (let y = 0; y < 256; y++) { check(level, [0x30, y, y]); check(level, [0x90, y, y]); }
}
console.log(`${runs} decisions, ${fired} of them fire`);
if (bad) { console.log(bad, 'differences'); process.exit(1); }
console.log('OK - the page decides as both levels\' routines do');
