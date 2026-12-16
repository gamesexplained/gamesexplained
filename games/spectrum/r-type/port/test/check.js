'use strict';
// A routine of the port checked alone against the game's own (kit/skills/core/70-minisite/play.md,
// "Test each routine alone first"), on the moments the game itself calls it: the machine plays a
// level with a seeded player (lib.play), and each time the program counter reaches the routine the
// memory, the registers and the input are taken. Each case then runs the game's routine on the
// kit's Spectrum, interrupts off, until it returns, and the port's on P, each on its own copy, and
// compares memory ($4000-$FFFF, the stack below the routine's return left out), the writes to the
// ULA in order and what the routine returns (outs(cpu, result): an object of name: [game, port]).
//
//   const { check } = require('./check.js');
//   check({ addr: 0x8CFD, name: 'draw_sprite', call: (P, r) => P.draw_sprite(r.b, r.c, r.de, r.hl) });
// Options: levels, seeds, state (a moment in work/ to start from in place of the level's, N its
// level: level-N-boss), frames, per (the most cases from each run), every, setup(c, rnd), show,
// at (where the cases are taken, when the game seldom reaches the routine: the routine is then
// called there), ignore (address ranges), stops ({ address: jump } where the game leaves by a jump the port throws),
// readsR (the LD A,R instructions whose values the port's readR is handed, in order), tstates (the
// routine's T-states, which the port counts in P.T, compared too).
const lib = require('./lib.js');
const { loadPort } = require('./port.js');
const RET = 0x5B00;     // a return address in the printer buffer, which the game never runs
const REGS = ['a', 'f', 'b', 'c', 'd', 'e', 'h', 'l', 'ix', 'iy', 'sp', 'i', 'r', 'a_', 'f_', 'b_', 'c_', 'd_', 'e_', 'h_', 'l_'];
const regsOf = cpu => { const r = {}; for (const k of REGS) r[k] = cpu[k]; r.bc = r.b << 8 | r.c; r.de = r.d << 8 | r.e; r.hl = r.h << 8 | r.l; r.bc_ = r.b_ << 8 | r.c_; r.de_ = r.d_ << 8 | r.e_; r.hl_ = r.h_ << 8 | r.l_; r.ixl = r.ix & 255; return r; };
const STOPS = { 0x863D: 'start_life', 0x8634: 'new_game' };

