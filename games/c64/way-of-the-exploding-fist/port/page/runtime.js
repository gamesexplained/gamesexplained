// The Play page's machine: the port (src/) run as the C64 would run the game, on chips of its own.
// It runs in the browser and in node (../test_play.js), and refers to nothing but FistPort, the
// port's groups, site/lib/c64.js (the frames), site/lib/sid.js (the SID as the game reads it) and
// site/lib/collide.js (the sprite collisions).
//
//   const rt = FistPage.create({ data, cost })
//     data     the machine at the hand-over ($1AED), in the form kit/c64/machine.js saves one;
//              scripts/pack-data.js makes it from the listing, the game's code left out
//     cost     the pacing, measured on the game (scripts/time-routines.js, cost.json): { call:
//              { routine or '#count': cycles }, seg: { 'from>to': cycles } }
//   rt.runFrame()      one frame of time: the program runs until the clock reaches the frame's end;
//                      returns the frame that ends there, for C64.renderFrame
//   rt.shown           that frame's number: the clock can be ahead of it
//   rt.input           { keys: Set of key names (kit/c64/machine.js's), joy, joy1: the joysticks in
//                      ports 2 and 1, active low }
//   rt.onSid(f)        f(register, value, cycle) for every write to the SID
//   rt.frameAt(n)      frame n, under way or among the last finished, with its memory as it began
//
// The clock. A PAL machine: 312 lines of 63 cycles. The main program's work moves it on by what the
// same work cost the game: each stretch between two checkpoints its own cycles (seg), and each
// routine the port calls the cycles of that routine (call), with the bytes it unpacks and the
// cells it copies counted (P.N). It moves as the routines are called, so an interrupt due in the
// middle of a stretch comes between two of them. A checkpoint reached by waiting for the raster
// ({ cp, line }) comes when the beam is there. The video chip takes its cycles on top, as the beam
// passes the lines it takes them on (kit/c64/machine.js's rule, dma).
//
// The interrupts: the raster's, through the vector the game keeps at $FFFE; CIA 1's timer B for the
// speech, which counts timer A; and CIA 2's timer B, whose NMI turns the floor yellow. A handler's
// time passes as it runs: it counts its own cycles (P.tick), and the routines it calls cost theirs.
// Where it lets the others in (CLI), the one due runs inside it, as on the machine.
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
const AHEAD = 30;                                  // the frames kept behind the clock: more than a backdrop takes

