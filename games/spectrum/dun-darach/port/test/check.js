'use strict';
// A routine of the port checked alone against the game's own (kit/skills/core/70-minisite/play.md,
// "Test each routine alone first"), on the moments the game itself calls it: the machine plays from
// the hand-over with seeded players (lib.play), and each time the program counter reaches the
// routine the memory, the registers and the input are taken. Each case then runs the game's routine
// on the kit's Spectrum, with the interrupts off, until it returns, and the port's on P, each on its
// own copy; and compares memory ($4000-$FFFF, the stack below the routine's return left out), the
// writes to the ULA in order, and what the routine returns (outs(cpu) against the port's result).
//
//   const { check } = require('./check.js');
//   check({ name: 'move_sprite', call: (P, r) => P.move_sprite(r.ix), cases: 300 });
// Options: addr (the routine's address, by default its label's), call(P, regs) the port's side,
// outs(cpu, result) what to compare of the registers (an object of name: [game, port]), seeds,
// frames (how long each seed plays), per (the most cases taken from each seed), setup(c, rnd) to
// change a case first (c.M, c.regs), show (failures printed), ignore (address ranges), before(m, seed)
// to set up each seed's machine, player (lib.player's options), cases0 (the moments to start from,
// in place of the routine's own), reach (addresses or labels the game must run in some case).
const path = require('path');
const lib = require('./lib.js');
const { loadPort } = require('./port.js');
const L = JSON.parse(require('fs').readFileSync(path.join(lib.GAME, 'listing.json'), 'utf8'));
const LABELS = new Map(L.records.filter(r => r.l).map(r => [r.l, r.a]));
const RET = 0x5B00;
// Bytes never compared: the stack pointer draw_scenery_column keeps at $92D2 to leave its nested
// calls by (LD SP,($92D2)), which the port does not keep, as it keeps no stack
const SP_SAVE = [0x92D2, 0x92D3];     // a return address in the printer buffer, which the game never uses

const REGS = ['a', 'f', 'b', 'c', 'd', 'e', 'h', 'l', 'ix', 'iy', 'sp', 'i', 'r', 'a_', 'f_', 'b_', 'c_', 'd_', 'e_', 'h_', 'l_'];
const regsOf = cpu => { const r = {}; for (const k of REGS) r[k] = cpu[k]; r.bc = r.b << 8 | r.c; r.de = r.d << 8 | r.e; r.hl = r.h << 8 | r.l; return r; };

// The moments the game reaches addr: from each seed, every nth reaching, at most per of them.
// prefetch(addrs, o) takes them for many routines in the same runs.
const caseCache = new Map();
const keyOf = (addr, o) => addr + ':' + JSON.stringify([o.seeds, o.frames, o.per, o.player, o.every, o.tag]);
function prefetch(addrs, o = {}) {
  addrs = addrs.map(a => (typeof a === 'string' ? LABELS.get(a) : a)).filter(a => !caseCache.has(keyOf(a, o)));
  if (!addrs.length) return;
  const outs = new Map(addrs.map(a => [a, []]));
  for (const seed of o.seeds || [1, 2, 3, 4]) {
    const m = lib.boot();
    for (const addr of addrs) {
      let seen = 0, took = 0;
      const per = o.per || 60, every = o.every || 3, out = outs.get(addr);
      m.hooks[addr] = mm => {
        if (took >= per) return;
        if (seen++ % every) return;
        took++;
        out.push({ M: mm.ram.slice(), regs: regsOf(mm.cpu), keys: [...mm.keys], seed });
      };
    }
    if (o.before) o.before(m, seed);
    lib.play(m, o.frames || 2000, seed, null, o.player);
  }
  for (const [a, out] of outs) caseCache.set(keyOf(a, o), out);
}
function cases(addr, o = {}) {
  prefetch([addr], o);
  return caseCache.get(keyOf(addr, o));
}

// The ULA for one side: the input as it stood, and the writes in order
function caseIO(c, PM) {
  const log = [];
  return {
    log,
    in(port) {
      if (port & 1) return 0xFF;
      const high = port >> 8;
      let v = 0x1F;
      for (const k of c.keys) if (!(high & (1 << (k >> 3)))) v &= ~(1 << (k & 7));
      return 0xA0 | v;
    },
    out(port, v) { log.push((port & 0xFF).toString(16) + '=' + v.toString(16)); },
    irqByte: a => PM[a], readR: () => c.regs.r, store: (a, v) => { PM[a] = v; },
  };
}