const caseCache = new Map();
const keyOf = (addr, o) => addr + ':' + JSON.stringify([o.levels, o.seeds, o.frames, o.per, o.every, o.gifts, o.after, o.god, o.state]);
// gifts: { seed: [kind, ...] }: the power-ups the ship is handed, one at the top of each of the
// first passes of the main loop, by the game's own collect routine ($98BD; kinds 3-5 the Force and
// its laser, 6 the flash, 7 the missiles, 8 and 9 the bits), so that the weapons have cases
const GIFT = 0x5B10;
// god: the ship cannot be killed while the cases are collected (the calls to kill it from a
// collision and from a bullet made NOPs); each case gets the game's own bytes back
const GOD = [0x956D, 0x956E, 0x956F, 0x9574, 0x9575, 0x9576, 0xC380, 0xC381];
// steer: with the Force out and the ship without it, the player flies at it to take it
function steerToForce(f, m) {
  const R = m.ram;
  if (R[0x7AA3] || f & 1) return;
  for (const r of [0x7AA8, 0x7AAB, 0x7AAE]) {
    if (!R[r]) continue;
    const dc = R[r + 1] - 3 - R[0x7AA1], dr = R[r + 2] - R[0x7AA2];
    m.releaseAll();
    if (dr < 0) m.press('9'); if (dr > 0) m.press('8'); if (dc > 0) m.press('7'); if (dc < 0) m.press('6');
    return;
  }
}
function giver(m, kinds) {
  // from 150 passes after the level starts or a life is lost, when the ship is in play
  let i = 0, pass = 0, from = 150, lives = m.ram[0x7AA0];
  m.hooks[0x8649] = mm => {
    pass++;
    if (mm.ram[0x7AA0] !== lives) { lives = mm.ram[0x7AA0]; i = 0; from = pass + 150; }
    if (pass < from || i >= kinds.length) return;
    const cpu = mm.cpu;
    mm.ram[GIFT] = kinds[i++];
    cpu.sp = (cpu.sp - 2) & 0xFFFF; mm.ram[cpu.sp] = 0x49; mm.ram[cpu.sp + 1] = 0x86;
    cpu.d = GIFT >> 8; cpu.e = GIFT & 255; cpu.pc = 0x98BD;
  };
}
function prefetch(addrs, o = {}) {
  addrs = addrs.filter(a => !caseCache.has(keyOf(a, o)));
  if (!addrs.length) return;
  const outs = new Map(addrs.map(a => [a, []]));
  for (const level of o.levels || [1, 3, 4, 7]) for (const seed of o.seeds || [1, 2]) {
    const m = o.state ? lib.fromState(o.state.replace('N', level)) : lib.atLevel(level);
    if (o.gifts && o.gifts[seed]) giver(m, o.gifts[seed]);
    const own = GOD.map(a => m.ram[a]);
    if (o.god) for (const a of GOD) m.ram[a] = 0;
    for (const addr of addrs) {
      let seen = 0, took = 0;
      const per = o.per || 40, every = o.every || 7, out = outs.get(addr);
      m.hooks[addr] = mm => {
        if (took >= per) return;
        if (seen++ < (o.after || 0) || (seen - 1) % every) return;
        took++;
        const M = mm.ram.slice();
        if (o.god) GOD.forEach((a, i) => { M[a] = own[i]; });
        out.push({ M, regs: regsOf(mm.cpu), keys: [...mm.keys], joy: mm.joy, seed, level });
      };
    }
    lib.play(m, o.frames || 1500, seed, null, o.gifts ? steerToForce : null);
  }
  for (const [a, out] of outs) caseCache.set(keyOf(a, o), out);
}
function cases(addr, o = {}) { prefetch([addr], o); return caseCache.get(keyOf(addr, o)); }

