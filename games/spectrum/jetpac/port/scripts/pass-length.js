// How long a pass of the main loop takes against the number of aliens alive.
// Runs the game itself (test/lib.js's machine, the listing's memory and the 48K ROM)
// for 20,000 frames with the test player of seed 5, and times each pass while Jetman
// is alive, from one start of the main loop's pass to the next. An alien is a record
// in $5D50-$5D7F that is neither empty nor an explosion (type 8).
// Run from the port folder: node scripts/pass-length.js [seed] [frames]
const lib = require('../test/lib.js');
const seed = +(process.argv[2] || 5), frames = +(process.argv[3] || 20000);
const m = lib.boot({ sna: false }), play = lib.player(seed);
const FRAME = 69888;
let last = null, lastN = 0;
const by = {};
m.onPass = mm => {
  const t = mm.cpu.tstates;
  let n = 0;
  for (let a = 0x5D50; a < 0x5D80; a += 8) if (mm.ram[a] && (mm.ram[a] & 0x3F) !== 8) n++;
  if (last !== null && (mm.ram[0x5D00] & 0x3F)) (by[lastN] = by[lastN] || []).push(t - last);
  last = t; lastN = n;
  return false;
};
for (let f = 0; f < frames; f++) {
  play(f, m);
  const k = f % 400;
  if (f > 100 && k >= 200 && k < 206) m.press('5');   // start again after a game over
  m.runFrames(1);
}
console.log('aliens  passes  median frames per pass');
for (const k of Object.keys(by).sort()) {
  const a = by[k].sort((x, y) => x - y);
  console.log(k.padStart(6), String(a.length).padStart(7), (a[a.length >> 1] / FRAME).toFixed(2).padStart(10));
}
