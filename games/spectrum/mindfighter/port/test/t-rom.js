'use strict';
// The ROM routines the port writes again, each held to the ROM's own code on the kit's Z80, from
// moments of the game's play with random inputs.
const lib = require('./lib.js');
const { makeGame, type } = lib.wl;
const MF = lib.loadPort();
let seed = 12345; const rnd = n => { seed = (seed * 1103515245 + 12345) >>> 0; return (seed >>> 8) % n; };
// moments of play: the title, the first room, after a few commands
const m = makeGame({ model: 48 });
const states = [];
m.runFrames(300); states.push(Uint8Array.from(m.ram));
type(m, ' ', 4, 8); m.runFrames(100); states.push(Uint8Array.from(m.ram));
type(m, ' ', 4, 8); m.runFrames(100); type(m, 'look\n', 4, 8); m.runFrames(100); states.push(Uint8Array.from(m.ram));
const ROM = lib.romAll(48);
let fails = 0, runs = 0;
function check(name, setup, game, port, n = 300) {
  let bad = 0;
  for (let i = 0; i < n; i++) {
    const base = Uint8Array.from(states[rnd(states.length)]);
    const keys = new Set();
    const ctx = setup(base, keys) || {};
    const io = { in: p => { if (p & 1) return 0xFF; let v = 0x1F; for (const k of keys) if (!((p >> 8) & (1 << (k >> 3)))) v &= ~(1 << (k & 7)); return 0xA0 | v; },
      outs: [], out(p, v) { this.outs.push(p & 0xFF, v); } };
    const A = Uint8Array.from(base), B = Uint8Array.from(base);
    const cpu = game(A, io, ctx);
    const io2 = { in: io.in, outs: [], out(p, v) { this.outs.push(p & 0xFF, v); } };
    const P = MF.makePort(B, io2, { rom: ROM, sp: 0xFF00 });
    let err = null;
    try { port(P, ctx); } catch (e) { err = e; }
    const d = lib.diff(A, B, 0x4000, 0xFEE0);
    const od = io.outs.join() !== io2.outs.join();
    if (d.length || od || err) {
      if (bad++ < 3) console.log(name, 'differs:', err ? String(err.stack).split('\n').slice(0, 3).join(' | ') : '',
        d.slice(0, 8).map(a => lib.hex(a) + ' game ' + A[a] + ' port ' + B[a]).join(', '), od ? 'outs ' + io.outs.slice(0, 8) + ' / ' + io2.outs.slice(0, 8) : '', JSON.stringify(ctx).slice(0, 200));
    }
  }
  runs++; if (bad) fails++;
  console.log((bad ? 'FAIL ' : 'ok   ') + name + (bad ? ' (' + bad + ' of ' + n + ')' : ''));
}
const gen = (g) => { const it = g; for (;;) { const r = it.next(); if (r.done) return r.value; } };
const KEYS = [...Array(40).keys()];
// KEYBOARD: random keys down and random KSTATE
check('KEYBOARD', (b, keys) => {
  for (let k = rnd(4); k; k--) keys.add(KEYS[rnd(40)]);
  if (rnd(2)) for (let i = 0; i < 8; i++) b[0x5C00 + i] = rnd(3) ? b[0x5C00 + i] : rnd(256);
  if (rnd(3) === 0) b[0x5C00 + 4 * rnd(2)] = 0x20 + rnd(0x40);
  b[0x5C41] = rnd(3); b[0x5C3B] = rnd(256); b[0x5C6A] = rnd(256);
}, (A, io) => lib.call(A, 0x02BF, {}, io), P => P.KEYBOARD(), 2000);
check('CHAN_OPEN', (b, k) => ({ a: [2, 3, 0xFE, 0xFD][rnd(4)] }), (A, io, c) => lib.call(A, 0x1601, { a: c.a }, io), (P, c) => P.CHAN_OPEN(c.a));
check('PO-AT and UDGs', (b) => { b[0x5C3C] &= 0xFE; b[0x5C3B] &= 0xFD; b[0x5C91] = rnd(256) & 0x55; b[0x5C8F] = rnd(256); b[0x5C90] = rnd(256);
  return { b: rnd(22), c: rnd(32), ch: [0x90, 0x91, 0x92, 0x41 + rnd(26)][rnd(4)] }; },
  (A, io, c) => { lib.call(A, 0x0A9B, { b: c.b, c: c.c }, io); return lib.call(A, 0x09F4, { a: c.ch }, io); },
  (P, c) => { gen(P.PO_AT_SET(c.b, c.c)); gen(P.PRINT_OUT(c.ch)); });
