#!/usr/bin/env node
// The port's copy of the KERNAL's interrupt code (AmcCore.kernal in reference/amc-core.js: the clock,
// the keyboard's scan, its tables and the buffer, with the ROM's cycles) against KERNAL 901227-03's
// own code. Two of the kit's C64s run the game from the committed listing with the same input: one
// with test_play.js's hooks, which run the copy at $EA31 and $EA34, the other with the ROM itself.
// The input is the title's keys, the fire button, the stick at random, and now and then a key or
// two from the whole keyboard (the Commodore key with F1 among them, which pause the game); it
// changes on both at the same stop of the main program, the first after each frame's start by the
// cycle count, because the copy runs the KERNAL's part of an interrupt whole and a frame's end can
// fall inside one on the other machine. At every stop (the main loop, the title's and the pause's
// loops, the debris, the hyperwarp) the two must stand at the same cycle with the same registers
// and keyboard bytes; all of memory must agree at the first stop of each frame; and every
// interrupt must take the same cycles.
// The ROM is read from the kit's emulator folder and never committed. CI installs no emulator, so
// this check is named outside the kit's test pattern and is run by hand where VICE is installed;
// without the ROM it says so, and fails under KIT_REQUIRE_TOOLS.
//   node games/c64/attack-of-the-mutant-camels/port/check_kernal.js [frames] [seed]
const path = require('path'), fs = require('fs'), ROOT = path.resolve(__dirname, '../../../..'), G = path.resolve(__dirname, '..');
const { Machine, loadListing } = require(path.join(ROOT, 'kit/c64/machine.js'));
globalThis.C64Sid = null; globalThis.C64 = null;
const Core = require(path.join(G, 'reference/amc-core.js'));
const AmcPlay = require(path.join(G, 'reference/amc-play.js'));
const RAM = loadListing(path.join(G, 'listing.json'));
const ROM = path.join(ROOT, 'tools/vice-mcp/share/vice/C64/kernal-901227-03.bin');
if (!fs.existsSync(ROM)) {
  console.log((process.env.KIT_REQUIRE_TOOLS ? 'FAIL' : 'skip') + ': no KERNAL ROM at ' + ROM);
  process.exit(process.env.KIT_REQUIRE_TOOLS ? 1 : 0);
}
const kernal = new Uint8Array(fs.readFileSync(ROM));
const FR = +process.argv[2] || 6000, FRAME = 19656;
let seed = +process.argv[3] || 5;
const rnd = () => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296;
const WAYS = [0x1F, 0x1E, 0x1D, 0x1B, 0x17, 0x0F, 0x0E, 0x0D, 0x0B, 0x07, 0x16, 0x15];
// the input, frame by frame: F5 and F3 on the title, fire, then the stick at random, a key or two
// from the whole keyboard now and then (the Commodore key and F1 among them pause the game)
const INPUT = [];
{
  let j = 0x1F, keys = [];
  for (let f = 0; f < FR; f++) {
    if (f % 9 === 0) j = WAYS[Math.floor(rnd() * WAYS.length)];
    if (f === 160) keys = [6]; else if (f === 170) keys = []; else if (f === 190) keys = [5]; else if (f === 200) keys = [];
    else if (f > 400 && f % 97 === 0) keys = [Math.floor(rnd() * 64)];
    else if (f > 400 && f % 97 === 8) keys = [];
    else if (f > 400 && f % 501 === 0) keys = [Math.floor(rnd() * 64), Math.floor(rnd() * 64)];
    else if (f > 400 && f % 501 === 30) keys = [];
    else if (f % 1300 === 700) keys = [61, 4];
    else if (f % 1300 === 710) keys = [];
    else if (f % 1300 === 760) keys = [4];
    else if (f % 1300 === 770) keys = [];
    INPUT.push({ joy: f < 230 ? 0x1F : f < 240 ? 0x0F : j, keys: keys.slice() });
  }
}
const STOPS = [0x1500, 0x2CD8, 0x2D0F, 0x1E2D, 0x25CF, 0x264A, 0x26AD, 0x2746, 0x2EA9, 0x2EAF, 0x2EBD, 0x1016, 0x28AC, 0x298B];
function machine(real) {
  const ram = RAM.slice();
  for (const [a, v] of AmcPlay.HANDOVER) ram[a] = v;
  const o = { ram, pc: 0x1000, port: { dir: 0x2F, data: 0x27 }, cia: true, collide: true };
  if (real) o.rom = { kernal };
  const m = new Machine(o);
  m.cpu.i = 0; m.cpu.sp = 0xF6;
  for (const [a, v] of [[0xDC02, 0xFF], [0xDC03, 0x00], [0xDC00, 0x7F], [0xDC04, 0x25], [0xDC05, 0x40], [0xDC0E, 0x11], [0xDC0D, 0x81]]) m.ioWrite(a, v);
  m.ioWrite(0xD011, 0x1B); m.ioWrite(0xD016, 0xC8); m.ioWrite(0xD018, 0x16);
  if (!real) {
    const K = Core.kernal;
    const env = (c) => ({ rd: (a) => c.rd(a & 0xFFFF), wr: (a, v) => c.wr(a & 0xFFFF, v & 255) });
    m.hooks[0xEA31] = (c) => { const e = env(c); c.cycles += K.udtim(e) + K.tail(e) - 22; c.pc = 0xEA81; return false; };
    m.hooks[0xEA34] = (c) => { c.cycles += K.tail(env(c)) - 22; c.pc = 0xEA81; return false; };
  }
  m.irqLog = []; m.onReturn = (mm, v, cyc) => { m.irqLog.push(cyc); };
  m.evl = []; m.inK = -1; m.c0 = m.cpu.cycles; m.snaps = [];
  for (const at of STOPS) {
    const h = m.hooks[at];
    m.hooks[at] = (c) => {
      let fresh = false;
      while (m.inK + 1 < INPUT.length && c.cycles >= m.c0 + (m.inK + 1) * FRAME) {
        const x = INPUT[++m.inK];
        m.joy1 = x.joy;
        for (const k of [...m.keys]) if (!x.keys.includes(k)) m.release(k);
        for (const k of x.keys) m.press(k);
        fresh = true;
      }
      m.evl.push([at, c.cycles, c.a, c.x, c.y, c.sp, m.ram[0xC5], m.ram[0x028D], m.ram[0xCB], m.ram[0xC6]].join(','));
      if (fresh) m.snaps.push({ at, cycles: c.cycles, ram: m.ram.slice(), sp: c.sp });
      return h ? h(c) : false;
    };
  }
  return m;
}
const A = machine(false), B = machine(true);
let bad = 0, events = 0, snaps = 0, irqs = 0, passes = 0;
for (let f = 0; f < FR && !bad; f++) {
  A.runFrames(1); B.runFrames(1);
  const n = Math.min(A.evl.length, B.evl.length);
  for (let i = 0; i < n && !bad; i++) if (A.evl[i] !== B.evl[i]) { console.log('frame', f, 'stop', events + i, 'model', A.evl[i], 'rom', B.evl[i], 'before', A.evl[i - 1]); bad++; }
  events += n; A.evl.splice(0, n); B.evl.splice(0, n);
  const s = Math.min(A.snaps.length, B.snaps.length);
  for (let i = 0; i < s && !bad; i++) {
    const sa = A.snaps[i], sb = B.snaps[i];
    for (let a = 0; a < 0x10000 && bad < 8; a++) {
      if (a >= 0x0100 && a <= 0x100 + sa.sp) continue;
      if (sa.ram[a] !== sb.ram[a]) { console.log('frame', f, 'at', sa.at.toString(16), '$' + a.toString(16), 'model', sa.ram[a], 'rom', sb.ram[a]); bad++; }
    }
  }
  snaps += s; A.snaps.splice(0, s); B.snaps.splice(0, s);
  const q = Math.min(A.irqLog.length, B.irqLog.length);
  for (let i = 0; i < q && !bad; i++) if (A.irqLog[i] !== B.irqLog[i]) { console.log('frame', f, 'interrupt', irqs + i, 'model', A.irqLog[i], 'rom', B.irqLog[i]); bad++; }
  irqs += q; A.irqLog.splice(0, q); B.irqLog.splice(0, q);
}
console.log((bad ? 'FAIL ' : 'ok   ') + `the copy of the KERNAL and the ROM over ${FR} frames: ${events} stops, ${snaps} comparisons of memory and ${irqs} interrupts the same`);
process.exit(bad ? 1 : 0);
