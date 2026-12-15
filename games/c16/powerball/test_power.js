'use strict';
// reference/power.js, which the Overview, How it works, Discoveries, Levels and Graphics tabs draw
// and play from, held to the game's own code: the game on the kit's C16 (kit/c16/machine.js) from
// the loader's hand-over at $1677, and the game's routines on the kit's 6502 (kit/cpu/cpu6502.js).
// - Power.level: each level's first screen, and the screen of the level after the last (the map
//   read on from $3C64), as the game itself draws them by the first pass of the main loop, every
//   cell but the ball's nine;
// - Power.events: each level's objects, kind, column and argument, as draw_new_column ($10FC)
//   starts them when it is called for each of the level's 243 columns;
// - Power.kind: what classify_char ($1772) makes of each of the 256 character codes;
// - Power.bounce: the ball's height, frame by frame, as the game bounces it on level 1 with fire
//   let go and with fire held;
// - Power.sound: the jingle, a bounce, the two noises of a lost ball and the beep after it (until
//   the ball lands and its bounce takes the voice) write the same
//   registers and values as the game does in play, in order, each in the same frame.
//   node games/c16/powerball/test_power.js
const path = require('path'), fs = require('fs'), vm = require('vm');
const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const { Machine } = require(path.join(ROOT, 'kit/c16/machine.js'));
const g = game(__dirname);
globalThis.window = globalThis;
g.lib('c16');
globalThis.C64Cpu = require(path.join(ROOT, 'kit/cpu/cpu6502.js'));
// the loader's bytes and TED's registers at the hand-over, from the Play tab's own block
for (const b of [...g.read('play.html').matchAll(/^\/\* (port\/src\/core\.js) \*\/$/gm)].map(m => m[1])) g.run('play.html', b, 'PowerPort');
const { PowerLevels } = g.run('play.html', 'levels', 'PowerLevels');
vm.runInThisContext(fs.readFileSync(path.join(__dirname, 'reference/power.js'), 'utf8'), { filename: 'reference/power.js' });
const P = globalThis.Power, PP = globalThis.PowerPort;
const L = g.listing();

let fails = 0;
const fail = (...w) => { fails++; console.log('FAIL', ...w); };
const Z = { joy_fire: 0x04, events_ptr: 0x0E, ball_row: 0x13, ball_y_shift: 0x16, voice1_effect: 0x19,
  voice2_effect: 0x1A, ball_dy: 0x1B, death_flag: 0x26, chalice_flag: 0x27 };
const pokesFor = n => n <= 9 ? PowerLevels.pokes(n)
  : [[0x2C61, P.EVENTS[n] & 0xFF], [0x2C65, P.EVENTS[n] >> 8], [0x2C69, P.MAPS[n] & 0xFF], [0x2C6E, P.MAPS[n] >> 8]];

// the C16 at the loader's hand-over, starting at level n
function c16(n) {
  const r = L.ram.slice();
  for (const [a, bytes] of PP.LOADER_RAM) r.set(bytes, a);
  for (const [a, v] of pokesFor(n)) r[a] = v;
  const m = new Machine({ ram: r, pc: 0x1677, passAt: 0x2E65, ted: PP.LOADER_TED.slice() });
  const romOrRam = m.romOrRam.bind(m);
  m.romOrRam = a => (m.romIn && P.ROM[a] !== undefined ? P.ROM[a] : romOrRam(a));
  m.cpu.sp = 0xF5;
  m.soundLog = [];
  return m;
}
const firstPass = m => { for (let f = 0; f < 600 && !m.passes; f++) m.runFrames(1); return m.passes > 0; };

// --- the levels' first screens -------------------------------------------------------------------
for (let n = 1; n <= 10; n++) {
  const m = c16(n);
  if (!firstPass(m)) { fail('level ' + n + ': no first pass in 600 frames'); continue; }
  const lv = P.level(L, n);
  let diff = 0, ball = 0;
  for (let r = 0; r < 12; r++) for (let c = 0; c < 40; c++) {
    const got = m.ram[0x0C00 + 40 * (r + 7) + c];
    if (got >= 0x47 && got <= 0x4F) { ball++; continue; }   // the ball's nine characters
    if (got !== lv.at(c, r)) diff++;
  }
  if (diff || ball !== 9) fail('level ' + n + ': ' + diff + ' cells of the first screen differ from the game\'s, and ' + ball + ' are the ball\'s');
}
console.log('Power.level: the first screen of levels 1 to 9 and of the level after them, as the game draws it');

