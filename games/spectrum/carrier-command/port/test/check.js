'use strict';
// A routine of the port checked alone against the game's own (kit/skills/core/70-minisite/play.md,
// "Test each routine alone first"), on the moments the game itself calls it: the machine is run on
// from the moments of play in work/states, and each time the program counter reaches the routine
// (in its bank) the whole machine is taken, registers, every bank and the input as they stand. Each
// case then runs the game's routine on the kit's Z80 (standin.js, with nothing of the port in it)
// and the port's on P, each on its own copy, until it returns; and compares every bank, the writes
// to the ports in order, and the registers named in outs. setup(c, rnd) may change a case first.
//
//   const { check } = require('./check.js');
//   check({ name: 'far_call', outs: ['hl'], cases: 300 });
// Options: entry (an address), bank (the bank it is in, for $C000 up; default 0), states (a filter
// of state names), per (cases from each state, default 4), passes (how far to run from each state,
// default 40), most (how many states, default 60), ignore (addresses or ranges of the 64 KB view),
// show (failures printed), countdown (a byte an interrupt counts, run down at each read), from and
// fromBank (gather the cases where the game calls another routine, one it calls often, when this
// one is rare: setup then sets the registers and memory it needs), setup(side, rnd) (changes both
// sides alike: side.M the memory, side.regs the registers, side.P the port).
const path = require('path'), fs = require('fs');
const lib = require('./lib.js');
const standin = require('./standin.js');
const { loadPort } = require('./port.js');
const { Banks128 } = require(path.join(lib.ROOT, 'kit/spectrum/machine.js'));
const { player } = require('./sessions.js');

class CaseIO {
  constructor(c, mem) { this.keys = new Set(c.keys); this.log = []; this.mem = mem; this.paging = c.paging; this.ay = c.ay ? c.ay.sel : 0; }
  in(port) {
    if ((port & 0xC002) === 0xC000) return 0xFF;
    if (port & 1) return 0xFF;
    const high = port >> 8;
    let v = 0x1F;
    for (const k of this.keys) if (!(high & (1 << (k >> 3)))) v &= ~(1 << (k & 7));
    return 0xA0 | v;
  }
  out(port, v) {
    if (!(port & 0x8002)) { this.paging = v; this.mem.page(v & 7); this.log.push('7FFD=' + v); return; }
    if ((port & 0xC002) === 0xC000) { this.log.push('AY' + (v & 15)); return; }
    if ((port & 0xC002) === 0x8000) { this.log.push('=' + v); return; }
    if (!(port & 1)) this.log.push('FE=' + v);
  }
}

const cache = new Map();
const CASES = path.join(lib.GAME, 'work', 'cases');
const keyOf = (address, bank, o) => bank + '_' + address.toString(16) + '_' + (o.states || '') + '_' + (o.per || 4) + '_' + (o.passes || 40);
function gather(address, bank, o) {
  const key = keyOf(address, bank, o), file = path.join(CASES, key.replace(/[^0-9A-Za-z_]+/g, '_') + '.json');
  if (cache.has(key)) return cache.get(key);
  if (process.env.CASES !== 'fresh' && fs.existsSync(file)) { const l = JSON.parse(fs.readFileSync(file, 'utf8')); cache.set(key, l); return l; }
  const out = [], per = o.per || 4, passes = o.passes || 40;
  const all = lib.states(o.states || ''), most = o.most || 60, step = Math.max(1, all.length / most);
  for (let i = 0; i < all.length; i += step) {
    const f = all[Math.floor(i)];
    const m = lib.restore(lib.readState(f));
    let got = 0;
    m.hooks[address] = mm => {
      if (got >= per || mm !== m) return false;
      if (address >= 0xC000 && mm.mem.paged !== bank) return false;
      const s = mm.save();
      out.push({ s, keys: [...mm.keys], state: f });
      got++;
      return false;
    };
    const input = player(lib.makeRnd(i * 31 + 7));
    for (let n = 0; n < passes && got < per; n++) { input(n, m); try { m.runPasses(1, 2000); } catch (e) { break; } }
  }
  fs.mkdirSync(CASES, { recursive: true });
  fs.writeFileSync(file, JSON.stringify(out));
  cache.set(key, out);
  return out;
}

