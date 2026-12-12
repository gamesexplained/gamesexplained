'use strict';
// The Play tab as the page runs it, on a clean checkout: the page's own blocks (the port, the page's
// machine, the god's-eye map, the pacing) and the memory the page carries, with nothing from work/.
// 1. The port, as the page carries it, runs beside the game's own code from the hand-over (the
//    listing's memory, the ROM from SkoolKit; port/test/lockstep.js), sessions.js's player
//    pressing keys: every byte of memory the same at the start of every view, through nights,
//    battles, saves and loads; and from two edited hand-overs, to the ends of the war: Luxor and
//    Morkin dead (Doomdark's victory), and the Ice Crown carried to Lake Mirrow (the Free's),
//    each loading the saved game after.
// 2. The page's machine plays the first session again from the page's memory, which holds no
//    code, given what the port read in (1) (the keys and the frame counter the interrupt left, the
//    refresh register, the bytes random added in): its memory is the game's at every view, but for
//    the code, the stack and the system variables, which its own interrupt keeps.
// 3. Its clock keeps the game's pace: from the first view to the last, within 3 % of the T-states
//    the game took, half the views within 5 % of theirs, and every stretch it met has a cost.
// 4. The page's own keys: Q walks Luxor a square, U brings the night and the god's-eye map moves
//    Doomdark's armies through it, frame by frame; G the dawn; S saves to the page's cassette and
//    D, G loads it back.
//   node games/spectrum/the-lords-of-midnight/test_play.js
const path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const g = game(__dirname);
globalThis.window = globalThis;                    // the page's scripts hand over on window
const PAGE = 'play.html', page = g.read(PAGE);
const blocks = [...page.matchAll(/^\/\* (port\/\S+\.js) \*\/$/gm)].map(m => m[1]);
for (const b of ['port/src/core.js', 'port/page/runtime.js', 'port/page/war.js']) if (!blocks.includes(b)) { console.log('FAIL: play.html has no ' + b); process.exit(1); }
for (const b of blocks) g.run(PAGE, b, b === 'port/page/runtime.js' ? 'LOMPage' : b === 'port/page/war.js' ? 'LOMWar' : b === 'port/src/core.js' ? 'LOMPort' : 'LOMGroups');
const { LOMPage, LOMWar } = globalThis;
const cost = JSON.parse(/^window\.LOM_COST = ([\s\S]*?);\n<\/script>/m.exec(page)[1]);
const data = JSON.parse(/<script type="application\/json" id="lom-data">([^<]*)<\/script>/.exec(page)[1]);
const lib = require('./port/test/lib.js');
const lsm = require('./port/test/lockstep.js');
const { player, caller } = require('./port/test/sessions.js');
const { SCENARIOS } = require('./port/test/scenarios.js');

