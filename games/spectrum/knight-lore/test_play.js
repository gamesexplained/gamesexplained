'use strict';
// The Play tab as the page runs it, on a clean checkout: the page's own blocks (the port, the page's
// machine, the pacing) run in node on the memory the page carries, from the loader's hand-over. The
// port's own tests hold each routine and the whole program to the game's code (port/test, with
// recorded games and the scenarios that force each way out of play); this one holds the page that
// is published, with nothing from work/.
// - the menu is drawn and its title tune plays; a key stops the tune, 2 chooses the Kempston
//   joystick and 1 the keyboard again, 5 turns directional control on and off, and 0 starts a game
//   with five lives and no days passed;
// - Sabreman appears in his start room; A walks him, Z turns him, Q makes him jump, and SPACE
//   pauses the game until it is pressed again;
// - the room is drawn on the screen shown, and the beeper plays;
// - with the Kempston joystick chosen, the stick's up walks him;
// - his last life lost ends the game: the summary, then a key, and the menu again;
// - the end of the fortieth day ends the game too.
// No frame throws, no stretch of the program is one the pacing has no figure for, and the clock
// keeps to the frames.
//   node games/spectrum/knight-lore/test_play.js
const path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const g = game(__dirname);
globalThis.window = globalThis;                    // the page's scripts hand over on window
const PAGE = 'play.html', page = g.read(PAGE);
const blocks = [...page.matchAll(/^\/\* (port\/\S+\.js) \*\/$/gm)].map(m => m[1]);
for (const b of ['port/src/core.js', 'port/page/runtime.js']) if (!blocks.includes(b)) { console.log('FAIL: play.html has no ' + b); process.exit(1); }
for (const b of blocks) g.run(PAGE, b, 'KLPort');
const { KLPage } = globalThis;
const cost = JSON.parse(/^window\.KL_COST = ([\s\S]*?);\n<\/script>/m.exec(page)[1]);
const data = JSON.parse(/<script type="application\/json" id="kl-data">([^<]*)<\/script>/.exec(page)[1]);

let fails = 0;
const fail = (...w) => { fails++; console.log('FAIL', ...w); };
// the game's variables: the controls chosen, the days (binary-coded decimal), the lives; Sabreman's
// legs are the record at $5C08: type, X, Y, Z, and +7 his flags
const MODE = 0x5BA4, DAYS = 0x5BB9, LIVES = 0x5BBA, LEGS = 0x5C08;
const place = M => [M[LEGS + 1], M[LEGS + 2], M[LEGS + 3]].join();

// A machine as the page makes one, with the routines it watches counted: the menu, the end of the
// game and the start of each life.
function machine() {
  const rt = KLPage.create({ data, cost });
  const at = { menu: 0, over: 0, life: 0, beeps: 0 };
  const GEN = Object.getPrototypeOf(function* () {}).constructor;
  for (const [name, key] of [['menu', 'menu'], ['game_over', 'over'], ['new_life', 'life']]) {
    const f = rt.P[name];
    if (typeof f !== 'function') { fail('the port has no ' + name); continue; }
    rt.P[name] = f instanceof GEN
      ? function* (...a) { at[key]++; return yield* f.apply(this, a); }
      : function (...a) { at[key]++; return f.apply(this, a); };
  }
  rt.onBeep(() => at.beeps++);
  let f = 0, threw = null;
  const run = (n, keys = [], joy = 0) => {
    rt.input.keys = new Set(keys); rt.input.joy = joy;
    for (let i = 0; i < n && !threw; i++, f++) {
      try { rt.runFrame(); } catch (e) { threw = e; fail('frame ' + f + ': ' + e.message); }
    }
  };
  // a key as the page holds one: down until the game has looked at the keys since, eight frames
  // at least, then up until it has looked again
  const tap = (k, least = 8) => {
    let r = rt.input.reads, n = 0;
    while (!threw && (rt.input.reads <= r || n < least) && n < 400) { run(1, [k]); n++; }
    r = rt.input.reads; n = 0;
    while (!threw && rt.input.reads <= r && n < 400) { run(1); n++; }
  };
  const until = (test, most) => { let n = 0; while (!threw && !test() && n++ < most) run(1); return test(); };
  return { rt, at, run, tap, until, get f() { return f; }, get threw() { return threw; } };
}
const clockOk = (rt, what) => {
  if (Math.abs(rt.t / KLPage.FRAME - (rt.shown + 1)) > 50) fail(what + ': the clock at frame ' + Math.round(rt.t / KLPage.FRAME) + ' with frame ' + rt.shown + ' shown');
};

