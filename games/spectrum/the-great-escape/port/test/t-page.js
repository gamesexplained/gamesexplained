'use strict';
// The Play page's machine (port/page/runtime.js) against the game, in node:
// - its memory: the page from the hand-over on the memory it carries (scripts/pack-data.js, the
//   code blanked) and on the whole memory, through the menu into play with the same keys: every
//   byte but the blanked ones the same at the end, or the port read code the page does not carry;
// - its pace: from the hand-over and from moments of play, the game on the kit's Spectrum and the
//   page each run frame by frame with the same keys in the same frames, and the time each pass of
//   the main loop begins at compared (the page's pass counted once its clock has paid the stretch
//   that leads there, not when the port yields it);
// - its costs: every forced event of force.js played on the page from the same moment with the
//   same keys, and every stretch it meets measured by the fit (cost.json).
//   node port/test/t-page.js [pace | memory | stretches]
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../../../../..');
const { Machine, loadSna } = require(path.join(ROOT, 'kit/spectrum/machine.js'));
require('./dev.js');                                   // the port's parts, on globalThis.TGE
globalThis.window = globalThis;
require('../page/runtime.js');
const { pack } = require('../scripts/pack-data.js');
const session = require('./session.js');
const { SCRIPT } = require('./start.js');
const { SCENARIOS } = require('./force.js');
const { TGPage } = globalThis;
const COST = JSON.parse(fs.readFileSync(path.join(__dirname, '../cost.json'), 'utf8'));
const WORK = path.join(__dirname, '../../work');
const PASS = 0x9D7B, FRAME = TGPage.FRAME;
const only = process.argv[2] || '';
let fails = 0;
const fail = (...w) => { fails++; console.log('FAIL', ...w); };

// keys by frame: [frame, keys] held from that frame, [frame] let go
const menuKeys = SCRIPT.flatMap(([at, k]) => [[at, [k]], [at + 8]]);
const keysAt = (script, f) => { let k = null; for (const [at, ks] of script) if (at === f) k = ks || []; return k; };

// the page on a machine's state (or the data it carries), its passes timed
function page(data, entry, at) {
  const rt = TGPage.create({ data: pack().state, cost: COST });
  const times = [];
  let due = false;
  const timed = gen => (function* () {
    for (;;) {
      const r = gen.next();
      if (due) { times.push(rt.t); due = false; }
      if (r.done) return r.value;
      if (r.value && r.value.cp === PASS) due = true;
      yield r.value;
    }
  })();
  rt.restore(data, P => timed(entry(P)), at);
  return { rt, times };
}
// the game, a frame at a time, its passes timed
function game(m) {
  const times = [];
  m.onPass = mm => times.push(mm.cpu.tstates);
  const frame = () => { const end = (Math.floor(m.cpu.tstates / FRAME) + 1) * FRAME; m.runTStates(end - m.cpu.tstates); };
  return { m, times, frame };
}
function compare(name, a, b) {
  const n = Math.min(a.length, b.length);
  if (n < 20) { fail(name + ': ' + n + ' passes'); return; }
  const span = (t, k) => t[k] - t[0];
  let worst = 0;
  for (let k = 20; k < n; k++) worst = Math.max(worst, Math.abs(span(b, k) - span(a, k)) / span(a, k));
  const end = (span(b, n - 1) - span(a, n - 1)) / span(a, n - 1);
  const start = (b[0] - a[0]) / FRAME;
  const line = `${name}: ${n} passes, the page ${(end * 100).toFixed(1)}% from the game at the last, at most ${(worst * 100).toFixed(1)}% from the 20th on; the first pass ${start.toFixed(1)} frames apart`;
  if (Math.abs(end) > 0.03 || worst > 0.05) fail(line); else console.log(line);
}

// the pace from the hand-over: the menu, the keys chosen, the question, then play by itself
if (!only || only === 'pace') {
  const { ram, regs } = loadSna(path.join(WORK, 'entry.sna'));
  const g = game(new Machine({ ram, regs, passAt: PASS }));
  const s = g.m.save();
  const p = page(s, P => P.start(), 0xF068);
  const F = 2400;
  for (let f = 0; f < F; f++) {
    const k = keysAt(menuKeys, f);
    if (k) { g.m.releaseAll(); for (const x of k) g.m.press(x); p.rt.input.keys = new Set(k); }
    g.frame(); p.rt.runFrame();
  }
  compare('from the hand-over', g.times, p.times);
  // moments of play, outdoors and in, by day and by night, with nobody at the keys
  for (const st of ['day-00501', 'day-02501', 'day-04001', 'day-05501', 'day-09001', 'rnd-01001', 'rnd-04501']) {
    const m = Machine.restore(JSON.parse(fs.readFileSync(path.join(WORK, 'states', st + '.json'), 'utf8')));
    const s0 = m.save(), gg = game(m), pp = page(s0, P => P.main_loop(true));
    for (let f = 0; f < 1500; f++) { gg.frame(); pp.rt.runFrame(); }
    // the machine was saved where a pass begins and counts the next; the page counts that one too
    compare(st, gg.times, pp.times.slice(1));
  }
}

// the memory: the page on what it carries against the page on the whole listing
if (!only || only === 'memory') {
  const whole = pack({ whole: true }), cut = pack();
  const a = TGPage.create({ data: whole.state, cost: COST }), b = TGPage.create({ data: cut.state, cost: COST });
  // the menu and the keys defined (O, P, Q, A and M), then those keys about the camp
  const walk = [['O'], ['Q'], ['P'], ['A'], ['Q', 'M'], [], ['O', 'A'], ['P', 'Q']];
  for (let f = 0; f < 4000; f++) {
    const k = f < 900 ? keysAt(menuKeys, f) : walk[Math.floor(f / 70) % walk.length];
    for (const rt of [a, b]) {
      if (k) rt.input.keys = new Set(k);
      rt.runFrame();
    }
  }
  let bad = 0, first = -1;
  for (let x = 0x4000; x < 0x10000; x++) if (!cut.blank[x] && a.M[x] !== b.M[x]) { bad++; if (first < 0) first = x; }
  if (bad) fail(`memory: ${bad} bytes differ between the page on the whole listing and on what it carries, the first at $${first.toString(16)}`);
  else console.log('memory: the same after 4000 frames on the whole listing and on what the page carries (' + cut.kept[0] + ' bytes of code blanked)');
}

// the stretches: every forced event, on the page
if (!only || only === 'stretches') {
  const met = new Set();
  for (const sc of SCENARIOS) {
    const m = session.ready(sc), s = m.save();
    const p = page(s, P => P.main_loop(true));
    const frames = Math.max(...(sc.script || [[0]]).map(([at]) => at)) + 400;
    for (let f = 0; f < frames; f++) {
      const k = keysAt(sc.script || [], f);
      if (k) p.rt.input.keys = new Set(k);
      p.rt.runFrame();
    }
    for (const k of p.rt.unmeasured) met.add(k + ' (' + sc.name + ')');
  }
  if (met.size) fail('stretches the fit never measured: ' + [...met].join(', '));
  else console.log('stretches: every one the forced events meet on the page is measured');
}
console.log(fails ? 'FAIL: ' + fails : 'ok');
process.exitCode = fails ? 1 : 0;
