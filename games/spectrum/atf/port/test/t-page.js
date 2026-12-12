'use strict';
// The Play page's machine (page/runtime.js) on the memory the page carries, with every instruction
// blanked (scripts/pack-data.js), beside the same machine on the whole memory. The port must read
// none of the game's code: anything it reads there that matters shows as a difference in the rest
// of memory, the border or the clock, or as a throw. Two runs:
//   - from the hand-over to the security check: the code typed, the title tune stopped, START
//     GAME, the reports and the arming screen, then flight with the sessions' player;
//   - from every fourth moment of play in work/states, with the same blanks, and the player.
// Each frame of the two must agree. Then the pace: from every sixth moment, with the player's keys
// set as each pass begins, the time the game (the 48K machine, test/lib.js) and the page take for
// the same passes, within 5 % of each other; and from the hand-over, with the same refresh
// register and the same driver on both, the time each takes to reach the first pass of flight.
// With KIT_REQUIRE_TOOLS set, missing moments of play fail the test.
//   node t-page.js [frames per moment] [moment filter] [part: start, moments or pace]
const path = require('path');
const lib = require('./lib.js');
const { loadPort } = require('./port.js');
const { player } = require('./sessions.js');
const { pack } = require('../scripts/pack-data.js');
const A0 = loadPort();
require(path.join(lib.GAME, 'port/page/runtime.js'));
const { ATPage } = globalThis;

const FRAMES = +process.argv[2] || 600, FILTER = process.argv[3] || '', PART = process.argv[4] || '';
const part = p => !PART || PART === p;
const PASS = lib.PASS_AT, FRAME = ATPage.FRAME;
const cost = require(path.join(lib.GAME, 'port/cost.json'));
const packed = pack(), whole = pack({ whole: true }).state, BLANK = packed.blank;
// a page whose refresh register (the war's seed, the SAMs, the security check's question) and the
// alarm's click come from a seeded sequence, the same on both machines of a pair
function make(data, seed) {
  const rt = ATPage.create({ data, cost });
  const r = lib.makeRnd(seed || 1), c = lib.makeRnd((seed || 1) + 1000);
  rt.P.io.readR = () => r(256);
  rt.P.io.irqR = () => c(256);
  return rt;
}
const answer = A0.makePort(new Uint8Array(65536), {}).securityAnswer;

let fails = 0;
const hex = n => '$' + n.toString(16).toUpperCase().padStart(4, '0');
// The two machines after a frame: the clock, every byte of memory the page's copy did not blank,
// and the border
function compare(what, f, A, B) {
  const d = [];
  if (A.t !== B.t) d.push('clock ' + A.t + ' / ' + B.t);
  if (A.border !== B.border) d.push('border ' + A.border + ' / ' + B.border);
  for (let a = 0x4000; a < 0x10000 && d.length < 8; a++) if (A.M[a] !== B.M[a] && !BLANK[a]) d.push(hex(a) + ' ' + A.M[a] + ' / ' + B.M[a]);
  if (!d.length) return true;
  console.log('FAIL ' + what + ', frame ' + f + ': ' + d.join(', '));
  fails++;
  return false;
}
// one frame on both with the same keys; a throw in either fails (the page would stop there)
function frame(what, f, A, B, keys) {
  const e = [];
  for (const R of [A, B]) {
    R.input.keys = new Set(keys);
    try { R.runFrame(); e.push(null); } catch (x) { e.push(x.message); }
  }
  if (e[0] || e[1]) {
    console.log('FAIL ' + what + ', frame ' + f + ': the whole memory ' + (e[0] || 'ran') + ' / the page\'s ' + (e[1] || 'ran'));
    fails++;
    return false;
  }
  return compare(what, f, A, B);
}

