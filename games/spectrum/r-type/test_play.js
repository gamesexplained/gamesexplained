'use strict';
// The Play tab as the page runs it, on a clean checkout: the page's own blocks (the port, the page's
// machine, the pacing) run in node on the memory the page carries, from the loader's hand-over, and
// held against the game's own code. The port's own tests (port/test) go further, from moments of
// play saved in work/ and on the whole ROM; this one needs nothing from work/ or tools/.
// - The page's port in lockstep (kit/spectrum/lockstep.js, through port/test/t-lockstep.js) with the
//   game as the listings hold it: the engine's listing at the hand-over and each level's listing
//   handed to the game's loader when it asks the tape for that level (after the header the page
//   carries), on the kit's 48K machine with the ROM's bytes the page carries. One session on the
//   keys 6 to 0 through the credits, level 1's load, the title, seeded play, a pause, the game over,
//   the continue and a best pilot's name; one on the Kempston joystick with each level's boss
//   destroyed in turn (boss_killed, in both machines), so that every level is loaded and played,
//   and level 8's end goes on to level 1 again. Every byte the same at the start of every pass.
// - The page's machine from the hand-over: the credits; level 1 loaded from the page's own blocks,
//   a key at each message; the title, where 0 (fire on the keys 6 to 0) starts a game: 7 moves the
//   ship right, 9 up, 0 fires, CAPS SHIFT with 1 holds the game and with 2 lets it go; with the keys
//   let go the ship is lost until the game is over. Then from a pass of play, each boss destroyed in
//   turn, so that the page loads every level from its own data and plays on it. No frame throws,
//   every stretch has a cost, and the clock keeps to the frames.
// - The pace: from a moment on each level of the Kempston session, the page and the listing's
//   machine run the same 40 passes (the same keys as each pass begins, the same values of the
//   refresh register), within 5 % of each other's time.
//   node games/spectrum/r-type/test_play.js
const path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const { describe } = require(path.join(ROOT, 'kit/spectrum/lockstep.js'));
const lib = require('./port/test/lib.js');
const { session } = require('./port/test/t-lockstep.js');
const g = game(__dirname);
globalThis.window = globalThis;                    // the page's scripts hand over on window
const PAGE = 'play.html', page = g.read(PAGE);
const blocks = [...page.matchAll(/^\/\* (port\/\S+\.js) \*\/$/gm)].map(m => m[1]);
for (const b of ['port/src/core.js', 'port/page/runtime.js']) if (!blocks.includes(b)) { console.log('FAIL: play.html has no ' + b); process.exit(1); }
for (const b of blocks) g.run(PAGE, b, b === 'port/page/runtime.js' ? 'RTPage' : b === 'port/src/core.js' ? 'RTPort' : 'RTGroups');
const { RTPage, RTPort } = globalThis;
const cost = JSON.parse(/^window\.RT_COST = ([\s\S]*?);\n<\/script>/m.exec(page)[1]);
const data = JSON.parse(/<script type="application\/json" id="rt-data">([^<]*)<\/script>/.exec(page)[1]);
const FRAME = RTPage.FRAME, PASS = 0x8649;

let fails = 0;
const fail = (...w) => { fails++; console.log('FAIL', ...w); };
const b64 = s => new Uint8Array(Buffer.from(s, 'base64'));

// ---- the game: the engine's listing at the hand-over ($85FD, the registers the loader leaves),
// the ROM's bytes the page carries, and each level's bytes from its listing, after the header the
// page carries, when the loader asks for them
const rom = new Uint8Array(0x4000);
for (const r of data.rom) rom.set(b64(r.bytes), r.from);
const ENGINE = g.listing('parts/engine/listing.json').ram;
const LEVELS = data.levels.map((l, i) => {
  const header = b64(l.header), len = header[0x10] | header[0x11] << 8;
  return { header, data: g.listing('parts/level-' + (i + 1) + '/listing.json').ram.slice(0xC4AE, 0xC4AE + len) };
});
const tape = M => (ix, de) => {
  const L = LEVELS[M[0x719C] - 0x31];
  if (!L) return false;
  const bytes = ix === 0x6000 ? L.header : L.data;
  if (bytes.length < de) return false;
  M.set(bytes.subarray(0, de), ix);
  return true;
};
const gameMachine = () => new lib.JMachine({ ram: ENGINE.slice(), rom, passAt: PASS,
  regs: { pc: 0x85FD, sp: 0x6FFE, iy: 0x5C3A, ix: 0x61D7, i: 0x3F, im: 1, iff1: 0, iff2: 0 } });
const pagePort = () => RTPort.makePort(new Uint8Array(65536), {});

