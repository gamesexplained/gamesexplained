'use strict';
// The Play page's machine (page/runtime.js) in node, on the memory the page carries, with every
// instruction blanked (scripts/pack-data.js), beside the same machine on the whole memory. The port
// must read none of the game's code: anything it reads there that matters shows as a difference in
// memory, the border or the clock, or as a throw. Then the pace, against the game on the 48K
// machine (lib.js).
//   - from the hand-over, both machines with the same keys: the credits, level 1's load (a key at
//     each of its messages), the title, a game on the Sinclair keys (0 fires), seeded play, the
//     pause, lives lost, the game over, the best pilots, and the title again;
//   - every stretch those runs meet has a cost (a stretch with none costs the page nothing, and a
//     loop along it would stand the clock still);
//   - the pace: from a moment of play on each of the eight levels, the game and the page run the
//     same passes (the same keys set as each pass begins, the refresh register and the random
//     walk given the same values), so that only their time differs: MOMENTS windows of WINDOW
//     passes one after another on each level, within 5 % of each other.
//   node t-page.js [frames]
const path = require('path');
const lib = require('./lib.js');
const { loadPort } = require('./port.js');
const { pack } = require('../scripts/pack-data.js');
loadPort(new Uint8Array(65536), {});
require(path.join(lib.GAME, 'port/page/runtime.js'));
const { RTPage } = globalThis;

const FRAMES = +process.argv[2] || 12000;
const FRAME = RTPage.FRAME, PASS = 0x8649;
const cost = require(path.join(lib.GAME, 'port/cost.json'));
// before the listings exist the memory comes from work/ and nothing is blanked
const fs = require('fs');
const FROM_WORK = !fs.existsSync(path.join(lib.GAME, 'parts/engine/listing.json'));
const packed = pack({ from: FROM_WORK }), whole = pack({ from: FROM_WORK, whole: true }).state, BLANK = packed.blank;
const make = data => RTPage.create({ data, cost });
const missing = new Map();
const note = (R, what) => { for (const k of R.missing) missing.set(k, (missing.get(k) || new Set()).add(what)); };

let fails = 0;
const hex = n => '$' + n.toString(16).toUpperCase().padStart(4, '0');
// a level's blanked bytes, while it is the one loaded
function blankNow(R) {
  const b = BLANK.slice(), n = R.M[0x719C] - 0x31;
  if (n >= 0 && n < 8) { b.fill(0, 0xC4AE, 0xF85A); for (const [x, y] of packed.state.levels[n].blank) b.fill(1, x, y + 1); }
  return b;
}
function compare(what, f, A, B) {
  const d = [], bl = blankNow(B);
  if (A.t !== B.t) d.push('clock ' + A.t + ' / ' + B.t);
  if (A.border !== B.border) d.push('border ' + A.border + ' / ' + B.border);
  for (let i = 0x4000; i < 0xFF80 && d.length < 8; i++) if (A.M[i] !== B.M[i] && !bl[i]) d.push(hex(i) + ' ' + A.M[i] + ' / ' + B.M[i]);
  if (!d.length) return true;
  console.log('FAIL ' + what + ', frame ' + f + ': ' + d.join(', '));
  fails++;
  return false;
}

// ---- from the hand-over: the whole memory and the page's, frame by frame with the same keys: the
// seeded player of lib.js, and CAPS SHIFT with 1 and then 2 for the pause
function counter(R, at) {
  const P = R.P;
  for (const k of ['load_level', 'title', 'life_lost', 'game_over', 'enter_name', 'pause']) {
    const f = P[k];
    P[k] = f.constructor.name === 'GeneratorFunction' ? function* (...a) { at[k] = (at[k] || 0) + 1; return yield* f.apply(this, a); } : function (...a) { at[k] = (at[k] || 0) + 1; return f.apply(this, a); };
  }
}
const keysOf = R => ({ keys: R.input.keys, press: k => R.input.keys.add(k), release: k => R.input.keys.delete(k), releaseAll: () => R.input.keys.clear() });
for (const seed of [1, 2]) {
  const what = 'from the hand-over, seed ' + seed;
  const A = make(whole), B = make(packed.state);
  const at = [{}, {}];
  counter(A, at[0]); counter(B, at[1]);
  const players = [lib.player(seed), lib.player(seed)];
  let f = 0, ok = true;
  for (; ok && f < FRAMES; f++) {
    const e = [];
    [A, B].forEach((R, i) => {
      const k = keysOf(R);
      // the player throughout: its keys answer the load's messages and the title (its fire, 0,
      // chooses the Sinclair keys) as well as playing
      players[i](f, { press: k.press, releaseAll: k.releaseAll, set joy(v) { R.input.joy = v; }, get joy() { return R.input.joy; } });
      const q = f % 3000; if (q >= 2000 && q < 2008) { k.releaseAll(); k.press('CAPS'); k.press('1'); } else if (q >= 2120 && q < 2128) { k.releaseAll(); k.press('CAPS'); k.press('2'); }
      try { R.runFrame(); e.push(null); } catch (x) { e.push(x.message); }
    });
    if (e[0] || e[1]) { console.log('FAIL ' + what + ', frame ' + f + ': the whole memory ' + (e[0] || 'ran') + ' / the page\'s ' + (e[1] || 'ran')); fails++; ok = false; break; }
    ok = compare(what, f, A, B);
  }
  note(A, what); note(B, what);
  console.log(what + ': ' + f + ' frames, ' + JSON.stringify(at[1]) + (ok ? ', the same' : ''));
}