// --- the levels' objects, from draw_new_column --------------------------------------------------
const START = { 0x2632: 1, 0x281B: 2, 0x2232: 3, 0x224F: 4, 0x296C: 5 };   // start_faller ... start_meanie
const COUNT = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
for (let n = 1; n <= 9; n++) {
  const m = L.ram.slice();
  for (const [a, v] of pokesFor(n)) m[a] = v;
  const cpu = new C64Cpu.CPU(m, { ramSize: 0x4000, ioPages: [0xFD, 0xFF], io: C16.io(m, {}) });
  const got = [];
  let col = 0;
  const hooks = {};
  for (const a in START) hooks[a] = () => {
    const e = m[Z.events_ptr] | m[Z.events_ptr + 1] << 8, ev = { col: col - col % 3, kind: START[a] };
    if (ev.kind === 1 || ev.kind === 5) ev.arg = m[(e + 1) & 0xFFFF];
    got.push(ev);
  };
  cpu.call(0x2C60, {}, { maxSteps: 1e4 });                // start_map_at_level_1
  cpu.call(0x2FE2, {}, { maxSteps: 1e4 });                // reset_tile_reader
  for (col = 0; col < 243; col++) cpu.call(0x10FC, {}, { maxSteps: 1e5, hooks });
  const want = P.events(L, n);
  for (const e of want) COUNT[e.kind]++;
  if (JSON.stringify(got) !== JSON.stringify(want)) fail('level ' + n + ': the game starts ' + JSON.stringify(got) + ', Power.events gives ' + JSON.stringify(want));
}
console.log('Power.events: every object of the nine levels, as draw_new_column starts it: ' +
  COUNT[1] + ' drops, ' + COUNT[2] + ' missiles, ' + COUNT[3] + ' rising and ' + COUNT[4] + ' sinking platforms, ' + COUNT[5] + ' meanies');

// --- classify_char ----------------------------------------------------------------------------
{
  const m = L.ram.slice(), cpu = new C64Cpu.CPU(m, { ramSize: 0x4000, ioPages: [0xFD, 0xFF], io: C16.io(m, {}) });
  let bad = 0;
  for (let code = 0; code < 256; code++) {
    m[Z.death_flag] = 0; m[Z.chalice_flag] = 0;
    cpu.call(0x1772, { a: code }, { maxSteps: 100 });
    const game = m[Z.death_flag] ? 'deadly' : m[Z.chalice_flag] ? 'chalice' : cpu.a === 0x20 ? 'solid' : 'empty';
    if (game !== P.kind(code)) { bad++; if (bad < 4) fail('character $' + code.toString(16) + ': the game says ' + game + ', Power.kind ' + P.kind(code)); }
  }
  if (!bad) console.log('Power.kind: all 256 characters as classify_char sorts them');
}

// --- the bounce, against the ball on level 1 ------------------------------------------------------
for (const [name, joy, fire] of [['fire let go', 0x1F, () => false], ['fire held', 0x0F, k => k >= 1]]) {
  const m = c16(1), seen = [];
  for (let f = 0; f < 400; f++) {
    m.joy = f < 150 ? 0x1F : joy;                       // fire from frame 150, on the ball's way down
    m.runFrames(1);
    if (f >= 140) seen.push((m.ram[Z.ball_row] * 8 + m.ram[Z.ball_y_shift]) + '/' + (m.ram[Z.ball_dy] << 24 >> 24));
  }
  const arc = P.bounce(L, fire, 260).map(o => o.y + '/' + o.dy);
  // line the two up at the bounce fire first changes (or the first bounce without it)
  const key = name === 'fire held' ? '92/-3' : '92/-2';
  const a = seen.indexOf(key), b = arc.indexOf(key, 1);
  const n = Math.min(seen.length - a, arc.length - b);
  if (a < 0 || b < 0 || n < 150) fail('the bounce with ' + name + ': no bounce to line up (' + a + ', ' + b + ')');
  else if (seen.slice(a, a + n).join() !== arc.slice(b, b + n).join()) fail('the bounce with ' + name + ': the game\'s heights ' + seen.slice(a, a + 40).join(' ') + ', Power.bounce\'s ' + arc.slice(b, b + 40).join(' '));
  else console.log('Power.bounce, ' + name + ': ' + n + ' frames of the ball\'s height and speed as the game moves it');
}

