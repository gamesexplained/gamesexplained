'use strict';
// The Play page's machine (page/runtime.js) in node, on the memory the page carries, with every
// instruction blanked (scripts/pack-data.js), beside the same machine on the whole memory. The port
// must read none of the game's code: anything it reads there that matters shows as a difference in
// memory, the border or the clock, or as a throw. Then the pace, against the game on the 48K
// machine (lib.js).
//   - from the hand-over, both machines with the same keys: the menu's options, 5, seeded play,
//     the pause (CAPS SHIFT), rockets sent up (the launch of t-lockstep.js), lives lost, games
//     over and 5 again at the menu; for one player on the keys, and for two on the Kempston stick;
//   - every stretch those runs meet has a cost (a stretch with none costs the page nothing, and a
//     loop along it would stand the clock still);
//   - the pace: from the hand-over, 5 at the menu, then seeded keys set as each pass begins and the
//     refresh register given the same values in turn, so that the game and the page play the same
//     passes and only their time differs: 40 passes from each of 36 moments, within 5 % of each
//     other; and the start, from the hand-over to the menu and from the 5 to the first pass.
//   node t-page.js [frames]
const path = require('path');
const lib = require('./lib.js');
const { loadPort } = require('./port.js');
const { pack } = require('../scripts/pack-data.js');
loadPort(new Uint8Array(65536), {});
require(path.join(lib.GAME, 'port/page/runtime.js'));
const { JPPage } = globalThis;

const FRAMES = +process.argv[2] || 6000;
const PASS = lib.PASS_AT, FRAME = JPPage.FRAME;
const cost = require(path.join(lib.GAME, 'port/cost.json'));
const packed = pack(), whole = pack({ whole: true }).state, BLANK = packed.blank;
const make = data => JPPage.create({ data, cost });
const missing = new Map();
const note = (R, what) => { for (const k of R.missing) missing.set(k, (missing.get(k) || new Set()).add(what)); };

let fails = 0;
const hex = n => '$' + n.toString(16).toUpperCase().padStart(4, '0');
function compare(what, f, A, B) {
  const d = [];
  if (A.t !== B.t) d.push('clock ' + A.t + ' / ' + B.t);
  if (A.border !== B.border) d.push('border ' + A.border + ' / ' + B.border);
  for (let i = 0x4000; i < 0x10000 && d.length < 8; i++) if (A.M[i] !== B.M[i] && !BLANK[i]) d.push(hex(i) + ' ' + A.M[i] + ' / ' + B.M[i]);
  if (!d.length) return true;
  console.log('FAIL ' + what + ', frame ' + f + ': ' + d.join(', '));
  fails++;
  return false;
}

// The program with the launch of t-lockstep.js: every `launch` passes, half way, a rocket on its pad
// with Jetman alive is built and fuelled; at the end, if he has not stepped aboard, it goes up
// without him and he gets a life for it. Counts the passes and the menus reached.
function program(R, o, at) {
  return P => (function* () {
    for (const y of P.program()) {
      if (y && y.cp === 0x6201) at.menu++;
      if (y && y.cp === PASS) {
        const n = at.passes++, M = R.M;
        if (o.onPass) o.onPass(n, R);
        if (o.launch && M[0x5D30] === 9 && (M[0x5D00] & 0x3F)) {
          if (n % o.launch === o.launch >> 1) { M[0x5D34] = 3; M[0x5D35] = 6; }
          if (n % o.launch === o.launch - 1 && M[0x5D35] === 6) { M[0x5D30] = 10; M[0x5D00] = 0; M[0x5DF1] = (M[0x5DF1] + 1) & 255; }
        }
        if (M[0x5D30] === 10) at.launches++;
      }
      yield y;
      if (y && y.cp === PASS && o.afterPass) o.afterPass(at.passes - 1, R);
    }
  })();
}
// keys on a page machine, in lib.player's terms
const keysOf = R => ({ keys: R.input.keys, press: k => R.input.keys.add(k), release: k => R.input.keys.delete(k), releaseAll: () => R.input.keys.clear() });

