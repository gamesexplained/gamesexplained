#!/usr/bin/env node
// The music and sound players (sw-music, how-it-works.html) against the game's own driver:
// - every button: each frame's writes to the SID and their cycles, from the page's createDriver
//   (made from its source text alone, as the player's worklet makes it) and from the game's code on
//   the whole listing in the kit's 6502, the requests made through tune_start ($5400) and the
//   driver called at music_play ($E000), with the same readings of voice 3 given to both; no voice
//   gated on at volume 0;
// - each tune's loop (SW_LOOPS): the driver's state the same again after the period, and at no
//   frame between;
// - what the copy says: no code or script asks for tunes 2, 3 or 5; the road's tune takes three
//   voices at priority 4, the fight's one; the draw is the only effect above 3; tune 5 has no notes;
//   on the road the throwing star gets no voice, with the sword drawn it does;
// - the scene's requests in the order and at the gaps the game makes them, from the game played on
//   the kit's model of the C64 (port/test/lib.js): the draw, then the fight tune 6 frames later; the
//   sword put away, then the road's tune 12 frames later.
//   node games/c64/samurai-warrior/test_music.js
'use strict';
const path = require('path'), vm = require('vm');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const g = game(__dirname);
const C64Cpu = require(path.resolve(__dirname, '../../../kit/cpu/cpu6502.js'));
const { CPU } = C64Cpu;
const { createDriver } = g.run('how-it-works.html', 'sw-music', 'createDriver');
const D = g.run('how-it-works.html', 'sw-data', 'SW_TUNES', 'SW_SOUNDS', 'SW_LOOPS');
const make = vm.runInNewContext('(' + createDriver + ')', {});
const L = g.listing(), M = L.ram;
let bad = 0, frames = 0;
const fail = (...w) => { if (bad++ < 20) console.log('FAIL', ...w); };
let seed = 7;
const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) & 255; };
const mem = [[0x5400, M.slice(0x5400, 0x5410)], [0xE000, M.slice(0xE000, 0xF000)]];

// the game's driver on the whole listing
function original(asks) {
  const m = M.slice(), w = [], t = [];
  let osc3 = 0, env3 = 0, t0 = 0, f = 0;
  const todo = asks.slice();
  const cpu = new CPU(m, { port: { dir: 0x2F, data: 0x35 }, io: {
    read(a) { if (a === 0xD41B) return osc3; if (a === 0xD41C) return env3; throw new Error('the driver read $' + a.toString(16)); },
    write(a, v, c) { if (a >= 0xD400 && a <= 0xD418) { w.push(a - 0xD400, v); t.push(c.cycles - t0); } else throw new Error('the driver wrote $' + a.toString(16)); },
  } });
  for (let x = 0; x < 3; x++) { m[0xE004 + x] = 0; m[0xE007 + x] = 0; m[0xE526 + x] = 0; }
  m[0x540F] = 0;
  const regs = { a: 0, x: 0, y: 0, d: 0 };
  return {
    m,
    read(e, o) { env3 = e; osc3 = o; },
    frame() {
      w.length = 0; t.length = 0; t0 = cpu.cycles;
      while (todo.length && todo[0][0] <= f) cpu.call(0x5400, Object.assign({}, regs, { a: todo.shift()[1] }));
      cpu.call(0xE000, regs, { maxSteps: 200000 });
      f++;
      return { w: w.slice(), t: t.slice() };
    },
  };
}
const tracks = m => [0, 1, 2].map(x => m[0xE004 + x]);

function compare(list, label) {
  list.forEach((b, n) => {
    const drv = make({ mem, tunes: list }, C64Cpu), o = original(b.asks);
    drv.init(n);
    let vol = 0, gateOnSilent = 0, after = 0;
    for (let f = 0; f < 3000; f++) {
      const e = rnd(), r = rnd();
      drv.readback(e, r, 0); o.read(e, r);
      drv.play();
      const want = o.frame();
      frames++;
      if (want.w.join() !== drv.writes.join() || want.t.join() !== drv.times.join()) { fail(`${label} ${b.name}, frame ${f}: the game writes ${want.w.join()}, the page ${drv.writes.join()}`); return; }
      for (let k = 0; k < want.w.length; k += 2) {
        if (want.w[k] === 24) vol = want.w[k + 1] & 15;
        if ([4, 11, 18].includes(want.w[k]) && (want.w[k + 1] & 1) && !vol) gateOnSilent++;
      }
      if (!drv.playing() && ++after > 20) break;
    }
    if (gateOnSilent) fail(`${label} ${b.name}: ${gateOnSilent} gates turned on at volume 0`);
  });
}
compare(D.SW_TUNES, 'tune');
compare(D.SW_SOUNDS, 'sound');

// the loops
D.SW_TUNES.forEach((b, n) => {
  const lp = D.SW_LOOPS[n], drv = make({ mem, tunes: D.SW_TUNES }, C64Cpu), o = original(b.asks);
  drv.init(n);
  const state = () => Buffer.from(o.m.subarray(0xE000, 0xF000)).toString('base64') + o.m[0xFF];
  const seen = new Map();
  for (let f = 1; f <= lp.from + lp.period; f++) {
    o.frame();
    const s = state();
    if (f === lp.from + lp.period) { if (seen.get(s) !== lp.from) fail(`${b.name}: the state at frame ${f} is ${seen.has(s) ? 'that of frame ' + seen.get(s) : 'new'}, not that of frame ${lp.from}`); }
    else if (seen.has(s)) { fail(`${b.name}: frame ${f} repeats frame ${seen.get(s)}, before the loop the page gives`); break; }
    else seen.set(s, f);
  }
});

