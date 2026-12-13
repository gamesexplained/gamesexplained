'use strict';
// The Play tab as the page runs it, on a clean checkout: the page's own blocks (the port, the page's
// machine, the pacing) run in node on the memory the page carries, from the loader's hand-over, and
// held against the game's own code. The port's own tests (port/test) go further, on the whole ROM;
// this one needs nothing from work/ or tools/.
// - The page's port in lockstep (kit/spectrum/lockstep.js) with the game as listing.json holds it,
//   on the kit's 48K machine with the ROM's bytes the page carries (rom-excerpt.json) and a stand-in
//   for the ROM's interrupt routine, which moves FRAMES on (the keyboard scan it also makes writes
//   system variables the game never reads): from the hand-over through the menu and seeded play,
//   one player on the keys with the pause and rockets sent up, and two players on the Kempston
//   stick, every byte the same at every checkpoint.
// - The page's machine from the hand-over: the menu's 2 and 4 set two players and the stick, 1 and
//   3 set them back, 5 starts a game: the passes run, Jetman stands on the ground with 4 lives
//   and waits his $80 frames; X and Z walk him right and left, Q lifts him, A fires a laser, CAPS SHIFT holds the game and
//   letting go lets it run; on the stick the same; the beeper plays; the screen shown has the
//   score line on it; with the keys let go the aliens kill him until the game is over and the menu
//   comes back, where 5 starts again. No frame throws, every stretch has a cost, and the clock
//   keeps to the frames.
// - The pace: from moments of play, the page and the listing's machine run the same passes (the
//   same keys as each pass begins, the same values of the refresh register), within 5 % of each
//   other's time.
//   node games/spectrum/jetpac/test_play.js
const path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const { Machine, KEY } = require(path.join(ROOT, 'kit/spectrum/machine.js'));
const { Lockstep, describe } = require(path.join(ROOT, 'kit/spectrum/lockstep.js'));
const g = game(__dirname);
globalThis.window = globalThis;                    // the page's scripts hand over on window
const PAGE = 'play.html', page = g.read(PAGE);
const blocks = [...page.matchAll(/^\/\* (port\/\S+\.js) \*\/$/gm)].map(m => m[1]);
for (const b of ['port/src/core.js', 'port/page/runtime.js']) if (!blocks.includes(b)) { console.log('FAIL: play.html has no ' + b); process.exit(1); }
for (const b of blocks) g.run(PAGE, b, b === 'port/page/runtime.js' ? 'JPPage' : 'JPGroups');
const { JPPage, JPPort } = globalThis;
const cost = JSON.parse(/^window\.JP_COST = ([\s\S]*?);\n<\/script>/m.exec(page)[1]);
const data = JSON.parse(/<script type="application\/json" id="jp-data">([^<]*)<\/script>/.exec(page)[1]);
const FRAME = JPPage.FRAME, PASS = 0x6345;

let fails = 0;
const fail = (...w) => { fails++; console.log('FAIL', ...w); };
const b64 = s => new Uint8Array(Buffer.from(s, 'base64'));