// ---- the pace. The plan: a move held for 4 to 13 passes, by the seed
const MOVES = [[], ['6'], ['7'], ['8'], ['9'], ['0'], ['0', '7'], ['0', '9'], ['0', '8'], ['9', '7'], ['8', '7'], ['0', '9', '7'], ['SPACE']];
function plan(seed) {
  const rnd = lib.makeRnd(seed), list = [];
  while (list.length < 20000) { const m = MOVES[rnd(MOVES.length)], n = 4 + rnd(10); for (let k = 0; k < n; k++) list.push(m); }
  return n => list[n % list.length];
}
// the refresh register's values in turn, one run for the main program and one for the interrupt
// (whose turns can fall a pass apart): the same on the game (set before each LD A,R) and the page
const READS_R = { main: [0xF708, 0xF711, 0xF539, 0xF6C5, 0xF6CE, 0xE328, 0xE34C, 0xE385, 0xF6DC, 0xF6E5], irq: [0xBEDB, 0xBF36] };
const rSeq = seed => { const rnd = lib.makeRnd(seed * 7 + 1); return () => rnd(128); };
const faster = off => 'the page ' + Math.abs(off * 100).toFixed(1) + ' % ' + (off < 0 ? 'slower' : 'faster');
const sec = t => (t / FRAME / 50).toFixed(2) + ' s';
const ROM = lib.rom();
const WINDOW = 40, MOMENTS = 5;
let gSum = 0, pSum = 0, windows = 0;
for (let level = +(process.env.LEVEL || 1); level <= +(process.env.LEVEL || 8); level++) {
  const keys = plan(100 + level);
  const m = lib.JMachine.restore(JSON.parse(fs.readFileSync(path.join(lib.WORK, 'level-' + level + '-play.json'), 'utf8')), { passAt: PASS });
  m.hooks[PASS] = () => true;
  if (m.runTStates(m.FRAME * 10) !== false) { console.log('FAIL the pace, level ' + level + ': no pass'); fails++; continue; }
  delete m.hooks[PASS];
  // each moment is where the window before it ended, WINDOW passes on
  let s = m.save(), n0 = 0;
  let g = 0, p = 0, w = 0, skipped = 0;
  for (let k = 0; k < MOMENTS; k++, n0 += WINDOW) {
    const T0 = s.cpu.tstates;
    // the game's window
    const G = lib.JMachine.restore(s, { passAt: PASS });
    const gm = rSeq(level * 1000 + k), gi = rSeq(level * 1000 + k + 500);
    for (const a of READS_R.main) G.hooks[a] = mm => { mm.cpu.r = (gm() - 2) & 0x7F; return false; };
    for (const a of READS_R.irq) G.hooks[a] = mm => { mm.cpu.r = (gi() - 2) & 0x7F; return false; };
    let i = 0, gT = null;
    // (the saved moment is itself at the pass, and the hook can fire there first: that is no pass)
    G.onPass = mm => { if (mm.cpu.tstates === T0) return false; i++; mm.releaseAll(); for (const key of keys(n0 + i)) mm.press(key);
      if (i === WINDOW) { gT = mm.cpu.tstates - T0; return true; } return false; };
    G.releaseAll(); for (const key of keys(n0)) G.press(key);
    for (let f = 0; gT === null && f < WINDOW * 20; f++) G.runFrames(1);
    const next = gT === null ? null : G.save();
    // the page's, from the same memory and the same moment of the clock, with the whole ROM
    const B = RTPage.create({ data: { ram: Buffer.from(s.ram, 'base64').subarray(0x4000).toString('base64'), from: 0x4000, tstates: T0, iff1: s.cpu.iff1, levels: [], rom: [{ from: 0, bytes: Buffer.from(ROM).toString('base64') }] }, cost });
    const pm = rSeq(level * 1000 + k), pi = rSeq(level * 1000 + k + 500);
    const own = B.P.io.readR;
    B.P.io.readR = () => { own(); return B.P.inIrq ? pi() : pm(); };
    let j = 0, pT = null;
    B.restore({ ram: Buffer.from(s.ram, 'base64').subarray(0x4000).toString('base64'), from: 0x4000, border: s.border, tstates: T0, iff1: s.cpu.iff1 }, P => (function* () {
      for (const y of P.program(PASS)) {
        const pass = y && y.cp === PASS;
        if (pass) B.input.keys = new Set(keys(n0 + j + 1));
        yield y;
        if (pass) { if (j === WINDOW) pT = B.t - T0; j++; }
      }
    })());
    B.input.keys = new Set(keys(n0));
    try { for (let f = 0; pT === null && f < WINDOW * 20; f++) B.runFrame(); } catch (e) { if (e.message !== 'the program ended') throw e; }
    note(B, 'the pace, level ' + level);
    if (gT !== null && pT !== null) { g += gT; p += pT; w++; } else skipped++;
    if (!next) break;
    s = next;
  }
  if (!w) { console.log('FAIL the pace, level ' + level + ': no window of ' + WINDOW + ' passes'); fails++; continue; }
  const off = (g - p) / p;
  gSum += g; pSum += p; windows += w;
  const said = 'the pace, level ' + level + ': ' + w + ' windows of ' + WINDOW + ' passes, ' + sec(g) + ' on the game, ' + sec(p) + ' on the page' + (skipped ? ' (' + skipped + ' left out)' : '');
  if (Math.abs(off) > 0.05) { console.log('FAIL ' + said + ': ' + faster(off)); fails++; } else console.log(said + ' (' + faster(off) + ')');
}
if (windows) console.log('the pace over ' + windows + ' windows: ' + faster((gSum - pSum) / pSum) + ' than the game');

if (missing.size) {
  console.log('FAIL ' + missing.size + ' stretch(es) with no cost: ' + [...missing].map(([k, v]) => k + ' (' + [...v].join('; ') + ')').join(', '));
  fails++;
}
console.log(fails ? 'FAIL: ' + fails : 'ok');
process.exitCode = fails ? 1 : 0;
