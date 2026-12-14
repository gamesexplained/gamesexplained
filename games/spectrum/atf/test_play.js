'use strict';
// The Play tab as the page runs it, on a clean checkout: the page's own blocks (the port, the page's
// machine, the pacing) run in node on the memory the page carries, from the loader's hand-over to
// the security check. The port's own tests hold each routine and the whole program to the game's
// code (port/test); this one holds the page that is published, with nothing from work/.
// - the security check takes the code the page types for its question, and the title tune plays
//   on the beeper;
// - START GAME, the reports and the arming screen with fuel loaded reach flight;
// - on the runway Q raises the thrust and the speed follows, with 6 as well the ATF climbs away,
//   and 8 banks it to the right and the heading turns;
// - the view is drawn on the screen shown.
// No frame throws, and the clock keeps to the frames.
//   node games/spectrum/atf/test_play.js
const path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const g = game(__dirname);
globalThis.window = globalThis;                    // the page's scripts hand over on window
const PAGE = 'play.html', page = g.read(PAGE);
const blocks = [...page.matchAll(/^\/\* (port\/\S+\.js) \*\/$/gm)].map(m => m[1]);
for (const b of ['port/src/core.js', 'port/page/runtime.js']) if (!blocks.includes(b)) { console.log('FAIL: play.html has no ' + b); process.exit(1); }
for (const b of blocks) g.run(PAGE, b, 'ATPort');
const { ATPage } = globalThis;
const cost = JSON.parse(/^window\.AT_COST = ([\s\S]*?);\n<\/script>/m.exec(page)[1]);
const data = JSON.parse(/<script type="application\/json" id="at-data">([^<]*)<\/script>/.exec(page)[1]);

let fails = 0;
const fail = (...w) => { fails++; console.log('FAIL', ...w); };
const PASS = 0x805E;                               // the flight loop's head
// the ATF: height $FF0D, heading $FF18, speed $FF19, thrust $FF20, fuel $FF21
const HEIGHT = 0xFF0D, HEADING = 0xFF18, SPEED = 0xFF19, THRUST = 0xFF20, FUEL = 0xFF21;

const rt = ATPage.create({ data, cost });
// the refresh register from a seeded sequence in place of the browser's random numbers, so that
// each run asks the same question and starts the same war
let seed = +(process.env.ATF_SEED || 1);
rt.P.io.readR = () => { seed = (seed * 1103515245 + 12345) >>> 0; return seed >>> 24; };
let passes = 0, beeps = 0;
rt.restore(data, P => (function* () { for (const y of P.program('security')) { if (y && y.cp === PASS) passes++; yield y; } })());
rt.onBeep(() => { beeps++; });
// what the page shows between flights: the menu running (its descriptor, IX) and the arming
// screen's loop (frames since it last turned)
let menu = -1, arming = -1000;
{
  const P = rt.P, me = P.menu_engine, ac = P.arming_controls;
  P.menu_engine = function* (r) { menu = r.ix & 0xFFFF; try { return yield* me.call(this, r); } finally { menu = -1; } };
  P.arming_controls = function (r) { arming = rt.shown; return ac.call(this, r); };
}
let f = 0, threw = null;
const run = (n, keys) => {
  for (let i = 0; i < n && !threw; i++, f++) {
    rt.input.keys = new Set(typeof keys === 'function' ? keys() : keys || []);
    try { rt.runFrame(); } catch (e) { threw = e; fail('frame ' + f + ': ' + e.message); }
  }
};

// The keys between flights: the code typed once the check waits (a key down 4 frames and up 4,
// then ENTER, as the page's button types it); in the title menu ($6A8D) 7 until START GAME is
// chosen ($714D = 0), then 0; in another menu 0, which also stops the title tune; at the arming
// screen 7 until the fuel is chosen ($8C8B = 3), 8 until it holds 12 units, then 0; elsewhere
// (the reports) 0, 6 frames in every 30
let n = 0, typed = null, question = null;
const driver = () => {
  n++;
  const q = rt.question();
  if (!q && !typed) return [];                     // nothing before the check asks: a key held
  if (q) {                                         // as it starts would go in as a digit
    if (!typed) { question = q; typed = String(q.code).padStart(3, '0').split('').concat(['ENTER']); n = 0; }
    const k = Math.floor(n / 8);
    return k < typed.length && n % 8 < 4 ? [typed[k]] : [];
  }
  const M = rt.M;
  if (menu >= 0) return n % 30 < 12 ? [menu === 0x6A8D && M[0x714D] !== 0 ? '7' : '0'] : [];
  if (rt.shown - arming < 12) {
    if (n % 16 >= 8) return [];
    return M[FUEL] < 12 && M[0x8C8B] !== 3 ? ['7'] : M[FUEL] < 12 ? ['8'] : ['0'];
  }
  return n % 30 < 6 ? ['0'] : [];
};

// the security check, then the title tune
run(400, driver);
if (!question) fail('the security check asked no question in 400 frames');
if (!beeps) fail('nothing reached the beeper in ' + f + ' frames');
if (rt.wiped) fail('the code typed for question ' + (question && question.q) + ' wiped the memory');
if (!threw && question) console.log('security code ' + question.q + ' answered ' + String(question.code).padStart(3, '0') + '; ' + beeps + ' changes of the beeper by frame ' + f);
// START GAME, the reports, the arming screen, flight
while (!passes && f < 4000 && !threw) run(1, driver);
if (!passes) fail('no pass of flight ' + f + ' frames from the hand-over');
else console.log('flight reached at frame ' + f + ', fuel ' + rt.M[FUEL]);

// in flight: thrust, climb and bank
const step = (what, keys, frames, addr, rose) => {
  if (threw || !passes) return;
  const a = rt.M[addr];
  run(frames, keys);
  const b = rt.M[addr];
  if (rose ? b <= a : a === b) fail(what + ': ' + addr.toString(16) + ' from ' + a + ' to ' + b + ' in ' + frames + ' frames');
  else console.log(what + ': $' + addr.toString(16).toUpperCase() + ' from ' + a + ' to ' + b);
};
step('Q raises the thrust', ['Q'], 100, THRUST, true);
step('the speed follows', ['Q'], 100, SPEED, true);
step('6 climbs off the runway', ['Q', '6'], 150, HEIGHT, true);
step('8 banks and the heading turns', ['8'], 80, HEADING, false);
run(100);

// the screen shown has the view on it, and the clock keeps to the frames
if (!threw) {
  const F = rt.lastFrame(), set = F ? F.screen.subarray(0, 6144).reduce((a, b) => a + (b ? 1 : 0), 0) : 0;
  if (set < 1000) fail('the screen shown has ' + set + ' bytes of picture set');
  if (Math.abs(rt.t / ATPage.FRAME - (rt.shown + 1)) > 50) fail('the clock at frame ' + Math.round(rt.t / ATPage.FRAME) + ' with frame ' + rt.shown + ' shown');
  console.log(f + ' frames, ' + passes + ' passes of flight, ' + beeps + ' changes of the beeper; ' + set + ' bytes of picture set');
}
console.log(fails ? 'FAIL: ' + fails : 'ok');
process.exitCode = fails ? 1 : 0;
