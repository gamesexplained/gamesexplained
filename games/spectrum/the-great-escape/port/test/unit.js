'use strict';
// Each named routine of the port against the game's own, alone: the game is run from a saved state
// and each time it calls the routine (up to --n times, spread over the run) its memory and registers
// are kept; then the game's routine runs on one copy and the port's on another, and memory and the
// result are compared, the stack page ($FF00-$FFFF) left out.
//   node port/test/unit.js <state.json|.sna> <passes> name ... [--n 40] [--keys]
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../../../../..');
const { Machine, loadSna } = require(path.join(ROOT, 'kit/spectrum/machine.js'));
const SRC = path.join(__dirname, '../src');
for (const f of ['core.js', ...fs.readdirSync(SRC).filter(f => f !== 'core.js' && f.endsWith('.js')).sort()]) require(path.join(SRC, f));
const TGE = globalThis.TGE;
const SIGS = require('./sigs.js');
const { adapter, getReg, result } = require('./adapt.js');
const { standIn } = require('./standin.js');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf(k); if (i < 0) return d; const v = argv[i + 1]; argv.splice(i, 2); return v; };
const N = +opt('--n', 40);
const keys = argv.includes('--keys'); const [state, passes, ...names] = argv.filter(a => a !== '--keys');
function machine() {
  if (state.endsWith('.json')) return Machine.restore(JSON.parse(fs.readFileSync(state, 'utf8')));
  const { ram, regs } = loadSna(state); return new Machine({ ram, regs, passAt: 0x9D7B });
}
const caps = {};
const m = machine();
const hits = {};
for (const n of names) {
  const sig = SIGS[n]; if (!sig) throw new Error('no sig for ' + n);
  caps[n] = [];
  m.hooks = m.hooks || {};
  const prev = m.hooks[sig[0]];
  m.hooks[sig[0]] = mm => {
    hits[n] = (hits[n] || 0) + 1;
    if (caps[n].length < N * 4) caps[n].push({ ram: Uint8Array.from(mm.ram), regs: { ...regsOf(mm.cpu) }, keys: new Set(mm.keys) });
    if (prev) return prev(mm);
  };
}
function regsOf(c) { return { a: c.a, f: c.f, b: c.b, c: c.c, d: c.d, e: c.e, h: c.h, l: c.l, ix: c.ix, iy: c.iy, sp: c.sp }; }
// random keys now and then, so that input routines see some
let rnd = 12345; const rand = () => (rnd = (rnd * 1103515245 + 12345) & 0x7FFFFFFF) / 0x7FFFFFFF;
m.onPass = keys ? mm => { if (rand() < 0.1) { mm.releaseAll(); if (rand() < 0.7) for (const k of ['O', 'P', 'Q', 'A', 'SPACE']) if (rand() < 0.3) mm.press(k); } } : null;
m.runPasses(+passes);
let fail = 0;
for (const n of names) {
  const list = caps[n];
  const step = Math.max(1, Math.floor(list.length / N));
  let ok = 0, tried = 0;
  for (let i = 0; i < list.length && tried < N; i += step) {
    tried++;
    const cap = list[i];
    const io = { in: p => { const hi = (p >> 8) & 0xFF; let v = 0xFF; for (let row = 0; row < 8; row++) if (!(hi & (1 << row))) for (const k of cap.keys) if ((k >> 3) === row) v &= ~(1 << (k & 7)); return v; }, out: () => {}, sp: cap.regs.sp - 2, store: (a, v) => { pm[a] = v; }, irqByte: a => pm[a] };
    // the game's
    const gm2 = Uint8Array.from(cap.ram);
    const G2 = { M: gm2, io: { ...io, sp: cap.regs.sp } };
    let out, gRestart = false;
    try { out = standIn(G2, SIGS[n][0])(cap.regs); } catch (e) { if (e !== TGE.RESTART) throw e; gRestart = true; }
    // the port's
    const pm = Uint8Array.from(cap.ram);
    const P = TGE.create(pm, io);
    for (const [k, sig] of Object.entries(SIGS)) if (!P[k]) P[k] = adapter(P, k, sig);
    const args = SIGS[n][1].map(k => getReg(cap.regs, k));
    let pr, pRestart = false;
    try {
      pr = P[n](...args);
      if (SIGS[n][3] && pr && typeof pr.next === 'function') { let s; while (!(s = pr.next()).done); pr = s.value; }
    } catch (e) { if (e !== TGE.RESTART) throw e; pRestart = true; }
    const want = gRestart ? 'restart' : result(out, SIGS[n][2]);
    if (pRestart) pr = 'restart';
    const diffs = [];
    for (let a = 0x4000; a < 0xFF00; a++) if (gm2[a] !== pm[a]) diffs.push(a);
    const same = JSON.stringify(want) === JSON.stringify(pr);
    if (!diffs.length && same) ok++;
    else if (fail++ < 8) console.log(n, 'capture', i, 'regs', JSON.stringify(cap.regs), diffs.length ? 'memory differs at ' + diffs.slice(0, 12).map(a => '$' + a.toString(16) + ' game ' + gm2[a] + ' port ' + pm[a]).join(', ') : '', same ? '' : 'result game ' + JSON.stringify(want) + ' port ' + JSON.stringify(pr));
  }
  console.log(n.padEnd(24), ok + '/' + tried, 'identical', '(' + (hits[n] || 0) + ' calls seen)');
}
process.exitCode = fail ? 1 : 0;