// ---- the game: the listing's bytes, with what the loader leaves around them (CHARS at $3C00,
// FRAMES's middle byte $83 from tape block "3"), the ROM's bytes the page carries, and a stand-in
// for the ROM's interrupt routine at $0038: FRAMES moved on, its T-states (cost.irq) taken, EI, RET
const L = g.listing();
const rom = new Uint8Array(0x4000);
for (const r of data.rom) rom.set(b64(r.bytes), r.from);
function gameMachine() {
  const ram = L.ram.slice();
  ram[0x5C36] = 0x00; ram[0x5C37] = 0x3C;
  ram[0x5C78] = 0x41; ram[0x5C79] = 0x83; ram[0x5C7A] = 0;
  class JM extends Machine {
    constructor(o) { super(o); this.joy = 0; }
    portIn(port) { return (port & 0xFF) === 0x1F ? this.joy : super.portIn(port); }
  }
  const m = new JM({ ram, rom, passAt: PASS, regs: { pc: 0x61E5, sp: 0x5FFC, iy: 0x5C3A, im: 1, iff1: 1, iff2: 1, i: 0x3F } });
  m.hooks[0x0038] = mm => {
    const r = mm.ram, v = (r[0x5C78] | r[0x5C79] << 8) + 1;
    r[0x5C78] = v & 255; r[0x5C79] = (v >> 8) & 255;
    if (v > 0xFFFF) r[0x5C7A] = (r[0x5C7A] + 1) & 255;
    mm.cpu.tstates += cost.irq || 0;
    mm.cpu.iff1 = mm.cpu.iff2 = 1; mm.ret();
    return false;
  };
  return m;
}
// a seeded player: 5 at the menu (the options first), then a move from MOVES every 12 to 40 frames
const MOVES = [[], ['X'], ['Z'], ['Q'], ['Q', 'X'], ['Q', 'Z'], ['A'], ['A', 'Q'], ['A', 'X', 'Q'], ['A', 'Z'], ['1'], ['1', 'A'], ['Q'], ['Q', 'A']];
function makeRnd(seed) {
  let s = seed >>> 0 || 1;
  return n => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return Math.floor(s / 4294967296 * n); };
}
function player(seed, menu = []) {
  const rnd = makeRnd(seed);
  let next = 40;
  return (f, m) => {
    if (f < 30) return;
    const k = Math.floor((f - 30) / 6);
    if (k < menu.length * 2) { m.releaseAll(); if (!(k & 1)) m.press(menu[k >> 1]); return; }
    if (k === menu.length * 2) { m.releaseAll(); m.press('5'); return; }
    if (f >= next) { m.releaseAll(); for (const key of MOVES[rnd(MOVES.length)]) m.press(key); next = f + 12 + rnd(29); }
  };
}
// a rocket sent up every `launch` passes: half way, one on its pad with Jetman alive is built and
// fuelled; at the end, if he has not stepped aboard, it goes up without him and he gets a life
function launchAt(n, M, launch, poke = (a, v) => { M[a] = v; }) {
  if (!launch || M[0x5D30] !== 9 || !(M[0x5D00] & 0x3F)) return;
  if (n % launch === launch >> 1) { poke(0x5D34, 3); poke(0x5D35, 6); }
  if (n % launch === launch - 1 && M[0x5D35] === 6) { poke(0x5D30, 10); poke(0x5D00, 0); poke(0x5DF1, (M[0x5DF1] + 1) & 255); }
}

// ---- the lockstep
for (const o of [{ seed: 21, launch: 200, pause: true, passes: 1500 }, { seed: 22, menu: ['2', '4'], launch: 250, passes: 1500 }]) {
  const m = gameMachine();
  const P = JPPort.makePort(new Uint8Array(65536), {});
  const ls = new Lockstep({
    machine: m, port: P, program: P => P.program(), entry: 0x61E5, passAt: PASS,
    checkpoints: [0x6345, 0x6351, 0x69C7, 0x61F5, 0x6201],
    irqs: { 0x0038: P.frames_irq }, irqBytes: [0x5C78], readsR: [0x69D0, 0x6602],
    stack: [0x5CB1, 0x5CEF], ignore: [[0x5C00, 0x5C08], 0x5C3B], maxFrames: 600,
  });
  const p = player(o.seed, o.menu), kemp = (o.menu || []).includes('4');
  const levels = new Set();
  let menus = 0, wasMenu = false;
  const r = ls.run({ passes: o.passes,
    onFrame: (f, mm) => {
      p(f, mm);
      // after a game over the menu waits for 5: pressed for 6 frames in every 400
      const k = f % 400; if (f > 100 && k >= 200 && k < 206) mm.press('5'); else if (k === 206) mm.release('5');
      if (o.pause) { const q = f % 1500; if (q >= 1000 && q < 1050) mm.press('CAPS'); else if (q === 1050) mm.release('CAPS'); }
      if (kemp) { let j = 0; for (const [key, bit] of [['X', 1], ['Z', 2], ['Q', 8], ['A', 16]]) if (mm.keys.has(KEY[key])) j |= bit; mm.joy = j; }
      const atMenu = mm.cpu.pc >= 0x61F5 && mm.cpu.pc < 0x6345; if (atMenu && !wasMenu) menus++; wasMenu = atMenu;
    },
    onPass: (n, mm, l) => { levels.add(mm.ram[0x5DF0]); launchAt(n, mm.ram, o.launch, (a, v) => { mm.ram[a] = v; l.P.M[a] = v; }); } });
  const what = 'the lockstep, seed ' + o.seed + (o.menu ? ', menu ' + o.menu.join(' ') : '');
  if (!r.ok) fail(what + ': ' + [].concat(describe(r)).join('\n'));
  else console.log(what + ': ' + o.passes + ' passes in ' + m.frames + ' frames, the same; levels ' + [...levels].sort((a, b) => a - b).join(', '));
}