// gatherMany(list, o): the cases for many routines ([address, bank] each) in one run through the
// states, each written where gather looks for it.
function gatherMany(list, o) {
  const per = o.per || 4, passes = o.passes || 40;
  const todo = list.filter(([a, b]) => !fs.existsSync(path.join(CASES, keyOf(a, b, o).replace(/[^0-9A-Za-z_]+/g, '_') + '.json')));
  if (!todo.length) return;
  const outs = todo.map(() => []);
  const all = lib.states(o.states || ''), most = o.most || 60, step = Math.max(1, all.length / most);
  for (let i = 0; i < all.length; i += step) {
    const f = all[Math.floor(i)];
    const m = lib.restore(lib.readState(f));
    const got = todo.map(() => 0);
    todo.forEach(([address, bank], j) => {
      const prev = m.hooks[address];
      m.hooks[address] = mm => {
        if (prev) prev(mm);
        if (got[j] >= per || mm !== m) return false;
        if (address >= 0xC000 && mm.mem.paged !== bank) return false;
        outs[j].push({ s: mm.save(), keys: [...mm.keys], state: f });
        got[j]++;
        return false;
      };
    });
    const input = player(lib.makeRnd(i * 31 + 7));
    for (let n = 0; n < passes && got.some(g => g < per); n++) { input(n, m); try { m.runPasses(1, 2000); } catch (e) { break; } }
  }
  fs.mkdirSync(CASES, { recursive: true });
  todo.forEach(([a, b], j) => fs.writeFileSync(path.join(CASES, keyOf(a, b, o).replace(/[^0-9A-Za-z_]+/g, '_') + '.json'), JSON.stringify(outs[j])));
}
// One side of a case: P with the case's memory, banks and keys.
function side(c, port, countdown, rv) {
  const CC = loadPort();
  const m = lib.restore(c.s);
  const M = m.ram.slice();
  const mem = new Banks128(M, [0, 1, 2, 3, 4, 5, 6, 7].map(n => m.bank(n)), m.mem.paged);
  const cio = new CaseIO({ keys: c.keys, paging: m.paging }, mem);
  const irqByte = a => { const v = M[a]; if (a === countdown && v) M[a] = v - 1; return v; };
  // the refresh register the random numbers read: the same made-up value on both sides
  const io = { in: p => cio.in(p), out: (p, v) => cio.out(p, v), irqByte, sp: (m.cpu.sp + 2) & 0xFFFF, readR: () => rv };
  const P = port ? CC.makePort(M, io) : CC.makePort(M, io, { only: [] });
  P.mem = mem;
  standin.install(P);
  const regs = standin.regsOf(m.cpu);
  return { P, M, mem, log: cio.log, regs, sp: m.cpu.sp };
}

