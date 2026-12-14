'use strict';
// The Play tab as the page runs it, on a clean checkout: the page's own blocks (the port, the page's
// machine, the pacing and the level picker's pokes) run in node on listing.json, from the loader's
// hand-over at $1677, beside the game's own code on the kit's C16 (kit/c16/machine.js) given the
// same stick and keys each frame. The port's own tests hold each routine and the whole game to the
// game's code (port/test, on sessions run from the hand-over); this one holds the page that is
// published, with nothing from work/.
// - level 1 scrolls in and the first pass comes within two frames of the C16's, with the same
//   play screen; the jingle's writes and the C16's are the same registers and values, in order;
// - in play the page runs as many passes as the C16 in the same frames, to 1 %; right and fire
//   carry the ball along the map, and the bounces write the C16's values to TED's sound registers,
//   in order, and to no other register;
// - P (the game's SPACE) pauses, with no pass until fire; Esc starts a new game;
// - each button of the level picker starts its level: the first pass within two frames of the
//   C16's given the same pokes, the same play screen, and the map read from that level's bytes;
// - on level 9, with no spare ball, right and fire lose the ball and GAME OVER shows within two
//   frames of the C16's;
//   the map has moved on, as on the C16, down carries on from there, and 3, W, A and E held together
//   turn the game's cheat on and the border red; with the page's Unlimited balls poke no ball is
//   taken;
// - Skip to the tunnel plays its run to the tunnel at level 9's end as the C16 plays the same
//   stick, with no ball lost, and right held then keeps the ball there on both;
// - played at random for a minute, the clock keeps to the frames.
// No frame throws.
//   node games/c16/powerball/test_play.js
const path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const { Machine, KEY } = require(path.join(ROOT, 'kit/c16/machine.js'));
const g = game(__dirname);
globalThis.window = globalThis;                    // the page's scripts hand over on window
g.lib('c16');
const PAGE = 'play.html', page = g.read(PAGE);
const blocks = [...page.matchAll(/^\/\* (port\/\S+\.js) \*\/$/gm)].map(m => m[1]);
for (const b of ['port/src/core.js', 'port/page/runtime.js']) if (!blocks.includes(b)) { console.log('FAIL: play.html has no ' + b); process.exit(1); }
for (const b of blocks) g.run(PAGE, b, 'PowerPort');
const { PowerLevels } = g.run(PAGE, 'levels', 'PowerLevels');
const { PowerPage, PowerPort } = globalThis;
const { Z, T } = PowerPort;
const cost = JSON.parse(/^window\.POWER_COST = (.*);$/m.exec(page)[1]);
const CHEAT = /const CHEATS = \{ balls: \[\[0x([0-9A-F]+), 0x([0-9A-F]+), 0x([0-9A-F]+)\]\] \}/.exec(page);
if (!CHEAT) { console.log('FAIL: play.html has no Unlimited balls poke'); process.exit(1); }
const BALLS = [parseInt(CHEAT[1], 16), parseInt(CHEAT[2], 16), parseInt(CHEAT[3], 16)];

let fails = 0;
const fail = (...w) => { fails++; console.log('FAIL', ...w); };
const STILL = 0x1F, RIGHT = 0x17, RIGHT_FIRE = 0x07, FIRE = 0x0F, DOWN = 0x1D;
const L = g.listing();