// ---- the lockstep
const JOY = { right: { joy: 1 }, left: { joy: 2 }, down: { joy: 4 }, up: { joy: 8 }, fire: { joy: 16 }, force: 'SPACE' };
const BOSSES = {};
for (let k = 0; k < 9; k++) BOSSES[150 + 220 * k] = 'boss';
const moments = [];
for (const o of [
  { what: 'the keys 6 to 0', seed: 1, passes: 2500, pause: [3000], force: { 200: 'score' }, want: ['title', 'pause', 'game_over', 'continue_game', 'enter_name', 'level 1 loaded'] },
  { what: 'the Kempston joystick, each boss destroyed', seed: 5, ctl: JOY, passes: 2400, force: BOSSES, want: ['controls 3', 'level 1 loaded', 'level 2 loaded', 'level 3 loaded', 'level 4 loaded', 'level 5 loaded', 'level 6 loaded', 'level 7 loaded', 'level 8 loaded'], keep: true },
]) {
  const t0 = Date.now();
  let level = 0, since = 0;
  const { r, seen } = session(Object.assign({ machine: gameMachine(), tape, port: pagePort(),
    onPass: o.keep ? (n, mm) => {
      // a moment 60 passes into each level, for the pace
      const at = mm.ram[0x719C];
      if (at !== level) { level = at; since = 0; }
      if (++since === 60 && at >= 0x31 && at <= 0x38 && !moments[at - 0x31]) moments[at - 0x31] = mm.save();
    } : undefined }, o));
  const missingSeen = o.want.filter(k => !seen[k]);
  const said = 'the lockstep, ' + o.what + ': ' + r.passes + ' passes, ' + Math.round((Date.now() - t0) / 1000) + ' s; ' +
    Object.entries(seen).filter(([, v]) => v).map(([k, v]) => k + ' ' + v).join(', ');
  if (!r.ok || r.diverged) fail(said + '\n' + [].concat(describe(r)).slice(0, 12).join('\n'));
  else if (missingSeen.length) fail(said + ': never ' + missingSeen.join(', '));
  else console.log(said + ', the same');
}