check('colour codes', (b) => { b[0x5C3C] &= 0xFE; b[0x5C3B] &= 0xFD; const s = b[0x5C51] | b[0x5C52] << 8; b[s] = 0xF4; b[s + 1] = 0x09;
  const code = 0x10 + rnd(6); return { code, v: code < 0x12 ? [0, 1, rnd(8), 8, 9][rnd(5)] : code < 0x14 ? [0, 1, 8][rnd(3)] : rnd(2) }; },
  (A, io, c) => { const cs = A[0x5C51] | A[0x5C52] << 8; lib.call(A, 0x09F4, { a: c.code }, io); const out = A[cs] | A[cs + 1] << 8; return lib.call(A, out, { a: c.v }, io); },
  (P, c) => { gen(P.PRINT_OUT(c.code)); const out = P.w(P.w(0x5C51)); gen(P.PO_CONT_OUT(out, c.v)); });
check('CLS', () => ({}), (A, io) => lib.call(A, 0x0D6B, {}, io), P => P.CLS(), 30);
check('SET-MIN', () => ({}), (A, io) => lib.call(A, 0x16B0, {}, io), P => P.SET_MIN(), 30);
check('PERMS', (b) => { b[0x5C8F] = rnd(256); b[0x5C90] = rnd(256); b[0x5C91] = rnd(256); }, (A, io) => lib.call(A, 0x1CAD, {}, io), P => P.PERMS());
check('BORDER', () => ({ a: rnd(8) }), (A, io, c) => lib.call(A, 0x229B, { a: c.a }, io), (P, c) => P.BORDER_OUT(c.a));
check('BEEPER', () => ({}), (A, io) => lib.call(A, 0x03B5, { d: 0, e: 3, h: 0, l: 0xC8 }, io), P => P.BEEPER(3, 0xC8), 20);
check('DRAW-LINE', (b) => { b[0x5C7D] = 60 + rnd(130); b[0x5C7E] = 25 + rnd(130); b[0x5C91] = rnd(256) & 0x55; return { b: rnd(20), c: rnd(60), d: [1, 0xFF][rnd(2)], e: [1, 0xFF][rnd(2)] }; },
  (A, io, c) => lib.call(A, 0x24BA, { b: c.b, c: c.c, d: c.d, e: c.e }, io), (P, c) => P.DRAW_LINE(c.b, c.c, c.d, c.e));
check('BC-SPACES', () => ({ n: 1 + rnd(40) }), (A, io, c) => lib.call(A, 0x0030, { b: 0, c: c.n }, io), (P, c) => P.BC_SPACES(c.n), 50);
check('RECLAIM-1', () => ({}), (A, io) => { const de = A[0x5C53] | A[0x5C54] << 8, hl = (A[0x5C59] | A[0x5C5A] << 8) - 1; return lib.call(A, 0x19E5, { d: de >> 8, e: de & 255, h: hl >> 8, l: hl & 255 }, io); },
  P => P.RECLAIM_1(P.w(0x5C53), (P.w(0x5C59) - 1) & 0xFFFF), 20);
// BEEPER's time: the T-states the ROM takes, and those of each OUT from its start, for the port's
// BEEPER at several notes
for (const [de, hl] of [[3, 0xC8], [1, 0x10], [10, 0x50], [2, 0x1F3]]) {
  runs++;
  const A = new Uint8Array(65536); A.set(lib.wl.rom48(), 0); A[0x5C48] = 0x38;
  const got = [];
  const cpu = new lib.CPU(A, { io: { in: () => 0xFF, out: () => got.push(cpu.tstates) } });
  cpu.setRegs({ sp: 0xFEFE, iy: 0x5C3A, d: de >> 8, e: de & 255, h: hl >> 8, l: hl & 255, pc: 0x03B5 });
  A[0xFEFE] = 0xFE; A[0xFEFF] = 0xFF;
  while (cpu.pc !== 0xFFFE) cpu.step();
  const P = lib.loadPort().makePort(new Uint8Array(65536), { out: (p, v, t) => mine.push(t) }, { rom: {} });
  const mine = [];
  const t = P.BEEPER(de, hl);
  if (t !== cpu.tstates || got.join() !== mine.join()) { fails++; console.log('FAIL BEEPER time', de, hl, t, cpu.tstates); }
}
console.log(fails ? 'FAIL: ' + fails + ' of ' + runs : 'PASS: ' + runs);
process.exit(fails ? 1 : 0);
