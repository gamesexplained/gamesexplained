// The Play page's machine: the port (src/) run as the C64 would run the game, on chips of its own.
// It runs in the browser and in node (../../test_play.js), and refers to nothing but ArkanoidPort,
// the port's groups and site/lib/c64.js (the frames).
//
//   const rt = ArkanoidPage.create({ data, cost })
//     data     the machine at the loader's jump ($9400), in the form kit/c64/machine.js saves one;
//              scripts/pack-data.js makes it from the listing, the game's code left out
//     cost     the pacing, measured on the game (scripts/time-routines.js, cost.json): { call:
//              { routine: cycles }, seg: { 'from>to': cycles } }
//   rt.runFrame()      one frame of time: the program runs until the clock reaches the frame's end;
//                      returns the frame that ends there, for C64.renderFrame
//   rt.shown           that frame's number: the clock can be ahead of it
//   rt.input           { keys: Set of key names (kit/c64/machine.js's), joy, joy1: the joysticks in
//                      ports 2 and 1, active low, pot: the two paddles of port 1, 0-255 }
//   rt.onSid(f)        f(register, value, cycle) for every write to the SID
//   rt.stage           what the game is at: 'title', 'attract', 'menu', 'intro', 'start' (a round or a
//                      life about to begin), 'play', 'over' or 'ending'
//   rt.pick(n)         round n, 1 to 33, as soon as the game is in play: the round under way ends the
//                      way it does when its last brick goes, and the round after it is n
//   rt.frameAt(n)      frame n, under way or among the last finished, with its memory as it began
//
// The clock. A PAL machine: 312 lines of 63 cycles. The main program's work moves it on by what the
// same work cost the game: each stretch between two checkpoints its own cycles (seg), and each
// routine the port calls the cycles of that routine (call). A drum, a sound effect and a tune's
// start count their own as they write to the SID (P.tick). It moves as the routines are called, so
// an interrupt due in the middle of a stretch comes between two of them. A turn of a loop that
// waits moves the clock to the next line. The video chip takes its cycles on top, as the beam
// passes the lines it takes them on (kit/c64/machine.js's rule, dma).
//
// The interrupts are the raster's, through the vector the game keeps at $FFFE, and those of CIA 2's
// timer B, through $FFFA, which come whatever the processor is doing. A handler's time passes as it
// runs: it counts its own cycles (P.tick), and another can come inside it.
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
const LATENCY = 2, START = 0x9400;
const AHEAD = 60;                                  // the frames kept behind the clock: more than a new round takes to draw