// --- the menu, and into play
const m = machine(), { rt, at, run } = m;
if (!m.until(() => at.menu > 0, 400)) fail('no menu in 400 frames from the hand-over');
run(100);
if (!at.beeps) fail('the title tune made no sound in its first 100 frames');
const tune = at.beeps;
m.tap('9');                                         // stops the tune, and is lost with it
run(50);
const quiet = at.beeps;
run(50);
if (at.beeps !== quiet) fail('the title tune played on after a key');
console.log('the menu at frame ' + m.f + ': the title tune, ' + tune + ' changes of the beeper, stopped by a key');
m.tap('2'); run(20);
if (((rt.M[MODE] >> 1) & 3) !== 1) fail('2 at the menu left control_mode at ' + rt.M[MODE]);
m.tap('5'); run(20);
const dir = rt.M[MODE] & 8;
m.tap('5'); run(20);
if (!dir || (rt.M[MODE] & 8)) fail('5 at the menu did not turn directional control on and off');
m.tap('1'); run(20);
if ((rt.M[MODE] >> 1) & 3) fail('1 at the menu left control_mode at ' + rt.M[MODE]);
m.tap('0');
if (!m.until(() => at.life > 0, 600)) fail('0 at the menu began no life');
if (rt.M[LIVES] !== 5 && rt.M[LIVES] !== 4) fail('a new game with ' + rt.M[LIVES] + ' lives');
if (rt.M[DAYS] !== 0) fail('a new game with ' + rt.M[DAYS].toString(16) + ' days passed');
// he appears as a sparkle, then stands as a man (types $10 to $2F)
m.until(() => rt.M[LEGS] >= 0x10 && rt.M[LEGS] < 0x30, 600);
if (!(rt.M[LEGS] >= 0x10 && rt.M[LEGS] < 0x30)) fail('Sabreman never stood: type $' + rt.M[LEGS].toString(16));
run(30);
console.log('play reached at frame ' + m.f + ': room $' + rt.M[LEGS + 8].toString(16) + ', ' + rt.M[LIVES] + ' lives, ' + rt.M[DAYS].toString(16) + ' days passed' + ', ' + rt.passes + ' passes');

// --- the keys of play: each changes what it should
const does = (what, keys, n, get) => {
  if (m.threw) return;
  const v0 = get(rt.M);
  run(n, keys); run(20);
  const v1 = get(rt.M);
  if (v0 === v1) fail(what + ' left ' + v0 + ' as it was');
  else console.log(what + ': ' + v0 + ' to ' + v1);
};
does('Z, turn left', ['Z'], 12, M => M[LEGS] + ',' + (M[LEGS + 7] & 0x40));
does('A, walk', ['A'], 40, place);
if (!m.threw) {
  let top = rt.M[LEGS + 3];
  run(6, ['Q']);
  for (let i = 0; i < 30; i++) { run(1); top = Math.max(top, rt.M[LEGS + 3]); }
  if (top <= rt.M[LEGS + 3]) fail('Q, jump: his height went no higher than ' + top);
  else console.log('Q, jump: his height up to ' + top + ' and back to ' + rt.M[LEGS + 3]);
}
// SPACE pauses: no pass begins until it is pressed again
if (!m.threw) {
  m.tap('SPACE');
  const p0 = rt.passes;
  run(100);
  if (rt.passes - p0 > 1) fail('SPACE paused nothing: ' + (rt.passes - p0) + ' passes in 100 frames');
  m.tap('SPACE'); run(40);
  if (rt.passes - p0 < 5) fail('SPACE again did not go on: ' + (rt.passes - p0) + ' passes');
  else console.log('SPACE: paused for 100 frames, then on');
}

// --- the screen shown has the room on it, the beeper played, and the clock keeps to the frames
if (!m.threw) {
  const F = rt.lastFrame();
  let set = 0;
  for (let a = 0; a < 6144; a++) if (F.screen[a]) set++;
  if (set < 1000) fail('the screen shown has ' + set + ' bytes of picture set');
  if (at.beeps === tune) fail('play made no sound');
  clockOk(rt, 'in play');
  console.log(m.f + ' frames, ' + rt.passes + ' passes, ' + at.beeps + ' changes of the beeper; ' + set + ' bytes of the screen set');
}

// --- his last life lost: the summary, a key, and the menu again. As the lockstep's scenario does,
// no lives are left and his flags say he has been killed ($5C15, +$0D bit 6)
if (!m.threw) {
  const menus = at.menu;
  rt.M[LIVES] = 0; rt.M[LEGS + 0x0D] |= 0x40;
  if (!m.until(() => at.over > 0, 1500)) fail('no game over with no lives left and Sabreman killed');
  run(300);
  m.tap('0', 12); run(50);
  if (!m.until(() => at.menu > menus, 1500)) fail('the summary never went back to the menu');
  else console.log('the last life lost: the game over at frame ' + m.f + ', the summary, then the menu');
  clockOk(rt, 'after the game over');
}

// --- a game with the Kempston joystick: up walks him
{
  const k = machine();
  k.until(() => k.at.menu > 0, 400);
  k.run(100); k.tap('9'); k.run(50);
  k.tap('2'); k.run(20); k.tap('0');
  k.until(() => k.rt.M[LEGS] >= 0x10 && k.rt.M[LEGS] < 0x30, 1200);
  k.run(30);
  const p0 = place(k.rt.M);
  k.run(40, [], 8); k.run(20);
  if (((k.rt.M[MODE] >> 1) & 3) !== 1) fail('the Kempston game has control_mode ' + k.rt.M[MODE]);
  else if (place(k.rt.M) === p0) fail('the Kempston stick held up left Sabreman at ' + p0);
  else console.log('the Kempston stick, up: ' + p0 + ' to ' + place(k.rt.M));

  // --- the fortieth day: 39 days passed and the moon at the end of its crossing
  const menus = k.at.over;
  k.rt.M[DAYS] = 0x39; k.rt.M[0xC44D] = 0x59; k.rt.M[0xC467] = 0xDF;
  if (!k.until(() => k.at.over > menus, 1500)) fail('no game over on the fortieth day');
  else console.log('the fortieth day: the game over at frame ' + k.f);
  clockOk(k.rt, 'the fortieth day');
}

const missing = new Set([...rt.missing]);
if (missing.size) fail('stretches the pacing has no figure for: ' + [...missing].join(' '));
console.log(fails ? 'FAIL: ' + fails : 'ok');
process.exitCode = fails ? 1 : 0;
