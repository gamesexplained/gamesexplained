'use strict';
// The Play page's machine (page/runtime.js) in node, on the memory the page carries, with every
// instruction blanked (scripts/pack-data.js), beside the same machine on the whole memory. The port
// must read none of the game's code: anything it reads there that matters shows as a difference in
// memory, the border or the clock, or as a throw. Then the pace, against the game on the 48K
// machine (lib.js).
//   - from the hand-over, both machines with the same keys, frame by frame: 1 at the options, the
//     sessions' player as each pass begins, then 6 for the options, the game saved as G, played
//     on, loaded back and played from there, 5 to pause and 4 to walk on;
//   - every stretch those runs meet has a cost (a stretch with none costs the page nothing, and a
//     loop along it would stand the clock still);
//   - the pace: from the hand-over, 1 at the options, then the sessions' player's keys set as each
//     pass begins on the game and on the page, so that both play the same passes and only their
//     time differs: the passes' starts within 5 % of each other's T-states from the first pass.
//   node t-page.js [frames]
const path = require('path');
const lib = require('./lib.js');
const { loadPort } = require('./port.js');
const { pack } = require('../scripts/pack-data.js');
const { player } = require('./sessions.js');
loadPort();
require(path.join(lib.GAME, 'port/page/runtime.js'));
const { TNPage } = globalThis;

const FRAMES = +process.argv[2] || 4000;
const PASS = lib.PASS_AT, FRAME = TNPage.FRAME;
const cost = require(path.join(lib.GAME, 'port/cost.json'));
const packed = pack(), whole = pack({ whole: true }).state, BLANK = packed.blank;
const make = (data, tape) => TNPage.create({ data, cost, tape });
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
// keys on a page machine, in the player's terms
const keysOf = R => ({ press: k => R.input.keys.add(k), release: k => R.input.keys.delete(k), releaseAll: () => R.input.keys.clear() });
// the program, with the player's keys set as each pass begins (unless a scripted key is held) and
// the passes counted
function program(R, at, input, held) {
  return P => (function* () {
    for (const y of P.program('entry')) {
      if (y && y.cp === PASS) { if (!held()) input(at.passes, keysOf(R)); at.passes++; }
      if (y && y.cp === 0xF48E) at.options++;
      yield y;
    }
  })();
}

// ---- from the hand-over: the whole memory and the page's, frame by frame with the same keys.
// The script: [frame, keys, frames held], each frame counted from the hand-over
const SCRIPT = [[50, ['1'], 4],
  [1500, ['6'], 3], [1550, ['2'], 3], [1570, ['G'], 3], [1590, ['ENTER'], 3], [1800, ['1'], 3],
  [2300, ['6'], 3], [2350, ['3'], 3], [2370, ['G'], 3], [2550, ['1'], 3],
  [3000, ['5'], 4], [3050, ['5'], 4], [3200, ['4'], 6], [3500, ['4'], 6]];
{
  const what = 'from the hand-over';
  const tapes = [new lib.Tape(), new lib.Tape()];
  const A = make(whole, tapes[0]), B = make(packed.state, tapes[1]);
  const at = [{ passes: 0, options: 0 }, { passes: 0, options: 0 }];
  let f = 0, until = -1;
  const held = () => f < until;
  [A, B].forEach((R, i) => R.restore(i ? packed.state : whole, program(R, at[i], player(lib.makeRnd(5)), held)));
  let ok = true;
  for (; ok && f < FRAMES; f++) {
    const s = SCRIPT.find(([g]) => g === f);
    if (s) { until = f + s[2]; for (const R of [A, B]) R.input.keys = new Set(s[1]); }
    else if (f === until) for (const R of [A, B]) R.input.keys = new Set();
    const e = [];
    for (const R of [A, B]) { try { R.runFrame(); e.push(null); } catch (x) { e.push(x.message); } }
    if (e[0] || e[1]) { console.log('FAIL ' + what + ', frame ' + f + ': the whole memory ' + (e[0] || 'ran') + ' / the page\'s ' + (e[1] || 'ran')); fails++; ok = false; break; }
    ok = compare(what, f, A, B);
  }
  note(A, what); note(B, what);
  const a = at[1], log = tapes[1].log;
  console.log(what + ': ' + f + ' frames, ' + a.passes + ' passes, the options ' + a.options + ' times, the tape: ' + (log.join(', ') || 'nothing') + (ok ? '; the same' : ''));
  if (!log.length) { console.log('FAIL ' + what + ': nothing was saved'); fails++; }
  if (a.options < 3) { console.log('FAIL ' + what + ': the options were reached ' + a.options + ' times of 3'); fails++; }
}

// ---- the pace: the game on the 48K machine and the page, the same keys as each pass begins
const sec = t => (t / FRAME / 50).toFixed(2) + ' s';
for (const seed of [21, 22]) {
  const PASSES = 1500;
  const input = player(lib.makeRnd(seed)), input2 = player(lib.makeRnd(seed));
  const m = lib.boot();
  const gT = [];
  let n = 0;
  m.onPass = mm => { gT.push(mm.cpu.tstates); input(n++, mm); return false; };
  for (let f = 0; n < PASSES && f < PASSES * 8; f++) { if (f >= 50 && f < 54) m.press('1'); else if (f === 54) m.releaseAll(); m.runFrames(1); }
  const B = make(packed.state, new lib.Tape());
  const pT = [];
  B.restore(packed.state, P => (function* () {
    for (const y of P.program('entry')) { if (y && y.cp === PASS) { pT.push(B.t); input2(pT.length - 1, keysOf(B)); } yield y; }
  })());
  for (let f = 0; pT.length < PASSES && f < PASSES * 8; f++) { if (f >= 50 && f < 54) B.input.keys = new Set(['1']); else if (f === 54) B.input.keys = new Set(); B.runFrame(); }
  note(B, 'the pace, seed ' + seed);
  const k = Math.min(gT.length, pT.length);
  if (k < PASSES) { console.log('FAIL the pace, seed ' + seed + ': ' + gT.length + ' passes on the game, ' + pT.length + ' on the page'); fails++; continue; }
  let worst = 0, sum = 0;
  for (let i = 10; i < k; i += 10) {
    const g = gT[i] - gT[0], p = pT[i] - pT[0];
    const e = (p - g) / g;
    if (Math.abs(e) > Math.abs(worst)) worst = e;
  }
  sum = ((pT[k - 1] - pT[0]) - (gT[k - 1] - gT[0])) / (gT[k - 1] - gT[0]);
  const said = 'the pace, seed ' + seed + ': ' + k + ' passes, ' + sec(gT[k - 1] - gT[0]) + ' on the game, ' + sec(pT[k - 1] - pT[0]) +
    ' on the page; the furthest ' + (worst * 100).toFixed(2) + ' %, at the end ' + (sum * 100).toFixed(2) + ' %; the first pass at ' + sec(gT[0]) + ' / ' + sec(pT[0]);
  if (Math.abs(worst) > 0.05 || Math.abs((pT[0] - gT[0]) / gT[0]) > 0.05) { console.log('FAIL ' + said); fails++; } else console.log(said);
}

if (missing.size) {
  console.log('FAIL ' + missing.size + ' stretch(es) with no cost: ' + [...missing].map(([k, v]) => k + ' (' + [...v].join('; ') + ')').join(', '));
  fails++;
}
console.log(fails ? 'FAIL: ' + fails : 'ok');
process.exitCode = fails ? 1 : 0;