// ---- the page's machine from the hand-over
// (onPass: run at the top of each pass of the main loop, before the pass)
function pageMachine(onPass) {
  const rt = RTPage.create({ data, cost });
  const at = { passes: 0, title: 0, beeps: 0 };
  const P = rt.P;
  for (const k of ['title', 'load_level', 'life_lost', 'game_over', 'continue_game']) {
    const f = P[k];
    P[k] = f.constructor.name === 'GeneratorFunction' ? function* (...a) { at[k] = (at[k] || 0) + 1; return yield* f.apply(this, a); }
      : function (...a) { at[k] = (at[k] || 0) + 1; return f.apply(this, a); };
  }
  rt.restore(data, P => (function* () {
    for (const y of P.program()) { if (y && y.cp === PASS) { at.passes++; if (onPass) onPass(); } yield y; }
  })());
  rt.onBeep(() => at.beeps++);
  let f = 0, threw = null, loading = 0;
  const run = (n, keys = [], joy = 0) => {
    rt.input.keys = new Set(keys); rt.input.joy = joy;
    for (let i = 0; i < n && !threw; i++, f++) {
      try { const F = rt.runFrame(); if (F && F.loading) loading++; } catch (e) { threw = e; fail('frame ' + f + ': ' + e.message); }
    }
  };
  return { rt, at, run, get f() { return f; }, get threw() { return threw; }, get loading() { return loading; } };
}
const pm = pageMachine(), { rt, at, run } = pm, M = rt.M;
// the credits, then level 1's load: a key at each of its messages, until the title
{
  let n = 0;
  while (!pm.threw && !at.title && n < 20000) { run(20); run(4, ['0']); n += 24; }
  if (!at.title) fail('no title in ' + n + ' frames from the hand-over, with 0 pressed every 24');
  else if (M[0x719C] !== 0x31 || !pm.loading) fail('the title with level ' + String.fromCharCode(M[0x719C]) + ' loaded and ' + pm.loading + ' frames of loading');
  else console.log('the credits and level 1\'s load from the page\'s own blocks (' + pm.loading + ' frames of loading): the title ' + n + ' frames from the hand-over');
}
// 0 at the title: fire on the keys 6 to 0 starts a game
run(40);
{
  const p0 = at.passes;
  for (let n = 0; !pm.threw && at.passes === p0 && n < 400; n += 16) { run(8, ['0']); run(8); }
  run(250);
  if (at.passes === p0 || M[0x74FB] !== 4) fail('0 at the title: ' + (at.passes - p0) + ' passes, controls ' + M[0x74FB]);
  else console.log('0 at the title starts a game on the keys 6 to 0: ' + (at.passes - p0) + ' passes');
}
// each key moves the ship as it should; the aliens' records emptied meanwhile
const calm = () => { for (let a = 0x8501; a < 0x85FD; a += 9) M[a] = 0; };
function does(what, keys, ok) {
  if (pm.threw) return;
  const c0 = M[0x7AA1], r0 = M[0x7AA2], s0 = at.beeps;
  for (let i = 0; i < 20; i++) { calm(); run(1, keys); }
  const c1 = M[0x7AA1], r1 = M[0x7AA2];
  if (!ok(c1 - c0, r1 - r0, at.beeps - s0)) fail(what + ': the ship from column ' + c0 + ', row ' + r0 + ' to ' + c1 + ', ' + r1 + ', ' + (at.beeps - s0) + ' changes of the beeper');
  else console.log(what + ': the ship from column ' + c0 + ', row ' + r0 + ' to ' + c1 + ', ' + r1);
  run(10);
}
does('7, right', ['7'], dc => dc > 2);
does('9, up', ['9'], (dc, dr) => dr < 0);
does('6, left', ['6'], dc => dc < -2);
does('0, fire', ['0'], (dc, dr, beeps) => beeps > 0);
// CAPS SHIFT with 1 holds the game; with 2 it goes on
// (the pause turns the interrupts off: the keys are held until it has, at the top of a pass)
if (!pm.threw) {
  let k = 0;
  while (!pm.threw && rt.irqsOn && k < 200) { run(1, ['CAPS', '1']); k++; }
  const n0 = at.passes; run(100);
  const held = at.passes - n0;
  for (let j = 0; !pm.threw && !rt.irqsOn && j < 50; j++) run(1, ['CAPS', '2']);
  run(30);
  if (rt.irqsOn === false || held || at.passes - n0 < 5) fail('CAPS SHIFT and 1 (held ' + k + ' frames): ' + held + ' passes in 100 frames, then ' + (at.passes - n0 - held) + ' after CAPS SHIFT and 2');
  else console.log('CAPS SHIFT and 1 held the game for 100 frames (it took them ' + k + ' frames); CAPS SHIFT and 2 let it go on');
}
// the screen shown has the playfield on it, and the clock keeps to the frames
if (!pm.threw) {
  const F = rt.lastFrame();
  let set = 0;
  for (let a = 0; a < 6144; a++) if (F.screen[a]) set++;
  if (set < 200) fail('the screen shown in play has ' + set + ' bytes set');
  if (Math.abs(rt.t / FRAME - (rt.shown + 1)) > 50) fail('the clock at frame ' + Math.round(rt.t / FRAME) + ' with frame ' + rt.shown + ' shown');
}
// keys let go: the ship is lost until the game is over
if (!pm.threw) {
  const g0 = at.game_over || 0;
  let n = 0;
  while (!pm.threw && (at.game_over || 0) === g0 && n < 40000) { run(1); n++; }
  if ((at.game_over || 0) === g0) fail('no game over in ' + n + ' frames with the keys let go');
  else console.log('with the keys let go: ' + (at.life_lost || 0) + ' lives lost and the game over in ' + n + ' frames');
}
// every level on the page: from a pass of play, each boss destroyed in turn (boss_killed, once the
// ship is in play), with 0 at the load's messages and the title; the page loads each level from
// its own blocks and plays on it
{
  const played = new Map();
  let since = 0;
  const q = pageMachine(() => {
    const lv = R[0x719C];
    if (lv < 0x31 || lv > 0x38) return;
    played.set(lv, (played.get(lv) || 0) + 1);
    if (++since > 200 && !R[0x7A8D] && !R[0x7A8F]) { q.rt.P.boss_killed(); since = 0; }
  });
  const R = q.rt.M;
  let frames = 0;
  while (!q.threw && frames < 80000 && !(played.size === 8 && R[0x719C] === 0x31)) {
    if ((frames & 31) < 4) q.run(1, ['0']); else q.run(1, frames & 64 ? ['7', '0'] : ['9']);
    frames++;
  }
  const list = [...played.entries()].sort((a, b) => a[0] - b[0]).map(([k, v]) => String.fromCharCode(k) + ': ' + v);
  if (played.size < 8) fail('the page played ' + played.size + ' levels in ' + frames + ' frames (' + list.join(', ') + ')');
  else console.log('every level loaded from the page\'s blocks and played, passes on each: ' + list.join(', '));
  for (const k of q.rt.missing) rt.missing.add(k);
}
if (rt.missing.size) fail('stretches with no cost: ' + [...rt.missing].join(', '));
console.log(pm.f + ' frames, ' + at.passes + ' passes, ' + at.beeps + ' changes of the beeper');