// --- the sounds, against the game's writes in play ------------------------------------------------
const FRAME = P.FRAME;
const regOf = a => (a & 0x1F);
// the writes of a log from its first, as register:value@frame, the frame counted from the first's
function seq(writes) {
  const f0 = Math.floor(writes[0][0] / FRAME);
  return writes.map(([t, a, v]) => regOf(a) + ':' + v + '@' + (Math.floor(t / FRAME) - f0));
}
function same(what, game, power) {
  const a = seq(game), b = seq(power);
  if (a.join() !== b.join()) {
    let i = 0; while (i < a.length && a[i] === b[i]) i++;
    fail(what + ': write ' + i + ' differs: the game ' + a.slice(i, i + 4).join(' ') + ', Power.sound ' + b.slice(i, i + 4).join(' ') + ' (' + a.length + ' and ' + b.length + ' writes)');
  } else console.log('Power.sound, ' + what + ': ' + a.length + ' writes as the game makes them, in the same frames');
}
// the writes the game makes from the frame a voice's effect starts to the frame it ends
function capture(m, voice, from, until) {
  const start = m.soundLog.length;
  let f = 0;
  while (f < 2000 && !from(m)) { m.runFrames(1); f++; }
  const s = m.soundLog.length;
  while (f < 4000 && !until(m)) { m.runFrames(1); f++; }
  m.runFrames(1);
  return m.soundLog.slice(s).filter(w => w[0] >= 0);
}
{
  // the jingle at level 1's start: the ball held at the left until it ends (start_ball_for_level)
  const m = c16(1);
  let on = false;
  const jingle = capture(m, 2, m => m.ram[Z.voice2_effect] === 0x81 || m.ram[Z.voice2_effect] === 1,
    m => (on = on || m.ram[Z.voice2_effect] === 1) && m.ram[Z.voice2_effect] === 0);
  // its writes are voice 2's and the shared register's, from its start to its end
  same('the jingle', jingle.slice(0, P.sound(L, 2, 1).writes.length), P.sound(L, 2, 1).writes);
  // a bounce, once the ball is down and bouncing with nothing else playing
  for (let f = 0; f < 150; f++) m.runFrames(1);
  let b = false;
  const bounce = capture(m, 1, m => m.ram[Z.voice1_effect] === 0x81,
    m => (b = b || m.ram[Z.voice1_effect] === 1) && m.ram[Z.voice1_effect] === 0);
  same('a bounce', bounce.slice(0, P.sound(L, 1, 1).writes.length), P.sound(L, 1, 1).writes);
  // a lost ball: two noises, the second when the first ends (lose_ball, play_noise_and_wait)
  m.ram[Z.death_flag] = 0x80;
  let k = 0, was = 0;
  const lost = capture(m, 2, m => m.ram[Z.voice2_effect] === 0x82, m => {
    const v = m.ram[Z.voice2_effect];
    if (was && !v) k++;
    was = v;
    return k === 2;
  });
  const want = P.sound(L, 0, 0, { queue: [{ voice: 2, n: 2, set: { 0x24: 0x80 }, at: 0 }, { voice: 2, n: 2, set: { 0x24: 0x30 } }] }).writes;
  same('a lost ball', lost.slice(0, want.length), want);
  // the beep as play starts again (resume_play), at the pitch the loader leaves ($22 = 3), until
  // the ball lands a few frames later and its bounce takes voice 1. At a level's start the first
  // bounce takes it before the beep has begun.
  // (found by its first write, $C3 into $FF12: voice 1's top bits and the bitmap's, start_beep)
  const isBeep = w => regOf(w[1]) === 0x12 && w[2] === 0xC3;
  for (let f = 0; f < 600 && !m.soundLog.some(isBeep); f++) m.runFrames(1);
  m.runFrames(20);
  let beep = m.soundLog.slice(m.soundLog.findIndex(isBeep));
  const cut = beep.findIndex(w => regOf(w[1]) === 0x12 && w[2] === 0xC0);   // start_bounce_sound
  beep = beep.slice(0, cut < 0 ? beep.length : cut);
  if (beep.length < 6) fail('the beep after a lost ball: only ' + beep.length + ' writes before the bounce');
  else same('the beep, until the ball lands', beep, P.sound(L, 1, 2, { set: { 0x22: 0x03 } }).writes.slice(0, beep.length));
}

if (fails) { console.log(fails + ' failed'); process.exit(1); }
console.log('ok');
