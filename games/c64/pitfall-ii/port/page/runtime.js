// The Play page's machine: the port (src/) run as the C64 would run the game, on chips of its own.
// It runs in the browser and in node (../test_play.js), and refers to nothing but PFPort, the
// port's groups, site/lib/c64.js (the frames), site/lib/collide.js (the sprite collisions) and
// site/lib/sid.js (voice 3's oscillator, which the eel's flicker reads). Adapted from
// games/c64/potty-pigeon/port/page/runtime.js.
//
//   const rt = PFPage.create({ data, cost })
//     data     the game's data as the page carries it (scripts/pack-data.js): the cartridge image
//              $8000-$BFFF with every byte of an instruction a zero, which is all the memory the
//              game reads before it writes (test/lib.js); the rest of memory starts at 0
//     cost     the pacing, fitted on the game (scripts/fit-cost.js, cost.json): { seg: { 'from>to':
//              cycles }, call: { routine: cycles }, irq: { 'irq_band:band': { own, writes } } }
//   rt.runFrame()      one frame of time: the program runs until the clock reaches the frame's end;
//                      returns the frame that ends there, for C64.renderFrame
//   rt.shown           that frame's number: the clock can be ahead of it
//   rt.input           { keys: Set of key names (kit/c64/machine.js's), joy: the joystick in port 1,
//                      active low; and as the game reads them, joyReads: its reads of port B, and
//                      keyReads: its reads of port A (the keys, scanned by driving port B) }
//   rt.onSid(f)        f(register, value, cycle) for every write to the SID
//   rt.restore(state, entry, from)   memory and chips from a state (rt.save(), or a machine saved
//                      by the tests, kit/c64/machine.js's save()), and the program started at
//                      entry(P), a generator, after the checkpoint at from
//
// The clock. A PAL machine: 312 lines of 63 cycles. Each stretch of the main program moves the
// clock on by its cost, and the raster's interrupts run on their lines when they fall due, their
// own time added; a turn of a polling loop (the raster waits, the wait for the bands, the start's
// test for PAL) moves the clock to the next line. A stretch costs what it cost the game: its own
// cycles (seg, by the checkpoints it runs between) and each routine the port called in it at its
// own cycles. The clock moves as the routines are called, not once at a stretch's end, so that the
// interrupts in the stretch see the memory as they would.
//
// The video chip's own cycles. Those are the processor's cycles; the clock gives the video chip
// the cycles it takes from the processor on top, as the beam passes the lines it takes them on,
// by kit/c64/machine.js's rule (dma): cycles 12-54 of a bad line, and five cycles from 55 + 2n on
// each of the 21 lines (42 Y-expanded) sprite n is fetched on. The game's cycles were timed with
// the same rule, and these taken out (scripts/time-stretches.js).
//
// The interrupt. irq_band, five a frame, one at each band's first line: each runs whole when it
// comes; its writes to the chips land on the cycles of their line the C64's did, measured on the
// game by band (cost.irq), so that the band's colours and sprites change where the game changes
// them; its length is the mean of the game's for that band. The game holds it off (SEI) while it
// starts; the port says where (P.sei, P.cli), and the flag changes once the stretch before is paid.
(function (root) {
'use strict';
const LINE = 63, LINES = 312, FRAME = LINE * LINES;
// the keys by the KERNAL's numbers (row x 8 + column), as kit/c64/machine.js names them
const KEY = {
  DEL: 0x00, RETURN: 0x01, RIGHT: 0x02, F7: 0x03, F1: 0x04, F3: 0x05, F5: 0x06, DOWN: 0x07,
  '3': 0x08, W: 0x09, A: 0x0A, '4': 0x0B, Z: 0x0C, S: 0x0D, E: 0x0E, LSHIFT: 0x0F,
  '5': 0x10, R: 0x11, D: 0x12, '6': 0x13, C: 0x14, F: 0x15, T: 0x16, X: 0x17,
  '7': 0x18, Y: 0x19, G: 0x1A, '8': 0x1B, B: 0x1C, H: 0x1D, U: 0x1E, V: 0x1F,
  '9': 0x20, I: 0x21, J: 0x22, '0': 0x23, M: 0x24, K: 0x25, O: 0x26, N: 0x27,
  '+': 0x28, P: 0x29, L: 0x2A, '-': 0x2B, '.': 0x2C, ':': 0x2D, '@': 0x2E, ',': 0x2F,
  '£': 0x30, '*': 0x31, ';': 0x32, HOME: 0x33, RSHIFT: 0x34, '=': 0x35, UP: 0x36, '/': 0x37,
  '1': 0x38, LEFT: 0x39, CTRL: 0x3A, '2': 0x3B, SPACE: 0x3C, CBM: 0x3D, Q: 0x3E, STOP: 0x3F,
};
// the raster's handler, by the address $0314 holds, and the byte that names its band
const IRQS = { 0x9DBC: 'irq_band' };
const BAND = { irq_band: 0x09 };
// the frames kept ahead of the one shown
const AHEAD = 12;
// the least a stretch between two checkpoints costs
const MIN_STRETCH = 6;
// a handler with no measured length (cost.irq): about the shortest band's
const IRQ_DEFAULT = 400;
const ENTRY = 0x8009;

function create(o) {
  const PF = root.PFPort;
  const M = new Uint8Array(new ArrayBuffer(0x10000));
  const colour = new Uint8Array(new ArrayBuffer(0x400));
  const vic = new Uint8Array(0x40), sidw = new Uint8Array(0x20), sidListeners = [];
  let cmp = 0, latch = 0, enable = 0;
  let pra = 0xFF, prb = 0xFF, ddra = 0, ddrb = 0, pra2 = 0x3F, ddra2 = 0x3F;
  const input = { keys: new Set(), joy: 0x1F, joyReads: 0, keyReads: 0 };
  const osc = root.C64Sid ? root.C64Sid.engine().createOsc('8580') : null;

  // ---- the clock, and the frames as the beam draws them
  let t = 0, lastLine = -1, irqsOn = false;
  let dma = { at: -1, holds: [], bad: false, rows: [0, 0, 0, 0, 0, 0, 0, 0] };
  const lineNow = () => Math.floor(t / LINE);
  const bank = () => 3 - ((pra2 | ~ddra2) & 3);
  // the byte the video chip reads at a in its bank: the character ROM, at $1000-$1FFF of banks 0
  // and 2, is never shown by this game (bank 1), and collides with nothing here
  const vmem = a => (!(bank() & 1) && a >= 0x1000 && a < 0x2000 ? 0 : M[bank() << 14 | a]);
  const collide = root.C64Collide ? root.C64Collide.create(vic, vmem, i => colour[i]) : null;
  const keep = {};
  const vm = root.C64 ? root.C64.videoMemory(M, colour, { keep, frames: AHEAD + 2 }) : null;
  let frameIdx = 0, cur = null;
  const done = [];
  function begin() {
    const f = vm ? vm.begin() : { mem: M.slice(), colour: colour.slice() };
    cur = { frame: frameIdx, vic: Array.from(vic.subarray(0, 47)), cia2: [pra2, ddra2], writes: [], mem: f.mem, colourMem: f.colour, keep };
  }
  function roll() {
    const ln = lineNow();
    while (lastLine < ln) { lastLine++; if (lastLine % LINES === cmp) latch |= 1; }
    if (collide) latch |= collide.irq(t);
    if (vm) vm.at(t, cur.writes, bank());
    while (t >= (frameIdx + 1) * FRAME) {
      done.push(cur); if (done.length > AHEAD) done.shift();
      frameIdx++;
      begin();
    }
  }

  // The video chip's next look at its registers or the start of its next hold, as a cycle
  function dmaNext() {
    const d = dma;
    if (d.at < 0) {
      const off = t % LINE;
      d.at = t - off + (off <= 11 ? 11 : off <= 54 ? 54 : LINE + 11);
      d.bad = (vic[0x11] & 0x10) !== 0;
    }
    return d.holds.length ? Math.min(d.at, d.holds[0][0]) : d.at;
  }
  // the hold or the look due by now: a hold moves the clock on by its length
  function dmaEvent() {
    const d = dma;
    if (d.holds.length && d.holds[0][0] === dmaNext()) {
      const [first, last] = d.holds.shift();
      t += last - first + 1;
      return;
    }
    const ls = d.at - d.at % LINE, ln = (ls / LINE) % LINES;
    if (d.at % LINE === 11) {
      if (ln === 0) d.bad = false;
      if (ln === 48 && (vic[0x11] & 0x10)) d.bad = true;
      if (d.bad && ln >= 48 && ln <= 247 && (ln & 7) === (vic[0x11] & 7)) d.holds.push([ls + 11, ls + 53]);
      d.at = ls + 54;
    } else {
      let hold = null;
      for (let n = 0; n < 8; n++) {
        if (!d.rows[n] && (vic[0x15] >> n & 1) && vic[1 + 2 * n] === (ln & 255)) d.rows[n] = vic[0x17] >> n & 1 ? 42 : 21;
        if (!d.rows[n]) continue;
        d.rows[n]--;
        const first = ls + 54 + 2 * n, last = first + 4;
        if (hold && first <= hold[1]) hold[1] = last;
        else { if (hold) d.holds.push(hold); hold = [first, last]; }
      }
      if (hold) d.holds.push(hold);
      d.at = ls + LINE + 11;
    }
  }
  // The processor's own cycles, at most own of them, until the clock reaches limit: the video
  // chip's holds on the way are added. Returns the own cycles left.
  function spend(own, limit) {
    for (;;) {
      const e = dmaNext();
      if (e <= t) { dmaEvent(); continue; }
      if (own <= 0 || t >= limit) return own;
      const s = Math.min(own, e - t, limit - t);
      t += s; own -= s;
    }
  }

  // ---- the chips
  // CIA 1's two ports, as the machine wires them: a key joins its row (port A) and its column (port
  // B), so a line driven low on one side pulls the other low; the joystick in port 1 pulls port B
  function portA() {
    let v = (pra | ~ddra) & 0xFF;
    const cols = (prb | ~ddrb) & 0xFF;
    for (const name of input.keys) {
      const k = KEY[name];
      if (k !== undefined && !(cols & (1 << (k & 7)))) v &= ~(1 << (k >> 3));
    }
    return v;
  }
  function portB() {
    let v = (prb | ~ddrb) & 0xFF;
    const rows = (pra | ~ddra) & 0xFF;
    for (const name of input.keys) {
      const k = KEY[name];
      if (k !== undefined && !(rows & (1 << (k >> 3)))) v &= ~(1 << (k & 7));
    }
    return v & (0xE0 | input.joy);
  }
  function ioRead(a) {
    if (a >= 0xD000 && a < 0xD400) {
      const r = a & 0x3F, ln = lineNow() % LINES;
      if (collide && (r === 0x1E || r === 0x1F)) return collide.read(r, t);
      if (r === 0x12) return ln & 255;
      if (r === 0x11) return (vic[0x11] & 0x7F) | ((ln >> 8) << 7);
      if (r === 0x19) { roll(); return latch | 0x70 | ((latch & enable) ? 0x80 : 0); }
      if (r === 0x1A) return enable | 0xF0;
      return vic[r];
    }
    if (a >= 0xD400 && a < 0xD800) {
      const r = a & 0x1F;
      if (r === 0x19 || r === 0x1A) return 0xFF;            // no paddles, as kit/c64/machine.js has it
      if (r === 0x1B) return osc ? osc.read(t) & 255 : (t * 7919 >> 3) & 255;
      return 0;
    }
    if (a >= 0xD800 && a < 0xDC00) return colour[a - 0xD800] | 0xF0;
    if (a >= 0xDC00 && a < 0xDD00) {
      const r = a & 15;
      if (r === 0) { input.keyReads++; return portA(); }
      if (r === 1) { input.joyReads++; return portB(); }
      if (r === 2) return ddra;
      if (r === 3) return ddrb;
      return 0;
    }
    if (a >= 0xDD00 && a < 0xDE00) {
      const r = a & 15;
      if (r === 0) return (pra2 | ~ddra2) & 0xFF;
      if (r === 2) return ddra2;
      return 0;
    }
    return 0;
  }
  function ioWrite(a, v) {
    v &= 255;
    if (irqBase >= 0 && a >= 0xD000 && a < 0xDC00) irqWrite(a);
    if (collide && ((a >= 0xD000 && a < 0xD400) || a === 0xDD00 || a === 0xDD02)) collide.to(t + 1);
    if (a >= 0xD000 && a < 0xD400) {
      const r = a & 0x3F;
      if (r < 47 && r !== 0x19 && r !== 0x1A) cur.writes.push([lineNow() % LINES, t % LINE + 1, 0xD000 + r, v]);
      if (r === 0x12) cmp = (cmp & 0x100) | v;
      else if (r === 0x11) {
        cmp = (cmp & 0xFF) | ((v & 0x80) << 1); vic[r] = v;
        if ((v & 0x10) && lineNow() % LINES === 48) dma.bad = true;
      }
      else if (r === 0x19) { roll(); latch &= ~v & 0x0F; }
      else if (r === 0x1A) enable = v & 0x0F;
      else vic[r] = v;
      return;
    }
    if (a >= 0xD400 && a < 0xD800) {
      sidw[a & 0x1F] = v;
      if (osc) osc.write(a & 0x1F, v, t);
      for (const f of sidListeners) f(a & 0x1F, v, t);
      return;
    }
    if (a >= 0xD800 && a < 0xDC00) { colour[a - 0xD800] = v & 15; return; }
    if (a >= 0xDC00 && a < 0xDD00) {
      const r = a & 15;
      if (r === 0) pra = v; else if (r === 1) prb = v; else if (r === 2) ddra = v; else if (r === 3) ddrb = v;
      return;
    }
    if (a >= 0xDD00 && a < 0xDE00) {
      const r = a & 15;
      if (r === 0 || r === 2) {
        if (r === 0) pra2 = v; else ddra2 = v;
        cur.writes.push([lineNow() % LINES, t % LINE + 1, a & 0xFFFF, v]);
      }
    }
  }
  const io = {
    read: ioRead, write: ioWrite,
    vicRead: r => ioRead(0xD000 | (r & 0x3F)), vicWrite: (r, v) => ioWrite(0xD000 | (r & 0x3F), v),
    sidRead: r => ioRead(0xD400 | (r & 0x1F)), sidWrite: (r, v) => ioWrite(0xD400 | (r & 0x1F), v),
    colourRead: i => colour[i & 0x3FF], colourWrite: (i, v) => ioWrite(0xD800 | (i & 0x3FF), v),
    ciaRead: r => ioRead(0xDC00 | (r & 0x0F)), ciaWrite: (r, v) => ioWrite(0xDC00 | (r & 0x0F), v),
    cia2Read: r => ioRead(0xDD00 | (r & 0x0F)), cia2Write: (r, v) => ioWrite(0xDD00 | (r & 0x0F), v),
    irqByte: a => irqByte(a),
    sei: () => flag(false), cli: () => flag(true),
  };

  // ---- the program, and what its stretches cost
  const P = PF.makePort(M, io);
  const model = o.cost || { seg: {}, call: {}, irq: {} };
  let calls = Object.create(null), counting = true, owed = 0;
  const GENERATOR = Object.getPrototypeOf(function* () {}).constructor;
  for (const name of Object.keys(model.call)) {
    const f = P[name];
    if (typeof f !== 'function' || name[0] === '#') continue;
    const c = model.call[name];
    P[name] = f instanceof GENERATOR
      ? function* (...a) { if (counting) called(name, c); return yield* f.apply(this, a); }
      : function (...a) { if (counting) called(name, c); return f.apply(this, a); };
  }
  // a routine called: what was called before it is paid for, once it comes to a line's time, so
  // that a long stretch (a new game's set-up, two frames) lets the interrupts in where they fall
  function called(name, c) {
    calls[name] = (calls[name] || 0) + 1;
    if (owed >= LINE) { const d = whole(callsCost()); if (d >= 1) advance(d); }
    owed += c;
  }
  // cycles as whole ones, the fractions the costs leave carried on to the next
  let frac = 0;
  function whole(c) { const v = c + frac, n = Math.floor(v); frac = v - n; return n; }
  function callsCost() {
    let c = owed;
    owed = 0;
    calls = Object.create(null);
    for (const k in P.N) { if (P.N[k]) c += (model.call['#' + k] || 0) * P.N[k]; P.N[k] = 0; }
    return c;
  }
  function cost(from, to) {
    return whole((model.seg[from.toString(16) + '>' + to.toString(16)] || 0) + callsCost());
  }
  // A byte the interrupt writes, read in the middle of a stretch: the clock first moves on by what
  // the stretch has cost so far, so that the interrupts due in that time have run
  function irqByte(a) {
    if (counting) { const c = whole(callsCost()); if (c >= 1) advance(c); }
    return M[a];
  }
  // the interrupt flag, changed once what the stretch has cost so far is paid
  function flag(on) {
    if (counting) { const c = whole(callsCost()); if (c >= 1) advance(c); }
    irqsOn = on;
  }

  // ---- the interrupt: the raster's, while the latch and enable bits are set and the flag lets it
  const pending = () => (latch & enable & 0x0F) !== 0;
  // a handler under way: the cycle it began on, its own cycles spent so far, its band's measured
  // writes and the next of them to match
  let irqBase = -1, irqSpent = 0, irqPlan = null, irqNext = 0;
  // a write to the chips by the handler: the clock moves to the cycle of the band's write to the
  // same register, the next in order, or four cycles on from the last write
  function irqWrite(a) {
    let n = irqSpent + 4;
    if (irqPlan) {
      const w = irqPlan.writes;
      for (let j = irqNext; j < w.length; j++) if (w[j][0] === a) { n = w[j][1]; irqNext = j + 1; break; }
    }
    if (n <= irqSpent) return;
    spend(n - irqSpent, Infinity); irqSpent = n;
    roll();
  }
  function runIrq() {
    const name = IRQS[M[0x0314] | M[0x0315] << 8];
    irqsOn = false;                        // the processor sets I as it takes the interrupt
    irqPlan = name ? model.irq[name + ':' + M[BAND[name]]] || null : null;
    counting = false; irqBase = t; irqSpent = 0; irqNext = 0;
    try {
      if (name) P[name]();
      else ioWrite(0xD019, 0x0F);          // no handler of the game's: the latch acknowledged
    } finally { counting = true; }
    const total = irqPlan ? irqPlan.own : IRQ_DEFAULT;
    if (total > irqSpent) spend(total - irqSpent, Infinity);
    irqBase = -1; irqPlan = null;
    irqsOn = true;                         // its CLI and RTI
    roll();
  }
  // the clock at which the beam next reaches the compare's line, or Infinity
  function nextIrq() {
    if (!(enable & 1) || cmp >= LINES) return Infinity;
    let L = Math.floor((lastLine + 1) / LINES) * LINES + cmp;
    if (L <= lastLine) L += LINES;
    return L * LINE;
  }
  // dt of the processor's cycles: the interrupts that fall due and the video chip's holds take
  // their time on top; but for a wait (to), dt on the clock, which ends there whatever runs on the
  // way. No further than the clock's limit: what is left of dt
  function advance(dt, to, limit = Infinity) {
    let own = to ? Infinity : dt;
    const end = Math.min(to ? t + dt : Infinity, limit);
    for (;;) {
      if (irqsOn && pending()) { runIrq(); continue; }
      own = spend(own, Math.min(nextIrq(), end));
      roll();
      if (own <= 0 || t >= end) return own;
    }
  }

  let it = null, lastCp = null;
  // What the program owes the clock at its last yield: the work's cycles (debt; -1, none to pay),
  // then the next line ({ next }). The clock pays them up to the end of the frame it runs to and
  // goes on with the rest in the next, before the program goes on.
  let debt = -1, wait = null;
  function pay(limit) {
    if (debt >= 0) { debt = advance(debt, false, limit); if (debt > 0) return false; debt = -1; }
    if (!wait) return true;
    if (wait.next) wait = { clock: (lineNow() + 1) * LINE };
    if (wait.clock > limit) { if (limit > t) advance(limit - t, true); return false; }
    if (wait.clock > t) advance(wait.clock - t, true);
    wait = null;
    return true;
  }
  function step(limit) {
    if (!pay(limit)) return;
    const r = it.next();
    if (r.done) throw new Error('the program ended');
    const y = r.value;
    if (y && y.cp !== undefined) {
      // a checkpoint
      debt = (lastCp === null ? whole(callsCost()) : Math.max(MIN_STRETCH, cost(lastCp, y.cp))) + (y.cycles || 0);
      lastCp = y.cp;
    } else if (y && y.cycles !== undefined) {
      debt = Math.max(1, whole(callsCost()) + y.cycles);
    } else {
      // a turn of a polling loop: what the stretch has cost so far, then on to the next line
      const c = whole(callsCost());
      debt = c >= 1 ? c : -1;
      wait = { next: true };
    }
    pay(limit);
  }
  let target = null;
  function runUntil(until) {
    let guard = 0;
    while (t < until) {
      step(until);
      if (++guard > 2e6) throw new Error('runUntil: no progress');
    }
  }
  function frameAt(n) {
    if (!done.length) return undefined;
    const i = n - done[0].frame;
    return done[Math.max(0, Math.min(done.length - 1, i))];
  }
  function runFrame() {
    if (target === null) target = t;
    target += FRAME;
    if (t < target) runUntil(target);
    return frameAt(Math.floor(target / FRAME) - 1);
  }

  const b64 = s => typeof Buffer !== 'undefined' ? new Uint8Array(Buffer.from(s, 'base64')) : Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const toB64 = a => typeof Buffer !== 'undefined' ? Buffer.from(a).toString('base64') : btoa(Array.from(a, c => String.fromCharCode(c)).join(''));
  // the machine's state, for a level picker's start (memory, colour RAM, the chips and the clock)
  function save() {
    return { ram: toB64(M), colour: toB64(colour), vic: Array.from(vic), sidw: Array.from(sidw), cmp, latch, enable,
      pra, prb, ddra, ddrb, pra2, ddra2, t, lastLine, irqsOn, dma: JSON.parse(JSON.stringify(dma)),
      collide: collide && collide.save ? collide.save() : null };
  }
  function restore(s, entry, from) {
    M.set(b64(s.ram)); colour.set(b64(s.colour).subarray(0, 0x400));
    for (let r = 0; r < 0x40; r++) vic[r] = s.vic[r] || 0;
    for (let r = 0; r < 0x20; r++) sidw[r] = s.sidw ? s.sidw[r] : 0;
    cmp = s.cmp; latch = s.latch; enable = s.enable;
    pra = s.pra; prb = s.prb; ddra = s.ddra; ddrb = s.ddrb;
    if (s.pra2 !== undefined) { pra2 = s.pra2; ddra2 = s.ddra2; }
    if (s.cpu) { M[0] = s.cpu.pdir; M[1] = s.cpu.pdata; }
    t = s.t !== undefined ? s.t : s.cpu.cycles; lastLine = s.lastLine; target = null;
    dma = s.dma ? JSON.parse(JSON.stringify(s.dma)) : { at: -1, holds: [], bad: false, rows: [0, 0, 0, 0, 0, 0, 0, 0] };
    if (collide) { if (s.collide && collide.load) collide.load(s.collide); else collide.at(t); }
    irqsOn = s.irqsOn !== undefined ? !!s.irqsOn : !(s.cpu.p & 4);
    irqBase = -1; irqPlan = null; counting = true; frac = 0;
    frameIdx = Math.floor(t / FRAME);
    if (vm) vm.at(-1, [], 0);
    done.length = 0; begin();
    it = entry(P); lastCp = from === undefined ? null : from; calls = Object.create(null); owed = 0; debt = -1; wait = null;
    for (const k in P.N) P.N[k] = 0;
  }
  // the start: the cartridge image at $8000, every other byte 0, the chips as at power-on but the
  // processor port, and the program at cold_start
  function start() {
    const ram = new Uint8Array(0x10000);
    ram.set(b64(o.data.image), o.data.at);
    ram[0] = 0x2F; ram[1] = 0x36;
    restore({ ram: toB64(ram), colour: toB64(new Uint8Array(0x400)), vic: new Array(0x40).fill(0), sidw: null, cmp: 0, latch: 0, enable: 0,
      pra: 0xFF, prb: 0xFF, ddra: 0, ddrb: 0, pra2: 0x3F, ddra2: 0x3F, t: 0, lastLine: -1, irqsOn: false }, p => p.main(), ENTRY);
  }
  start();
  return {
    M, colour, vic, sidw, input, KEY, P,
    get t() { return t; }, get frame() { return frameIdx; }, get target() { return target; },
    get shown() { return target === null ? frameIdx - 1 : Math.floor(target / FRAME) - 1; },
    get irqsOn() { return irqsOn; }, get lastCp() { return lastCp; },
    runFrame, runUntil, restore, save, start,
    lastFrame: () => (target === null ? done[done.length - 1] : frameAt(Math.floor(target / FRAME) - 1)),
    frameAt: n => (n === frameIdx ? cur : frameAt(n)),
    onSid: f => sidListeners.push(f),
  };
}
root.PFPage = { create, LINE, LINES, FRAME, KEY, IRQS };
})(typeof window !== 'undefined' ? window : globalThis);