// who asks for what: the code's own requests, the scripts' sound commands, and the stores to $FF
const asked = new Set();
for (const [at, a] of [[0x3847, 0x3849], [0x38B6, 0x38B8]]) { if (M[at] !== 0xA9 || M[a] !== 0x20 || (M[a + 1] | M[a + 2] << 8) !== 0x5400) fail(`no lda # and jsr tune_start at ${at.toString(16)}`); asked.add(M[at + 1]); }
const { walk } = require('./port/test/scripts-figures.js');
const W = walk(M);
for (const a of W.byOp.get(0x7D)) asked.add(M[W.records.get(a).args]);
for (const n of [2, 3, 5]) if (asked.has(n)) fail(`tune ${n} is asked for`);
const callers = L.listing.records.filter(r => r.t === 'code' && r.oa === 0x5400 && (r.m === 'jsr' || r.m === 'jmp')).map(r => r.a);
if (callers.join() !== [0x3849, 0x38B8, 0x50F9].join()) fail('tune_start is called from ' + callers.map(a => a.toString(16)).join(', '));
const stores = L.listing.records.filter(r => r.t === 'code' && r.oa === 0xFF && /^st[axy]$/.test(r.m)).map(r => r.a);
if (stores.join() !== [0x540C, 0xE201].join()) fail('$FF is written at ' + stores.map(a => a.toString(16)).join(', '));
// the tracks and their priorities
const first = n => M[0xE163 + 2 * n] - 0x94, count = n => M[0xE184 + n], prio = (n, k) => M[0xE194 + first(n) + k];
const prios = n => [...Array(count(n)).keys()].map(k => prio(n, k));
if (prios(1).join() !== '4,4,4' || prios(6).join() !== '4') fail(`the road's tune has priorities ${prios(1)}, the fight's ${prios(6)}`);
for (let n = 7; n <= 16; n++) if ((n === 11) !== prios(n).every(p => p > 3)) fail(`sound ${n} has priorities ${prios(n)}`);
if (prios(5).join() !== '5,5,5') fail(`tune 5 has priorities ${prios(5)}`);
{
  const o = original([[0, 5]]);
  let notes = 0;
  for (let f = 0; f < 100; f++) { const r = o.frame(); for (let k = 0; k < r.w.length; k += 2) if ([4, 11, 18].includes(r.w[k]) && (r.w[k + 1] & 1)) notes++; }
  if (notes || tracks(o.m).some(t => t)) fail('tune 5 plays a note or keeps a voice');
  const p = original([[0, 1], [100, 5]]);
  for (let f = 0; f < 200; f++) p.frame();
  if (tracks(p.m).some(t => t)) fail('tune 5 leaves the road\'s tune playing');
}
const star = first(14);
for (const [name, heard] of [['On the road: a throwing star', false], ['Sword drawn: a throwing star', true]]) {
  const b = D.SW_SOUNDS.find(s => s.name === name), o = original(b.asks);
  let got = false;
  for (let f = 0; f < 400; f++) { o.frame(); if (tracks(o.m).includes(star)) got = true; }
  if (got !== heard) fail(`${name}: the star's track ${got ? 'takes' : 'never takes'} a voice`);
}

// the game played: the requests when Usagi draws his sword and puts it away
const lib = require('./port/test/lib.js');
{
  const m = lib.boot(), log = [];
  let f = 0;
  m.hooks[0x5400] = () => { log.push([f, m.cpu.a]); return false; };
  const run = n => { for (let i = 0; i < n; i++) { m.runFrames(1); f++; } };
  const J = x => 0x1F & ~x;
  run(60); m.joy = J(16); run(4); m.joy = 0x1F; run(150);
  log.length = 0;
  m.joy = J(16 | 1); run(6); m.joy = 0x1F; run(60);
  m.joy = J(16 | 4 | 2); run(8); m.joy = 0x1F; run(80);
  const seq = log.map(([, n]) => n).join(), gaps = log.slice(1).map(([t], i) => t - log[i][0]);
  const scene = D.SW_SOUNDS.find(s => s.name.startsWith('Draw')).asks;
  const sGap = (a, b) => scene.find(x => x[1] === b && x[0] > scene.find(y => y[1] === a)[0])[0] - scene.find(y => y[1] === a)[0];
  if (seq !== '11,6,12,1') fail(`drawing and putting away the sword asks for ${seq}`);
  else if (gaps[0] !== sGap(11, 6) || gaps[2] !== sGap(12, 1)) fail(`the game asks 6 ${gaps[0]} frames after the draw and 1 ${gaps[2]} after putting away; the scene ${sGap(11, 6)} and ${sGap(12, 1)}`);
}

if (bad) { console.log(`test_music: ${bad} failed`); process.exit(1); }
console.log(`ok - the music and sound players: ${D.SW_TUNES.length + D.SW_SOUNDS.length} buttons, ${frames} frames of SID writes and their cycles the game's; ${D.SW_LOOPS.length} loops; tunes 2, 3 and 5 never asked for; the priorities and the scenes as the game plays them`);
