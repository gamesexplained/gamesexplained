'use strict';
// The Play tab as the page runs it, on a clean checkout: the page's own blocks (the port, the page's
// machine, the pacing) run in node on the memory the page carries, from the loader's hand-over. The
// port's own tests hold each routine and the whole program to the game's code (port/test, with a
// contributor's moments of play); this one holds the page that is published, with nothing from
// work/.
// - the joystick menu takes 3 (Kempston) and the title comes up with its music;
// - fire on the title starts a game: the story's pages, fire again, then play in the first room,
//   with Hiro in his slot;
// - the stick runs Hiro right and left, and up makes him jump;
// - fire held and let go makes him strike (the combat meter charges and falls back);
// - P pauses and P again carries on;
// - the screen shown has the room on it, no channel plays through the AY's envelope (bit 4 of a
//   volume), which site/lib/ay.js does not model (the driver sets registers 11 to 13 to 1, 0 and 0
//   as each tune starts, and never turns the envelope on), and the clock keeps to the frames.
// No frame throws.
//   node games/spectrum/switchblade/test_play.js
const path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const g = game(__dirname);
globalThis.window = globalThis;                    // the page's scripts hand over on window
const PAGE = 'play.html', page = g.read(PAGE);
const blocks = [...page.matchAll(/^\/\* (port\/\S+\.js) \*\/$/gm)].map(m => m[1]);
for (const b of ['port/src/core.js', 'port/page/runtime.js']) if (!blocks.includes(b)) { console.log('FAIL: play.html has no ' + b); process.exit(1); }
for (const b of blocks) g.run(PAGE, b, 'SBPort');
const { SBPage } = globalThis;
const cost = JSON.parse(/^window\.SB_COST = ([\s\S]*?);\n<\/script>/m.exec(page)[1]);
const data = JSON.parse(/<script type="application\/json" id="sb-data">([^<]*)<\/script>/.exec(page)[1]);

let fails = 0;
const fail = (...w) => { fails++; console.log('FAIL', ...w); };
const PASS = 0x8DFE;
// the Kempston interface's bits
const RIGHT = 1, LEFT = 2, DOWN = 4, UP = 8, FIRE = 16;
// Hiro (page $5D): down ($00) and across ($01); the combat meter ($6645)
const place = M => [M[0x5D00], M[0x5D01]];

const rt = SBPage.create({ data, cost });
let passes = 0, writes = 0, envelope = 0;
rt.restore(data, P => (function* () { for (const y of P.program(0x5CFA)) { if (y && y.cp === PASS) passes++; yield y; } })());
rt.onAY((r, v) => { writes++; if (r >= 8 && r <= 10 && v & 16) envelope++; });
let f = 0, threw = null;
const run = (n, keys = [], joy = 0) => {
  rt.input.keys = new Set(keys); rt.input.joy = joy;
  for (let i = 0; i < n && !threw; i++, f++) {
    try { rt.runFrame(); } catch (e) { threw = e; fail('frame ' + f + ': ' + e.message); }
  }
};

// the joystick menu: 3, Kempston
run(20, ['3']); run(60);
if (!threw) {
  if (rt.M[0x8529] !== 0xDB || rt.M[0x852A] !== 0x1F) fail('the menu left no Kempston reader at $8529');
  if (!writes) fail('the title wrote nothing to the AY in 60 frames');
}
// the title, then the story's pages, each waiting for fire
for (let i = 0; i < 12 && !passes && !threw; i++) { run(6, [], FIRE); run(60); }
if (!threw) {
  if (!passes) fail('no pass of play ' + f + ' frames from the hand-over');
  else console.log('play reached: ' + passes + ' passes by frame ' + f + ', room ' + rt.M[0x6BDD]);
  if (!(rt.M[0x5D02] & 1)) fail('no Hiro in slot $5D at the start of play');
}

// a run each way, and a jump: Hiro's place changes
const move = (what, joy, n = 60) => {
  if (threw) return;
  const p0 = place(rt.M);
  run(n, [], joy); run(20);
  const p1 = place(rt.M);
  if (p0.join() === p1.join()) fail(what + ' left Hiro at ' + p0);
  else console.log(what + ': Hiro from ' + p0 + ' to ' + p1);
};
move('a run right', RIGHT); move('a run left', LEFT, 40); move('a jump', UP | RIGHT, 30);

// fire held charges the combat meter; let go, it falls back
if (!threw) {
  run(30, [], FIRE);
  const charged = rt.M[0x6645];
  run(10);
  console.log('the meter charged to ' + charged + ', then ' + rt.M[0x6645]);
  if (charged <= rt.M[0x6645]) fail('fire held and let go: the meter ' + charged + ' then ' + rt.M[0x6645]);
}

// P pauses: the passes stop; P again carries on
if (!threw) {
  run(10, ['P']); run(60);
  const p0 = passes;
  run(60);
  if (passes !== p0) fail('P pressed: ' + (passes - p0) + ' passes in 60 frames of pause');
  run(10, ['P']); run(60);
  if (passes === p0) fail('P again: the game stayed paused');
  else console.log('P paused and P carried on');
}

// the screen shown has the room on it, and the clock keeps to the frames
if (!threw) {
  const F = rt.lastFrame(), set = F ? F.screen.subarray(0, 6144).reduce((a, b) => a + (b ? 1 : 0), 0) : 0;
  if (set < 1000) fail('the screen shown has ' + set + ' bytes of picture set');
  if (envelope) fail(envelope + ' writes turn a channel over to the AY\'s envelope');
  if (Math.abs(rt.t / SBPage.FRAME - (rt.shown + 1)) > 50) fail('the clock at frame ' + Math.round(rt.t / SBPage.FRAME) + ' with frame ' + rt.shown + ' shown');
  console.log(f + ' frames, ' + passes + ' passes, ' + writes + ' writes to the AY; ' + set + ' bytes of picture set');
}
console.log(fails ? 'FAIL: ' + fails : 'ok');
process.exitCode = fails ? 1 : 0;