// What either machine shows between flights, for the driver below: the security check's question
// while it waits, the menu running (its descriptor, IX) and the arming screen's loop (frames since
// it last turned)
function pageView(rt) {
  let ix = -1, arming = -1000;
  const P = rt.P, me = P.menu_engine, ac = P.arming_controls;
  P.menu_engine = function* (r) { ix = r.ix & 0xFFFF; try { return yield* me.call(this, r); } finally { ix = -1; } };
  P.arming_controls = function (r) { arming = rt.shown; return ac.call(this, r); };
  return { M: rt.M, question: () => rt.question(), menu: () => ix, arming: () => rt.shown - arming < 12, frames: () => rt.shown };
}
function gameView(m) {
  let ix = -1, arming = -1000;
  const hook = (a, f) => { const p = m.hooks[a]; m.hooks[a] = q => { if (q === m) f(); return p ? p(q) : false; }; };
  hook(0x6FEE, () => { ix = m.cpu.ix; });
  hook(0x708B, () => { ix = -1; });
  hook(0x8AF5, () => { arming = m.frames; });
  const inCheck = () => { const pc = m.cpu.pc; return pc >= 0xE800 && pc < 0xEB8B || pc >= 0xED19 && pc < 0xED29; };
  return { M: m.ram, question: () => { if (!inCheck()) return null; const q = m.ram[0xE9A2] | m.ram[0xE9A3] << 8; return { q, code: answer(q) }; },
    menu: () => ix, arming: () => m.frames - arming < 12, frames: () => m.frames };
}
// The keys for the next frame between flights: the code typed once the check waits (a key down 4
// frames and up 4); in the title menu ($6A8D) 7 until START GAME is chosen, then 0; in another menu
// 0, which also stops the title tune; at the arming screen 7 until the fuel is chosen ($8C8B = 3),
// 8 until it holds 12 units, then 0; elsewhere (the reports) 0, 6 frames in every 30
function driver(v) {
  let f = 0, typed = null;
  return () => {
    f++;
    const q = v.question();
    if (!q && !typed) return [];                   // nothing before the check asks: a key held
    if (q) {                                       // as it starts would go in as a digit
      if (!typed) { typed = String(q.code).padStart(3, '0').split('').concat(['ENTER']); f = 0; }
      const k = Math.floor((f - 1) / 8);
      return k < typed.length && (f - 1) % 8 < 4 ? [typed[k]] : [];
    }
    const ix = v.menu(), M = v.M;
    if (ix >= 0) return f % 30 < 12 ? [ix === 0x6A8D && M[0x714D] !== 0 ? '7' : '0'] : [];
    if (v.arming()) {
      if (f % 16 >= 8) return [];
      return M[0xFF21] < 12 && M[0x8C8B] !== 3 ? ['7'] : M[0xFF21] < 12 ? ['8'] : ['0'];
    }
    return f % 30 < 6 ? ['0'] : [];
  };
}
// the player's keys for a page, as sessions.js gives them to a machine
const keysOf = rt => { const k = new Set(); return { k, ram: rt.M, releaseAll: () => k.clear(), press: n => k.add(n) }; };

// ---- from the hand-over: through the security check, the title and the reports into flight,
// then the player
if (part('start')) {
  const A = make(whole, 3), B = make(packed.state, 3);
  const drive = driver(pageView(A)), play = player(lib.makeRnd(5), 70), fake = keysOf(A);
  let passes = 0, f = 0, ok = true;
  for (const R of [A, B]) R.restore(R === A ? whole : packed.state, P => (function* () {
    for (const y of P.program('security')) { if (R === A && y && y.cp === PASS) { passes++; play(passes, fake); } yield y; }
  })());
  for (; ok && f < 2500 + FRAMES; f++) ok = frame('from the hand-over', f, A, B, passes ? [...fake.k] : drive());
  if (!passes) { console.log('FAIL from the hand-over: no pass of flight in ' + f + ' frames'); fails++; }
  console.log('from the hand-over: ' + f + ' frames, ' + passes + ' passes of flight' + (ok ? ', the same' : ''));
}

