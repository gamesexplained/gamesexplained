'use strict';
// The moments of play the port's tests start from, saved to work/states (never committed), each
// stopped where a pass of the main loop starts (lib.PASS). From the cold start:
// - demo-NNNNN: the title left alone until the demo starts, a moment every 150 frames of it;
// - area-AA-NNNNN: for each area, a new game (F1 for GAME, then fire) whose first area is changed
//   to AA as area_enter reads it ($AC), then the test player (lib.bot) for 1,500 frames, a moment
//   every 150 frames once play has begun. Usagi's health ($2714) is kept at 5 or more while it
//   plays here, so that most runs see the whole stretch; a moment keeps whatever the game made of
//   it, and the lockstep runs from each with nothing changed.
// A moment keeps the frame it was saved at (frame), which seeds the player that drives it.
//   node port/scripts/gen-states.js [areas, default 0-17] [frames, default 1500] [seed, default 7]
const fs = require('fs'), path = require('path');
const lib = require('../test/lib.js');
const { KEY } = lib;

const AREAS = process.argv[2] ? process.argv[2].split(',').map(Number) : Array.from({ length: 18 }, (_, i) => i);
const FRAMES = +(process.argv[3] || 1500), SEED = +(process.argv[4] || 7);
fs.mkdirSync(lib.STATES, { recursive: true });
let n = 0;
function keep(m, name, extra) {
  const c = lib.restore(m.save());
  c.onPass = () => true;
  if (!c.runUntilPass(() => true, 600)) return;
  lib.save(c, name, extra);
  n++;
}
const pad = (v, k) => String(v).padStart(k, '0');

// the demo
{
  for (const f of lib.states('demo-')) fs.unlinkSync(path.join(lib.STATES, f));
  const m = lib.boot();
  let f = 0;
  while (!m.ram[0xDC] && f < 2000) { m.runFrames(1); f++; }
  console.log('demo starts at frame ' + f);
  for (let k = 0; k < 2400 && m.ram[0xDC]; k++, f++) {
    m.runFrames(1);
    if (k >= 150 && k % 150 === 0 && m.passes) keep(m, 'demo-' + pad(f, 5), { frame: f, seed: SEED });
  }
}
// the areas
for (const area of AREAS) {
  for (const f of lib.states('area-' + pad(area, 2) + '-')) fs.unlinkSync(path.join(lib.STATES, f));
  const m = lib.boot(), play = lib.bot(SEED * 31 + area);
  let first = true;
  m.hooks[0x3858] = () => { if (first) { m.ram[0xAC] = area; first = false; } return false; };
  m.runFrames(60);
  m.press(KEY.F1); m.runFrames(4); m.release(KEY.F1); m.runFrames(10);
  m.joy = 0x1F & ~16; m.runFrames(4); m.joy = 0x1F;
  let f = 78;
  for (let k = 0; k < FRAMES; k++, f++) {
    if (m.ram[0x2714] < 5 && m.ram[0x2714] > 0) m.ram[0x2714] = 5;
    play(m);
    m.runFrames(1);
    if (k >= 150 && k % 150 === 0 && m.passes) keep(m, 'area-' + pad(area, 2) + '-' + pad(f, 5), { frame: f, seed: SEED, area });
  }
  console.log('area ' + area + ': now area ' + m.ram[0xAC] + ', $62 ' + m.ram[0x62].toString(16) + ', passes ' + m.passes);
}
console.log(n + ' moments in ' + lib.STATES);