// ---- from the hand-over: the whole memory and the page's, frame by frame with the same keys
for (const o of [{ seed: 1, launch: 300, pause: true }, { seed: 3, menu: ['2', '4'], launch: 300 }]) {
  const what = 'from the hand-over, seed ' + o.seed + (o.menu ? ', menu ' + o.menu.join(' ') : '');
  const A = make(whole), B = make(packed.state);
  const at = [{ passes: 0, menu: 0, launches: 0 }, { passes: 0, menu: 0, launches: 0 }];
  A.restore(whole, program(A, o, at[0])); B.restore(packed.state, program(B, o, at[1]));
  const players = [lib.player(o.seed, { menu: o.menu }), lib.player(o.seed, { menu: o.menu })];
  const kemp = (o.menu || []).includes('4');
  let f = 0, ok = true;
  for (; ok && f < FRAMES; f++) {
    const e = [];
    [A, B].forEach((R, i) => {
      const k = keysOf(R);
      players[i](f, k);
      const p = f % 400; if (f > 100 && p >= 200 && p < 206) k.press('5'); else if (p === 206) k.release('5');
      if (o.pause) { const q = f % 1500; if (q >= 1000 && q < 1050) k.press('CAPS'); else if (q === 1050) k.release('CAPS'); }
      R.input.joy = 0;
      if (kemp) for (const [key, bit] of [['X', 1], ['Z', 2], ['Q', 8], ['A', 16]]) if (R.input.keys.has(key)) R.input.joy |= bit;
      try { R.runFrame(); e.push(null); } catch (x) { e.push(x.message); }
    });
    if (e[0] || e[1]) { console.log('FAIL ' + what + ', frame ' + f + ': the whole memory ' + (e[0] || 'ran') + ' / the page\'s ' + (e[1] || 'ran')); fails++; ok = false; break; }
    ok = compare(what, f, A, B);
  }
  note(A, what); note(B, what);
  const a = at[1];
  console.log(what + ': ' + f + ' frames, ' + a.passes + ' passes, ' + a.menu + ' turns of the menu, ' + a.launches + ' passes with a rocket going up' + (ok ? ', the same' : ''));
}

