'use strict';
// The whole port beside the game, pass by pass (kit/spectrum/lockstep.js): from the loader's
// hand-over, through the menu into play, with input frame by frame from a script and then a seeded
// player. The game runs on the 48K machine with the ROM (lib.js).
//   node lockstep.js [passes] [scenario] [seed]
const path = require('path');
const lib = require('./lib.js');
const { Lockstep, describe } = require(path.join(lib.ROOT, 'kit/spectrum/lockstep.js'));
const { loadPort } = require('./port.js');

// The ROM's interrupt ($0038): FRAMES counted on, its third byte when the first two wrap
function irq() {
  const M = this.M, v = (M[0x5C78] | M[0x5C79] << 8) + 1;
  M[0x5C78] = v & 255; M[0x5C79] = (v >> 8) & 255;
  if (v > 0xFFFF) M[0x5C7A] = (M[0x5C7A] + 1) & 255;
}
// What is compared: the screen and the game, FRAMES and CHARS; the ROM's keyboard variables, which
// its interrupt keeps and the game never reads, left out; the stack $5E00-$5FFF
const COMPARE = [[0x4000, 0x5BFF], [0x5C36, 0x5C37], [0x5C78, 0x5C7A], [0x5CB0, 0x5DFF], [0x6000, 0xFFFF]];
const STACK = [0x5E00, 0x5FFF];
const IRQ_BYTES = [0x5C78];
const READS_R = [0x99D0, 0x9E24, 0xA2EB];

// The player: each choice of moves (bits of read_controls's C: 0 left, 1 right, 2 up, 3 down,
// 4 fire) held for `every` frames, given as the controls the menu chose would give them
const MOVES = [0, 1, 2, 4, 8, 5, 6, 9, 10, 16, 17, 18, 20, 24, 0, 2];
const CONTROLS = {
  keys: { keys: ['Q', 'W', 'E', 'R', 'T'] },
  kempston: { joy: [2, 1, 8, 4, 16] },
  cursor: { keys: ['5', '8', '7', '6', '0'] },
  if2: { keys: ['6', '7', '9', '8', '0'] },
};
function give(m, c, how) {
  m.releaseAll(); m.joy = 0;
  for (let i = 0; i < 5; i++) if (c & (1 << i)) { if (how.joy) m.joy |= how.joy[i]; else m.press(how.keys[i]); }
}
function player(rnd, how = CONTROLS.keys, every = 20) {
  let c = 0;
  return (f, m) => { if (f % every === 0) c = MOVES[Math.floor(rnd() * MOVES.length)]; give(m, c, how); };
}
// A traveller: one direction (or a diagonal) held for 100 to 300 frames, fighting now and then, so
// that the session crosses many rooms
const WAYS = [1, 2, 4, 8, 5, 6, 9, 10];
function traveller(rnd, how = CONTROLS.keys) {
  let c = 0, until = 0;
  return (f, m) => {
    if (f >= until) { c = WAYS[Math.floor(rnd() * WAYS.length)]; until = f + 100 + Math.floor(rnd() * 200); }
    give(m, (f % 40) < 8 ? c | 16 : c, how);
  };
}
// A script: [frame, keys] steps, each held from its frame until the next step's
function script(steps) {
  return (f, m) => {
    let keys = null;
    for (const [at, k] of steps) if (f >= at) keys = k;
    if (keys === null) return false;
    m.releaseAll(); m.joy = 0;
    for (const k of keys) if (typeof k === 'number') m.joy |= k; else m.press(k);
    return true;
  };
}

// The scenarios: the start through the menu, then a seeded player; the ways a session seldom goes
// forced by keys held at frames of play (hold: [first, last, keys]) or by bytes set in both
// machines at a pass's start (poke: { pass: f(ram) }), as the game's own code would set them
// (the first key stops the title tune, held until a note ends, and the menu reads none of the others
// it is pressed with)
const menu = (...k) => { const s = [[0, []], [20, ['1']], [56, []]]; let f = 80; for (const x of k) { s.push([f, [x]], [f + 6, []]); f += 20; } s.push([f, ['0']], [f + 6, []]); return s; };
const SCENARIOS = {
  boot: { steps: menu('1'), passes: 400 },
  // nobody at the keys: the title tune to its end (half a minute), the menu's turns, the hall of
  // fame shown after $300 of them and left by a key, then a game; or the hall of fame's wait to its
  // end, back at the menu, and a game
  idle: { steps: [[0, []], [2700, ['1']], [2706, []], [2730, ['0']], [2736, []]], passes: 100 },
  idle2: { steps: [[0, []], [3300, ['0']], [3306, []]], passes: 100 },
  two: { steps: menu('2'), passes: 1500 },
  kempston: { steps: menu('4'), controls: 'kempston', passes: 800 },
  cursor: { steps: menu('5'), controls: 'cursor', passes: 800 },
  if2: { steps: menu('6'), controls: 'if2', passes: 800 },
  // the pause: SPACE, let go, the border flashing a while, then CAPS SHIFT to go on; then SPACE
  // with a key of its half-row, which does not pause
  // the keys of the cursor controls while the game reads Q W E R T: in play they do nothing, and at
  // the menu after a game over they stop the tune, choose controls and start a game
  stray: { steps: menu('1'), controls: 'cursor', passes: 1200 },
  pause: { steps: menu('1'), passes: 300, hold: [[200, 205, ['SPACE']], [206, 300, []], [301, 306, ['CAPS']], [307, 320, []], [400, 420, ['SPACE', 'B']]] },
  // a score for the hall of fame at the game's end, the initials entered with the controls
  fame: { steps: menu('1'), passes: 1500, poke: { 20: r => { r[0x9698] = 0x03; r[0x9699] = 0x50; r[0x969A] = 0x00; r[0x96BD] = 1; } } },
  fame2: { steps: menu('2', '4'), controls: 'kempston', passes: 2000, poke: { 20: r => { r[0x969B] = 0x09; r[0x969C] = 0x80; r[0x969D] = 0x00; r[0x9698] = 0x01; r[0x9699] = 0x10; r[0x969A] = 0x00; r[0x96BD] = 1; } } },
  // a piece of the amulet taken: the amulet's screen; then all four and the cave: the end
  amulet: { steps: menu('1'), passes: 300, poke: { 20: r => { r[0x970D] |= 0x85; } } },
  // a long walk: the lives kept up, so that the player gets far from the start and meets what lives
  // further in (the wolf, the orchids, the rhinos driven off, the extra lives)
  explore: { steps: menu('1'), passes: 6000, travel: true, pokeEvery: [100, r => { r[0x96BD] = 5; }] },
  end: { steps: menu('1'), passes: 400, poke: { 20: r => { r[0x970D] = 0x0F; r[0x9703] = 0x88; r[0x9706] = 0x70; } } },
};

