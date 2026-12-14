'use strict';
// Each kind of slot's handler checked alone against the game's own (kit/skills/core/70-minisite/
// play.md, "Test each routine alone first"), for the turns play seldom reaches: a wolf rearing over
// Sabre Man, a fire burning out, an extra life, Sabre Man knocked down or sick. The moments are taken
// from play (the lockstep's traveller, its lives kept up) where the main loop dispatches a slot
// ($99DA); each case then sets one slot as the game could have it, a kind of its family and its bytes
// drawn at random, with Sabre Man moved and the controls held at random too. The game's handler runs
// on the kit's Z80 from $99DA to the main loop's $99F0 (or to $998F, the menu, after a game over),
// its interrupts taken as no-ops so that FRAMES stands still; the port's on a copy of the same memory
// (jp_hl_trampoline, as main_loop calls it). All of memory but the stack, the writes to the ULA in
// order and the refresh register's reads are compared.
//   node slots.js [family|all] [cases] [seed]
const path = require('path');
const lib = require('./lib.js');
const { loadPort } = require('./port.js');
const { SCENARIOS, CONTROLS, give, traveller, script } = require('./lockstep.js');

const READS_R = [0x99D0, 0x9E24, 0xA2EB];
const rLoaded = r => (r & 0x80) | ((r + 2) & 0x7F);
const range = (a, n) => Array.from({ length: n }, (_, i) => a + i);
// the families: the slots each lives in and its kinds (the dispatch table at $9B3E)
const FAMILIES = {
  sabreman: { slots: [0x9702], kinds: [...range(0x10, 0x20), 0x40, 0x41, 0x42, 0x43, 0x44, 0x45, 0x46, 0x47] },
  rhino: { slots: [0x970E, 0x971A, 0x9726, 0x9732], kinds: range(0x30, 4) },
  native: { slots: [0x973E, 0x974A, 0x9756], kinds: range(0x38, 8) },
  fire: { slots: [0x9762], kinds: range(0x34, 4) },
  wolf: { slots: [0x976E], kinds: [...range(0x50, 8), 0x58, 0x5C, 0x59, 0x5D] },
  nasty: { slots: range(0, 6).map(i => 0x9792 + 12 * i), kinds: [...range(1, 6), ...range(8, 6), ...range(0x60, 8), ...range(0x68, 4), ...range(0x6C, 16)] },
  orchid: { slots: [0x97DA], kinds: range(0x48, 8) },
  object: { slots: [0x97E6, 0x97F2], kinds: range(0x80, 16) },
  amulet: { slots: [0x97FE, 0x980A, 0x9816, 0x9822], kinds: range(0x90, 4) },
  guardian: { slots: [0x9786], kinds: [0x94, 0x95] },
};

// the moments: play from the hand-over through the menu, the traveller walking, a state kept at
// every tenth dispatch from frame 300 on
function moments(n, seed) {
  const m = lib.boot(), steps = script(SCENARIOS.explore.steps), last = SCENARIOS.explore.steps.slice(-1)[0][0];
  const walk = traveller(lib.makeRnd(seed), CONTROLS.keys);
  const out = [];
  let k = 0, f = 0;
  m.hooks[0x99DA] = q => { if (q.frames > 300 && ++k % 10 === 0) out.push(q.save()); return out.length >= n; };
  while (out.length < n && m.frames < 200000) {
    m.runFrames(1); f++;
    if (f <= last) steps(f, m); else walk(f, m);
    if (m.passes % 100 === 0) m.ram[0x96BD] = 5;
  }
  return out;
}

