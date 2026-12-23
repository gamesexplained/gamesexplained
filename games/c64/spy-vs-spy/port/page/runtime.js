// The Play page's machine: the port (src/) run as an NTSC C64 would run the game, on chips of its own.
// It runs in the browser and in node (../../test_play.js), and refers to nothing but SpyPort, the
// port's groups and site/lib/c64.js (the frames).
//
//   const rt = SpyPage.create({ data, cost })
//     data     the machine at the game's first instruction ($6600), in the form kit/c64/machine.js
//              saves one; scripts/pack-data.js makes it from the listing, the game's code left out
//     cost     the pacing, measured on the game (scripts/time-routines.js, cost.json): { call:
//              { routine or '#count': cycles }, seg: { 'from>to': cycles } }
//     wait     true to start with the game's own eight seconds of waiting
//     line     the raster line the game reads for its random numbers, for a test that gives the
//              game's own code the same
//   rt.runFrame()      one frame of time: the program runs until the clock reaches the frame's end;
//                      returns the frame that ends there, for C64.renderFrame
//   rt.shown           that frame's number: the clock can be ahead of it
//   rt.input           { keys: Set of key names (kit/c64/machine.js's), joy, joy1: the joysticks in
//                      ports 2 and 1, active low }
//   rt.onSid(f)        f(register, value, cycle) for every write to the SID
//   rt.frameAt(n)      frame n, under way or among the last finished, with its memory as it began
//
// The clock. An NTSC machine (the 6567R8): 263 lines of 65 cycles. The main program's work moves it
// on by what the same work cost the game: each stretch between two checkpoints its own cycles (seg),
// each routine the port calls the cycles of that routine (call), with the lines and bytes it draws
// counted (P.N), and each busy wait its length (own). It moves as the routines are called, so an
// interrupt due in the middle of a stretch comes between two of them. A turn of a loop that polls
// the raster or the keys moves the clock to the next line. The video chip takes its cycles on top,
// as the beam passes the lines it takes them on (kit/c64/machine.js's rule, dma).
//
// The interrupts are the raster's, through the vector the game keeps at $FFFE. The handler's time
// passes as it runs: its own cycles as it counts them (P.tick), and those of the routines it calls.
(function (root) {
'use strict';
const LINE = 65, LINES = 263, FRAME = LINE * LINES, SPRITES = LINE - 9;   // SPRITES: the line's first cycle but one that sprites can take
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
const LATENCY = 2, START = 0x6600;
const AHEAD = 60;                                  // the frames kept behind the clock: more than an embassy takes to build

function create(o) {
  const FP = root.SpyPort;
  const M = new Uint8Array(new ArrayBuffer(0x10000)), colour = new Uint8Array(new ArrayBuffer(0x400));
  const vic = new Uint8Array(0x40), sidw = new Uint8Array(0x20), sidListeners = [];
  let cmp = 0, latch = 0, enable = 0;
  let pra = 0x7F, ddra = 0xFF, ddrb = 0, pra2 = 0x3F, ddra2 = 0x3F;
  const input = { keys: new Set(), joy: 0x1F, joy1: 0x1F };

  // ---- the clock, and the frames as the beam draws them
  let t = 0, lastLine = -1, irqsOn = false, depth = 0;
  let dma = { at: -1, holds: [], bad: false, rows: [0, 0, 0, 0, 0, 0, 0, 0] };
  const bank = () => 3 - ((pra2 | ~ddra2) & 3);
  const keep = {};
  const vm = root.C64.videoMemory(M, colour, { keep, frames: AHEAD + 2, lines: LINES, cycles: LINE });
  let frameIdx = 0, cur = null;
  const done = [];
  function begin() {
    const f = vm.begin();
    cur = { frame: frameIdx, lines: LINES, cycles: LINE, vic: Array.from(vic.subarray(0, 47)), cia2: [pra2, ddra2], writes: [], mem: f.mem, colourMem: f.colour, keep };
  }
  let looked = 0;
  // the lines the clock has passed (the raster latch set on the compare's) and the frames it has
  // finished
  function roll() {
    const ln = Math.floor(t / LINE);
    if (lastLine < ln) {
      while (lastLine < ln) { lastLine++; if (lastLine % LINES === cmp) latch |= 1; }
      // the changes to what the video chip reads: the map is copied as the beam goes down it
      if (ln - looked >= 4 || t >= (frameIdx + 1) * FRAME) { vm.at(t, cur.writes, bank()); looked = ln; }
    }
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
      d.at = t - off + (off <= 11 ? 11 : off <= SPRITES ? SPRITES : LINE + 11);
      d.bad = (vic[0x11] & 0x10) !== 0;
    }
    return d.holds.length ? Math.min(d.at, d.holds[0][0]) : d.at;
  }
  // the hold or the look due by now: a hold moves the clock on by its length
  function dmaEvent() {
    const d = dma;
    if (d.holds.length && d.holds[0][0] === dmaNext()) { const [first, last] = d.holds.shift(); t = Math.max(t, last + 1); return; }
    const ls = d.at - d.at % LINE, ln = (ls / LINE) % LINES;
    if (d.at % LINE === 11) {
      if (ln === 0) d.bad = false;
      if (ln === 48 && (vic[0x11] & 0x10)) d.bad = true;
      if (d.bad && ln >= 48 && ln <= 247 && (ln & 7) === (vic[0x11] & 7)) d.holds.push([ls + 11, ls + 53]);
      d.at = ls + SPRITES;
    } else {
      let hold = null;
      for (let n = 0; n < 8; n++) {
        if (!d.rows[n] && (vic[0x15] >> n & 1) && vic[1 + 2 * n] === (ln & 255)) d.rows[n] = vic[0x17] >> n & 1 ? 42 : 21;
        if (!d.rows[n]) continue;
        d.rows[n]--;
        const first = ls + SPRITES + 2 * n, last = first + 4;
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

  // ---- the chips, by address
  function ioRead(a) {
    if (a < 0xD400) {
      const r = a & 0x3F, ln = Math.floor(t / LINE) % LINES;
      if (r === 0x12) return ln & 255;
      if (r === 0x11) return (vic[0x11] & 0x7F) | ((ln >> 8) << 7);
      if (r === 0x19) { roll(); return latch | 0x70 | ((latch & enable) ? 0x80 : 0); }
      if (r === 0x1A) return enable | 0xF0;
      return vic[r];
    }
    if (a < 0xD800) return 0;                      // the game reads nothing of the SID
    if (a < 0xDC00) return colour[a - 0xD800] | 0xF0;
    const r = a & 15;
    if (a < 0xDD00) {
      if (r === 0) return (ddra ? (pra | ~ddra) & 0xFF : 0xE0 | input.joy) & (0xE0 | input.joy);
      if (r === 1) {
        let v = 0xFF;
        const rows = ddra ? pra & ddra : 0xFF;
        for (const name of input.keys) { const k = KEY[name]; if (k !== undefined && !(rows & (1 << (k >> 3)))) v &= ~(1 << (k & 7)); }
        return v & (0xE0 | input.joy1);
      }
      if (r === 2) return ddra;
      if (r === 3) return ddrb;
      return 0;
    }
    if (r === 0) return (pra2 | ~ddra2) & 0xFF;
    if (r === 2) return ddra2;
    return 0;
  }
  const note = (a, v) => { roll(); cur.writes.push([Math.floor(t / LINE) % LINES, t % LINE + 1, a, v]); };
  function ioWrite(a, v) {
    v &= 255;
    if (a < 0xD400) {
      const r = a & 0x3F;
      if (r < 47 && r !== 0x19 && r !== 0x1A) note(0xD000 + r, v);
      if (r === 0x12) cmp = (cmp & 0x100) | v;
      else if (r === 0x11) {
        cmp = (cmp & 0xFF) | ((v & 0x80) << 1); vic[r] = v;
        if ((v & 0x10) && Math.floor(t / LINE) % LINES === 48) dma.bad = true;
      }
      else if (r === 0x19) { roll(); latch &= ~v & 0x0F; }
      else if (r === 0x1A) enable = v & 0x0F;
      else vic[r] = v;
    } else if (a < 0xD800) {
      const r = a & 0x1F;
      sidw[r] = v;
      for (const f of sidListeners) f(r, v, t);
    } else if (a < 0xDC00) colour[a - 0xD800] = v & 15;
    else {
      const r = a & 15;
      if (a < 0xDD00) { if (r === 0) pra = v; else if (r === 2) ddra = v; else if (r === 3) ddrb = v; }
      else if (r === 0 || r === 2) { note(a, v); if (r === 0) pra2 = v; else ddra2 = v; }
    }
  }
  const io = {
    read: ioRead, write: ioWrite,
    vicRead: r => ioRead(0xD000 | (r & 0x3F)), vicWrite: (r, v) => ioWrite(0xD000 | (r & 0x3F), v),
    sidRead: r => ioRead(0xD400 | (r & 0x1F)), sidWrite: (r, v) => ioWrite(0xD400 | (r & 0x1F), v),
    colourRead: i => colour[i & 0x3FF], colourWrite: (i, v) => ioWrite(0xD800 | (i & 0x3FF), v),
    ciaRead: r => ioRead(0xDC00 | (r & 0x0F)), ciaWrite: (r, v) => ioWrite(0xDC00 | (r & 0x0F), v),
    cia2Read: r => ioRead(0xDD00 | (r & 0x0F)), cia2Write: (r, v) => ioWrite(0xDD00 | (r & 0x0F), v),
    latched: () => { payCalls(); roll(); return (latch & 1) !== 0; },
    sei: () => flag(false), cli: () => flag(true),
    tick: n => { if (depth) advance(n); else if ((owed += n) >= LINE) payCalls(); },
  };

  // ---- the program, and what its work costs
  const P = FP.makePort(M, io);
  const model = o.cost || { call: {}, seg: {} };
  let owed = 0;
  for (const name of Object.keys(model.call)) {
    const f = P[name], c = model.call[name];
    if (typeof f !== 'function' || FP.GEN.has(name)) continue;
    P[name] = function (...a) {
      owed += c;
      if (depth || owed >= LINE) payCalls();
      return f.apply(this, a);
    };
  }
  // the routines called and the work counted since the clock last moved. In a handler, before the
  // routine runs; in the main program, once they come to a line's time
  function callsCost() {
    let c = owed;
    owed = 0;
    for (const k in P.N) { if (P.N[k]) { c += (model.call['#' + k] || 0) * P.N[k]; P.N[k] = 0; } }
    return c;
  }
  function payCalls() { const c = callsCost(); if (c >= 1) advance(Math.round(c)); else owed += c; }
  // the interrupt flag, changed once what the work so far has cost is paid
  function flag(on) {
    if (depth) { irqsOn = on; if (on) advance(0); return; }
    payCalls();
    irqsOn = on;
  }

  // ---- the interrupts
  const irqDue = () => (latch & enable & 1) !== 0;
  function handler(run) {
    const was = irqsOn, owes = owed;               // the main program's debt waits outside
    const work = P.N; P.N = {};
    irqsOn = false; owed = 0; depth++;
    try { run(); payCalls(); } finally { depth--; irqsOn = was; owed = owes; P.N = work; }
  }
  function runIrq() {
    const at = M[0xFFFE] | M[0xFFFF] << 8, name = P.IRQS[at];
    if (!name) throw new Error('no handler at $' + at.toString(16));
    // the processor finishes the instruction under way first, two cycles or so
    handler(() => { advance(LATENCY); P[name](); });
  }
  // the clock at which the beam next reaches the compare's line, or Infinity
  function nextRaster() {
    if (!(enable & 1) || cmp >= LINES) return Infinity;
    let L = Math.floor((lastLine + 1) / LINES) * LINES + cmp;
    if (L <= lastLine) L += LINES;
    return L * LINE;
  }
  // dt of the processor's cycles: the interrupts that fall due and the video chip's holds take
  // their time on top; but for a wait (to), dt on the clock, which ends there whatever runs on the
  // way. No further than the clock's limit: returns what is left of dt
  function advance(dt, to = false, limit = Infinity) {
    let own = to ? Infinity : dt;
    const end = Math.min(to ? t + dt : Infinity, limit);
    for (;;) {
      roll();
      const due = irqDue();
      if (irqsOn && due) { runIrq(); continue; }
      if (own <= 0 || t >= end) return own;
      own = spend(own, Math.min(nextRaster(), end));
    }
  }

  // ---- the program's checkpoints. debt: the cycles still to pay, a delay's own with them; turn: a
  // polling loop goes round once more, which takes until the next line. Both are paid up
  // to the end of the frame, and the rest in the next, before the program goes on, so it reads the
  // controls as they are then
  let it = null, waited = false, lastCp = START, debt = 0, turn = false, target = null;
  function pay(limit) {
    if (debt > 0) { debt = advance(debt, false, limit); if (debt > 0) return false; }
    if (!turn) return true;
    const next = (Math.floor(t / LINE) + 1) * LINE;
    if (next > limit) return false;
    turn = false;
    advance(next - t, true);
    return true;
  }
  function step(limit) {
    if (!pay(limit)) return;
    const r = it.next();
    if (r.done) throw new Error('the program ended');
    const y = r.value;
    if (y === undefined) { debt = Math.round(callsCost()); turn = true; } else {
      // the eight seconds the game waits before it does anything, passed over unless a test wants them
      const own = y.cp === 0x8DD5 && !waited && !o.wait ? 0 : y.own || 0;
      if (y.cp === 0x8DD5) waited = true;
      debt = Math.max(1, Math.round((model.seg[lastCp.toString(16) + '>' + y.cp.toString(16)] || 0) + callsCost() + own));
      lastCp = y.cp;
    }
    pay(limit);
  }
  function runUntil(until) {
    let guard = 0;
    while (t < until) { if (turn && debt <= 0 && until - t < LINE) { advance(until - t, true); break; } step(until); if (++guard > 2e6) throw new Error('runUntil: no progress'); }
  }
  // the finished frame numbered n, or the nearest kept
  function frameAt(n) {
    if (n === frameIdx) return cur;
    return done.length ? done[Math.max(0, Math.min(done.length - 1, n - done[0].frame))] : undefined;
  }
  function runFrame() {
    if (target === null) target = t;
    target += FRAME;
    if (t < target) runUntil(target);
    return frameAt(Math.floor(target / FRAME) - 1);
  }

  const b64 = s => typeof Buffer !== 'undefined' ? new Uint8Array(Buffer.from(s, 'base64')) : Uint8Array.from(atob(s), c => c.charCodeAt(0));
  {
    const s = o.data;
    M.set(b64(s.ram)); colour.set(b64(s.colour).subarray(0, 0x400));
    if (o.line) io.lineRead = o.line;
    M[0] = s.cpu.pdir; M[1] = s.cpu.pdata;
    for (let r = 0; r < 0x40; r++) vic[r] = s.vic[r];
    cmp = s.cmp; latch = s.latch; enable = s.enable;
    pra = s.pra; ddra = s.ddra; ddrb = s.ddrb; pra2 = s.pra2; ddra2 = s.ddra2;
    t = s.cpu.cycles; lastLine = s.lastLine;
    irqsOn = !(s.cpu.p & 4);
    frameIdx = Math.floor(t / FRAME);
    vm.at(-1, [], 0);
    begin();
    it = P.main();
  }
  // How often each spy's open trapulator has found his stick pressed, which it reads as his turn began:
  // the page holds a short press until it has been found
  const looks = [0, 0], trapulator = P.trapulator;
  P.trapulator = function* (x) {
    if (M[FP.V.trapulator + x] !== 0x80 && M[FP.V.arrow_wait + x] === 1 && (M[FP.V.stick + x] & 0x1F) !== 0x1F) looks[x]++;
    yield* trapulator(x);
  };
  return {
    M, colour, vic, sidw, input, KEY, P, looks,
    get t() { return t; }, get frame() { return frameIdx; },
    get shown() { return target === null ? frameIdx - 1 : Math.floor(target / FRAME) - 1; },
    runFrame, runUntil, frameAt, lastFrame: () => (target === null ? done[done.length - 1] : frameAt(Math.floor(target / FRAME) - 1)),
    onSid: f => sidListeners.push(f),
  };
}
root.SpyPage = { create, LINE, LINES, FRAME, KEY };
})(typeof window !== 'undefined' ? window : globalThis);