function create(o) {
  const FP = root.FistPort;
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
  let moved = false, looked = 0, bands = 0;       // bands: the raster's handlers under way
  const collide = root.C64Collide.create(vic, a => M[bank() * 0x4000 + a], i => colour[i]);
  // the lines the clock has passed (the raster latch set on the compare's) and the frames it has
  // finished
  function roll() {
    const ln = Math.floor(t / LINE);
    if (lastLine < ln) {
      while (lastLine < ln) { lastLine++; if (lastLine % LINES === cmp) latch |= 1; }
      collide.to(t);
      // the changes to what the video chip reads: at once after a handler, which moves the
      // sprites' pointers under the beam; what the main program changes can wait eight lines
      if (moved || ln - looked >= 8 || t >= (frameIdx + 1) * FRAME) { vm.at(t, cur.writes, bank()); looked = ln; moved = bands > 0; }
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
    if (d.holds.length && d.holds[0][0] === dmaNext()) { const [first, last] = d.holds.shift(); t = Math.max(t, last + 1); return; }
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

  // ---- the CIAs' timers, counting the clock's cycles as kit/c64/machine.js has them; timer B
  // counts timer A's underflows where its control register says so (the speech)
  const timers = () => ({ lat: [0xFFFF, 0xFFFF], cnt: [0xFFFF, 0xFFFF], cr: [0, 0], icr: 0, mask: 0 });
  let cia = [timers(), timers()], ciaAt = 0, nmiDue = false;
  const chained = c => (c.cr[1] & 0x60) === 0x40;
  function ciaCatchUp() {
    const dt = t - ciaAt;
    if (dt <= 0) return;
    ciaAt = t;
    for (let n = 0; n < 2; n++) {
      const c = cia[n];
      let under = 0;
      for (let k = 0; k < 2; k++) {
        if (!(c.cr[k] & 1)) continue;
        let left = k && chained(c) ? under : dt;
        while (left > 0) {
          if (c.cnt[k] >= left) { c.cnt[k] -= left; break; }
          left -= c.cnt[k] + 1; c.cnt[k] = c.lat[k]; c.icr |= 1 << k;
          if (k === 0) under++;
          if (n === 1 && (c.mask & (1 << k))) nmiDue = true;
          if (c.cr[k] & 8) { c.cr[k] &= ~1; break; }
        }
      }
    }
  }
  // the clock at the next underflow that interrupts, or Infinity
  function ciaNext() {
    let best = Infinity;
    for (const c of cia) for (let k = 0; k < 2; k++) {
      if (!(c.cr[k] & 1) || !(c.mask & (1 << k))) continue;
      if (!k || !chained(c)) best = Math.min(best, c.cnt[k] + 1);
      else if ((c.cr[0] & 1) && (c.cnt[1] === 0 || !(c.cr[0] & 8))) best = Math.min(best, c.cnt[0] + 1 + c.cnt[1] * (c.lat[0] + 1));
    }
    return ciaAt + best;
  }
  function ciaTimerRead(n, r) {
    ciaCatchUp();
    const c = cia[n];
    if (r >= 4 && r <= 7) { const k = (r - 4) >> 1; return r & 1 ? c.cnt[k] >> 8 : c.cnt[k] & 255; }
    if (r === 13) { const v = c.icr | ((c.icr & c.mask) ? 0x80 : 0); c.icr = 0; return v; }
    if (r === 14 || r === 15) return c.cr[r - 14];
    return 0;
  }
  function ciaTimerWrite(n, r, v) {
    ciaCatchUp();
    const c = cia[n];
    if (r >= 4 && r <= 7) {
      const k = (r - 4) >> 1;
      c.lat[k] = r & 1 ? (c.lat[k] & 255) | (v << 8) : (c.lat[k] & 0xFF00) | v;
      if ((r & 1) && !(c.cr[k] & 1)) c.cnt[k] = c.lat[k];
    } else if (r === 13) { if (v & 0x80) c.mask |= v & 0x1F; else c.mask &= ~v & 0x1F; }
    else if (r === 14 || r === 15) { const k = r - 14; if (v & 0x10) c.cnt[k] = c.lat[k]; c.cr[k] = v & 0xEF; }
  }

  // ---- the SID as the game reads it: the music moves its filter by voice 3's envelope and wave
  const sid = root.C64Sid.engine().createSID(44100);
  let sidAt = 0;
  function sidTo() { if (t > sidAt) { sid.skip(t - sidAt); sidAt = t; } }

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
    if (a < 0xD800) { sidTo(); return (a & 0x1F) === 0x19 || (a & 0x1F) === 0x1A ? 0xFF : sid.read(a & 0x1F); }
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
      return ciaTimerRead(0, r);
    }
    if (r === 0) return (pra2 | ~ddra2) & 0xFF;
    if (r === 2) return ddra2;
    return ciaTimerRead(1, r);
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
      sidTo(); sid.write(r, v); sidw[r] = v;
      for (const f of sidListeners) f(r, v, t);
    } else if (a < 0xDC00) colour[a - 0xD800] = v & 15;
    else {
      const r = a & 15;
      if (a < 0xDD00) { if (r === 0) pra = v; else if (r === 2) ddra = v; else if (r === 3) ddrb = v; else ciaTimerWrite(0, r, v); }
      else if (r === 0 || r === 2) { collide.to(t); note(a, v); if (r === 0) pra2 = v; else ddra2 = v; }
      else ciaTimerWrite(1, r, v);
    }
  }
  const io = {
    read: ioRead, write: ioWrite,
    vicRead: r => ioRead(0xD000 | (r & 0x3F)), vicWrite: (r, v) => ioWrite(0xD000 | (r & 0x3F), v),
    sidRead: r => ioRead(0xD400 | (r & 0x1F)), sidWrite: (r, v) => ioWrite(0xD400 | (r & 0x1F), v),
    colourRead: i => colour[i & 0x3FF], colourWrite: (i, v) => ioWrite(0xD800 | (i & 0x3FF), v),
    ciaRead: r => ioRead(0xDC00 | (r & 0x0F)), ciaWrite: (r, v) => ioWrite(0xDC00 | (r & 0x0F), v),
    cia2Read: r => ioRead(0xDD00 | (r & 0x0F)), cia2Write: (r, v) => ioWrite(0xDD00 | (r & 0x0F), v),
    irqByte: a => { payCalls(); return M[a]; },
    sei: () => flag(false), cli: () => flag(true), pace: payCalls, tick: n => { if (depth) advance(n); },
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
  const irqDue = () => { ciaCatchUp(); return (latch & enable & 1) !== 0 || (cia[0].icr & cia[0].mask) !== 0; };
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
    const raster = (latch & enable & 1) !== 0;
    if (raster) { bands++; moved = true; }
    try { handler(() => { advance(LATENCY); P.interrupt(name); }); } finally { if (raster) bands--; }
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
      if (nmiDue) { nmiDue = false; handler(() => P.nmi_bg_yellow()); continue; }
      if (irqsOn && due) { runIrq(); continue; }
      if (own <= 0 || t >= end) return own;
      own = spend(own, Math.min(nextRaster(), ciaNext(), end));
    }
  }

  // ---- the program's checkpoints. debt: the stretch's cycles still to pay; wait: the line then
  // waited for. Both are paid up to the end of the frame, and the rest in the next, before the
  // program goes on, so it reads the controls as they are then
  let it = null, lastCp = null, debt = 0, wait = null, target = null;
  function pay(limit) {
    if (debt > 0) { debt = advance(debt, false, limit); if (debt > 0) return false; }
    if (!wait) return true;
    if (wait.line !== undefined) {
      const ln = Math.floor(t / LINE), here = ln % LINES;
      if (!wait.next && here >= wait.line && here <= 255) { wait = null; return true; }
      let L = ln - here + wait.line;
      if (L <= ln) L += LINES;
      wait = { clock: L * LINE };
    }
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
    debt = Math.max(1, Math.round((lastCp === null ? 0 : model.seg[lastCp.toString(16) + '>' + y.cp.toString(16)] || 0) + callsCost()));
    lastCp = y.cp;
    wait = y.line === undefined ? null : { line: y.line, next: y.next };
    pay(limit);
  }
  function runUntil(until) {
    let guard = 0;
    while (t < until) { step(until); if (++guard > 2e6) throw new Error('runUntil: no progress'); }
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
    M[0] = s.cpu.pdir; M[1] = s.cpu.pdata;
    for (let r = 0; r < 0x40; r++) vic[r] = s.vic[r];
    cmp = s.cmp; latch = s.latch; enable = s.enable;
    pra = s.pra; ddra = s.ddra; ddrb = s.ddrb; pra2 = s.pra2; ddra2 = s.ddra2;
    cia = s.cia.map(c => ({ lat: c.lat.slice(), cnt: c.cnt.slice(), cr: c.cr.slice(), icr: c.icr, mask: c.mask }));
    t = ciaAt = sidAt = s.cpu.cycles; lastLine = s.lastLine;
    irqsOn = !(s.cpu.p & 4);
    frameIdx = Math.floor(t / FRAME);
    vm.at(-1, [], 0);
    collide.at(t);
    begin();
    it = P.main();
  }
  return {
    M, colour, vic, sidw, input, KEY, P,
    get t() { return t; }, get frame() { return frameIdx; },
    get shown() { return target === null ? frameIdx - 1 : Math.floor(target / FRAME) - 1; },
    runFrame, runUntil, frameAt, lastFrame: () => (target === null ? done[done.length - 1] : frameAt(Math.floor(target / FRAME) - 1)),
    onSid: f => sidListeners.push(f),
  };
}
root.FistPage = { create, LINE, LINES, FRAME, KEY };
})(typeof window !== 'undefined' ? window : globalThis);
