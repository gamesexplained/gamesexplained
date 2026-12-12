'use strict';
// The Play page's machine (page/runtime.js) on its own, in node, from the loader's hand-over:
// - its data: the page carries the game's memory with the program blanked (scripts/pack-data.js).
//   The runtime runs on that and on the whole memory side by side, with the same keys, and every
//   byte the game keeps is compared each frame: a byte of code the port reads that pack-data.js
//   blanked shows as a difference;
// - its costs: every stretch it meets is one the fit measured (cost.json), in every scenario of the
//   lockstep, so that none runs at no cost;
// - its pace: the passes of the main loop in the same frames as on the Spectrum (the kit's machine
//   with the ROM, test/lib.js), from the hand-over, with the same keys at the same frames. The two
//   go apart once a random number differs, so what is held is the frame each pass starts in while
//   they agree, and the passes over the whole session.
//   node t-page.js [scenario,...] [frames]
const path = require('path');
const lib = require('./lib.js');
const { loadPort } = require('./port.js');
const { SCENARIOS, CONTROLS, give, traveller, player, script } = require('./lockstep.js');
const { pack } = require('../scripts/pack-data.js');
require('../page/runtime.js');
const COST = require('../cost.json');

// a scenario's keys, frame by frame, given to a machine or to the page's input (keys, joy)
function keysFor(name, seed) {
  const sc = SCENARIOS[name], steps = script(sc.steps), last = sc.steps[sc.steps.length - 1][0];
  const rnd = lib.makeRnd(seed);
  const play = sc.travel ? traveller(rnd, CONTROLS[sc.controls || 'keys']) : player(rnd, CONTROLS[sc.controls || 'keys'], sc.every);
  return (f, m) => {
    if (f <= last) { steps(f, m); return; }
    const h = (sc.hold || []).find(([a, b]) => f - last >= a && f - last <= b);
    if (h) { m.releaseAll(); m.joy = 0; for (const k of h[2]) m.press(k); return; }
    play(f, m);
  };
}
// the page's input as a machine's keyboard
function pad(rt) {
  return {
    releaseAll() { rt.input.keys = new Set(); },
    press(k) { rt.input.keys.add(k); },
    set joy(v) { rt.input.joy = v; }, get joy() { return rt.input.joy; },
  };
}

function page(data, o = {}) {
  loadPort();
  const passes = [];
  const rt = globalThis.SWPage.create({ data, cost: COST, readR: o.readR, onCheckpoint: (a, t) => { if (a === lib.PASS_AT) passes.push(t / 69888); } });
  return { rt, passes };
}

// the blanked memory against the whole, frame by frame
function blanked(name, frames, seed = 1) {
  const a = pack(), b = pack({ whole: true });
  const A = page(a.state), B = page(b.state);
  const ka = keysFor(name, seed), kb = keysFor(name, seed), pa = pad(A.rt), pb = pad(B.rt);
  for (let f = 1; f <= frames; f++) {
    ka(f, pa); kb(f, pb);
    A.rt.runFrame(); B.rt.runFrame();
    for (let x = 0x4000; x < 0x10000; x++) {
      if (a.blank[x]) continue;
      if (A.rt.M[x] !== B.rt.M[x]) return { ok: false, why: name + ': frame ' + f + ': $' + x.toString(16).toUpperCase() + ' is $' + A.rt.M[x].toString(16) + ' on the blanked memory, $' + B.rt.M[x].toString(16) + ' on the whole' };
    }
  }
  return { ok: true, why: name + ': ' + frames + ' frames the same on the blanked memory and the whole' };
}