// The game's side of a case: the routine run to its return
function runGame(c, addr, stops = [], reach = []) {
  const M = c.M.slice();
  const sp = (c.regs.sp - 2) & 0xFFFF;
  M[sp] = RET & 255; M[sp + 1] = RET >> 8;
  const regs = Object.assign({}, c.regs, { pc: addr, sp, iff1: 0, iff2: 0 });
  delete regs.bc; delete regs.de; delete regs.hl;
  for (const k of ['a', 'b', 'c', 'd', 'e', 'f', 'h', 'l']) { regs[k + '_'] = undefined; }
  regs.af_ = c.regs.a_ << 8 | c.regs.f_; regs.bc_ = c.regs.b_ << 8 | c.regs.c_; regs.de_ = c.regs.d_ << 8 | c.regs.e_; regs.hl_ = c.regs.h_ << 8 | c.regs.l_;
  const log = [];
  // the frame's interrupt, which the routine's own EI (the ROM's BEEPER ends with one) lets in,
  // returns at once: a routine is checked on the memory it was called with
  const skipIrq = mm => { mm.ret(); mm.cpu.iff1 = mm.cpu.iff2 = 1; return false; };
  const reached = new Set();
  const m = new lib.Machine({ ram: M, regs, rom: lib.rom(), hooks: Object.assign({ [RET]: () => true, 0x0038: skipIrq },
    ...reach.map(a => ({ [a]: () => { reached.add(a); return false; } })), ...stops.map(a => ({ [a]: () => true }))), contention: false });
  m.keys = new Set(c.keys);
  const out = m.portOut.bind(m);
  m.portOut = (port, v) => { log.push((port & 0xFF).toString(16) + '=' + v.toString(16)); out(port, v); };
  m.cpu.iff1 = m.cpu.iff2 = 0;
  const done = m.runTStates(200000000) === false;
  if (!done) throw new Error('the game\'s routine at ' + lib.hex(addr) + ' did not return');
  return { M, cpu: m.cpu, log, tstates: m.cpu.tstates, reached };
}

function check(o) {
  const addr = o.addr !== undefined ? o.addr : LABELS.get(o.name);
  if (addr === undefined) throw new Error('no label ' + o.name);
  const name = o.name || lib.hex(addr);
  let list = (o.cases0 || cases(addr, o)).slice(0, o.cases || 400);
  const rnd = lib.makeRnd(o.seed || 7);
  let fails = 0, shown = 0, n = 0;
  const reach = (o.reach || []).map(a => (typeof a === 'string' ? LABELS.get(a) : a));
  const hits = new Map(reach.map(a => [a, 0]));
  for (const c0 of list) {
    const c = { M: c0.M.slice(), regs: Object.assign({}, c0.regs), keys: c0.keys };
    if (o.setup) o.setup(c, rnd);
    let g;
    try { g = runGame(c, addr, o.stops || [], reach); } catch (e) {
      fails++;
      if (shown++ < (o.show || 3)) console.log('  ' + name + ' case (seed ' + c0.seed + '): ' + e.message + (o.describe ? ' ' + o.describe(c) : ''));
      continue;
    }
    for (const a of g.reached) hits.set(a, hits.get(a) + 1);
    const PM = c.M.slice();
    const io = caseIO(c, PM);
    io.sp = (c.regs.sp - 64) & 0xFFFF;
    const P = loadPort(PM, io);
    let res;
    try {
      res = o.call(P, c.regs);
      if (res && typeof res.next === 'function') { let s; do { s = res.next(); } while (!s.done); res = s.value; }
    } catch (e) { if (e && e.toOptions) res = { toOptions: true }; else { fails++; if (shown++ < (o.show || 3)) console.log('  ' + name + ': the port threw', e.stack.split('\n').slice(0, 3).join(' | ')); continue; } }
    n++;
    const diffs = [];
    const lo = (c.regs.sp - 320) & 0xFFFF, hi = c.regs.sp + 1;
    for (let a = 0x4000; a < 0x10000; a++) {
      if (a >= lo && a <= hi) continue;
      if (a >= SP_SAVE[0] && a <= SP_SAVE[1]) continue;
      if (o.ignore && o.ignore.some(([f, t]) => a >= f && a <= t)) continue;
      if (g.M[a] !== PM[a]) diffs.push(lib.hex(a) + ' game ' + lib.hex(g.M[a], 2) + ' port ' + lib.hex(PM[a], 2));
    }
    if (o.stops && o.stops.length && (o.stops.includes(g.cpu.pc)) !== !!(res && res.toOptions)) diffs.push('back to the options: game ' + lib.hex(g.cpu.pc) + ' port ' + !!(res && res.toOptions));
    if (!o.noOut && g.log.join() !== io.log.join()) diffs.push('ULA writes: game ' + g.log.slice(0, 6).join(' ') + ' port ' + io.log.slice(0, 6).join(' '));
    if (o.outs) {
      const outs = o.outs(g.cpu, res);
      for (const [k, [gv, pv]] of Object.entries(outs)) if (gv !== pv) diffs.push(k + ': game ' + gv + ' port ' + pv);
    }
    if (diffs.length) {
      fails++;
      if (shown++ < (o.show || 3)) console.log('  ' + name + ' case (seed ' + c0.seed + ', regs ' + JSON.stringify({ a: c.regs.a, bc: c.regs.bc, de: c.regs.de, hl: c.regs.hl, ix: c.regs.ix }) + '): ' + diffs.length + ' differences: ' + diffs.slice(0, 8).join('; '));
    }
  }
  // reach: places the game's routine must have run in some case, so a check made for a rare path
  // is known to take it
  const missed = reach.filter(a => !hits.get(a));
  if (missed.length) fails++;
  const label = a => { for (const [k, v] of LABELS) if (v === a) return k; return lib.hex(a); };
  console.log((fails ? 'FAIL ' : 'ok   ') + name + ': ' + (list.length - fails) + ' of ' + list.length + ' cases' +
    (reach.length ? '; reached ' + reach.map(a => label(a) + ' ' + hits.get(a)).join(', ') : ''));
  return { fails, cases: list.length };
}
module.exports = { check, cases, prefetch, runGame, LABELS, regsOf, SP_SAVE };