// ---- the pace: from a moment on each level of the Kempston session, the same 40 passes on the
// listing's machine and on the page, the keys set as each pass begins and the refresh register
// given the same values in turn (one run for the main program, one for the interrupt)
{
  // the moves on the Kempston joystick (1 right, 2 left, 4 down, 8 up, 16 fire) and SPACE, the Force
  const MOVES = [0, 2, 1, 4, 8, 16, 17, 24, 20, 9, 5, 25, 'SPACE'];
  const rnd = lib.makeRnd(41), list = [];
  while (list.length < 5000) { const mv = MOVES[rnd(MOVES.length)], n = 4 + rnd(10); for (let k = 0; k < n; k++) list.push(mv); }
  const move = n => list[n % list.length];
  const setG = (mm, n) => { mm.releaseAll(); const v = move(n); mm.joy = typeof v === 'number' ? v : 0; if (v === 'SPACE') mm.press('SPACE'); };
  const setP = (B, n) => { const v = move(n); B.input.joy = typeof v === 'number' ? v : 0; B.input.keys = new Set(v === 'SPACE' ? ['SPACE'] : []); };
  const READS_R = { main: [0xF708, 0xF711, 0xF539, 0xF6C5, 0xF6CE, 0xE328, 0xE34C, 0xE385, 0xF6DC, 0xF6E5], irq: [0xBEDB, 0xBF36] };
  const rSeq = s => { const r = lib.makeRnd(s * 7 + 1); return () => r(128); };
  let gs = 0, ps = 0, w = 0;
  const per = [];
  moments.forEach((s, i) => {
    if (!s) return;
    const T0 = s.cpu.tstates;
    const ram = Buffer.from(s.ram, 'base64');
    const G = lib.JMachine.restore(s, { rom, passAt: PASS });
    const gm = rSeq(1000 + i), gi = rSeq(1500 + i);
    for (const a of READS_R.main) G.hooks[a] = mm => { mm.cpu.r = (gm() - 2) & 0x7F; return false; };
    for (const a of READS_R.irq) G.hooks[a] = mm => { mm.cpu.r = (gi() - 2) & 0x7F; return false; };
    let k = 0, gT = null;
    G.onPass = mm => { if (mm.cpu.tstates === T0) return false; k++; setG(mm, k);
      if (k === 40) { gT = mm.cpu.tstates - T0; return true; } return false; };
    setG(G, 0);
    for (let f = 0; gT === null && f < 800; f++) G.runFrames(1);
    const mem = ram.subarray(ram.length - 0xC000);
    const B = RTPage.create({ data: { ram: Buffer.from(mem).toString('base64'), from: 0x4000, tstates: T0, iff1: s.cpu.iff1, levels: [], rom: data.rom }, cost });
    const pm2 = rSeq(1000 + i), pi2 = rSeq(1500 + i), own = B.P.io.readR;
    B.P.io.readR = () => { own(); return B.P.inIrq ? pi2() : pm2(); };
    let j = 0, pT = null;
    B.restore({ ram: Buffer.from(mem).toString('base64'), from: 0x4000, border: s.border, tstates: T0, iff1: s.cpu.iff1 }, P => (function* () {
      for (const y of P.program(PASS)) {
        const pass = y && y.cp === PASS;
        if (pass) setP(B, j + 1);
        yield y;
        if (pass) { if (j === 40) pT = B.t - T0; j++; }
      }
    })());
    setP(B, 0);
    try { for (let f = 0; pT === null && f < 800; f++) B.runFrame(); } catch (e) { if (e.message !== 'the program ended') throw e; }
    for (const m of B.missing) rt.missing.add(m);
    if (gT === null || pT === null) return;
    gs += gT; ps += pT; w++;
    per.push((i + 1) + ': ' + ((gT - pT) / pT * 100).toFixed(1) + ' %');
  });
  const off = (gs - ps) / ps, sec = t => (t / FRAME / 50).toFixed(2) + ' s';
  const said = 'the pace: ' + w + ' levels, 40 passes on each, ' + sec(gs) + ' on the game, ' + sec(ps) + ' on the page, the page ' + Math.abs(off * 100).toFixed(1) + ' % ' + (off < 0 ? 'slower' : 'faster') + ' (by level ' + per.join(', ') + ')';
  if (w < 6 || Math.abs(off) > 0.05) fail(said); else console.log(said);
  if (rt.missing.size) fail('stretches with no cost in the pace: ' + [...rt.missing].join(', '));
}
console.log(fails ? 'FAIL: ' + fails : 'ok');
process.exitCode = fails ? 1 : 0;
