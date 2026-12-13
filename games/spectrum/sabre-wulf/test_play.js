'use strict';
// The Play tab as the page runs it, on a clean checkout: the page's own blocks (the port, the page's
// machine, the pacing) run in node on the memory the page carries, from the loader's hand-over. The
// port's own tests (port/test) hold each routine and the whole program to the game's code over many
// sessions; this one holds the page that is published:
// - the page's port beside the game's own code in the kit's lockstep (kit/spectrum/lockstep.js),
//   from the hand-over through the menu into play, 300 passes, every byte compared at each pass.
//   The game's side needs the 48K ROM, which SkoolKit ships (CI installs it); without it this part
//   is skipped, and fails when KIT_REQUIRE_TOOLS is set;
// - from the hand-over with no key, the title tune plays on the beeper to its end and the menu's
//   loop comes round;
// - the menu's keys choose two players and the Kempston joystick, and 0 starts a game: the main
//   loop goes round;
// - the joystick to the right moves Sabre Man to the right; fire makes him fight;
// - SPACE pauses (the passes stop, the border flashes) and SPACE again goes on;
// - every stretch the page meets has a cost, no frame throws, and the clock keeps to the frames: it
//   runs ahead of them by one stretch at most.
//   node games/spectrum/sabre-wulf/test_play.js
const path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const g = game(__dirname);
globalThis.window = globalThis;                    // the page's scripts hand over on window
const PAGE = 'play.html', page = g.read(PAGE);
const blocks = [...page.matchAll(/^\/\* (port\/\S+\.js) \*\/$/gm)].map(m => m[1]);
for (const b of ['port/src/core.js', 'port/page/runtime.js']) if (!blocks.includes(b)) { console.log('FAIL: play.html has no ' + b); process.exit(1); }
for (const b of blocks) g.run(PAGE, b, b.includes('runtime') ? 'SWPage' : 'SWGroups');
const { SWPage, SWPort } = globalThis;
const cost = JSON.parse(/^window\.SW_COST = ([\s\S]*?);\n<\/script>/m.exec(page)[1]);
const data = JSON.parse(/<script type="application\/json" id="sw-data">([^<]*)<\/script>/.exec(page)[1]);

let fails = 0;
const fail = (...w) => { fails++; console.log('FAIL', ...w); };
const ok = (...w) => console.log('ok', ...w);

// --- the page's port beside the game
(function lockstep() {
  let lib = null;
  try { lib = require('./port/test/lib.js'); lib.rom(); } catch (e) {
    if (process.env.KIT_REQUIRE_TOOLS) fail('the lockstep needs the 48K ROM: ' + e.message);
    else console.log('skip: the lockstep beside the game (' + e.message + ')');
    return;
  }
  const { run } = require('./port/test/lockstep.js');
  const { describe } = require(path.join(ROOT, 'kit/spectrum/lockstep.js'));
  const out = run({ scenario: 'boot', passes: 300, seed: 1, SW: SWPort });
  if (out.res.ok) ok('the page\'s port beside the game: ' + describe(out.res));
  else fail('the page\'s port beside the game: ' + describe(out.res));
})();

// --- the page's machine, from the hand-over
const PASS = 0x99AA, MENU = 0xB3F2;
const rt = SWPage.create({ data, cost, onCheckpoint: a => { if (a === PASS) at.passes++; if (a === MENU) at.menu++; } });
const at = { passes: 0, menu: 0, beeps: 0 };
rt.restore(data, P => P.program());
rt.onBeep(() => at.beeps++);
let f = 0, threw = null;
function run(n, keys = [], joy = 0) {
  rt.input.keys = new Set(keys); rt.input.joy = joy;
  for (let i = 0; i < n && !threw; i++, f++) {
    try { rt.runFrame(); } catch (e) { threw = e; fail('frame ' + f + ': ' + e.message); }
    // the clock runs ahead of the frame by the length of a stretch at most: the start-up draws for a
    // dozen frames between two checkpoints, and the tune a game starts with holds a note for 24
    if (rt.t < rt.target || rt.t - rt.target > 30 * SWPage.FRAME) { fail('frame ' + f + ': the clock is ' + Math.round(rt.t - rt.target) + ' T-states from the frame'); threw = true; }
  }
}
// a key down until the game has looked at the keys since, eight frames at least, then let go
function tap(k) {
  const r = rt.input.reads;
  let n = 0;
  while (!threw && (rt.input.reads <= r || n < 8) && n < 200) { run(1, [k]); n++; }
  run(4);
}

run(1600);
if (at.beeps < 1000) fail('the title tune made ' + at.beeps + ' edges on the beeper in 1,600 frames');
else ok('the title tune: ' + at.beeps + ' edges on the beeper');
if (!at.menu) fail('the menu\'s loop did not come round in 1,600 frames from the hand-over');
else ok('the menu\'s loop came round ' + at.menu + ' times');

tap('2'); tap('4');
if ((rt.M[0x9692] & 7) !== 3) fail('2 and 4 at the menu left the choices at $' + rt.M[0x9692].toString(16) + ', not two players and the Kempston joystick');
else ok('2 and 4: two players, the Kempston joystick');
tap('0');
run(300);
if (!at.passes) fail('0 at the menu started no game in 300 frames');
else ok('0 started a game: ' + at.passes + ' passes of the main loop in 300 frames');

// right on the Kempston joystick (bit 0): Sabre Man walks right, or into the next room
const x0 = rt.M[0x9705], room0 = rt.M[0x9703];
run(25, [], 1);
const x1 = rt.M[0x9705], room1 = rt.M[0x9703];
if (room1 === room0 && x1 <= x0) fail('25 frames of right moved Sabre Man from x ' + x0 + ' to ' + x1);
else ok('right: Sabre Man from x ' + x0 + ' to ' + x1 + (room1 !== room0 ? ', into room $' + room1.toString(16) : ''));
// fire (bit 4) while he stands (his kind $10-$1F; a creature may have knocked him down meanwhile):
// he fights, his kind $20-$2F
let fought = false;
for (let i = 0; i < 600 && !fought; i++) { run(1, [], (rt.M[0x9702] & 0xF0) === 0x10 ? 16 : 0); fought = (rt.M[0x9702] & 0xF0) === 0x20; }
if (!fought) fail('600 frames of fire while he stands and Sabre Man\'s kind is $' + rt.M[0x9702].toString(16));
else ok('fire: Sabre Man fights');
run(10);

// SPACE pauses: no pass for 100 frames while the border flashes; SPACE again goes on
tap('SPACE');
const p0 = at.passes, borders = new Set();
for (let i = 0; i < 100; i++) { run(1); borders.add(rt.border); }
if (at.passes !== p0) fail('paused, and ' + (at.passes - p0) + ' passes went round in 100 frames');
else if (borders.size < 2) fail('paused, and the border stayed ' + [...borders]);
else ok('SPACE paused it: no pass in 100 frames, the border flashing');
tap('SPACE');
run(50);
if (at.passes === p0) fail('SPACE again did not end the pause');
else ok('SPACE again: ' + (at.passes - p0) + ' passes in the next 50 frames');

if (rt.missing.size) fail('stretches with no cost: ' + [...rt.missing].join(', '));
else ok('every stretch met has a cost');
console.log(fails ? fails + ' failed' : 'all passed');
process.exitCode = fails ? 1 : 0;