function runCase(state, fam, rnd) {
  const pick = a => a[Math.floor(rnd() * a.length)];
  const s = JSON.parse(JSON.stringify(state));
  const m = lib.restore(s), M = m.ram;
  const ix = pick(fam.slots);
  // Sabre Man somewhere in his room, the controls held
  M[0x9705] = 0x10 + Math.floor(rnd() * 0xD0); M[0x9706] = 0x38 + Math.floor(rnd() * 0x78);
  if (ix !== 0x9702 && rnd() < 0.5) M[0x9702] = pick(FAMILIES.sabreman.kinds);
  if (rnd() < 0.3) M[0x9707] = pick([0x47, 0x42, 0x45, 0x43, 0x46]);
  if (rnd() < 0.3) M[0x96B0] = Math.floor(rnd() * 4);
  // the slot: its kind, in Sabre Man's room most often, its place, counters and speeds
  M[ix] = pick(fam.kinds);
  if (ix !== 0x9702) M[ix + 1] = rnd() < 0.7 ? M[0x9703] : (M[0x9703] + pick([1, -1, 16, -16, 17])) & 255;
  M[ix + 2] = rnd() < 0.3 ? pick([0, 1, 2]) : Math.floor(rnd() * 32);
  M[ix + 3] = 0x10 + Math.floor(rnd() * 0xD0);
  M[ix + 4] = 0x38 + Math.floor(rnd() * 0x78);
  if (rnd() < 0.5) M[ix + 5] = 0x40 + Math.floor(rnd() * 8);
  M[ix + 6] = pick([0, 0x10, 0x20, 0x40, 0x60, 0x80, 0xC0, 0xE0, 0xA0, Math.floor(rnd() * 256)]);
  M[ix + 7] = pick([0, 0x10, 0x20, 0x40, 0x80, 0xC0, 0xE0, Math.floor(rnd() * 256)]);
  if (rnd() < 0.3) M[ix + 8] = pick([0, 1, 2]);
  if (rnd() < 0.3) M[ix + 11] = Math.floor(rnd() * 256);
  const c = pick([0, 1, 2, 4, 8, 5, 6, 9, 10, 16, 17, 18, 20, 24]);
  m.releaseAll(); m.joy = 0;
  give(m, c, [CONTROLS.keys, CONTROLS.kempston, CONTROLS.cursor, CONTROLS.if2][(M[0x9692] >> 1) & 3]);
  const before = M.slice();
  const chips = lib.restore(m.save());      // the port's keyboard, joystick and ULA, as the game's
  // the game: from the dispatch to the handler's return, the interrupt a no-op
  const cpu = m.cpu;
  cpu.pc = 0x99DA; cpu.sp = 0x6000; cpu.ix = ix; cpu.d = 0x98; cpu.e = 0x2E; cpu.iff1 = cpu.iff2 = 0;
  const outs = [], rs = [];
  const po = m.portOut.bind(m);
  m.portOut = (p, v) => { if (!(p & 1)) outs.push(v & 0x18 | 0); return po(p, v); };
  m.hooks[0x0038] = q => { q.ret(); q.cpu.iff1 = q.cpu.iff2 = 1; };
  for (const a of READS_R) m.hooks[a] = q => { rs.push(rLoaded(q.cpu.r)); };
  let end = null;
  m.hooks[0x99F0] = () => { end = 'return'; return true; };
  m.hooks[0x998F] = () => { end = 'menu'; return true; };
  m.hooks[0x99AA] = () => { end = 'main loop'; return true; };
  const t0 = cpu.tstates;
  while (!end && cpu.tstates - t0 < 400e6) m.runTStates(69888);
  // the port, on the memory as the case began
  const SW = loadPort();
  const PM = before.slice();
  const pouts = [];
  let ri = 0;
  const P = SW.makePort(PM, {
    in: p => chips.portIn(p),
    out: (p, v) => { if (!(p & 1)) pouts.push(v & 0x18 | 0); chips.portOut(p, v); },
    irqByte: a => PM[a], readR: () => (ri < rs.length ? rs[ri++] : 0),
  });
  let pend = 'return';
  const h = P.w(0x9B3E + 2 * PM[ix]);
  try {
    const g = P.jp_hl_trampoline({ ix, a: h & 255, b: 0x9B, c: 0x3E, d: 0x98, e: 0x2E, h: h >> 8, l: h & 255, hl: h });
    for (let y = g.next(); !y.done; y = g.next()) { /* the waits pass */ }
  } catch (e) { if (e === P.MENU) pend = 'menu'; else throw e; }
  // compared: all but the stack, the ULA's writes (EAR and MIC), the reads of R
  const diffs = [];
  for (let a = 0x4000; a < 0x10000; a++) {
    if (a >= 0x5E00 && a < 0x6000) continue;
    if (M[a] !== PM[a]) diffs.push(a);
  }
  const why = [];
  if (end !== pend) why.push('the game ended at ' + end + ', the port at ' + pend);
  if (diffs.length) why.push(diffs.length + ' bytes differ: ' + diffs.slice(0, 8).map(a => '$' + a.toString(16).toUpperCase() + ' game $' + M[a].toString(16) + ' port $' + PM[a].toString(16)).join(', '));
  if (outs.join() !== pouts.join()) why.push('the ULA writes differ: game ' + outs.length + ', port ' + pouts.length);
  if (ri !== rs.length) why.push('R read ' + rs.length + ' times by the game, ' + ri + ' by the port');
  return { ix, kind: before[ix], name: P.CODE[h], ok: !why.length, why, end };
}

if (require.main === module) {
  const which = process.argv[2] && process.argv[2] !== 'all' ? process.argv[2].split(',') : Object.keys(FAMILIES);
  const cases = +(process.argv[3] || 200), seed = +(process.argv[4] || 1);
  const rnd = lib.makeRnd(seed);
  const states = moments(40, seed);
  let bad = 0;
  const names = {};
  for (const f of which) {
    let ok = 0, n = 0;
    for (let i = 0; i < cases; i++) {
      const r = runCase(states[i % states.length], FAMILIES[f], rnd);
      n++; names[r.name] = (names[r.name] || 0) + 1;
      if (r.ok) ok++; else if (bad++ < 12) console.log(f + ' case ' + i + ' (' + r.name + ', kind $' + r.kind.toString(16) + ' at $' + r.ix.toString(16) + '): ' + r.why.join('; '));
    }
    console.log(f + ': ' + ok + ' of ' + n + ' the same');
  }
  console.log('handlers run: ' + Object.entries(names).map(([k, v]) => k + ' ' + v).join(', '));
  process.exitCode = bad ? 1 : 0;
}
module.exports = { FAMILIES, moments, runCase };