// the C16 at the loader's hand-over: the listing's bytes, the loader's that the game reads, TED's
// registers as the loader leaves them, and the BASIC ROM's bytes the game reads past the map's end
function c16(pokes) {
  const r = L.ram.slice();
  for (const [a, bytes] of PowerPort.LOADER_RAM) r.set(bytes, a);
  for (const [a, v] of pokes) r[a] = v;
  const m = new Machine({ ram: r, pc: 0x1677, passAt: 0x2E65, ted: PowerPort.LOADER_TED.slice() });
  const romOrRam = m.romOrRam.bind(m);
  m.romOrRam = a => (m.romIn && PowerPort.ROM_BYTES[a] !== undefined ? PowerPort.ROM_BYTES[a] : romOrRam(a));
  m.cpu.sp = 0xF5;
  m.soundLog = [];
  return m;
}
let rt, m, f, frames, threw = null;        // frames: each frame's sound writes (the page reuses its frames)
function both(level = 1, balls = false) {
  const pokes = PowerLevels.pokes(level);
  rt = PowerPage.create({ ram: L.ram, cost, pokes });
  m = c16(pokes);
  if (balls) { rt.M[BALLS[0]] = BALLS[1]; m.ram[BALLS[0]] = BALLS[1]; }
  f = 0; frames = [];
}
// n frames of both, the stick held at joy and the keys (KEY numbers) held
function run(n, joy = STILL, keys = []) {
  for (let i = 0; i < n && !threw; i++, f++) {
    rt.input.joy = m.joy = joy; rt.input.keys = new Set(keys);
    m.releaseAll(); for (const k of keys) m.press(k);
    m.runFrames(1);
    try { frames[f] = rt.runFrame().sound.slice(); } catch (e) { threw = e; fail('frame ' + f + ': ' + e.message); }
  }
}
// the frame at which a condition first holds, on each, within n frames
function until(n, mWhen, pWhen, joy = STILL, keys = []) {
  let mAt = -1, pAt = -1;
  for (let i = 0; i < n && (mAt < 0 || pAt < 0) && !threw; i++) {
    run(1, joy, keys);
    if (mAt < 0 && mWhen(m)) mAt = f;
    if (pAt < 0 && pWhen(rt)) pAt = f;
  }
  return [mAt, pAt];
}
const near = (what, [mAt, pAt]) => {
  if (mAt < 0 || pAt < 0) { fail(what + ' never came: the C16 at ' + mAt + ', the page at ' + pAt); return false; }
  if (Math.abs(mAt - pAt) > 2) { fail(what + ' in frame ' + pAt + ', the C16\'s in ' + mAt); return false; }
  console.log(what + ': frame ' + pAt + ', the C16\'s ' + mAt);
  return true;
};
const passed = who => { const p0 = who.passes; return () => who.passes > p0; };
const first = what => near(what, until(400, passed(m), passed(rt)));
// the page's writes to the sound registers in frames f0 to f1, as [register, value] pairs
function pageSound(f0, f1) {
  const out = [];
  let elsewhere = 0;
  for (let i = f0; i < f1; i++) {
    const s = frames[i];
    for (let j = 0; j < s.length; j += 3) { if (s[j + 1] < 0xFF0E || s[j + 1] > 0xFF12) elsewhere++; out.push(s[j + 1] + ':' + s[j + 2]); }
  }
  if (elsewhere) fail(elsewhere + ' sound writes outside $FF0E-$FF12');
  return out;
}
const c16Sound = (from) => m.soundLog.slice(from).map(([, r, v]) => (r < 0x100 ? 0xFF00 + r : r) + ':' + v);
const screen = M => M.slice(0x0C00, 0x0FE8).join() + '|' + M.slice(0x0800, 0x0BE8).join();
const mapAt = M => M[T.map_read_ptr] | M[T.map_read_ptr + 1] << 8;
// GAME OVER: the big letters draw_game_over puts on the play screen, character $1A
const GO = (() => { let n = 0; for (let x = 1; x <= 0xC1; x++) if (L.ram[T.game_over_letters + x] === 0x1A) n++; return n; })();
const gameOver = M => { let n = 0; for (let a = 0x0DBB; a <= 0x0DBA + 0xC1; a++) if (M[a] === 0x1A) n++; return n === GO; };

// level 1: the scroll, the jingle and the first pass
both(1);
if (first('level 1\'s first pass')) {
  if (screen(rt.M) !== screen(m.ram)) fail('the play screen at the first pass differs from the C16\'s');
  const p = pageSound(0, f), c = c16Sound(0);
  const n = Math.min(p.length, c.length);
  if (!n || p.slice(0, n).join() !== c.slice(0, n).join() || Math.abs(p.length - c.length) > 5) fail('the sound to the first pass: the page wrote ' + p.length + ' values, the C16 ' + c.length);
  else console.log('the sound to the first pass: ' + p.length + ' writes, the C16\'s ' + c.length + ', the same in order');
}

// play: right and fire, the passes in the same frames, the bounces' sound
{
  const m0 = m.passes, p0 = rt.passes, map0 = mapAt(rt.M), f0 = f, s0 = m.soundLog.length;
  run(600, RIGHT_FIRE);
  const dm = m.passes - m0, dp = rt.passes - p0;
  if (Math.abs(dp - dm) > Math.max(2, dm / 100)) fail('in 600 frames of play the page ran ' + dp + ' passes, the C16 ' + dm);
  else console.log('play: ' + dp + ' passes in 600 frames, the C16 ' + dm);
  if (mapAt(rt.M) <= map0 + 8 || Math.abs(mapAt(rt.M) - mapAt(m.ram)) > 4) fail('right and fire took the map from $' + map0.toString(16) + ' to $' + mapAt(rt.M).toString(16) + ', the C16\'s to $' + mapAt(m.ram).toString(16));
  else console.log('right and fire: the map read from $' + map0.toString(16) + ' to $' + mapAt(rt.M).toString(16) + ', the C16\'s $' + mapAt(m.ram).toString(16));
  const p = pageSound(f0, f), c = c16Sound(s0);
  if (p.length < 20 || p.join() !== c.join()) fail('the bounces: the page wrote ' + p.length + ' sound values, the C16 ' + c.length + ', the same to the ' + p.findIndex((x, i) => x !== c[i]) + 'th');
  else console.log('the bounces: ' + p.length + ' sound writes, the C16\'s the same in order');
}

