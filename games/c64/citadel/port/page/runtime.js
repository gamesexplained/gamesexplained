// The Play page's machine: the port (src/) run as the C64 would run the game, on chips of its own.
// It runs in the browser and in node (../../test_play.js), and refers to nothing but CitadelPort, the
// port's groups, site/lib/c64.js (the frames) and site/lib/sid.js (the noise voice as the game reads
// it).
//
//   const rt = CitadelPage.create({ data, cost })
//     data     the machine at the game's first instruction ($1000), in the form kit/c64/machine.js
//              saves one; scripts/pack-data.js makes it from the listing, the game's code left out
//     cost     the pacing, measured on the game (scripts/time-routines.js, cost.json): { call:
//              { routine or '#count': cycles }, seg: { 'from>to': cycles } }
//     seed     cycles the clock and the noise voice have run before the start, so that no two games
//              deal the same traps
//   rt.runFrame()      one frame of time: the program runs until the clock reaches the frame's end;
//                      returns the frame that ends there, for C64.renderFrame
//   rt.shown           that frame's number: the clock can be ahead of it
//   rt.input           { keys: Set of key names (kit/c64/machine.js's), joy: the joystick in port 2,
//                      active low }
//   rt.enterCity(k)    a new game run on without being shown, from the title to the way into city k (1 to
//                      8): the first is entered as a game does, and each of the others as if the one
//                      before it had just been finished, by the game's own way out of a city
//   rt.onSid(f)        f(register, value, cycle) for every write to the SID
//   rt.frameAt(n)      frame n, under way or among the last finished, with its memory as it began
//
// The clock. A PAL machine: 312 lines of 63 cycles. The main program's work moves it on by what the
// same work cost the game: each stretch between two checkpoints its own cycles (seg), and each
// routine the port calls the cycles of that routine (call), with the columns it draws counted (P.N).
// They are paid at the stretch's end, so an interrupt that falls due meanwhile comes after the
// stretch, as it does in the port's tests. A turn of a loop that waits moves the clock to the next
// line. The video chip takes its cycles on top, as the beam passes the lines it takes them on
// (kit/c64/machine.js's rule, dma).
//
// The interrupts are the raster's, through the vector the game keeps at $FFFE, and those of CIA 2's
// timer A, through $FFFA, which come inside the raster's. A handler's time passes as it runs: it
// counts its own cycles (P.tick), and what it calls is paid for as it is called.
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
const START = 0x1000, LOOP = 0x11D8;
const AHEAD = 12;                                  // the frames kept behind the clock: more than it runs ahead
const TENTH = 6 * 985248 / 50;                     // the clock's tenth of a second, set for a 60 Hz mains on a 50 Hz one

