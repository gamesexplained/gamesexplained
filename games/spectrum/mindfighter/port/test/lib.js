'use strict';
// The tests' shared pieces: the port loaded from src/, the game's code run on the kit's Z80, and
// what comes from outside the repository, the ROMs and the contributor's tape (wl.js).
const fs = require('fs'), path = require('path');
const GAME = path.resolve(__dirname, '../..');
const ROOT = path.resolve(GAME, '../../..');
const { CPU } = require(path.join(ROOT, 'kit/spectrum/z80.js'));
const W = path.join(GAME, 'work');
const wl = require('./wl.js');
const SRC = ['core.js', 'rom.js', 'g-text.js', 'g-input.js', 'g-interp.js', 'g-parse.js', 'g-pics.js', 'g-tape.js', 'g-main.js'];
function loadPort() {
  delete globalThis.MFGroups;
  for (const f of SRC) {
    const p = path.join(GAME, 'port/src', f);
    if (!fs.existsSync(p)) continue;
    delete require.cache[require.resolve(p)];
    require(p);
  }
  return globalThis.MFPort;
}
// The ROM excerpt: the whole ROM in the tests (the page's excerpt is checked against it apart)
function romAll(model) {
  const r = model === 128 ? wl.rom128().subarray(0x4000) : wl.rom48();
  const o = {}; for (let i = 0; i < 0x4000; i++) o[i] = r[i];
  if (!process.env.ROMLOG) return o;
  // ROMLOG=file: every ROM address the port reads, added to the file at exit (for the excerpt)
  const seen = romSeen[model] = romSeen[model] || new Set();
  return new Proxy(o, { get: (t, k) => { seen.add(+k); return t[k]; } });
}
const romSeen = {};
if (process.env.ROMLOG) process.on('exit', () => {
  const fs = require('fs');
  let old = {};
  try { old = JSON.parse(fs.readFileSync(process.env.ROMLOG, 'utf8')); } catch (e) { /* none yet */ }
  for (const m of Object.keys(romSeen)) old[m] = [...new Set([...(old[m] || []), ...romSeen[m]])].sort((a, b) => a - b);
  fs.writeFileSync(process.env.ROMLOG, JSON.stringify(old));
});
// Run the game's (or the ROM's) routine at addr on mem (a 64 KB copy with the ROM in it) as if
// CALLed, with io for its ports; until it returns to the sentinel. Returns the CPU.
function call(mem, addr, regs = {}, io = {}, max = 5e6) {
  const cpu = new CPU(mem, { io: { in: p => (io.in ? io.in(p) : 0xFF), out: (p, v) => { if (io.out) io.out(p, v); } } });
  cpu.setRegs(Object.assign({ sp: 0xFF00, iy: 0x5C3A, ix: 0x8C93, iff1: 0, iff2: 0, im: 1 }, regs, { pc: addr }));
  const SENT = 0x0000;
  cpu.sp = (cpu.sp - 2) & 0xFFFF; mem[cpu.sp] = 0xFE; mem[cpu.sp + 1] = 0xFF;   // return to $FFFE
  const top = cpu.sp;
  let n = 0;
  while (!(cpu.pc === 0xFFFE && cpu.sp === ((top + 2) & 0xFFFF))) {
    if (cpu.halted) throw new Error('halted at ' + cpu.pc.toString(16));
    cpu.step();
    if (++n > max) throw new Error('call $' + addr.toString(16) + ': too long, at $' + cpu.pc.toString(16));
  }
  return cpu;
}
function diff(a, b, from = 0x4000, to = 0xFFFF, skip = () => false) {
  const out = [];
  for (let i = from; i <= to; i++) if (a[i] !== b[i] && !skip(i)) out.push(i);
  return out;
}
const hex = (v, n = 4) => '$' + (v >>> 0).toString(16).toUpperCase().padStart(n, '0');
module.exports = { GAME, ROOT, W, wl, loadPort, romAll, call, diff, hex, CPU };