const hex = lib.hex, hex2 = v => '$' + (v & 255).toString(16).toUpperCase().padStart(2, '0');
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const bankSkips = {};
function bankSkip(b) {
  if (!bankSkips[b]) {
    const s = bankSkips[b] = new Uint8Array(0x4000);
    for (const [x, y] of require('./lockstep.js').IGNORE_BANKS[b] || []) s.fill(1, x - 0xC000, y - 0xC000 + 1);
  }
  return bankSkips[b];
}
function check(o) {
  if (ONLY && !ONLY.includes(o.name)) return { fails: 0, cases: 0 };
  const bank = o.bank || 0;
  const probe = loadPort().makePort(new Uint8Array(65536), {});
  let address = o.entry;
  if (address === undefined) {
    const k = Object.keys(probe.CODE).find(k => probe.CODE[k] === o.name);
    if (!k) throw new Error('check: the port has no ' + o.name);
    address = parseInt(k.split(':').pop(), 16);
  }
  const list = o.from !== undefined ? gather(o.from, o.fromBank !== undefined ? o.fromBank : bank, o) : gather(address, bank, o);
  const rnd = lib.makeRnd(o.seed || 1);
  const skip = new Uint8Array(65536);
  // the far call's and call_no_pointer's own operands, where they keep the registers they carry
  for (const x of (o.ignore || []).concat([[0x8A3F, 0x8A48], [0x8A66, 0x8A6A]])) if (Array.isArray(x)) skip.fill(1, x[0], x[1] + 1); else skip[x] = 1;
  let fails = 0, shown = 0, n = 0, both = 0;
  const cases = Math.min(o.cases || 300, list.length);
  const ONE = process.env.CASE !== undefined ? +process.env.CASE : -1, most = ONE >= 0 ? 400 : 10;
  for (let k = 0; k < cases; k++) {
    const c = list[k];
    n++;
    const rv = rnd(128);
    if (ONE >= 0 && k !== ONE) { if (o.setup) rnd(1 << 30); n--; continue; }
    const A = side(c, false, o.countdown, rv), B = side(c, true, o.countdown, rv);
    if (o.bank !== undefined && A.mem.paged !== bank) { A.P.page(bank); B.P.page(bank); A.log.length = 0; B.log.length = 0; }
    if (o.setup) { const seed = rnd(1 << 30) + 1; o.setup(A, lib.makeRnd(seed)); o.setup(B, lib.makeRnd(seed)); }
    if (process.env.TRACE) {
      const j = B.P.jump, f = B.P.far;
      const peek = () => [...B.M.slice(+process.env.TRACE, +process.env.TRACE + 8)].map(v => v.toString(16)).join(',');
      B.P.jump = (a, r) => { const q = j(a, r); console.log('    jump ' + B.P.key(B.P.paged(), a) + ' ' + (B.P.nameAt(a) || '') + ' ' + JSON.stringify(r) + ' -> ' + peek()); return q; };
      B.P.far = (b, a, r) => { const q = f(b, a, r); console.log('    far ' + b + ':' + a.toString(16) + ' -> ' + peek()); return q; };
    }
    const sk = skip.slice();
    // the stack pointers bank 0 and bank 6 save in their own instructions (lockstep.js)
    { const bs = bankSkip(A.mem.paged); for (let i = 0; i < 0x4000; i++) if (bs[i]) sk[0xC000 + i] = 1; }
    sk.fill(1, Math.max(0x4000, A.sp - 0x100), Math.min(0x10000, A.sp + 2));
    let rA, rB, eA = null, eB = null;
    if (process.env.GAMEPCS) {
      const { CPU } = require(path.join(lib.ROOT, 'kit/spectrum/z80.js'));
      const want = new Set(process.env.GAMEPCS.split(',').map(x => parseInt(x, 16)));
      const st = CPU.prototype.step;
      CPU.prototype.step = function () { if (want.has(this.pc)) console.log('    game at ' + A.P.key(A.mem.paged, this.pc) + ' a=' + this.a.toString(16) + ' b=' + this.b.toString(16) + ' hl=' + ((this.h << 8) | this.l).toString(16) + ' de=' + ((this.d << 8) | this.e).toString(16) + ' ix=' + this.ix.toString(16) + ' iy=' + this.iy.toString(16)); return st.call(this); };
      try { rA = A.P.at(address, Object.assign({}, A.regs)); } catch (e) { eA = e; }
      CPU.prototype.step = st;
    } else
    try { rA = A.P.at(address, Object.assign({}, A.regs)); } catch (e) { eA = e; }
    try {
      const name = o.name || B.P.nameAt(address);
      rB = B.P[name](B.P.pairs(Object.assign({}, B.regs)));
      if (rB && typeof rB.next === 'function') { let y, g = 0; const it = rB; while (!(y = it.next()).done) if (++g > 1e6) throw new Error('never ended'); rB = y.value; }
      rB = rB || {};
    } catch (e) { eB = e; }
    const diffs = [];
    const said = e => (e.stack || e.message || String(e)).split('\n').slice(0, 4).join(' | ');
    // a set-up the game's own code cannot run either (a loop it never leaves, the ROM reached) is
    // no case
    if (eA && eB) { n--; both++; continue; }
    if (eA || eB) diffs.push('game ' + (eA ? 'threw: ' + said(eA) : 'ran') + '; port ' + (eB ? 'threw: ' + said(eB) : 'ran'));
    else {
      let nd = 0;
      for (let a = 0x4000; a < 0x10000; a++) if (!sk[a] && A.M[a] !== B.M[a]) { if (nd++ < most) diffs.push(hex(a) + ' game ' + hex2(A.M[a]) + ' port ' + hex2(B.M[a])); }
      for (const b of [0, 1, 3, 4, 6, 7]) {
        if (b === A.mem.paged) continue;
        const x = A.mem.bank(b), y = B.mem.bank(b), bs = bankSkip(b);
        for (let i = 0; i < 0x4000; i++) if (x[i] !== y[i] && !bs[i]) { if (nd++ < most) diffs.push('bank ' + b + ' ' + hex(0xC000 + i) + ' game ' + hex2(x[i]) + ' port ' + hex2(y[i])); }
      }
      if (A.mem.paged !== B.mem.paged) diffs.push('paged: game ' + A.mem.paged + ' port ' + B.mem.paged);
      if (nd > most) diffs.push('... ' + nd + ' bytes in all');
      const lA = A.log.join(' '), lB = B.log.join(' ');
      if (lA !== lB) diffs.push('writes: game [' + lA.slice(0, 200) + '] port [' + lB.slice(0, 200) + ']');
      const rg = standin.regsOf(Object.assign({}, rA));
      const rB2 = Object.assign({}, rB);
      for (const [p, hi, lo] of [['bc', 'b', 'c'], ['de', 'd', 'e'], ['hl', 'h', 'l']]) {
        if (rB2[p] !== undefined) { if (rB2[hi] === undefined) rB2[hi] = rB2[p] >> 8 & 255; if (rB2[lo] === undefined) rB2[lo] = rB2[p] & 255; }
      }
      for (const k of o.outs || []) {
        let v = rB2[k];
        if (['bc', 'de', 'hl'].includes(k)) v = rB2[k[0]] << 8 | rB2[k[1]];
        const g = rg[k];
        if (v === undefined || (typeof g === 'boolean' ? !!v !== g : (v & 0xFFFF) !== (g & 0xFFFF))) diffs.push('register ' + k + ': game ' + g + ' port ' + v);
      }
    }
    if (diffs.length) {
      fails++;
      if (shown++ < (o.show || 3)) {
        console.log('  x case ' + k + ' (' + c.state + ', regs ' + ['a', 'f', 'b', 'c', 'd', 'e', 'h', 'l', 'ix', 'iy'].map(r => r + '=' + (A.regs[r] || 0).toString(16)).join(' ') + '):');
        for (const d of diffs) console.log('      ' + d);
      }
    }
  }
  console.log((fails ? 'FAIL ' : 'ok   ') + (o.name || hex(address)) + ': ' + (n - fails) + '/' + n + ' cases identical' + (n ? '' : ' (no cases: the sessions never called it)') + (both ? ' (' + both + ' set-ups the game could not run left out)' : ''));
  return { fails, cases: n };
}

module.exports = { check, gather, gatherMany, side, CaseIO };