function caseIO(c) {
  const log = [];
  return {
    log,
    in(port) {
      if ((port & 0xFF) === 0x1F) return c.joy;
      if (port & 1) return 0xFF;
      const high = port >> 8;
      let v = 0x1F;
      for (const k of c.keys) if (!(high & (1 << (k >> 3)))) v &= ~(1 << (k & 7));
      return 0xA0 | v;
    },
    out(port, v) { log.push(port.toString(16) + '=' + v.toString(16)); },
    irqByte: a => c.M[a], readR: () => c.regs.r, store: (a, v) => { c.M[a] = v; },
  };
}
function runGame(c, addr, stops, readsR = [], watch = {}) {
  const M = c.M.slice();
  const sp = (c.regs.sp - 2) & 0xFFFF;
  M[sp] = RET & 255; M[sp + 1] = RET >> 8;
  const regs = Object.assign({}, c.regs, { pc: addr, sp, iff1: 0, iff2: 0 });
  for (const k of ['bc', 'de', 'hl', 'bc_', 'de_', 'hl_', 'ixl']) delete regs[k];
  for (const k of ['a', 'b', 'c', 'd', 'e', 'f', 'h', 'l']) delete regs[k + '_'];
  regs.af_ = c.regs.a_ << 8 | c.regs.f_; regs.bc_ = c.regs.bc_; regs.de_ = c.regs.de_; regs.hl_ = c.regs.hl_;
  const log = [];
  let stopped = null;
  // play_effect ends with EI: interrupts stay off here, as the routine is checked alone
  const hooks = { [RET]: () => true, 0xF893: q => { q.cpu.iff1 = q.cpu.iff2 = 0; return false; } };
  for (const [a, f] of Object.entries(watch)) hooks[a] = q => { f(q); return false; };
  for (const [a, name] of Object.entries(stops)) hooks[a] = () => { stopped = name; return true; };
  // the refresh register as each LD A,R loads it (after its two opcode fetches)
  const rs = [];
  for (const a of readsR) hooks[a] = q => { const r = q.cpu.r; rs.push((r & 0x80) | ((r + 2) & 0x7F)); return false; };
  const m = new lib.JMachine({ ram: M, regs, rom: lib.rom(), hooks, contention: false });
  m.keys = new Set(c.keys); m.joy = c.joy;
  const out = m.portOut.bind(m);
  m.portOut = (port, v) => { log.push(port.toString(16) + '=' + v.toString(16)); out(port, v); };
  m.cpu.iff1 = m.cpu.iff2 = 0;
  const t0 = m.cpu.tstates;
  const done = m.runTStates(200000000) === false;
  if (!done) throw new Error('the game\'s routine at ' + lib.hex(addr) + ' did not return');
  return { M, cpu: m.cpu, log, stopped, rs, t: m.cpu.tstates - t0 };
}
function check(o) {
  const addr = o.addr;
  const name = o.name || lib.hex(addr);
  const list = (o.cases0 || cases(o.at || addr, o)).slice(0, o.cases || 400);
  const rnd = lib.makeRnd(o.seed || 7);
  let fails = 0, shown = 0;
  for (const c0 of list) {
    const c = { M: c0.M.slice(), regs: Object.assign({}, c0.regs), keys: c0.keys, joy: c0.joy };
    if (o.setup) o.setup(c, rnd);
    const g = runGame(c, addr, Object.assign({}, STOPS, o.stops || {}), o.readsR);
    const io = caseIO(c);
    const rs = g.rs.slice();
    io.readR = () => (rs.length ? rs.shift() : 0);
    const PM = c.M.slice();
    PM.set(lib.rom(), 0);   // the port's memory holds the ROM, as the page's holds its excerpt
    io.irqByte = a => PM[a]; io.store = (a, v) => { PM[a] = v; };
    const P = loadPort(PM, io);
    let res, jumped = null;
    const T0 = P.T;
    try {
      res = o.call(P, c.regs);
      if (res && typeof res.next === 'function') { let s; do { s = res.next(); } while (!s.done); res = s.value; }
    } catch (e) {
      if (e && e.jump) jumped = e.jump;
      else { fails++; if (shown++ < (o.show || 3)) console.log('  ' + name + ': the port threw', (e.stack || String(e)).split('\n').slice(0, 3).join(' | ')); continue; }
    }
    const diffs = [];
    const lo = (c.regs.sp - 64) & 0xFFFF, hi = c.regs.sp + 1;
    for (let a = 0x4000; a < 0x10000; a++) {
      if (a >= lo && a <= hi) continue;
      if (o.ignore && o.ignore.some(([f, t]) => a >= f && a <= t)) continue;
      if (g.M[a] !== PM[a]) diffs.push(lib.hex(a) + ' game ' + lib.hex(g.M[a], 2) + ' port ' + lib.hex(PM[a], 2));
    }
    if (g.stopped !== jumped) diffs.push('jump: game ' + g.stopped + ' port ' + jumped);
    if (o.tstates && g.t !== P.T - T0) diffs.push('T-states: game ' + g.t + ' port ' + (P.T - T0));
    if (!o.noOut && g.log.join() !== io.log.join()) diffs.push('ULA writes: game ' + g.log.length + ' ' + g.log.slice(0, 6).join(' ') + ' port ' + io.log.length + ' ' + io.log.slice(0, 6).join(' '));
    if (o.outs && !g.stopped) {
      const outs = o.outs(g.cpu, res);
      for (const [k, [gv, pv]] of Object.entries(outs)) if (gv !== pv) diffs.push(k + ': game ' + gv + ' port ' + pv);
    }
    if (diffs.length) {
      fails++;
      if (shown++ < (o.show || 3)) console.log('  ' + name + ' case (L' + c0.level + ' seed ' + c0.seed + ', regs ' + JSON.stringify({ a: c.regs.a, bc: lib.hex(c.regs.bc), de: lib.hex(c.regs.de), hl: lib.hex(c.regs.hl), ix: lib.hex(c.regs.ix) }) + '): ' + diffs.length + ' differences: ' + diffs.slice(0, 8).join('; '));
    }
  }
  console.log((fails ? 'FAIL ' : 'ok   ') + name + ': ' + (list.length - fails) + ' of ' + list.length + ' cases');
  return { fails, cases: list.length };
}
module.exports = { check, cases, prefetch, runGame, regsOf, caseIO };