// ---- the page's machine
function pageMachine() {
  const rt = JPPage.create({ data, cost });
  const at = { passes: 0, menu: 0, beeps: 0 };
  rt.restore(data, P => (function* () {
    for (const y of P.program()) { if (y && y.cp === PASS) at.passes++; if (y && y.cp === 0x6201) at.menu++; yield y; }
  })());
  rt.onBeep(() => at.beeps++);
  let f = 0, threw = null;
  const run = (n, keys = [], joy = 0) => {
    rt.input.keys = new Set(keys); rt.input.joy = joy;
    for (let i = 0; i < n && !threw; i++, f++) {
      try { rt.runFrame(); } catch (e) { threw = e; fail('frame ' + f + ': ' + e.message); }
    }
  };
  return { rt, at, run, get f() { return f; }, get threw() { return threw; } };
}
const pm = pageMachine(), { rt, at, run } = pm, M = rt.M;
run(30);
if (!at.menu) fail('no menu 30 frames from the hand-over');
const opt = () => M[0x5CF3] & 3;
run(6, ['2']); run(6); if (opt() !== 1) fail('2 at the menu left the options at ' + opt());
run(6, ['4']); run(6); if (opt() !== 3) fail('4 at the menu left the options at ' + opt());
run(6, ['1']); run(6, ['3']); run(6); if (opt() !== 0) fail('1 and 3 at the menu left the options at ' + opt());
else console.log('the menu: 2 and 4 set two players and the stick, 1 and 3 set them back');
run(6, ['5']); run(20);
// Jetman stands on the ground mid-screen, and waits $80 frames ($5DD7) before he can move
const wait = M[0x5DD7];
let waited = 0;
while (!pm.threw && M[0x5DD7] && waited < 400) { run(1); waited++; }
if (!at.passes) fail('5 at the menu started no game');
else if (M[0x5DF1] !== 4 || M[0x5D01] !== 0x80 || M[0x5D02] !== 0xB7 || M[0x5DD7]) fail('the game began with ' + M[0x5DF1] + ' lives, Jetman at ' + M[0x5D01] + ',' + M[0x5D02] + ' and his wait at ' + M[0x5DD7]);
else console.log('5 starts a game: ' + at.passes + ' passes, Jetman on the ground with ' + M[0x5DF1] + ' lives; his wait at ' + wait + ' twenty frames in, over ' + waited + ' frames later');
// each key moves Jetman as it should, the aliens kept from him (their records emptied) meanwhile
const calm = () => { for (let a = 0x5D50; a < 0x5D80; a += 8) M[a] = 0; };
function does(what, keys, joy, ok) {
  if (pm.threw) return;
  const x0 = M[0x5D01], y0 = M[0x5D02];
  let shots = 0;
  for (let i = 0; i < 25; i++) { calm(); run(1, keys, joy); for (let a = 0x5D08; a < 0x5D28; a += 8) if (M[a]) shots++; }
  const x1 = M[0x5D01], y1 = M[0x5D02];
  if (!ok(x1 - x0, y1 - y0, shots)) fail(what + ': Jetman from ' + x0 + ',' + y0 + ' to ' + x1 + ',' + y1 + ', ' + shots + ' laser records alive');
  else console.log(what + ': Jetman from ' + x0 + ',' + y0 + ' to ' + x1 + ',' + y1 + (shots ? ', a laser fired' : ''));
  run(20, [], 0);
}
does('Q, thrust', ['Q'], 0, (dx, dy) => dy < -10);
does('X, right', ['X'], 0, dx => dx > 5);
does('Z, left', ['Z'], 0, dx => dx < -5);
does('A, fire', ['A'], 0, (dx, dy, shots) => shots > 0);
// CAPS SHIFT holds the game: no pass while it is down; letting go lets it run
if (!pm.threw) {
  run(2, ['CAPS']);
  const n0 = at.passes; run(100, ['CAPS']);
  const held = at.passes - n0; run(30);
  if (held > 2 || at.passes - n0 - held < 5) fail('CAPS SHIFT held 100 frames: ' + held + ' passes, then ' + (at.passes - n0 - held) + ' in 30 frames');
  else console.log('CAPS SHIFT: the game held for 100 frames, then on');
}
if (!pm.threw) {
  const b = at.beeps; run(50, ['A']);
  if (at.beeps === b) fail('the beeper never moved while firing');
}
// the screen shown: the score line (the top character row) has something on it
if (!pm.threw) {
  const F = rt.lastFrame();
  let set = 0;
  for (let r = 0; r < 8; r++) for (let x = 0; x < 32; x++) if (F.screen[(r << 8) + x]) set++;
  if (set < 20) fail('the score line on the screen shown has ' + set + ' bytes set');
  if (Math.abs(rt.t / FRAME - (rt.shown + 1)) > 50) fail('the clock at frame ' + Math.round(rt.t / FRAME) + ' with frame ' + rt.shown + ' shown');
}
// keys let go: the aliens kill Jetman until the game is over, then the menu; 5 again starts
if (!pm.threw) {
  const m0 = at.menu, p0 = at.passes;
  let n = 0;
  while (!pm.threw && at.menu === m0 && n < 30000) { run(1); n++; }
  if (at.menu === m0) fail('no game over in ' + n + ' frames with the keys let go');
  else {
    run(6, ['5']); run(60);
    if (M[0x5DF1] !== 4) fail('5 after the game over: ' + M[0x5DF1] + ' lives');
    else console.log('with the keys let go the game was over in ' + n + ' frames (' + (at.passes - p0) + ' passes); 5 starts another');
  }
}
// on the stick: 4 at the menu needs a game over first; a fresh machine
{
  const q = pageMachine();
  q.run(30); q.run(6, ['4']); q.run(6); q.run(6, ['5']); q.run(20);
  for (let n = 0; q.rt.M[0x5DD7] && n < 400; n++) q.run(1);
  const R = q.rt.M, x0 = R[0x5D01];
  for (let i = 0; i < 25; i++) { for (let a = 0x5D50; a < 0x5D80; a += 8) R[a] = 0; q.run(1, [], 1); }
  if (!(R[0x5CF3] & 2) || R[0x5D01] - x0 < 5) fail('the stick, right: Jetman from x ' + x0 + ' to ' + R[0x5D01] + ', options ' + R[0x5CF3]);
  else console.log('the stick, right: Jetman from x ' + x0 + ' to ' + R[0x5D01]);
  for (const k of q.rt.missing) rt.missing.add(k);
}
if (rt.missing.size) fail('stretches with no cost: ' + [...rt.missing].join(', '));
console.log(pm.f + ' frames, ' + at.passes + ' passes, ' + at.beeps + ' changes of the beeper');