function create(o) {
  const FP = root.ArkanoidPort;
  const M = new Uint8Array(new ArrayBuffer(0x10000)), colour = new Uint8Array(new ArrayBuffer(0x400));
  const vic = new Uint8Array(0x40), sidw = new Uint8Array(0x20), sidListeners = [];
  let cmp = 0, latch = 0, enable = 0;
  let pra = 0x7F, prb = 0xFF, ddra = 0xFF, ddrb = 0, pra2 = 0x3F, ddra2 = 0x3F;
  const input = { keys: new Set(), joy: 0x1F, joy1: 0x1F, pot: [0xFF, 0xFF] };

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

  // ---- CIA 2's timer B, one-shot: the cycle it runs out on, its latch, and what it has raised
  let timerAt = Infinity, timerLatch = 0xFFFF, timerRaised = 0, timerMask = 0;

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
    if (a < 0xD800) { const r = a & 0x1F; return r === 0x19 || r === 0x1A ? input.pot[r - 0x19] : 0; }
    if (a < 0xDC00) return colour[a - 0xD800] | 0xF0;
    const r = a & 15;
    if (a < 0xDD00) {
      if (r === 0) return (ddra ? (pra | ~ddra) & 0xFF : 0xE0 | input.joy) & (0xE0 | input.joy);
      if (r === 1) {
        let v = 0xFF;
        const rows = ddra ? pra & ddra : 0xFF;
        for (const name of input.keys) { const k = KEY[name]; if (k !== undefined && !(rows & (1 << (k >> 3)))) v &= ~(1 << (k & 7)); }
        if (ddrb) v &= (prb | ~ddrb) & 0xFF;
        return v & (0xE0 | input.joy1);
      }
      if (r === 2) return ddra;
      if (r === 3) return ddrb;
      return 0;
    }
    if (r === 0) return (pra2 | ~ddra2) & 0xFF;
    if (r === 2) return ddra2;
    if (r === 13) { const v = timerRaised; timerRaised = 0; return v; }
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
      if (a < 0xDD00) { if (r === 0) pra = v; else if (r === 1) prb = v; else if (r === 2) ddra = v; else if (r === 3) ddrb = v; }
      else if (r === 0 || r === 2) { note(a, v); if (r === 0) pra2 = v; else ddra2 = v; }
      else if (r === 6) timerLatch = timerLatch & 0xFF00 | v;
      else if (r === 7) timerLatch = timerLatch & 0xFF | v << 8;
      else if (r === 13) { if (v & 0x80) timerMask |= v & 0x1F; else timerMask &= ~v; }
      else if (r === 15) timerAt = v & 1 ? t + timerLatch + 1 : Infinity;
    }
  }
  const io = {
    read: ioRead, write: ioWrite,
    vicRead: r => ioRead(0xD000 | (r & 0x3F)), vicWrite: (r, v) => ioWrite(0xD000 | (r & 0x3F), v),
    sidRead: r => ioRead(0xD400 | (r & 0x1F)), sidWrite: (r, v) => ioWrite(0xD400 | (r & 0x1F), v),
    colourRead: i => colour[i & 0x3FF], colourWrite: (i, v) => ioWrite(0xD800 | (i & 0x3FF), v),
    ciaRead: r => ioRead(0xDC00 | (r & 0x0F)), ciaWrite: (r, v) => ioWrite(0xDC00 | (r & 0x0F), v),
    cia2Read: r => ioRead(0xDD00 | (r & 0x0F)), cia2Write: (r, v) => ioWrite(0xDD00 | (r & 0x0F), v),
    sei: () => flag(false), cli: () => flag(true),
    tick: n => { if (depth) advance(n); else if ((owed += n) >= 8) payCalls(); },
  };

  // ---- the program, and what its work costs
  const P = FP.makePort(M, io);
  let stage = 'title', want = 0;
  for (const [name, is] of Object.entries({ title_screen: 'title', attract_mode: 'attract', input_menu: 'menu', intro_escape_animation: 'intro',
    new_game_init: 'start', round_start: 'start', resume_player: 'start', play: 'play', game_over: 'over', doh_defeated: 'ending' })) {
    const f = P[name];
    P[name] = function* (...a) { const was = stage; stage = is; try { return yield* f(...a); } finally { stage = was; } };
  }
  function pick() {
    const N = root.ArkanoidNames;
    if (!want || stage !== 'play' || M[N.death_frame] || M[N.exiting]) return;
    M[N.round_p1 + M[N.current_player]] = want - 2; M[N.bricks_left] = 0;
    if (want > 1) P.draw_round_numbers();          // Doh's round is drawn with the panel still at 32
    want = 0;
  }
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
  // what the routines called and the cycles counted since the clock last moved come to
  function callsCost() { const c = owed; owed = 0; return c; }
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
    irqsOn = false; owed = 0; depth++;
    try { run(); payCalls(); } finally { depth--; irqsOn = was; owed = owes; }
  }
  function interrupt(vector) {
    const at = M[vector] | M[vector + 1] << 8, name = P.IRQS[at];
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
      if (t >= timerAt) { timerAt = Infinity; timerRaised |= 2; if (timerMask & 2) { timerRaised |= 0x80; interrupt(0xFFFA); } continue; }
      if (irqsOn && irqDue()) { interrupt(0xFFFE); continue; }
      if (own <= 0 || t >= end) return own;
      own = spend(own, Math.min(nextRaster(), timerAt, end));
    }
  }

  // ---- the program's checkpoints. debt: the cycles still to pay, a delay's own with them; turn: a
  // wait for the frame flag goes round once more, which takes until the next line. Both are paid up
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
    if (y === undefined) { debt = Math.round(callsCost()); turn = true; } else {
      debt = Math.max(1, Math.round((model.seg[lastCp.toString(16) + '>' + y.cp.toString(16)] || 0) + callsCost()));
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
    pick();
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
    t = s.cpu.cycles; lastLine = s.lastLine;
    irqsOn = !(s.cpu.p & 4);
    frameIdx = Math.floor(t / FRAME);
    vm.at(-1, [], 0);
    begin();
    it = P.main();
  }
  return {
    M, colour, vic, sidw, input, KEY, P,
    get t() { return t; }, get frame() { return frameIdx; },
    get stage() { return stage; }, get wanted() { return want; }, pick: n => { want = n; },
    get shown() { return target === null ? frameIdx - 1 : Math.floor(target / FRAME) - 1; },
    runFrame, runUntil, frameAt, lastFrame: () => (target === null ? done[done.length - 1] : frameAt(Math.floor(target / FRAME) - 1)),
    onSid: f => sidListeners.push(f),
  };
}
root.ArkanoidPage = { create, LINE, LINES, FRAME, KEY };
})(typeof window !== 'undefined' ? window : globalThis);