// P pauses until fire; Esc starts a new game
{
  run(6, STILL, [KEY.SPACE]); run(10);
  const p0 = rt.passes, mp0 = m.passes;
  run(100);
  if (rt.passes !== p0 || m.passes !== mp0) fail('paused, the page ran ' + (rt.passes - p0) + ' passes, the C16 ' + (m.passes - mp0));
  run(6, FIRE); run(30);
  if (rt.passes === p0) fail('fire did not end the pause');
  else console.log('P paused for 100 frames and fire went on');
  run(6, STILL, [KEY.ESC]);
  if (first('Esc: the new game\'s first pass')) {
    if (mapAt(rt.M) !== 0x3100 + 40 * 4 && mapAt(rt.M) !== mapAt(m.ram)) fail('after Esc the map is read from $' + mapAt(rt.M).toString(16));
    if (screen(rt.M) !== screen(m.ram)) fail('the play screen at the new game\'s first pass differs from the C16\'s');
  }
}

// the level picker: each level from its first pass
for (let n = 1; n <= 9; n++) {
  both(n);
  if (!first('level ' + n + ' picked: the first pass')) continue;
  const lo = PowerLevels.START[n][0], hi = n < 9 ? PowerLevels.START[n + 1][0] : 0x3C64;
  if (mapAt(rt.M) < lo || mapAt(rt.M) >= hi) fail('level ' + n + ': the map read at $' + mapAt(rt.M).toString(16) + ', outside $' + lo.toString(16) + '-$' + hi.toString(16));
  if (screen(rt.M) !== screen(m.ram)) fail('level ' + n + ': the play screen at the first pass differs from the C16\'s');
}

// level 9: the balls lost, GAME OVER, down to carry on, the cheat
both(9);
first('level 9\'s first pass');
// with no spare ball (where a new ball lands after a lost one depends on TED's timer, so the
// spare balls can last), right and fire until the ball is lost, then right alone: the game waits
// for fire to be let go before it shows GAME OVER
rt.M[Z.lives] = m.ram[Z.lives] = 0;
let mOver = -1, pOver = -1, lost = false, colsLost = -1;
for (let i = 0; i < 3000 && (mOver < 0 || pOver < 0) && !threw; i++) {
  run(1, lost ? RIGHT : RIGHT_FIRE);
  if (!lost && rt.M[Z.death_flag]) { lost = true; colsLost = rt.M[Z.level_cols]; }
  if (mOver < 0 && gameOver(m.ram)) mOver = f;
  if (pOver < 0 && gameOver(rt.M)) pOver = f;
}
if (near('level 9, right and fire: GAME OVER', [mOver, pOver])) {
  const cols = rt.M[Z.level_cols];
  if (cols <= colsLost || m.ram[Z.level_cols] !== cols) fail('GAME OVER: the level at column ' + cols + ', the C16\'s ' + m.ram[Z.level_cols] + ', from ' + colsLost + ' as the ball was lost');
  else console.log('GAME OVER: the map moved on from column ' + colsLost + ' to ' + cols);
  run(60);
  run(6, STILL, [KEY[3], KEY.W, KEY.A, KEY.E]);
  if (rt.M[Z.cheat_on] !== 1 || m.ram[Z.cheat_on] !== 1 || (rt.ted[0x19] & 0x7F) !== 0x22) fail('3 W A E: cheat_on ' + rt.M[Z.cheat_on] + ' on the page, ' + m.ram[Z.cheat_on] + ' on the C16, the border $' + rt.ted[0x19].toString(16));
  else console.log('3 W A E at GAME OVER: the cheat on, the border red');
  if (near('down at GAME OVER: play again', until(400, passed(m), passed(rt), DOWN))) {
    if (rt.M[Z.level_cols] !== m.ram[Z.level_cols] || gameOver(rt.M)) fail('carrying on: the level at column ' + rt.M[Z.level_cols] + ', the C16\'s ' + m.ram[Z.level_cols]);
    else console.log('carrying on at column ' + rt.M[Z.level_cols] + ', with ' + rt.M[Z.lives] + ' spare balls');
  }
}
both(9, true);
first('level 9 with Unlimited balls: the first pass');
run(1500, RIGHT_FIRE);
if (rt.M[Z.lives] !== 4 || m.ram[Z.lives] !== 4 || gameOver(rt.M)) fail('with Unlimited balls, ' + rt.M[Z.lives] + ' spare balls on the page after 1500 frames, ' + m.ram[Z.lives] + ' on the C16');
else console.log('Unlimited balls: 4 spare balls after 1500 frames of right and fire on level 9');