// The pace from moments of play: the Spectrum runs a session of a scenario and keeps itself at
// every `every`th pass; from each, the Spectrum and the page run `span` passes with the same keys
// (the traveller's, from the moment on), and the frames each took are added up. The page starts
// from the moment as the tests save it (rt.restore), its program the main loop ($99AA).
function moments(name, opts = {}) {
  const { every = 60, span = 30, count = 40, seed = 1 } = opts;
  const m = lib.boot(), km = keysFor(name, seed), saved = [];
  let k = 0;
  m.hooks[lib.PASS_AT] = q => { k++; if (k % 100 === 0) q.ram[0x96BD] = 5; if (k % every === 0 && q.ram[0x9697] === 0) saved.push(q.save()); return false; };
  for (let f = 1; saved.length < count && f < 200000; f++) { km(f, m); m.runFrames(1); }
  let gm = 0, pg = 0, n = 0;
  const each = [], early = [];
  for (const s of saved) {
    const rnd = () => lib.makeRnd(seed + n);
    // the Spectrum: span passes from the moment
    const a = lib.restore(s), t0 = a.cpu.tstates;
    const wa = traveller(rnd(), CONTROLS.keys);
    let done = -1;
    const mt = [];
    a.hooks[lib.PASS_AT] = q => { done++; mt.push((q.cpu.tstates - t0) / 69888); return done >= span; };
    // the refresh register as the game reads it: the page reads the same, in turn
    const rs = [];
    for (const r of [0x99D0, 0x9E24, 0xA2EB]) a.hooks[r] = q => { rs.push((q.cpu.r & 0x80) | ((q.cpu.r + 2) & 0x7F)); return false; };
    for (let f = 1; done < span && f < 20000; f++) { wa(f, a); a.runFrames(1); }
    // the page: the same
    let ri = 0;
    const P = page(pack().state, { readR: () => (ri < rs.length ? rs[ri++] : 0) }), wp = traveller(rnd(), CONTROLS.keys), pp = pad(P.rt);
    P.rt.restore({ ram: s.ram, from: 0, border: s.border, ear: s.ear, cpu: s.cpu }, q => q.main_loop({}));
    P.passes.length = 0;
    for (let f = 1; P.passes.length < span + 1 && f < 20000; f++) { wp(f, pp); P.rt.runFrame(); }
    const tg = (a.cpu.tstates - t0) / 69888, tp = (P.passes[span] - s.cpu.tstates / 69888);
    // while the two still play the same (the keys can fall a frame apart, and then they do not):
    // the start of the tenth pass
    early.push((P.passes[10] - s.cpu.tstates / 69888) - mt[10]);
    gm += tg; pg += tp; n++;
    each.push(tp / tg - 1);
  }
  each.sort((x, y) => x - y); early.sort((x, y) => x - y);
  return { early: { median: early[early.length >> 1], worst: Math.max(-early[0], early[early.length - 1]) }, moments: n, machine: gm, page: pg, median: each[each.length >> 1], p10: each[Math.floor(each.length * 0.1)], p90: each[Math.floor(each.length * 0.9)] };
}

// the passes on the Spectrum and on the page, from the hand-over with the same keys
function pace(name, frames, seed = 1) {
  const m = lib.boot();
  const mp = [];
  m.hooks[lib.PASS_AT] = q => { mp.push(q.cpu.tstates / q.FRAME); return false; };
  const km = keysFor(name, seed);
  for (let f = 1; f <= frames; f++) { km(f, m); m.runFrames(1); }
  const P = page(pack().state), kp = keysFor(name, seed), pp = pad(P.rt);
  for (let f = 1; f <= frames; f++) { kp(f, pp); P.rt.runFrame(); }
  const n = Math.min(mp.length, P.passes.length);
  // the first pass at which the two start more than two frames apart
  let apart = n;
  for (let i = 0; i < n; i++) if (Math.abs(mp[i] - P.passes[i]) > 2) { apart = i; break; }
  return { name, machine: mp.length, page: P.passes.length, first: [mp[0], P.passes[0]], apart, at: apart < n ? [mp[apart], P.passes[apart]] : null, missing: [...P.rt.missing] };
}

if (require.main === module) {
  const names = process.argv[2] ? process.argv[2].split(',') : ['boot', 'idle', 'two', 'pause', 'fame', 'amulet', 'explore'];
  const frames = +(process.argv[3] || 3000);
  let bad = 0;
  const r = blanked('boot', Math.min(frames, 2500));
  console.log(r.why); if (!r.ok) bad++;
  for (const name of names) {
    const p = pace(name, frames);
    const ratio = p.page / p.machine;
    const f = v => v.toFixed(1);
    console.log(name + ': ' + p.machine + ' passes on the Spectrum, ' + p.page + ' on the page (' + ((ratio - 1) * 100).toFixed(1) + '%) in ' + frames + ' frames; the first in frame ' + f(p.first[0]) + ' and ' + f(p.first[1]) +
      '; in step to pass ' + p.apart + (p.at ? ' (' + f(p.at[0]) + ' and ' + f(p.at[1]) + ')' : '') + (p.missing.length ? '; stretches with no cost: ' + p.missing.join(', ') : ''));
    if (p.missing.length || Math.abs(ratio - 1) > 0.05) bad++;
  }
  process.exitCode = bad ? 1 : 0;
}
module.exports = { page, pad, keysFor, blanked, pace, moments };
