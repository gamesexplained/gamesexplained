'use strict';
// The Play tab as the page runs it, on a clean checkout: the page's own blocks (the port, the page's
// machine, the pacing) run in node on the memory the page carries, from the loader's hand-over. The
// port's own tests hold each routine and the whole program to the game's code (port/test, with
// moments of play saved from the game); this one holds the page that is published, with nothing from
// work/.
// - the menu plays its tune on the beeper; 2 (Kempston) and 0 start the game in the hero's hut, as
//   the Spectrum does;
// - the stick walks the hero, each way;
// - CAPS SHIFT and SPACE ask whether to start again, and N goes back to the game;
// - the screen shown has the game's picture on it.
// No frame throws, the page meets no stretch of the program its pacing never measured, and the
// clock keeps to the frames.
//   node games/spectrum/the-great-escape/test_play.js
const path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const g = game(__dirname);
globalThis.window = globalThis;                    // the page's scripts hand over on window
const PAGE = 'play.html', page = g.read(PAGE);
const blocks = [...page.matchAll(/^\/\* (port\/\S+\.js) \*\/$/gm)].map(m => m[1]);
for (const b of ['port/src/core.js', 'port/src/main.js', 'port/page/runtime.js']) if (!blocks.includes(b)) { console.log('FAIL: play.html has no ' + b); process.exit(1); }
for (const b of blocks) g.run(PAGE, b, 'TGE');
const { TGPage } = globalThis;
const cost = JSON.parse(/^window\.TG_COST = ([\s\S]*?);\n<\/script>/m.exec(page)[1]);
const data = JSON.parse(/<script type="application\/json" id="tg-data">([^<]*)<\/script>/.exec(page)[1]);

let fails = 0;
const fail = (...w) => { fails++; console.log('FAIL', ...w); };
// the main loop's first checkpoint, the room the hero is in (0 outdoors), the hero's position (his
// x and y words at $800F and $8011)
const PASS = 0x9D7B, ROOM = 0x68A0;
const place = M => [M[0x800F] | M[0x8010] << 8, M[0x8011] | M[0x8012] << 8];
// the joystick's bits as the Kempston interface gives them
const RIGHT = 1, LEFT = 2, DOWN = 4, UP = 8;

const rt = TGPage.create({ data, cost });
let passes = 0, beeps = 0;
rt.restore(data, P => (function* () { for (const y of P.start()) { if (y && y.cp === PASS) passes++; yield y; } })(), 0xF068);
rt.onBeep(() => beeps++);
let f = 0, threw = null;
const run = (n, keys = [], joy = 0) => {
  rt.input.keys = new Set(keys); rt.input.joy = joy;
  for (let i = 0; i < n && !threw; i++, f++) {
    try { rt.runFrame(); } catch (e) { threw = e; fail('frame ' + f + ': ' + e.message); }
  }
};

// the menu and its tune, then Kempston and 0
run(100);
if (!beeps) fail('the menu played nothing on the beeper in 100 frames');
if (passes) fail('play began with no key pressed');
run(10, ['2']); run(30); run(10, ['0']);
run(400);
if (!threw) {
  if (!passes) fail('no pass of play ' + f + ' frames from the hand-over');
  if (rt.M[0xF076] !== 0x1F) fail('the menu put no Kempston routine at $F075');
  console.log('play reached: ' + passes + ' passes by frame ' + f + ', room ' + rt.M[ROOM] + ', ' + beeps + ' beeper edges');
}

// a walk each way: the hero's place changes (the first gets him out of bed)
const walk = (what, joy, n = 80) => {
  if (threw) return;
  const p0 = place(rt.M);
  run(n, [], joy); run(10);
  const p1 = place(rt.M);
  if (p0.join() === p1.join()) fail(what + ' left the hero at ' + p0);
  else console.log(what + ': the hero from ' + p0 + ' to ' + p1);
};
walk('a walk left', LEFT); walk('a walk down', DOWN); walk('a walk right', RIGHT); walk('a walk up', UP);

// BREAK asks, and N goes back to the game
if (!threw) {
  const p0 = passes;
  run(15, ['CAPS', 'SPACE']); run(30);
  const asked = passes;
  run(60);
  if (passes !== asked) fail('the game went on while it asked whether to start again');
  run(15, ['N']); run(60);
  if (passes === asked) fail('N left the game waiting');
  if (rt.M[ROOM] === undefined || passes < p0) fail('the passes went back');
  console.log('BREAK held the game for 60 frames; N went on to pass ' + passes);
}

// the screen shown has the picture on it, the pacing knew every stretch met, and the clock keeps
// to the frames
if (!threw) {
  const F = rt.lastFrame(), set = F ? F.screen.subarray(0, 6144).reduce((a, b) => a + (b ? 1 : 0), 0) : 0;
  if (set < 1000) fail('the screen shown has ' + set + ' bytes of picture set');
  if (rt.unmeasured.size) fail('stretches the pacing never measured: ' + [...rt.unmeasured].join(' '));
  if (Math.abs(rt.t / TGPage.FRAME - (rt.shown + 1)) > 50) fail('the clock at frame ' + Math.round(rt.t / TGPage.FRAME) + ' with frame ' + rt.shown + ' shown');
  console.log(f + ' frames, ' + passes + ' passes, ' + beeps + ' beeper edges; ' + set + ' bytes of picture set');
}
console.log(fails ? 'FAIL: ' + fails : 'ok');
process.exitCode = fails ? 1 : 0;
