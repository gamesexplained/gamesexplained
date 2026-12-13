'use strict';
// Each routine alone against the game's own (kit/skills/core/70-minisite/play.md, "Test each routine
// alone first"): from the moments of play in work/states, with registers made at random as the
// routine's callers give them, the game's routine runs on the kit's Z80 (kit/spectrum/z80.js) on a
// copy of the memory, the port's on another, and the two memories ($4000-$FFFF, the stack left out)
// and the registers the port returns are compared.
//   node check.js [name filter] [cases per state]
const path = require('path'), fs = require('fs');
const lib = require('./lib.js');
const { CPU } = require(path.join(lib.ROOT, 'kit/spectrum/z80.js'));
const { loadPort } = require('./port.js');
const cases = require('./cases.js');

const SENTINEL = 0x0000, SP = 0x5C35;
// the stack the game runs on, inside the system variables, which neither side compares
const STACK = [0x5C0B, 0x5C34];
const R8 = ['a', 'b', 'c', 'd', 'e', 'h', 'l'];

// The game's routine at address, on memory G (the ROM in it), with registers r; returns the
// registers at its return and the refresh register's values random read.
function game(G, address, r, maxSteps = 5e6) {
  let border = -1;
  const cpu = new CPU(G, { io: { in: () => 0xFF, out: (p, v) => { if (!(p & 1)) border = v & 7; } } });
  cpu.setRegs(Object.assign({ sp: SP, iy: 0x5C3A, ix: 0xFFFF, i: 0x3F, im: 1 }, regsOf(r)));
  cpu.push(SENTINEL);
  cpu.pc = address;
  const rs = [], ats = [];
  let n = 0;
  while (!(cpu.pc === SENTINEL && cpu.sp === SP)) {
    if (cpu.pc === 0xFDA3) { rs.push(cpu.a); ats.push(G[cpu.h << 8 | cpu.l]); }  // R as LD A,R left it; the byte ADD A,(HL) adds
    cpu.step();
    if (++n > maxSteps) throw new Error('the game\'s routine ran ' + maxSteps + ' steps at ' + lib.hex(cpu.pc));
  }
  return { regs: { a: cpu.a, b: cpu.b, c: cpu.c, d: cpu.d, e: cpu.e, h: cpu.h, l: cpu.l, f: cpu.f }, rs, ats, border };
}
function regsOf(r) {
  const o = {};
  for (const k of R8) if (r[k] !== undefined) o[k] = r[k] & 255;
  for (const [k, hi, lo] of [['hl', 'h', 'l'], ['de', 'd', 'e'], ['bc', 'b', 'c']]) {
    if (r[k] !== undefined) { o[hi] = (r[k] >> 8) & 255; o[lo] = r[k] & 255; }
  }
  if (r.f !== undefined) o.f = r.f;
  if (r.cf !== undefined) o.f = (o.f || 0) & ~1 | (r.cf ? 1 : 0);
  return o;
}
function compareRegs(port, g) {
  const bad = [];
  for (const [k, v] of Object.entries(port || {})) {
    if (k === 'go' || k === 'r') continue;
    let gv;
    if (R8.includes(k)) gv = g[k];
    else if (k === 'hl') gv = g.h << 8 | g.l;
    else if (k === 'de') gv = g.d << 8 | g.e;
    else if (k === 'bc') gv = g.b << 8 | g.c;
    else if (k === 'zf') gv = !!(g.f & 0x40);
    else if (k === 'cf') gv = !!(g.f & 1);
    else continue;
    const pv = typeof v === 'boolean' ? v : v & (k.length === 2 && k !== 'zf' && k !== 'cf' ? 0xFFFF : 255);
    if (pv !== gv) bad.push(k + ' game ' + gv + ' port ' + pv);
  }
  return bad;
}

let STATE_MEMS = null;
function stateMems() {
  if (STATE_MEMS) return STATE_MEMS;
  const R = lib.rom();
  STATE_MEMS = lib.states().map(f => {
    const M = new Uint8Array(Buffer.from(lib.readState(f).ram, 'base64'));
    M.set(R, 0);
    return { f, M };
  });
  if (!STATE_MEMS.length) {
    const M = lib.memory(); M.set(R, 0);
    STATE_MEMS = [{ f: 'hand-over', M }];
  }
  return STATE_MEMS;
}

function checkOne(LOM, name, c, rnd, perState) {
  let n = 0, bad = 0;
  const first = [];
  for (const { f, M } of stateMems()) {
    for (let k = 0; k < perState; k++) {
      const G = M.slice();
      const r = c.args(rnd, G);
      if (r === null) continue;
      const Q = G.slice();
      const addr = c.address;
      let g;
      try { g = game(G, addr, r, c.steps || 5e6); } catch (e) { first.push(f + ': ' + e.message); bad++; n++; continue; }
      const rq = g.rs.slice(), aq = g.ats.slice();
      let border = -1;
      const P = LOM.makePort(Q, { readR: () => (rq.length ? rq.shift() : 0), readAt: a => (aq.length ? aq.shift() : Q[a]), irqByte: a => Q[a], in: () => 0xFF,
        out: (p, v) => { if (!(p & 1)) border = v & 7; } });
      let out;
      try { out = c.port ? c.port(P, r) : P[name](Object.assign({}, r)); } catch (e) { first.push(f + ': port threw ' + (e.stack || e).toString().split('\n').slice(0, 4).join(' | ')); bad++; n++; continue; }
      const diffs = [];
      for (let a = 0x4000; a < 0x10000; a++) {
        if (a >= STACK[0] && a <= STACK[1]) continue;
        if (G[a] !== Q[a]) { diffs.push(lib.hex(a) + ' game ' + lib.hex(G[a], 2) + ' port ' + lib.hex(Q[a], 2)); if (diffs.length > 8) break; }
      }
      const rb = c.regs === false ? [] : compareRegs(out, g.regs);
      if (border !== g.border) rb.push('border game ' + g.border + ' port ' + border);
      n++;
      if (diffs.length || rb.length) {
        bad++;
        if (first.length < 4) first.push(f + ' ' + JSON.stringify(r) + ': ' + diffs.concat(rb).join(', '));
      }
    }
  }
  return { n, bad, first };
}

module.exports = { game, checkOne, stateMems };

if (require.main === module) {
  const filter = process.argv[2] || '', per = +(process.argv[3] || 20);
  const LOM = loadPort();
  const rnd = lib.makeRnd(7);
  let all = 0, failed = 0;
  for (const [name, c] of Object.entries(cases.CASES)) {
    if (filter && !new RegExp(filter).test(name)) continue;
    const t = Date.now();
    const res = checkOne(LOM, name, c, rnd, c.per || per);
    all++;
    if (res.bad) failed++;
    console.log((res.bad ? 'FAIL ' : 'ok   ') + name.padEnd(24) + ' ' + (res.n - res.bad) + '/' + res.n + ' (' + (Date.now() - t) + ' ms)' +
      (res.first.length ? '\n       ' + res.first.join('\n       ') : ''));
  }
  console.log((all - failed) + '/' + all + ' routines match');
  process.exitCode = failed ? 1 : 0;
}
