// The Play page's machine: the port (src/) run as the C64 would run the game, on chips of its own.
// It runs in the browser and in node (../test_play.js), and refers to nothing but QixPort, the
// port's groups, site/lib/c64.js (the frames) and site/lib/collide.js (the sprite collisions).
//
//   const rt = QixPage.create({ data, cost })
//     data     the machine at the game's entry ($8000), in the form kit/c64/machine.js saves one;
//              scripts/pack-data.js makes it from the listing, the game's code left out
//     cost     the pacing, measured on the game (scripts/time-routines.js, cost.json): { call:
//              { routine: cycles } }
//   rt.runFrame()      one frame of time: the program runs until the clock reaches the frame's end;
//                      returns the frame that ends there, for C64.renderFrame
//   rt.shown           that frame's number: the clock can be ahead of it
//   rt.input           { keys: Set of key names (kit/c64/machine.js's), joy, joy1: the joysticks in
//                      ports 2 and 1, active low }
//   rt.onSid(f)        f(register, value, cycle) for every write to the SID
//   rt.frameAt(n)      frame n, under way or among the last finished, with its memory as it began
//   rt.paused          true while RUN/STOP holds the game
//
// The clock. A PAL machine: 312 lines of 63 cycles. Each routine the port calls costs the cycles it
// costs the game, paid as it is called; the menu bar's two handlers, whose writes have to land on
// their line, count theirs as they go (P.tick). The video chip takes its cycles on top, as the beam
// passes the lines it takes them on (kit/c64/machine.js's rule, dma). What the main program yields
// (src/core.js) says what it waits for: a raster line, an interrupt's work, some frames, or a turn
// of a loop, which moves the clock to the next line.
//
// The interrupt is the raster's alone. RUN/STOP pauses the game inside it: the handler's generator
// then runs in the program's place, on a stack above it, until the stick ends the pause.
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
const LATENCY = 2;
const AHEAD = 14;                                  // the frames kept behind the clock