// Skip to the tunnel: the page's run on a machine made for level 9, and the C16 given the stick
// from the same run, counting its own bounces: the same frame at the end, the same play screen,
// ball and time, the score within two points, and no ball lost, with the ball at the tunnel; then
// right held keeps it there on both, short of the level's end
both(9);
{
  const { TUNNEL, STICK } = PowerLevels;
  let sk = null;
  try { sk = PowerLevels.skip(rt); } catch (e) { threw = e; fail('Skip to the tunnel: ' + e.message); }
  let k = 0, prev = m.ram[Z.ball_dy], n = 0;
  while (!(m.ram[Z.level_cols] >= TUNNEL.until && m.ram[Z.level_cols] < 0xF3) && n < 4000) {
    m.joy = STICK[+TUNNEL.run[Math.min(k, TUNNEL.run.length - 1)]];
    m.runFrames(1); n++;
    const dy = m.ram[Z.ball_dy];
    if (!(prev & 0x80) && (dy & 0x80)) k++;
    prev = dy;
  }
  // the score is counted in the main loop's pass, which the page's clock may put either side of a
  // frame's end, so it may be a point or two behind or ahead
  const score = M => +String.fromCharCode(...M.slice(T.score_digits, T.score_digits + 10));
  const state = M => [Z.level_cols, Z.ball_col, Z.ball_row, Z.ball_x_shift, Z.ball_y_shift, Z.lives].map(a => M[a]).join() + '|' +
    String.fromCharCode(...M.slice(T.score_digits, T.score_digits + 10)) + '|' + String.fromCharCode(...M.slice(T.timer_digits, T.timer_digits + 3));
  if (sk) {
    if (Math.abs(sk.frames - n) > 2) fail('Skip to the tunnel took ' + sk.frames + ' frames, the C16 ' + n);
    else if (state(rt.M).replace(/\|\d+\|/, '|') !== state(m.ram).replace(/\|\d+\|/, '|') ||
      Math.abs(score(rt.M) - score(m.ram)) > 2) fail('Skip to the tunnel ends at ' + state(rt.M) + ', the C16 at ' + state(m.ram));
    else if (rt.M[Z.lives] !== 4 || rt.M[Z.level_cols] < TUNNEL.until) fail('Skip to the tunnel: level_cols ' + rt.M[Z.level_cols] + ', ' + rt.M[Z.lives] + ' spare balls');
    else if (screen(rt.M) !== screen(m.ram)) fail('Skip to the tunnel: the play screen differs from the C16\'s');
    else console.log('Skip to the tunnel: ' + sk.frames + ' frames, the C16 ' + n + '; level_cols, the ball, spare balls, score and time ' + state(rt.M));
    run(200, RIGHT);
    const at = M => M[Z.level_cols] + ',' + M[Z.ball_col];
    if (at(rt.M) !== '239,26' || at(m.ram) !== '239,26' || rt.M[Z.lives] !== 4) fail('right held at the tunnel: level_cols and the ball\'s column ' + at(rt.M) + ' on the page, ' + at(m.ram) + ' on the C16');
    else console.log('right held at the tunnel for 200 frames: the ball stays at column 26 with 239 of the level\'s 243 columns scrolled, on both');
  }
}

// a minute at random: the passes against the C16's, and the clock against the frames
{
  both(1);
  first('level 1 again');
  let seed = 1214;
  const rnd = n => { seed ^= seed << 13; seed >>>= 0; seed ^= seed >>> 17; seed ^= seed << 5; seed >>>= 0; return seed % n; };
  const STICKS = [STILL, RIGHT, RIGHT_FIRE, RIGHT_FIRE, 0x1B, 0x0B, FIRE];
  const p = rt.passes, mp0 = m.passes, f1 = rt.frame;
  for (let i = 0; i < 100; i++) run(30, STICKS[rnd(STICKS.length)]);
  if (rt.frame - f1 !== 3000) fail('the clock ran ' + (rt.frame - f1) + ' frames in 3000');
  const dp = rt.passes - p, dm = m.passes - mp0;
  if (Math.abs(dp - dm) > Math.max(3, dm / 100)) fail('a minute at random: ' + dp + ' passes, the C16 ' + dm);
  else console.log('a minute at random: ' + dp + ' passes, the C16 ' + dm + ', the map at $' + mapAt(rt.M).toString(16) + ' and $' + mapAt(m.ram).toString(16));
}

console.log(fails ? 'FAIL: ' + fails : 'ok');
process.exitCode = fails ? 1 : 0;