// ---- the pace. The plan: a move from lib.MOVES held for 4 to 13 passes, by the seed
function plan(seed) {
  const rnd = lib.makeRnd(seed), list = [];
  while (list.length < 20000) { const m = lib.MOVES[rnd(lib.MOVES.length)], n = 4 + rnd(10); for (let k = 0; k < n; k++) list.push(m); }
  return n => list[n % list.length];
}
// the refresh register's values in turn: the same on the game (set before each LD A,R) and the page
const rSeq = seed => { const rnd = lib.makeRnd(seed * 7 + 1); return () => rnd(128); };
const LDAR = [0x69D0, 0x6602];
const hookR = (m, next) => { for (const a of LDAR) m.hooks[a] = mm => { mm.cpu.r = (next() - 2) & 0x7F; return false; }; };
const pageR = (B, next) => { const own = B.P.io.readR; B.P.io.readR = () => { own(); return next(); }; };
// the launch of t-lockstep.js, every `launch` passes, on memory M at pass n
function launchAt(n, M, launch) {
  if (!launch || M[0x5D30] !== 9 || !(M[0x5D00] & 0x3F)) return;
  if (n % launch === launch >> 1) { M[0x5D34] = 3; M[0x5D35] = 6; }
  if (n % launch === launch - 1 && M[0x5D35] === 6) { M[0x5D30] = 10; M[0x5D00] = 0; M[0x5DF1] = (M[0x5DF1] + 1) & 255; }
}
const faster = off => 'the page ' + Math.abs(off * 100).toFixed(1) + ' % ' + (off < 0 ? 'slower' : 'faster');
const sec = t => (t / FRAME / 50).toFixed(2) + ' s';
// The game from the hand-over: 5 at the menu in frames 30 to 35, then the plan's keys as each pass
// begins, stopped at a moment every EVERY passes. From each moment the game and the page run the
// same WINDOW passes, with the same keys and the same values of the refresh register. The frame
// tick runs when FRAMES has moved on, so the two count its turns in the pass counter a little
// differently and play drifts apart over a long run: a window is short enough to stay the same game.
const EVERY = 40, WINDOW = 40, MOMENTS = 12;
let gSum = 0, pSum = 0, windows = 0;
for (const seed of [11, 12, 13]) {
  const keys = plan(seed), launch = seed === 13 ? 120 : 0;
  const m = lib.boot({ sna: false }), t0 = m.cpu.tstates;
  hookR(m, rSeq(seed));
  // the start, in two stretches that the keys' timing does not move: from the hand-over to the
  // menu's first look at the keys, and from the look that saw 5 to the first pass
  const gMenu = [];
  m.hooks[0x6201] = mm => { gMenu.push(mm.cpu.tstates - t0); return false; };
  let n = -1, first = null;
  m.onPass = mm => { n++; if (first === null) first = mm.cpu.tstates - t0; mm.releaseAll(); for (const k of keys(n)) mm.press(k); launchAt(n, mm.ram, launch); return false; };
  for (let f = 0; n < 0 && f < 300; f++) { m.releaseAll(); if (f >= 30 && f < 36) m.press('5'); m.runFrames(1); }
  delete m.hooks[0x6201];
  {
    const B = make(packed.state), pMenu = [];
    let at = null;
    B.restore(packed.state, P => (function* () {
      for (const y of P.program()) { yield y; if (y && y.cp === 0x6201) pMenu.push(B.t); if (y && y.cp === PASS && at === null) at = B.t; }
    })());
    for (let f = 0; f < 300 && at === null; f++) { B.input.keys = new Set(f >= 30 && f < 36 ? ['5'] : []); B.runFrame(); }
    note(B, 'the start');
    const parts = at === null ? null : [[gMenu[0], pMenu[0]], [first - gMenu[gMenu.length - 1], at - pMenu[pMenu.length - 1]]];
    const off = parts ? parts.map(([gg, pp]) => (gg - pp) / pp) : [1];
    const said = 'the start, seed ' + seed + (parts ? ': the menu ' + sec(parts[0][0]) + ' from the hand-over on the game, ' + sec(parts[0][1]) +
      ' on the page; the first pass ' + sec(parts[1][0]) + ' after 5 on the game, ' + sec(parts[1][1]) + ' on the page' : ': no pass on the page');
    if (off.some(o => Math.abs(o) > 0.05)) { console.log('FAIL ' + said); fails++; } else if (seed === 11) console.log(said + ' (' + off.map(faster).join(', ') + ')');
  }
  let g = 0, p = 0, w = 0, skipped = 0;
  for (let k = 1; k <= MOMENTS; k++) {
    if (!m.runUntilPass(() => n === k * EVERY, 5000)) break;
    const s = m.save(), n0 = n, T0 = s.cpu.tstates;
    // the game's window
    const G = lib.JMachine.restore(s, { passAt: PASS });
    hookR(G, rSeq(seed * 1000 + k));
    let i = 0, gT = null;
    G.onPass = mm => { i++; mm.releaseAll(); for (const key of keys(n0 + i)) mm.press(key); launchAt(n0 + i, mm.ram, launch);
      if (i === WINDOW) { gT = mm.cpu.tstates - T0; return true; } return false; };
    for (let f = 0; gT === null && f < WINDOW * 20; f++) G.runFrames(1);
    // the page's, from the same memory and the same moment of the clock
    const B = make(packed.state);
    pageR(B, rSeq(seed * 1000 + k));
    const ram = Buffer.from(s.ram, 'base64').subarray(0x4000);
    let j = 0, pT = null;
    B.restore({ ram: Buffer.from(ram).toString('base64'), from: 0x4000, border: s.border, tstates: T0, iff1: s.cpu.iff1 }, P => (function* () {
      for (const y of P.main_loop()) {
        const pass = y && y.cp === PASS;
        if (pass && j) { B.input.keys = new Set(keys(n0 + j)); launchAt(n0 + j, B.M, launch); }
        yield y;
        if (pass) { if (j === WINDOW) pT = B.t - T0; j++; }
      }
    })());
    B.input.keys = new Set(keys(n0));
    try { for (let f = 0; pT === null && f < WINDOW * 20; f++) B.runFrame(); } catch (e) { if (e.message !== 'the program ended') throw e; }
    note(B, 'the pace, seed ' + seed);
    // a game over inside the window leaves the game at the menu: no window
    if (gT === null || pT === null) { skipped++; continue; }
    g += gT; p += pT; w++;
  }
  if (!w) { console.log('FAIL the pace, seed ' + seed + ': no window of ' + WINDOW + ' passes'); fails++; continue; }
  const off = (g - p) / p;
  gSum += g; pSum += p; windows += w;
  const said = 'the pace, seed ' + seed + (launch ? ' with rockets going up' : '') + ': ' + w + ' windows of ' + WINDOW + ' passes, ' + sec(g) + ' on the game, ' + sec(p) + ' on the page' + (skipped ? ' (' + skipped + ' with a game over left out)' : '');
  if (Math.abs(off) > 0.05) { console.log('FAIL ' + said + ': ' + faster(off)); fails++; } else console.log(said + ' (' + faster(off) + ')');
}
if (windows) console.log('the pace over ' + windows + ' windows: ' + faster((gSum - pSum) / pSum) + ' than the game');

if (missing.size) {
  console.log('FAIL ' + missing.size + ' stretch(es) with no cost: ' + [...missing].map(([k, v]) => k + ' (' + [...v].join('; ') + ')').join(', '));
  fails++;
}
console.log(fails ? 'FAIL: ' + fails : 'ok');
process.exitCode = fails ? 1 : 0;
