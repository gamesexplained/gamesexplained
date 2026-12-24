// The Play page's machine: the port (src/) run as the C64 would run the disk's two programs, the
// title and the game, on chips of its own. It runs in the browser and in node (../../test_play.js),
// and refers to nothing but GauntletPort, GauntletFront, the port's groups and site/lib/c64.js.
//
//   const rt = GauntletPage.create({ data, cost })
//     data     { front, files, game, levels }: the machine at the title program's first instruction,
//              in the form kit/c64/machine.js saves one, and that program's files; the game's memory
//              as its loading leaves it; the 128 level files (scripts/pack-data.js makes them, the
//              code of both programs left out)
//     cost     the pacing, measured on the programs (scripts/time-routines.js, cost.json): for game
//              and front, { call: { routine or '#count': cycles }, seg: { 'from>to': cycles } }
//     game     [hero one, hero two], for a test: the game at once, with these heroes, no title
//     random   a function that gives the random bytes, for a test that gives the game's own code the
//              same
//   rt.runFrame()      one frame of time: the program runs until the clock reaches the frame's end;
//                      returns the frame that ends there, for C64.renderFrame
//   rt.shown           that frame's number: the clock can be ahead of it
//   rt.input           { keys: Set of key names (kit/c64/machine.js's), joy, joy1: the joysticks in
//                      ports 2 and 1, active low }
//   rt.onSid(f)        f(register, value, cycle) for every write to the SID
//   rt.frameAt(n)      frame n, under way or among the last finished, with its memory as it began
//   rt.stage           'front' or 'game'
//   rt.heroes()        back to the hero selection, for a new game
//   rt.goto(n)         level file n (1-128) next: a level under way ends as its exits end it
//
// The clock. A PAL machine: 312 lines of 63 cycles. The main program's work moves it on by what the
// same work cost the original: each stretch between two checkpoints its own cycles (seg), and each
// routine the port calls the cycles of that routine (call), with the tiles it looks through counted
// (P.N). The maze's drawing counts its cycles as it goes (P.tick), since the beam is on its way down
// the screen meanwhile. It moves as the routines are called, so an interrupt due in the middle of a
// stretch comes between two of them. A turn of a wait moves the clock to the next line. The video
// chip takes its cycles on top, as the beam passes the lines it takes them on (kit/c64/machine.js's
// rule, dma). The disk takes no time, but for LOADED frames in which the challenge is announced.
//
// The interrupts are the raster's. A handler's time passes as it runs, by its own count (P.tick) and
// its routines' costs.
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
const AHEAD = 40;                                  // the frames kept behind the clock: more than a maze takes to draw
const LOADED = 75;                                 // frames from the last hero's choice to the game