function create(o) {
  const FP = root.QixPort;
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
  const vm = root.C64.videoMemory(M, colour, { keep, frames: AHEAD + 2 });
  let frameIdx = 0, cur = null;
  const done = [];
  function begin() {
    const f = vm.begin();
    cur = { frame: frameIdx, vic: Array.from(vic.subarray(0, 47)), cia2: [pra2, ddra2], writes: [], mem: f.mem, colourMem: f.colour, keep };
  }
  // the sprites that touch: the site's model, which reads memory as the beam goes
  let moved = false, looked = 0;
  const collide = root.C64Collide.create(vic, a => M[bank() * 0x4000 + a], i => colour[i]);
  // the lines the clock has passed (the raster latch set on the compare's) and the frames it has
  // finished
  function roll() {
    const ln = Math.floor(t / LINE);
    if (lastLine < ln) {
      while (lastLine < ln) { lastLine++; if (lastLine % LINES === cmp) latch |= 1; }
      collide.to(t);
      // the changes to what the video chip reads: line by line in a band, which moves the sprites'
      // pointers under the beam
      if (moved || ln - looked >= 8 || t >= (frameIdx + 1) * FRAME) { vm.at(t, cur.writes, bank()); looked = ln; moved = depth > 0; }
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
      d.at = t - off + (off <= 11 ? 11 : off <= 54 ? 54 : LINE + 11);
      d.bad = (vic[0x11] & 0x10) !== 0;
    }
    return d.holds.length ? Math.min(d.at, d.holds[0][0]) : d.at;
  }
  // the hold or the look due by now: a hold moves the clock on by its length
  function dmaEvent() {
    const d = dma;
    if (d.holds.length && d.holds[0][0] === dmaNext()) { const [first, last] = d.holds.shift(); t = Math.max(t, first) + last - first + 1; return; }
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
      if (own <= 0 || t >= limit) return own;
      const e = dmaNext();
      if (e <= t) { dmaEvent(); continue; }
      // an instruction under way, seven cycles at most, ends before the processor stands still
      const s = Math.min(own, own <= 7 ? own : e - t, limit - t);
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
      if (r === 0x1E || r === 0x1F) return collide.read(r, t);
      return vic[r];
    }
    if (a < 0xD800) {
      // voice 3's oscillator, which the game sets to noise: a number made from the clock
      if ((a & 0x1F) !== 0x1B) return 0xFF;
      let n = Math.imul(Math.floor(t / 8) ^ 0x5BD1E995, 0x2C1B3C6D); n = Math.imul(n ^ n >>> 13, 0x297A2D39);
      return (n ^ n >>> 15) & 255;
    }
    if (a < 0xDC00) return colour[a - 0xD800] | 0xF0;
    const r = a & 15;
    if (a < 0xDD00) {
      if (r === 0) return (ddra ? (pra | ~ddra) & 0xFF : 0xFF) & (0xE0 | input.joy);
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
    return r === 0 ? (pra2 | ~ddra2) & 0xFF : r === 2 ? ddra2 : 0;
  }
  const note = (a, v) => { roll(); cur.writes.push([Math.floor(t / LINE) % LINES, t % LINE + 1, a, v]); };
  function ioWrite(a, v) {
    v &= 255;
    if (a < 0xD400) {
      const r = a & 0x3F;
      collide.to(t);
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
      else if (r === 0 || r === 2) { collide.to(t); note(a, v); if (r === 0) pra2 = v; else ddra2 = v; }
    }
  }
  const io = {
    read: ioRead, write: ioWrite,
    vicRead: r => { if (!depth && (r & 0x3F) === 0x12) payCalls(); return ioRead(0xD000 | (r & 0x3F)); }, vicWrite: (r, v) => ioWrite(0xD000 | (r & 0x3F), v),
    sidWrite: (r, v) => ioWrite(0xD400 | (r & 0x1F), v),
    colourRead: i => colour[i & 0x3FF], colourWrite: (i, v) => ioWrite(0xD800 | (i & 0x3FF), v),
    ciaRead: r => ioRead(0xDC00 | (r & 0x0F)), ciaWrite: (r, v) => ioWrite(0xDC00 | (r & 0x0F), v),
    cia2Read: r => ioRead(0xDD00 | (r & 0x0F)), cia2Write: (r, v) => ioWrite(0xDD00 | (r & 0x0F), v),
    sidRead: r => { payCalls(); return ioRead(0xD400 | (r & 0x1F)); },
    irqByte: a => { payCalls(); return M[a]; },
    sei: () => { payCalls(); irqsOn = false; }, cli: () => { payCalls(); irqsOn = true; }, tick: n => { if (depth) advance(n); }, show: note,
  };

  // ---- the program, and what its work costs
  M.set(b64(o.data.ram));
  const P = FP.makePort(M, io, M.slice());          // the memory at the start is also the disk's file
  const model = o.cost || { call: {} };
  let owed = 0;
  for (const name of Object.keys(model.call)) {
    const f = P[name], c = model.call[name];
    if (typeof f !== 'function') continue;
    P[name] = function (...a) {                     // a generator's too, as it is called
      owed += c;
      if (depth || owed >= LINE) payCalls();
      return f.apply(this, a);
    };
  }
  // paid in a handler before the routine runs; in the main program, once they come to a line's time
  function payCalls() { const c = Math.round(owed); if (c >= 1) { owed = 0; advance(c); } }

  // ---- the interrupts
  const irqDue = () => (latch & enable & 1) !== 0;
  function runIrq() {
    const owes = owed;                             // the main program's debt waits outside
    let held = false;
    irqsOn = false; owed = 0; depth++; moved = true;
    // the processor finishes the instruction under way first, two cycles or so
    try { advance(LATENCY); const f = P[P.IRQS[M[0xFFFE] | M[0xFFFF] << 8]], wait = f && f(); payCalls(); if (wait) stack.push({ it: wait, wait: null }); held = !!wait; } finally { depth--; irqsOn = !held; owed = owes; }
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

  // ---- the program. The top of the stack runs: the main program, or a pause over it. A yield's wait
  // is worked off first: at is the clock it ends at, until what it ends on
  const stack = [];
  // the clock at which the beam next reaches a line; one it stands on counts, unless after
  function lineAt(line, after) {
    const ln = Math.floor(t / LINE), here = ln % LINES;
    if (here === line && !after) return t;
    // a loop that waits for line 251 sees it before the interrupt on that line begins
    return (ln + ((line - here + LINES - 1) % LINES) + 1) * LINE - (after ? 0 : LATENCY);
  }
  // The title's interrupt comes on line 251, which the fade and the sprites' wait look for in a loop
  // of 7 cycles (CMP $D012, BNE). When the line begins in two of the seven, in the BNE, the interrupt
  // is taken before the next look, and by its end the line is gone: the loop goes round for another
  // frame. The page does not know the loop's place to the cycle, so it takes two frames in seven
  // (the C64 missed 44 of 172 on the way from the title to a game)
  function missed(w) {
    if (!irqsOn || cmp !== 251 || !(enable & 1) || t - w.watch > LATENCY || Math.floor(t / LINE) % LINES === 251) return false;
    let n = Math.imul(Math.floor(t / FRAME) ^ 0x2545F491, 0x9E3779B1);
    n = Math.imul(n ^ n >>> 15, 0x2C1B3C6D);
    return ((n ^ n >>> 13) >>> 0) % 7 < 2;
  }
  function waitFor(y) {
    if (!y) return { at: (Math.floor(t / LINE) + 1) * LINE };
    if (y.line === 251 || (y.line === 252 && y.after)) return { watch: lineAt(251), more: y.after };
    if (y.line !== undefined) return { at: lineAt(y.line, y.after), line: y.line, after: y.after };
    if (y.until) return { until: y.until };
    if (y.frames) return { at: t + y.frames * FRAME };
    return null;                                    // a checkpoint, or REST
  }
  function step(limit) {
    const top = stack[stack.length - 1], n = stack.length;
    if (top.wait) {
      const w = top.wait;
      if (w.watch !== undefined) {                  // line 251, and with more, the end of it
        if (t < w.watch) { advance(Math.min(w.watch, limit) - t, true); if (t < w.watch || stack.length !== n) return; }
        if (missed(w)) { w.watch += FRAME; return; }
        if (w.more) { top.wait = { at: (Math.floor((w.watch + LATENCY) / LINE) + 1) * LINE }; return; }
      } else if (w.until) { while (!w.until()) { if (t >= limit || stack.length !== n) return; advance(Math.min((Math.floor(t / LINE) + 1) * LINE, limit) - t, true); } }
      else if (t < w.at) { advance(Math.min(w.at, limit) - t, true); if (t < w.at || stack.length !== n) return; }
      top.wait = null;
      if (stack.length !== n) return;
    }
    const r = top.it.next();
    payCalls();
    if (stack.length !== n) { top.wait = r.done ? null : waitFor(r.value); return; }
    if (r.done) {
      if (n === 1) throw new Error('the program ended');
      stack.pop(); irqsOn = true;
      const w = stack[stack.length - 1].wait;       // the wait it broke into begins again
      if (w && w.line !== undefined) w.at = lineAt(w.line, w.after); else if (w && w.watch !== undefined) w.watch = lineAt(251);
      return;
    }
    top.wait = waitFor(r.value);
  }
  function runUntil(until) {
    let guard = 0;
    while (t < until) { step(until); if (++guard > 5e6) throw new Error('runUntil: no progress'); }
  }
  // the finished frame numbered n, or the nearest kept
  function frameAt(n) {
    if (n === frameIdx) return cur;
    return done.length ? done[Math.max(0, Math.min(done.length - 1, n - done[0].frame))] : undefined;
  }
  let target = null;
  function runFrame() {
    if (target === null) target = t;
    target += FRAME;
    if (t < target) runUntil(target);
    return frameAt(Math.floor(target / FRAME) - 1);
  }

  function b64(s) { return typeof Buffer !== 'undefined' ? new Uint8Array(Buffer.from(s, 'base64')) : Uint8Array.from(atob(s), c => c.charCodeAt(0)); }
  {
    const s = o.data;
    colour.set(b64(s.colour).subarray(0, 0x400));
    M[0] = s.cpu.pdir; M[1] = s.cpu.pdata;
    for (let r = 0; r < 0x40; r++) vic[r] = s.vic[r];
    cmp = s.cmp; latch = s.latch; enable = s.enable;
    pra = s.pra; ddra = s.ddra; ddrb = s.ddrb; pra2 = s.pra2; ddra2 = s.ddra2;
    t = s.cpu.cycles; lastLine = s.lastLine;
    irqsOn = !(s.cpu.p & 4);
    frameIdx = Math.floor(t / FRAME);
    vm.at(-1, [], 0);
    collide.at(t);
    begin();
    stack.push({ it: P.main(), wait: null });
  }
  return {
    M, colour, vic, sidw, input, KEY, P,
    get t() { return t; }, get frame() { return frameIdx; },
    get shown() { return target === null ? frameIdx - 1 : Math.floor(target / FRAME) - 1; },
    runFrame, runUntil, frameAt, get paused() { return stack.length > 1; }, lastFrame: () => (target === null ? done[done.length - 1] : frameAt(Math.floor(target / FRAME) - 1)),
    onSid: f => sidListeners.push(f),
  };
}
root.QixPage = { create, LINE, LINES, FRAME, KEY };
})(typeof window !== 'undefined' ? window : globalThis);
