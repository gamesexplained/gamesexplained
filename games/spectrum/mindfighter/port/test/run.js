'use strict';
// The port run on its own, as the page runs it: its yields timed by a frame clock, the frame's
// interrupt (MASK-INT) at each 69,888 T-states, the keys from a script. For trying the port by
// hand while it is written: node port/test/run.js [48|128] "text typed" ... > screenshots in /tmp.
const path = require('path');
const lib = require('./lib.js');
const { KEY, loadSna, Banks128 } = require(path.join(lib.ROOT, 'kit/spectrum/machine.js'));

function tapeOf(files, saves) {
  return {
    find: name => (files[name] ? { bytes: files[name] } : saves[name] || null),
    save: (flag, bytes) => {
      if (flag === 0) saves._h = bytes;
      else { const h = saves._h, n = String.fromCharCode(...h.subarray(1, 11)).replace(/ +$/, ''); saves[n] = { header: h, bytes }; }
    },
  };
}
function makeRun({ model = 48, sna } = {}) {
  const MF = lib.loadPort();
  const s = loadSna(path.join(lib.W, sna || (model === 128 ? 'entry128-89f0.sna' : 'entry-89f0.sna')));
  const M = s.ram;
  const held = new Set();
  const io = {
    in: p => {
      let v = 0xFF;
      for (const k of held) if (!((p >> 8) & (1 << (k >> 3)))) v &= ~(1 << (k & 7));
      return v | 0x40;
    },
    out: (p, v) => {
      if (mem && !(p & 0x8002)) mem.page(v & 7);
      if ((p & 0xC002) === 0xC000) ay.sel = v & 15;
      else if ((p & 0xC002) === 0x8000) ay.regs[ay.sel] = v;
    },
  };
  const ay = { sel: 0, regs: new Uint8Array(16) };
  io.in = (inK => p => ((p & 0xC002) === 0xC000 && model === 128 ? (ay.sel < 14 ? ay.regs[ay.sel] : 0xFF) : inK(p)))(io.in);
  const mem = model === 128 ? new Banks128(M, s.banks, s.paging & 7) : null;
  const saves = {};
  io.tape = tapeOf(lib.wl.FILES, saves);
  const P = MF.makePort(M, io, { rom: lib.romAll(model), model, sp: s.regs.sp });
  P.mem = mem;
  const g = P.MAIN();
  const R = { P, M, held, saves, frames: 0, t: 0, ended: null };
  const FRAME = 69888;
  let next = FRAME, v;
  R.runFrames = n => {
    const end = R.frames + n;
    while (R.frames < end && !R.ended) {
      const r = g.next(v); v = undefined;
      if (r.done) { R.ended = r.value || 'done'; break; }
      const y = r.value;
      if (y && y.halt) R.t = next;
      else if (y && y.tstates !== undefined) R.t += y.tstates;
      else if (y && y.cp !== undefined) R.t += 100;
      else R.t += 224;
      while (R.t >= next) { P.MASK_INT(); next += FRAME; R.frames++; }
    }
  };
  return R;
}
const CHARS = { ' ': ['SPACE'], '\n': ['ENTER'] };
function keysFor(ch) {
  if (CHARS[ch]) return CHARS[ch];
  if (/^[a-uw-z0-9]$/i.test(ch)) return [ch.toUpperCase()];
  const sym = { '.': 'M', ',': 'N', '"': 'P', "'": '7', '?': 'C', '!': '1', '-': 'J' }[ch];
  if (sym) return ['SYMBOL', sym];
  const caps = { '\b': '0', '<': '5', '>': '8', '^': '7', 'v': '6', '\u0007': '1' }[ch];
  if (caps) return ['CAPS', caps];
  throw new Error('no key for ' + JSON.stringify(ch));
}
function type(R, text, hold = 4, gap = 8) {
  for (const ch of text) {
    for (const k of keysFor(ch)) R.held.add(KEY[k]);
    R.runFrames(hold); R.held.clear(); R.runFrames(gap);
  }
}
// The machine stops a frame inside its interrupt's KEY-SCAN: keys change 2,000 T-states later,
// where the port's page changes them too (between interrupts)
function typeM(m, text, hold = 4, gap = 8) {
  for (const ch of text) {
    m.runTStates(2000);
    for (const k of keysFor(ch)) m.press(k);
    m.runFrames(hold); m.releaseAll(); m.runFrames(gap);
  }
}
module.exports = { makeRun, type, typeM, keysFor, tapeOf };
if (require.main === module) {
  const model = +(process.argv[2] || 48);
  const R = makeRun({ model });
  R.runFrames(300); lib.wl.png(R.M, '/tmp/run-0.png');
  let i = 1;
  for (const t of process.argv.slice(3)) { type(R, t); R.runFrames(150); lib.wl.png(R.M, '/tmp/run-' + i++ + '.png'); }
  console.log('frames', R.frames, 'ended', R.ended);
}