// ---- the pace: from a moment every 40 passes of a seeded game on the listing's machine, the same
// 40 passes on it and on the page, the keys set as each pass begins and the refresh register given
// the same values in turn. The frame tick counts in the pass counter too, when FRAMES has moved on,
// so the two drift apart over a long run: 40 passes stay the same game.
{
  const rnd = makeRnd(31), list = [];
  while (list.length < 5000) { const mv = MOVES[rnd(MOVES.length)], n = 4 + rnd(10); for (let k = 0; k < n; k++) list.push(mv); }
  const keys = n => list[n % list.length];
  const rSeq = s => { const r = makeRnd(s * 7 + 1); return () => r(128); };
  const hookR = (m, next) => { for (const a of [0x69D0, 0x6602]) m.hooks[a] = mm => { mm.cpu.r = (next() - 2) & 0x7F; return false; }; };
  const m = gameMachine();
  hookR(m, rSeq(31));
  let n = -1;
  m.onPass = mm => { n++; mm.releaseAll(); for (const k of keys(n)) mm.press(k); launchAt(n, mm.ram, 120); return false; };
  for (let f = 0; n < 0 && f < 300; f++) { m.releaseAll(); if (f >= 30 && f < 36) m.press('5'); m.runFrames(1); }
  let gs = 0, ps = 0, w = 0;
  for (let k = 1; k <= 8; k++) {
    if (!m.runUntilPass(() => n === k * 40, 5000)) break;
    const s = m.save(), n0 = n, T0 = s.cpu.tstates;
    const G = m.constructor.restore(s, { rom, passAt: PASS });
    G.hooks[0x0038] = m.hooks[0x0038];
    hookR(G, rSeq(1000 + k));
    let i = 0, gT = null;
    G.onPass = mm => { i++; mm.releaseAll(); for (const key of keys(n0 + i)) mm.press(key); launchAt(n0 + i, mm.ram, 120);
      if (i === 40) { gT = mm.cpu.tstates - T0; return true; } return false; };
    for (let f = 0; gT === null && f < 800; f++) G.runFrames(1);
    const B = JPPage.create({ data, cost });
    const own = B.P.io.readR, rp = rSeq(1000 + k);
    B.P.io.readR = () => { own(); return rp(); };
    let j = 0, pT = null;
    B.restore({ ram: Buffer.from(Buffer.from(s.ram, 'base64').subarray(0x4000)).toString('base64'), from: 0x4000, border: s.border, tstates: T0, iff1: s.cpu.iff1 },
      P => (function* () {
        for (const y of P.main_loop()) {
          const pass = y && y.cp === PASS;
          if (pass && j) { B.input.keys = new Set(keys(n0 + j)); launchAt(n0 + j, B.M, 120); }
          yield y;
          if (pass) { if (j === 40) pT = B.t - T0; j++; }
        }
      })());
    B.input.keys = new Set(keys(n0));
    try { for (let f = 0; pT === null && f < 800; f++) B.runFrame(); } catch (e) { if (e.message !== 'the program ended') throw e; }
    if (gT === null || pT === null) continue;                    // a game over inside the window
    gs += gT; ps += pT; w++;
  }
  const off = (gs - ps) / ps, sec = t => (t / FRAME / 50).toFixed(2) + ' s';
  const said = 'the pace: ' + w + ' windows of 40 passes, ' + sec(gs) + ' on the game, ' + sec(ps) + ' on the page, the page ' + Math.abs(off * 100).toFixed(1) + ' % ' + (off < 0 ? 'slower' : 'faster');
  if (w < 4 || Math.abs(off) > 0.05) fail(said); else console.log(said);
}
console.log(fails ? 'FAIL: ' + fails : 'ok');
process.exitCode = fails ? 1 : 0;
