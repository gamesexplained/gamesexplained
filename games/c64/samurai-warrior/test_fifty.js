#!/usr/bin/env node
'use strict';
// The quickest 50 karma, as the How it works tab gives it (#fifty), played on the game's own code on
// the kit's C64 (port/test/lib.js) from the cold start, with the joystick alone: bow to the first
// peasant, offer him all three ryo, walk on until he is off the screen, draw the sword, and strike
// down the first two ninja. Each step's karma is the page's (SW_FIFTY), the total is over 50, and it
// takes under 55 seconds from the start of play.
//   node games/c64/samurai-warrior/test_fifty.js [seed]
const path = require('path');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const lib = require('./port/test/lib.js');
const g = game(__dirname);
const { SW_FIFTY } = g.run('how-it-works.html', 'sw-data', 'SW_FIFTY');
const M = g.listing().ram, bcd = v => (v >> 4) * 10 + (v & 15);
const LEFT = 4, RIGHT = 8, DOWN = 2, UP = 1, FIRE = 16;
const m = lib.boot(), r = m.ram, rnd = lib.rng(+(process.argv[2] || 2));
const on = i => !!(r[0x62 + i] & 0x40), x = i => r[0x56 + i] | r[0x5A + i] << 8, health = i => r[0x2714 + i];
const karma = () => bcd(r[0xCA]) * 100 + bcd(r[0xC9]), ryo = () => r[0xF1];
// a figure's kind, told by its table of actions: $6C40 a peasant, $7018 a ninja
const kind = i => r[0x26D4 + i] | r[0x26D8 + i] << 8, PEASANT = 0x6C40, NINJA = 0x7018;
const find = k => [1, 2, 3].find(i => on(i) && kind(i) === k && health(i) > 0);

m.runFrames(60); m.press(lib.KEY.F1); m.runFrames(6); m.release(lib.KEY.F1); m.runFrames(6);
let frames = 0, had = 0;
const gains = [];
const hold = (stick, n = 1) => {
  m.joy = 0x1F & ~stick;
  for (; n > 0; n--) {
    m.runFrames(1); frames++;
    if (karma() !== had) { gains.push(karma() - had); had = karma(); }
  }
};
hold(FIRE, 6);
for (let n = 0; !(on(0) && health(0) === 9) && n < 900; n++) hold(0);
had = karma(); gains.length = 0; frames = 0;
const from = had;
const until = (stick, test, most = 1500) => { while (!test() && most-- > 0) hold(stick); };

until(RIGHT, () => find(PEASANT));
const p = find(PEASANT);
until(RIGHT, () => x(p) - x(0) <= 110); hold(0, 6); hold(DOWN | FIRE, 10); hold(0, 50);
until(RIGHT, () => x(p) - x(0) <= 45); hold(0, 4);
for (let n = 0; ryo() && n < 8; n++) { const had = ryo(); hold(RIGHT | FIRE, 8); until(0, () => ryo() < had, 160); }
until(RIGHT, () => find(NINJA) && !find(PEASANT));
hold(0, 2); hold(UP | FIRE, 6); hold(0, 30);
while (karma() < 50 && health(0) && frames < 4000) {
  const i = find(NINJA);
  if (i === undefined) { hold(RIGHT); continue; }
  const d = x(i) - x(0), facing = !(r[0x62] & 1);
  if (Math.abs(d) > 46) hold(rnd() < 0.5 ? (d > 0 ? RIGHT : LEFT) : 0, 3);
  else if (facing !== d > 0) hold(d > 0 ? RIGHT : LEFT, 4);
  else { hold(FIRE, rnd() < 0.5 ? 14 : 8); hold(0, 10 + rnd(10)); }
}
const want = SW_FIFTY.flatMap(([, , at, n]) => Array(n).fill(bcd(M[at + 1])));
const seconds = frames / 50;
if (from !== 2 || gains.join() !== want.join() || karma() < 50 || seconds >= 55) {
  console.log(`FAIL: from ${from} karma, gains ${gains.join(' ')} (the page: ${want.join(' ')}), ${karma()} karma after ${seconds.toFixed(1)} s, health ${health(0)}`);
  process.exit(1);
}
console.log(`ok - ${karma()} karma ${seconds.toFixed(1)} seconds into a new game on the game's own code, step by step as the page says (${want.join(' + ')})`);