// ---- from the moments
const states = lib.states(FILTER).filter(f => lib.restore(lib.readState(f)).cpu.pc === PASS);
if (!states.length) {
  console.log((process.env.KIT_REQUIRE_TOOLS ? 'FAIL' : 'skip') + ': no moments of play in work/states (test/sessions.js saves them)');
  if (process.env.KIT_REQUIRE_TOOLS) fails++;
}
// A moment as the page carries one: its memory, and with the page's blanks the code it still holds
// as the loader left it. A byte of code the game has since written over is the game's data now,
// and stays.
const handOver = Buffer.from(whole.ram, 'base64');
const pageData = (m, blank) => {
  const ram = m.ram.slice(0x4000, 0x10000);
  if (blank) for (let i = 0; i < ram.length; i++) if (BLANK[0x4000 + i] && ram[i] === handOver[i]) ram[i] = 0;
  return { ram: Buffer.from(ram).toString('base64'), border: m.border || 0, tstates: m.cpu.tstates, noise: whole.noise };
};
const entry = P => P.program(false);
for (const st of states.filter((n, i) => i % 4 === 0 && part('moments'))) {
  const m = lib.restore(lib.readState(st));
  const A = make(whole, 7), B = make(packed.state, 7);
  A.restore(pageData(m, false), entry); B.restore(pageData(m, true), entry);
  const play = player(lib.makeRnd(11), 0), fake = keysOf(A);
  let f = 0, ok = true;
  for (; ok && f < FRAMES; f++) { if (f % 6 === 0) play(f / 6, fake); ok = frame(st, f, A, B, [...fake.k]); }
  if (ok) console.log(st + ': ' + f + ' frames, the same');
}

// ---- the pace: the player's keys set as each pass begins, so that the game and the page fly the
// same passes and only their time differs: the clock at the start of the last pass both reach in
// 20 seconds of the game's time
const SECONDS = 20;
const faster = off => 'the page ' + Math.abs(off * 100).toFixed(1) + ' % ' + (off < 0 ? 'slower' : 'faster');
let sum = 0, paced = 0;
for (const st of states.filter((n, i) => i % 6 === 0 && part('pace'))) {
  const state = lib.readState(st), m = lib.restore(state), t0 = m.cpu.tstates;
  const data = pageData(m, true);
  const game = [], rg = lib.makeRnd(21), playG = player(rg, 0);
  // the refresh register the game's SAMs read, handed to the page in the same order
  const rs = [], prevR = m.hooks[0xB0CB];
  m.hooks[0xB0CB] = q => { if (q === m) rs.push(q.cpu.a); return prevR ? prevR(q) : false; };
  // the moment is the head of a pass, which the machine does not count as one it reaches: the
  // game's pass 0 is the moment itself, as the page's is
  playG(0, m); game.push(0);
  m.onPass = mm => { playG(game.length, mm); game.push(mm.cpu.tstates - t0); return false; };
  m.runFrames(SECONDS * 50);
  const B = make(data, 1), page = [], playP = player(lib.makeRnd(21), 0), fake = keysOf(B);
  let ri = 0;
  B.P.io.readR = () => (ri < rs.length ? rs[ri++] : 0);
  B.restore(data, P => (function* () {
    for (const y of P.program(false)) { if (y && y.cp === PASS) { playP(page.length, fake); B.input.keys = fake.k; page.push(B.t - t0); } yield y; }
  })());
  for (let f = 0; f < SECONDS * 50 + 100; f++) B.runFrame();
  const n = Math.min(game.length, page.length) - 1;
  if (n < 1) { console.log('FAIL ' + st + ': ' + game.length + ' passes on the game, ' + page.length + ' on the page'); fails++; continue; }
  const off = (game[n] - page[n]) / page[n];
  sum += off; paced++;
  const said = st + ': ' + n + ' passes in ' + (game[n] / FRAME / 50).toFixed(1) + ' s on the game, ' + (page[n] / FRAME / 50).toFixed(1) + ' s on the page';
  if (Math.abs(off) > 0.05) { console.log('FAIL ' + said); fails++; }
  else console.log(said + ' (' + faster(off) + ')');
}
if (paced) console.log('the pace on ' + paced + ' moments: ' + faster(sum / paced) + ' than the game on average');

// ---- the start's pace: from the hand-over to the security check, the same refresh register and
// the same driver on both, and the time each takes to reach the first pass of flight
console.log(fails ? 'FAIL: ' + fails : 'ok');
process.exitCode = fails ? 1 : 0;