function create(o) {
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

  // ---- CIA 1's timers, whose bytes are the random numbers: A counts the cycles, B the cycles or A's
  // underflows. Two reads running are some cycles apart
  const cia = { latch: [0x4025, 0xFFFF], from: [0, 0], control: [1, 0] };
  let read = 0;
  function timer(r) {
    if (o.random) return o.random();
    read = Math.max(read + 9, t);
    const a = cia.latch[0] + 1, runs = Math.floor((read - cia.from[0]) / a);
    const v = r < 6 ? cia.latch[0] - (read - cia.from[0]) % a
      : cia.latch[1] - ((cia.control[1] & 0x40 ? runs : read - cia.from[1]) % (cia.latch[1] + 1));
    return r & 1 ? v >> 8 : v & 255;
  }
  function timerWrite(r, v) {
    if (r < 8) { const i = r >> 1 & 1; cia.latch[i] = r & 1 ? (cia.latch[i] & 0xFF) | v << 8 : (cia.latch[i] & 0xFF00) | v; }
    else { cia.control[r & 1] = v; cia.from[r & 1] = t; }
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
    if (a < 0xD800) return 0;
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
      return r >= 4 && r < 8 ? timer(r) : 0;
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
      if (a < 0xDD00) { if (r === 0) pra = v; else if (r === 2) ddra = v; else if (r === 3) ddrb = v; else if ((r >= 4 && r < 8) || r >= 14) timerWrite(r, v); }
      else if (r === 0 || r === 2) { note(a, v); if (r === 0) pra2 = v; else ddra2 = v; }
    }
  }
  const io = {
    read: ioRead, write: ioWrite,
    vicRead: r => ioRead(0xD000 | (r & 0x3F)), 
    vicWrite: (r, v) => { payCalls(); ioWrite(0xD000 | (r & 0x3F), v); },    // at the program's own time
    sidRead: r => ioRead(0xD400 | (r & 0x1F)), sidWrite: (r, v) => ioWrite(0xD400 | (r & 0x1F), v),
    colourRead: i => colour[i & 0x3FF], colourWrite: (i, v) => ioWrite(0xD800 | (i & 0x3FF), v),
    ciaRead: r => ioRead(0xDC00 | (r & 0x0F)), ciaWrite: (r, v) => ioWrite(0xDC00 | (r & 0x0F), v),
    cia2Read: r => ioRead(0xDD00 | (r & 0x0F)), cia2Write: (r, v) => ioWrite(0xDD00 | (r & 0x0F), v),
    // a byte the interrupts share with the main program: read and written at the program's own time
    irqByte: a => { payCalls(); return M[a]; }, store: (a, v) => { payCalls(); M[a] = v; },
    timer, seedLine: () => (o.random ? o.random() : Math.floor(t / LINE) % LINES & 255),
    sei: () => flag(false), cli: () => flag(true),
    tick: n => { if (depth) advance(n); else if ((owed += n) >= LINE) payCalls(); },
  };

  // ---- the two programs, and what their work costs
  let owed = 0;
  function program(F, model) {
    const P = F.makePort(M, io);
    for (const name of Object.keys(model.call)) {
      const f = P[name], c = model.call[name];
      if (typeof f !== 'function' || F.GEN.has(name)) continue;
      P[name] = function (...a) {
        owed += c;
        if (depth || owed >= LINE) payCalls();
        return f.apply(this, a);
      };
    }
    return P;
  }
  const none = { call: {}, seg: {} }, costs = o.cost || { game: none, front: none };
  const FRONT = program(root.GauntletFront, costs.front), GAME = program(root.GauntletPort, costs.game);
  const N = root.GauntletNames;
  let P = FRONT, model = costs.front, stage = 'front';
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
    const [lo, hi] = stage === 'front' ? [0x0314, 0x0315] : [0xFFFE, 0xFFFF];   // through the KERNAL, or not
    const at = M[lo] | M[hi] << 8, name = P.IRQS[at];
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

  // ---- the program's checkpoints. debt: the cycles still to pay; turn: a wait goes round once more,
  // which takes until the next line. Both are paid up
  // to the end of the frame, and the rest in the next, before the program goes on, so it reads the
  // controls as they are then
  let it = null, lastCp = 0, debt = 0, turn = false, target = null;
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
    if (r.done) { if (stage === 'game') throw new Error('the program ended'); debt = Math.round(callsCost()) + LOADED * FRAME; it = handover(); return; }
    const y = r.value;
    if (y === undefined) { debt = Math.round(callsCost()); turn = true; } else {
      debt = Math.max(1, Math.round((model.seg[lastCp.toString(16) + '>' + y.cp.toString(16)] || 0) + callsCost() + (y.own || 0)));
      lastCp = y.cp;
      if (stage === 'game') picked(y.cp);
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

  // ---- from one program to the other. The game finds the two heroes in $CFFE and $CFFF
  const b64 = s => typeof Buffer !== 'undefined' ? new Uint8Array(Buffer.from(s, 'base64')) : Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const front = b64(o.data.front.ram), game = b64(o.data.game);
  FRONT.disk = o.data.files.map(b64);
  GAME.files = o.data.levels.map(b64);
  function* handover() { startGame([M[0xCFFE], M[0xCFFF]]); yield undefined; }
  function startGame(heroes) {
    M.set(game);
    M[N.selected_heroes] = heroes[0]; M[N.selected_heroes + 1] = heroes[1];
    P = GAME; model = costs.game; stage = 'game'; lastCp = 0;
    it = GAME.main();
  }
  function startFront(again) {
    enable = 0; latch = 0; irqsOn = true;
    M.set(front);
    P = FRONT; model = costs.front; stage = 'front'; lastCp = 0; debt = 0; turn = false; owed = 0;
    it = FRONT.main(again);
  }

  // ---- a level file asked for (1-128). The game picks its next level itself, in level_start: 1 to 7
  // by the level's number, and for level 8 the file it chose at the start, so the number or that
  // choice is what is set, just before. A level under way is left by its players as by an exit
  let wanted = 0, room = 0;
  function picked(at) {
    if (at === 0x818B || at === 0x8120) {
      if (!wanted) return;
      for (const p of [0, 1]) if (M[N.player_state + p] && !(M[N.player_state + p] & 0xC0)) { M[N.player_state + p] |= 0x80; M[N.exit_count + p] = 2; }
    } else if (at === 0x80B2 && wanted) {
      // an exit that skips levels is not the way taken here
      for (const z of [0xC0, 0xC2]) { M[z] = 0; M[z + 1] = 0x0C; }
      if (M[N.rooms_countdown] === 0) M[N.rooms_countdown] = 5;
      M[N.level_number] = Math.min(wanted, 8);
      if (wanted >= 118) room = M[N.level8_file];
      if (wanted >= 8) M[N.level8_file] = wanted;
      wanted = 0;
    } else if (at === 0x80B5 && room) {            // a treasure room has no number, and level 8 is still to come
      M[N.level_number] = 8; M[N.level8_file] = room; M[N.rooms_countdown]++; room = 0;
    }
  }

  {
    const s = o.data.front;
    colour.set(b64(s.colour).subarray(0, 0x400));
    for (let r = 0; r < 0x40; r++) vic[r] = s.vic[r];
    cmp = s.cmp;
    pra = s.pra; ddra = s.ddra; ddrb = s.ddrb; pra2 = s.pra2; ddra2 = s.ddra2;
    t = s.cpu.cycles; lastLine = s.lastLine;
    frameIdx = Math.floor(t / FRAME);
    if (o.game) { irqsOn = true; startGame(o.game); } else startFront(false);
    vm.at(-1, [], 0);
    begin();
  }
  return {
    M, colour, vic, sidw, input, KEY, FRONT, GAME,
    get P() { return P; }, get stage() { return stage; },
    goto(n) { wanted = n; }, get wanted() { return wanted; },
    heroes() { for (let r = 0; r < 25; r++) ioWrite(0xD400 + r, 0); wanted = 0; startFront(true); },
    get t() { return t; }, get frame() { return frameIdx; },
    get shown() { return target === null ? frameIdx - 1 : Math.floor(target / FRAME) - 1; },
    runFrame, runUntil, frameAt, lastFrame: () => (target === null ? done[done.length - 1] : frameAt(Math.floor(target / FRAME) - 1)),
    onSid: f => sidListeners.push(f),
  };
}
root.GauntletPage = { create, LINE, LINES, FRAME, KEY };
})(typeof window !== 'undefined' ? window : globalThis);