function create(o) {
  const FP = root.CitadelPort;
  const M = new Uint8Array(new ArrayBuffer(0x10000)), colour = new Uint8Array(new ArrayBuffer(0x400));
  const vic = new Uint8Array(0x40), sidw = new Uint8Array(0x20), sidListeners = [];
  let cmp = 0, latch = 0, enable = 0;
  let pra = 0x7F, ddra = 0xFF, ddrb = 0, pra2 = 0x3F, ddra2 = 0x3F;
  const input = { keys: new Set(), joy: 0x1F };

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
  let looked = 0, hidden = false;                  // hidden: run on without being shown (enterCity)
  // the lines the clock has passed (the raster latch set on the compare's) and the frames it has
  // finished
  function roll() {
    const ln = Math.floor(t / LINE);
    if (lastLine < ln) {
      while (lastLine < ln) { lastLine++; if (lastLine % LINES === cmp) latch |= 1; }
      // the changes to what the video chip reads: the map is copied as the beam goes down it
      if (!hidden && ln !== looked || t >= (frameIdx + 1) * FRAME) { vm.at(t, cur.writes, bank()); looked = ln; }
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

  // ---- the noise voice, whose oscillator the game reads for its random numbers
  let noiseAt = 0;                                 // two reads running are some cycles apart
  const osc = root.C64Sid.engine().createOsc('8580'), early = o.seed || 0;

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
    if (a < 0xD800) { if ((a & 0x1F) !== 0x1B) return 0; if (o.noise) return o.noise(); noiseAt = Math.max(noiseAt + 9, t); return osc.read(noiseAt + early); }
    if (a < 0xDC00) return colour[a - 0xD800] | 0xF0;
    const r = a & 15;
    if (a < 0xDD00) {
      if (r === 0) return (ddra ? (pra | ~ddra) & 0xFF : 0xE0 | input.joy) & (0xE0 | input.joy);
      if (r === 1) {
        let v = 0xFF;
        const rows = ddra ? pra & ddra : 0xFF;
        for (const name of input.keys) { const k = KEY[name]; if (k !== undefined && !(rows & (1 << (k >> 3)))) v &= ~(1 << (k & 7)); }
        return v;
      }
      if (r === 2) return ddra;
      if (r === 3) return ddrb;
      const tenths = Math.floor((t + early) / TENTH), secs = Math.floor(tenths / 10) % 60;
      if (r === 8) return tenths % 10;
      if (r === 9) return Math.floor(secs / 10) << 4 | secs % 10;
      return 0;
    }
    if (r === 0) return (pra2 | ~ddra2) & 0xFF;
    if (r === 2) return ddra2;
    if (r === 0x0D) { underflow(); const v = timer.icr; timer.icr = 0; return v; }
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
      noiseAt = Math.max(noiseAt, t); osc.write(r, v, noiseAt + early); sidw[r] = v;
      for (const f of sidListeners) f(r, v, t);
    } else if (a < 0xDC00) colour[a - 0xD800] = v & 15;
    else {
      const r = a & 15;
      if (a < 0xDD00) { if (r === 0) pra = v; else if (r === 2) ddra = v; else if (r === 3) ddrb = v; }
      else if (r === 0 || r === 2) { note(a, v); if (r === 0) pra2 = v; else ddra2 = v; }
      else if (r === 4) timer.latch = timer.latch & 0xFF00 | v;
      else if (r === 5) timer.latch = timer.latch & 0xFF | v << 8;
      else if (r === 0x0D) timer.mask = v & 0x80 ? timer.mask | v & 0x1F : timer.mask & ~v;
      else if (r === 0x0E) { underflow(); timer.at = v & 1 ? (v & 0x10 || timer.at === Infinity ? t + timer.latch : timer.at) : Infinity; }
    }
  }
  // CIA 2's timer A, at the cycle it next runs out; it starts again from its latch
  const timer = { latch: 0xFFFF, at: Infinity, mask: 0, icr: 0 };
  let nmi = false;
  function underflow() {
    while (t >= timer.at) { timer.at += timer.latch + 1; timer.icr |= 0x01; if (timer.mask & 1) { timer.icr |= 0x80; nmi = true; } }
  }
  const io = {
    read: ioRead, write: ioWrite,
    vicRead: r => ioRead(0xD000 | (r & 0x3F)), vicWrite: (r, v) => ioWrite(0xD000 | (r & 0x3F), v),
    sidRead: r => ioRead(0xD400 | (r & 0x1F)), sidWrite: (r, v) => ioWrite(0xD400 | (r & 0x1F), v),
    colourRead: i => colour[i & 0x3FF], colourWrite: (i, v) => ioWrite(0xD800 | (i & 0x3FF), v),
    ciaRead: r => ioRead(0xDC00 | (r & 0x0F)), ciaWrite: (r, v) => ioWrite(0xDC00 | (r & 0x0F), v),
    cia2Read: r => ioRead(0xDD00 | (r & 0x0F)), cia2Write: (r, v) => ioWrite(0xDD00 | (r & 0x0F), v),
    sei: () => flag(false), cli: () => flag(true),
    tick: n => { if (!depth) payCalls(); advance(n); },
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
      if (depth) payCalls();
      return f.apply(this, a);
    };
  }
  // the routines called and the work counted since the clock last moved: paid in a handler before the
  // routine runs, and in the main program at the stretch's end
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
  function runNmi() {
    nmi = false;
    const name = P.IRQS[M[0xFFFA] | M[0xFFFB] << 8];
    if (!name) throw new Error('no handler for the timer');
    // after the instruction under way, a cycle on as a rule: the C64's comes from none to eight later
    handler(() => { advance(1); P[name](); });
  }
  function runIrq() {
    const at = M[0xFFFE] | M[0xFFFF] << 8, name = P.IRQS[at];
    if (!name) throw new Error('no handler at $' + at.toString(16));
    handler(P[name]);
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
      underflow();
      if (nmi) { runNmi(); continue; }
      if (irqsOn && irqDue()) { runIrq(); continue; }
      if (own <= 0 || t >= end) return own;
      own = spend(own, Math.min(nextRaster(), timer.at, end));
    }
  }

  // ---- the program's checkpoints. debt: the cycles still to pay, a delay's own with them; turn: a
  // loop that waits goes round once more, which takes until the next line. Both are paid up
  // to the end of the frame, and the rest in the next, before the program goes on, so it reads the
  // controls as they are then
  let it = null, lastCp = START, debt = 0, turn = false, target = null;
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
    if (y === undefined) { debt = Math.round(callsCost()); turn = true; }
    else if (y.cp === undefined) debt = Math.round(callsCost());
    else {                                         // a stretch no session of the tests reached costs a line
      const c = model.seg[lastCp.toString(16) + '>' + y.cp.toString(16)];
      debt = Math.max(1, Math.round((c === undefined ? LINE : c) + callsCost()));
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

  // the title left with fire, the way into the first city played through, and then its exit taken
  // from the last level before the one wanted, as try_shaft and animate_monitor take it
  function enterCity(k) {
    const N = root.CitadelNames, until = (f, joy) => {
      for (let i = 0; i < 2000; i++) { if (f()) return; input.joy = joy && i % 40 < 8 ? 0x0F : 0x1F; runFrame(); }
      throw new Error('no way into city ' + k);
    };
    hidden = true;
    until(() => M[N.intro_music_on], true);
    if (k > 1) {
      until(() => !M[N.leaving_level] && !M[N.game_paused] && !M[N.entering_level] && t > 200 * FRAME, true);
      M[N.current_level] = 2 * k - 4;
      M[N.next_city_flag] = M[N.leaving_by_shaft] = M[N.leaving_level] = 0xFF; M[N.frame_count] = 0;
      until(() => M[N.intro_music_on]);
    }
    input.joy = 0x1F; hidden = false; delete keep.S;
    runFrame();
  }

  const b64 = s => typeof Buffer !== 'undefined' ? new Uint8Array(Buffer.from(s, 'base64')) : Uint8Array.from(atob(s), c => c.charCodeAt(0));
  {
    const s = o.data;
    M.set(b64(s.ram)); colour.set(b64(s.colour).subarray(0, 0x400));
    M[0] = s.cpu.pdir; M[1] = s.cpu.pdata;
    for (let r = 0; r < 0x40; r++) vic[r] = s.vic[r];
    cmp = s.cmp; latch = s.latch; enable = s.enable;
    pra = s.pra; ddra = s.ddra; ddrb = s.ddrb; pra2 = s.pra2; ddra2 = s.ddra2;
    t = s.cpu.cycles; lastLine = s.lastLine;
    irqsOn = !(s.cpu.p & 4);
    frameIdx = Math.floor(t / FRAME);
    vm.at(-1, [], 0);
    begin();
    // for a test: a machine stopped at the head of the main loop, and its panel's timer
    if (s.cia) { const c = s.cia[1]; timer.latch = c.lat[0]; timer.mask = c.mask; timer.at = c.cr[0] & 1 ? t + c.cnt[0] + 1 : Infinity; }
    if (s.cpu.pc === LOOP) lastCp = LOOP;
    it = P.main(s.cpu.pc === LOOP);
  }
  return {
    M, colour, vic, sidw, input, KEY, P,
    get t() { return t; }, get frame() { return frameIdx; },
    get shown() { return target === null ? frameIdx - 1 : Math.floor(target / FRAME) - 1; },
    runFrame, runUntil, frameAt, enterCity, lastFrame: () => (target === null ? done[done.length - 1] : frameAt(Math.floor(target / FRAME) - 1)),
    onSid: f => sidListeners.push(f),
  };
}
root.CitadelPage = { create, LINE, LINES, FRAME, KEY };
})(typeof window !== 'undefined' ? window : globalThis);
