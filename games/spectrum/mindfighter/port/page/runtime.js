// The Play page's machine: the port (src/) run as a ZX Spectrum would run the game, on chips of its
// own. It runs in the browser and in node (../../test_play.js), and refers to nothing but MFPort
// and the port's groups.
//
//   const rt = MFPage.create({ data, rom, cost, model, tape })
//     data   the page's data (scripts/pack-data.js): for each model (48, 128) the machine at the
//            engine's first instruction ($89F0): ram, the 48 KB from $4000 as base64, every byte
//            of the engine's code and of the loader a zero (blank, the runs left out, [[address,
//            length], ...]), sp, and on the 128 paging (the byte last written to $7FFD); and
//            files, the story's files as the cassette holds them, by name ({ 'MINDF000.A':
//            base64, ... })
//     rom    the ROM bytes the port reads ({ address: byte }, from rom-excerpt.json: MFPort.romFrom)
//     cost   the pacing (scripts/profile.js, cost.json), a model for each machine, { 48: model, 128:
//            model }, of which the page takes its own; a model is { call: { routine: T-states a call,
//            '#' and a count the port keeps of its work, P.N: T-states each, such as '#condact' a
//            condact run, '#slide' a pass of a picture's slide }, seg: { 'from>to': T-states }, or
//            null when every T-state is a routine's, irq: T-states the frame's interrupt takes }
//     model  48 or 128
//     tape   the cassette's saves, { find(name), save(name, header, bytes) } (optional: kept in
//            memory otherwise); the story's own files are always found
//   rt.runFrame()     one frame of time: the program runs until the clock reaches the frame's end;
//                     gives { frame, screen (the 6,912 bytes), border, flash }
//   rt.input.keys     the Set of keys held, by name (KEY, below)
//   rt.onBeep(f)      f(level, T-state) for each change of the beeper (bit 4 of port $FE)
//   rt.onCheckpoint(f) f(address, T-state) at each of the main loop's checkpoints, once the clock
//                     has paid for the stretch that led there
//   rt.onEnd(f)       f(why) when the program ends: the machine reset (END answered no, a part
//                     that would not load) or the game ran its flags as code (the exit icon with no
//                     line to go back to); the page starts the game again
//   rt.restart()      the machine at the hand-over again, the saves kept
//   rt.missing        the stretches met that the cost model has no figure for, 'from>to' in hex
//   rt.searching      while the tape runs, the name of the file it is being searched for and does not
//                     hold (the ROM reads on until BREAK), else null
//
// The clock. A 48K's frame is 69,888 T-states, a 128's 70,908. The frame's interrupt (IM 1, the
// ROM's MASK-INT: the frame counter and the keyboard) runs at each frame's start whenever the
// interrupts are on: the port's { tstates, di } (the tape, the beeper) runs with them off, and a
// frame start that passes meanwhile is lost, as on the machine. A HALT moves the clock to the next
// frame's start. A stretch between two checkpoints, or a checkpoint and a HALT's exit (the port's
// { halt, at } names it), costs what the game's took (seg), plus each routine the port calls in it
// at its own cost (call) and each unit of work the port counts; a turn of a polling loop (a bare
// yield: the wait for a key) pays what is owed and moves on to the next line.
(function (root) {
'use strict';
// the keys by half-row and bit (half-row x 8 + bit), as kit/spectrum/machine.js names them
const KEY = {
  CAPS: 0x00, Z: 0x01, X: 0x02, C: 0x03, V: 0x04,
  A: 0x08, S: 0x09, D: 0x0A, F: 0x0B, G: 0x0C,
  Q: 0x10, W: 0x11, E: 0x12, R: 0x13, T: 0x14,
  '1': 0x18, '2': 0x19, '3': 0x1A, '4': 0x1B, '5': 0x1C,
  '0': 0x20, '9': 0x21, '8': 0x22, '7': 0x23, '6': 0x24,
  P: 0x28, O: 0x29, I: 0x2A, U: 0x2B, Y: 0x2C,
  ENTER: 0x30, L: 0x31, K: 0x32, J: 0x33, H: 0x34,
  SPACE: 0x38, SYMBOL: 0x39, M: 0x3A, N: 0x3B, B: 0x3C,
};
// the port's helpers, which are not routines of the game: the page costs none of them
const HELPERS = new Set(['w', 'setw', 'romByte', 'irqByte', 'store', 'count', 'isp', 'MAIN']);
const MIN_STRETCH = 10;
const b64 = s => typeof Buffer !== 'undefined' ? new Uint8Array(Buffer.from(s, 'base64')) : Uint8Array.from(atob(s), c => c.charCodeAt(0));
const GENERATOR = Object.getPrototypeOf(function* () {}).constructor;
const wrap = (f, call) => f instanceof GENERATOR
  ? function* (...a) { call(); return yield* f.apply(this, a); }
  : function (...a) { call(); return f.apply(this, a); };

// The 128's memory: eight banks of 16 KB, bank 5 at $4000, 2 at $8000 and the one $7FFD names
// at $C000 (P.mem.page, as the game's writes to the port make it)
class Banks {
  constructor(M, paged) { this.M = M; this.banks = []; for (let i = 0; i < 8; i++) this.banks.push(new Uint8Array(0x4000)); this.cur = paged & 7; }
  page(n) {
    n &= 7;
    if (n === this.cur) return;
    this.banks[this.cur].set(this.M.subarray(0xC000));
    this.M.set(this.banks[n], 0xC000);
    this.cur = n;
  }
}

function create(o) {
  const MF = root.MFPort;
  const model = o.model === 128 ? 128 : 48;
  const FRAME = model === 128 ? 70908 : 69888, LINE = model === 128 ? 228 : 224;
  const D = o.data[model];
  const files = {};
  for (const [name, b] of Object.entries(o.data.files)) files[name] = b64(b);
  const saves = {};
  const userTape = o.tape || { find: n => saves[n] || null, save: (n, h, b) => { saves[n] = { header: h, bytes: b }; } };
  const input = { keys: new Set() };
  const beepers = [], enders = [], cps = [], missing = new Set();
  const cost = (o.cost && o.cost[model]) || { call: {}, seg: {}, irq: 0 };
  let M, P, it, mem, border, ear, t, nextIrq, frameIdx, lastCp, owed, di, searching, header, onTape;

  const io = {
    in(port) {
      if (model === 128 && (port & 0xC002) === 0xC000) return ay.sel < 14 ? ay.regs[ay.sel] : 0xFF;
      if (port & 1) return 0xFF;
      const high = port >> 8;
      let v = 0x1F;
      for (const name of input.keys) {
        const k = KEY[name];
        if (k !== undefined && !(high & (1 << (k >> 3)))) v &= ~(1 << (k & 7));
      }
      return 0xA0 | v;
    },
    out(port, v, at) {
      if (model === 128 && !(port & 0x8002)) { mem.page(v & 7); return; }
      if (model === 128 && (port & 0xC002) === 0xC000) { ay.sel = v & 15; return; }
      if (model === 128 && (port & 0xC002) === 0x8000) { ay.regs[ay.sel] = v; return; }
      if (port & 1) return;
      border = v & 7;
      const e = (v >> 4) & 1;
      if (e !== ear) { const when = t + owed + (at || 0); for (const f of beepers) f(e, when); }
      ear = e;
    },
    irqByte: a => M[a],
    store: (a, v) => { M[a] = v; },
    tape: {
      // the story's files, then the player's saves; a name the tape has neither of is searched for
      // until BREAK, as the ROM does with a tape that lacks it
      find(name) {
        if (files[name]) { searching = null; return { bytes: files[name] }; }
        const s = userTape.find(name);
        if (s) { searching = null; return s; }
        searching = name;
        return null;
      },
      save(flag, bytes) {
        if (flag === 0) { header = Uint8Array.from(bytes); return; }
        const name = String.fromCharCode(...header.subarray(1, 11)).replace(/ +$/, '');
        userTape.save(name, header, Uint8Array.from(bytes));
      },
    },
  };
  const ay = { sel: 0, regs: new Uint8Array(16) };

  function owe(n) { owed += n; }
  function pay() { if (owed) { const n = owed; owed = 0; advance(n); } }
  function advance(n) {
    t += n;
    while (t >= nextIrq) {
      frameIdx++;
      if (!di) { P.MASK_INT(); t += cost.irq || 0; }
      nextIrq += FRAME;
    }
  }
  function segCost(from, to) {
    const k = from.toString(16) + '>' + to.toString(16);
    if (!cost.seg) return 0;                             // a model measured routine by routine
    if (!(k in cost.seg)) { missing.add(k); return LINE; }
    return cost.seg[k];
  }

  function boot() {
    M = new Uint8Array(0x10000);
    M.set(b64(D.ram), 0x4000);
    mem = model === 128 ? new Banks(M, D.paging) : null;
    border = 0; ear = 0; t = 0; nextIrq = FRAME; frameIdx = 0; lastCp = null; owed = 0; di = false; searching = null; onTape = false;
    P = MF.makePort(M, io, { rom: o.rom, model, sp: D.sp });
    P.mem = mem;
    for (const name of Object.keys(P)) {
      if (HELPERS.has(name) || typeof P[name] !== 'function' || !(name in cost.call)) continue;
      const c = cost.call[name];
      P[name] = wrap(P[name], () => owe(c));
    }
    it = P.MAIN();
  }
  function step() {
    const r = it.next();
    if (r.done) {
      const why = r.value === P.CRASH ? 'crash' : 'reset';
      for (const f of enders) f(why);
      boot();
      return;
    }
    const y = r.value;
    onTape = !!(y && y.tstates >= 1e6);
    for (const k in P.N) if (P.N[k]) { owe(P.N[k] * (cost.call['#' + k] || 0)); P.N[k] = 0; }
    if (y && y.cp !== undefined) {
      const c = lastCp === null ? 0 : Math.max(MIN_STRETCH, segCost(lastCp, y.cp));
      lastCp = y.cp;
      owe(c); pay();
      for (const f of cps) f(y.cp, t);
    } else if (y && y.halt) {
      if (y.at !== undefined) { if (lastCp !== null) owe(segCost(lastCp, y.at)); lastCp = y.at; }
      pay();
      if (t < nextIrq) advance(nextIrq - t);
    } else if (y && y.tstates !== undefined) {
      pay();
      if (y.di) { di = true; advance(y.tstates); di = false; } else advance(y.tstates);
    } else {
      pay();
      advance(LINE - (t % LINE) || LINE);
    }
  }
  let target = null;
  function runFrame() {
    if (target === null) target = t;
    target += FRAME;
    let guard = 0;
    while (t < target) { step(); if (++guard > 5e6) throw new Error('runFrame: no progress'); }
    return { frame: frameIdx, screen: M.subarray(0x4000, 0x5B00), border, flash: (frameIdx >> 4) & 1 };
  }
  boot();
  return {
    get M() { return M; }, get P() { return P; }, input, KEY, missing, model,
    get t() { return t; }, get frame() { return frameIdx; }, get border() { return border; },
    get searching() { return onTape ? searching : null; },
    runFrame, step, restart: () => { boot(); target = null; },
    onBeep: f => beepers.push(f), onEnd: f => enders.push(f), onCheckpoint: f => cps.push(f),
    FRAME,
  };
}
root.MFPage = { create, KEY, HELPERS };
})(typeof window !== 'undefined' ? window : globalThis);