function run(o) {
  const SW = o.SW || loadPort();
  const sc = SCENARIOS[o.scenario || 'boot'];
  const m = lib.boot();
  const P = SW.makePort(new Uint8Array(65536), {});
  if (o.onPort) o.onPort(P, m);
  const ls = new Lockstep({ machine: m, port: P, program: P => P.program(), checkpoints: P.CHECKPOINTS, entry: 0x6000,
    irqs: { 0x0038: irq }, irqBytes: IRQ_BYTES, readsR: READS_R, chips: ['border', 'ear'], stack: STACK,
    compare: COMPARE, ignore: o.ignore || [], maxFrames: o.maxFrames || 3000, timing: o.timing });
  const steps = script(sc.steps), play = sc.travel ? traveller(lib.makeRnd(o.seed || 1), CONTROLS[sc.controls || 'keys']) : player(lib.makeRnd(o.seed || 1), CONTROLS[sc.controls || 'keys'], sc.every);
  let last = sc.steps[sc.steps.length - 1][0];
  // back at the menu after a game over: 0 starts the next game (the menu's loop at $B3F2 on this
  // machine, not the lockstep's copy run on ahead)
  let menuAt = -1;
  const prev = m.hooks[0xB3F2];
  m.hooks[0xB3F2] = q => { if (q === m && menuAt < 0 && m.frames > last) menuAt = m.frames; return prev ? prev(q) : false; };
  const log = [];
  const res = ls.run({ passes: o.passes || sc.passes, stopOnDiff: o.stopOnDiff !== false,
    onPass: (n, mm) => {
      const poke = (sc.poke && sc.poke[n]) || (sc.pokeEvery && n % sc.pokeEvery[0] === 0 && sc.pokeEvery[1]);
      if (poke) { poke(mm.ram); poke(P.M); }
      if (o.onPass) o.onPass(n, mm);
      if (o.progress && n % o.progress === 0) console.log('pass ' + n + ', frame ' + mm.frames + ', room $' + mm.ram[0x9703].toString(16) + ', lives ' + mm.ram[0x96BD] + ', score ' + [0x9698, 0x9699, 0x969A].map(a => mm.ram[a].toString(16).padStart(2, '0')).join('')); },
    onFrame: (f, mm, l) => {
      if (f <= last || sc.scriptOnly) { steps(f, mm); return; }
      if (menuAt >= 0 && f > last) {
        const d = mm.frames - menuAt;
        mm.releaseAll(); mm.joy = 0;
        if (d >= 30 && d < 36) mm.press('0');
        if (d >= 36) { menuAt = -1; log.push('new game at frame ' + mm.frames); }
        return;
      }
      const h = (sc.hold || []).find(([a, b]) => f - last >= a && f - last <= b);
      if (h) { mm.releaseAll(); mm.joy = 0; for (const k of h[2]) mm.press(k); return; }
      play(f, mm);
    } });
  return { res, ls, m, P, log };
}

if (require.main === module) {
  const passes = +(process.argv[2] || 0) || undefined, name = process.argv[3] || 'boot', seed = +(process.argv[4] || 1);
  const t = Date.now();
  let out;
  try { out = run({ scenario: name, passes, seed, progress: +(process.env.PROGRESS || 0) }); } catch (e) { console.log(name + ': ' + (e.stack || e.message).split('\n').slice(0, 12).join('\n  ')); process.exit(1); }
  console.log(name + ' (' + (Date.now() - t) + ' ms): ' + describe(out.res).split('\n').join('\n  ') + (out.log.length ? '\n  ' + out.log.join(', ') : ''));
  process.exitCode = out.res.ok ? 0 : 1;
}
module.exports = { run, SCENARIOS, CONTROLS, give, traveller, COMPARE, STACK, IRQ_BYTES, READS_R, irq, player, script };