let fails = 0;
const fail = (...w) => { fails++; console.log('FAIL', ...w); };
const FRAME = LOMPage.FRAME;
// the bytes the page leaves out (the code: zero in the page's memory, not in the game's)
const pageRam = Buffer.from(data.ram, 'base64'), whole = lib.memory();
const blank = new Uint8Array(65536);
for (let a = 0x5CB0; a < 0x10000; a++) if (pageRam[a - data.from] === 0 && whole[a] !== 0) blank[a] = 1;
// memory as the page holds it: FNV-1a over $4000-$FFFF, the code, the stack and the system
// variables ($5C00-$5CAF) left out
function hash(M) {
  let h = 0x811C9DC5;
  for (let a = 0x4000; a < 0x10000; a++) {
    if (blank[a] || (a >= 0x5C00 && a <= 0x5CAF)) continue;
    h ^= M[a]; h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}
// a game saved at the hand-over, on the cassette before the first instruction
const saveOf = M => ({ flag: 0xFF, bytes: M.slice(0x676E, 0x676E + 0x1892) });

// --- 1: a session beside the game's code, recording what the port read
function session(name, o) {
  const t0 = Date.now();
  const rec = { irq: [], r: [], at: [], hash: [], T: [] };
  let gameT = 0;
  const out = lsm.run({ timing: s => { gameT += s.tstates; if (s.to === lib.PASS_AT) rec.T.push(gameT); } });
  const P = out.P, io = P.io;
  if (o.edit) {
    const b = saveOf(out.m.ram);
    out.m.tape.block = { flag: b.flag, bytes: b.bytes.slice() };
    io.tape.block = { flag: b.flag, bytes: b.bytes.slice() };
    o.edit(out.m.ram); o.edit(P.M);
  }
  for (const [k, into] of [['irqByte', rec.irq], ['readR', rec.r], ['readAt', rec.at]]) {
    const f = io[k];
    io[k] = (...a) => { const v = f(...a); into.push(v); return v; };
  }
  const pl = player(lib.makeRnd(o.seed), { saves: true, night: o.night || 10 });
  let ended = false;
  const res = out.ls.run({ passes: o.passes, stopOnDiff: true,
    onPass: () => { rec.hash.push(hash(P.M)); },
    onFrame: (fr, mm, l) => {
      if (mm.cpu.pc === lib.GET_KEY) pl.wait = caller(mm);
      if (pl.wait === 'end') ended = true;
      pl.frame(fr, mm);
    } });
  if (!res.ok) { fail(name + ': the port and the game parted: ' + lsm.describe(res).split('\n').slice(0, 6).join(' / ')); return null; }
  const day = out.m.ram[0x676E] | out.m.ram[0x676F] << 8;
  console.log(name + ': ' + res.passes + ' views beside the game, identical (' + Math.round((Date.now() - t0) / 1000) + ' s, ' + out.m.frames + ' frames, ' +
    day + ' nights' + (ended ? ', the war ended and the saved game loaded' : '') + ')');
  if (o.mustEnd && !ended) fail(name + ': the war did not end');
  return { rec, edit: o.edit };
}
const one = session('From the hand-over', { passes: 160, seed: 5, night: 10 });
session('Luxor and Morkin dead', { passes: 30, seed: 3, edit: SCENARIOS.lost, mustEnd: true });
session('The Ice Crown at Lake Mirrow', { passes: 30, seed: 4, edit: SCENARIOS.crown, mustEnd: true });

// --- 2 and 3: the first session on the page's machine, fed what the port read
if (one) {
  const { rec } = one;
  const rt = LOMPage.create({ data, cost });
  const IO = rt.P.io;
  let i = 0, j = 0, k = 0, over = false;
  const irq = IO.irqByte;
  IO.irqByte = a => { irq(a); return i < rec.irq.length ? rec.irq[i++] : (over = true, 0); };   // the clock pays first
  IO.readR = () => (j < rec.r.length ? rec.r[j++] : (over = true, 0));
  IO.readAt = () => (k < rec.at.length ? rec.at[k++] : (over = true, 0));
  let p = 0, diffAt = -1, firstT = null, firstG = null, lastT = null, lastG = null;
  const errs = [];
  rt.onCheckpoint((cp, t) => {
    if (cp !== lib.PASS_AT || over || p >= rec.hash.length) return;
    if (diffAt < 0 && hash(rt.M) !== rec.hash[p]) diffAt = p;
    const G = rec.T[p];
    if (G !== undefined) {
      if (firstT === null) { firstT = t; firstG = G; }
      else {
        const dg = G - rec.T[p - 1], dt = t - lastT;
        if (dg > 0) errs.push((dt - dg) / dg);
      }
      lastT = t; lastG = G;
    }
    p++;
  });
  let f = 0, skipped = 0;
  try {
    while (p < rec.hash.length && !over && f < 3e6) { const F = rt.runFrame(); if (F && F.frame !== rt.shown) skipped++; f++; }
  } catch (e) { fail('the page\'s machine threw at view ' + p + ': ' + e.message); }
  if (p < rec.hash.length) fail('the page\'s machine reached view ' + p + ' of ' + rec.hash.length + (over ? ', having read past what the port read' : ''));
  else if (diffAt >= 0) fail('the page\'s memory differs from the game\'s at view ' + diffAt);
  else console.log('the page\'s machine, on the page\'s memory, the same as the game at all ' + p + ' views');
  if (rt.missing.size) fail('stretches with no cost: ' + [...rt.missing].join(' '));
  if (skipped) fail(skipped + ' frames shown out of turn');
  const G = lastG - firstG, T = lastT - firstT;
  const all = (T - G) / G;
  errs.sort((a, b) => Math.abs(a) - Math.abs(b));
  const half = errs.length ? Math.abs(errs[errs.length >> 1]) : 0;
  const msg = 'the page took ' + (T / 3.5e6).toFixed(1) + ' s of the Spectrum\'s time where the game took ' + (G / 3.5e6).toFixed(1) +
    ' (' + (all * 100).toFixed(2) + ' %); half the views within ' + (half * 100).toFixed(1) + ' % of the game\'s';
  if (Math.abs(all) > 0.03 || half > 0.05) fail(msg); else console.log(msg);
}

// --- 4: the page's own keys, from the hand-over
{
  const rt = LOMPage.create({ data, cost });
  const words = LOMWar.words(rt.M);
  let f = 0, threw = null;
  const run = (n, keys = []) => {
    rt.input.keys = new Set(keys);
    const out = [];
    for (let i = 0; i < n && !threw; i++, f++) {
      try { out.push(rt.runFrame()); } catch (e) { threw = e; fail('frame ' + f + ': ' + e.message); }
    }
    return out;
  };
  const press = (k, after = 60) => { run(4, [k]); return run(after); };
  const war = F => LOMWar.read(F.state, words);
  run(200);
  let w = war(rt.lastFrame());
  const at0 = [w.lords[0].x, w.lords[0].y];
  press('5', 150);                                      // Luxor looks south
  press('Q', 150);                                      // and walks a square
  w = war(rt.lastFrame());
  if (w.lords[0].x !== at0[0] || w.lords[0].y !== at0[1] + 1) fail('Q after 5 did not walk Luxor a square south on the map: ' + w.lords[0].x + ',' + w.lords[0].y);
  else console.log('the keys: 5 then Q walks Luxor from ' + at0.join(',') + ' to ' + w.lords[0].x + ',' + w.lords[0].y + ', and the map has him there');
  // the night: the map shows the armies moving as the frames go by
  const before = war(rt.lastFrame()).armies.map(a => a.x + ',' + a.y).join(' ');
  const night = press('U', 2500);
  const states = new Set(night.map(F => F.state));
  const after = war(rt.lastFrame());
  const moved = after.armies.filter((a, i) => a.x + ',' + a.y !== before.split(' ')[i]).length;
  if (states.size < 50 || !moved) fail('the night: ' + states.size + ' different states on the map, ' + moved + ' armies moved');
  else console.log('U: the night, ' + states.size + ' different states of the war shown on the map frame by frame, ' + moved + ' of Doomdark\'s armies moved');
  press('G', 300);
  if ((rt.M[0x676E] | rt.M[0x676F] << 8) !== 1) fail('the dawn did not come: day count ' + rt.M[0x676E]);
  // a save, then a load of it after another move
  let saved = null;
  rt.tape.onSave(b => { saved = b; });
  press('S', 100); press('ENTER', 300);
  if (!saved || saved.bytes.length !== 0x1892) fail('S, ENTER saved nothing');
  const luxor = [rt.M[0x6C00], rt.M[0x6C01]];
  press('Q', 200);
  press('D', 100); press('G', 300);
  if (rt.M[0x6C00] !== luxor[0] || rt.M[0x6C01] !== luxor[1]) fail('D, G did not load the saved game: Luxor at ' + rt.M[0x6C00] + ',' + rt.M[0x6C01]);
  else if (saved) console.log('S saved the game to the page\'s cassette, ' + saved.bytes.length + ' bytes, and D, G loaded it back');
  if (rt.missing.size) fail('stretches with no cost: ' + [...rt.missing].join(' '));
  if (Math.abs(rt.t / FRAME - (rt.shown + 1)) > 2 && rt.t / FRAME < rt.shown) fail('the clock behind the frame shown');
}

console.log(fails ? 'FAIL: ' + fails : 'ok');
process.exitCode = fails ? 1 : 0;
