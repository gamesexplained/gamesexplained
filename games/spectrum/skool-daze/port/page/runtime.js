// The Play page's machine: the port (src/) run as a 48K Spectrum would run the game, on chips of
// its own. It runs in the browser and in node (../test_play.js), and refers to nothing but SDPort
// and the port's groups.
//
//   const rt = SDPage.create({ data, cost })
//     data     the machine as the game starts ($6900): ram, the 48 KB from $4000 (from), as base64,
//              every instruction blanked but those the port reads as the game's state
//              (scripts/pack-data.js), the system variables and variables the loader leaves; border;
//              rom, [{ from, bytes }], the ROM's bytes the game's keys and its jump read
//              (../rom-excerpt.json); and blank, the blanked bytes as [from, length] runs
//     cost     the pacing (scripts/costs.js, cost.json): { seg: { 'from>to': T-states }, call:
//              { routine: T-states }, n: { routine: T-states for each of its count P.N }, irq,
//              sound: { routine: how much slower its loops run while the paper is drawn } }
//   rt.runFrame()      one frame of time: the program runs until the clock reaches the frame's end;
//                      returns the frame that ends there, { frame, screen (the 6,912 bytes shown),
//                      border, flash, at (the clock's time when the picture was taken) }
//   rt.now()           the screen as memory stands now, in runFrame's form
//   rt.lastFrame()     the frame runFrame returned last; rt.shown its number
//   rt.input           { keys: Set of key names (kit/spectrum/machine.js's), joy: the Kempston
//                      interface's bits (right, left, down, up and fire in bits 0 to 4), reads:
//                      the game's looks at the keys so far, the ROM's scan at each interrupt and
//                      each read of the joystick's port }
//   rt.onBeep(f)       f(value, T-state) for each change of the beeper (bit 4 of port $FE)
//   rt.missing         the stretches met that the cost model has no figure for, 'from>to' in hex
//   rt.P, rt.M         the port and its memory, for the tests
//   rt.onCheckpoint(f) f(checkpoint, T-state) as the program reaches each checkpoint
//   rt.known(a)        whether the page holds the byte at a: the ROM's excerpt, and the 48 KB but for
//                      the blanked code
//
// The random numbers ($61A1) read a byte of every address in turn, the ROM's and the code's too,
// which the page does not carry. For each such byte it reads a stand-in that never changes, as the
// ROM and the code never do: a byte worked out from the address alone (stand).
//
// The clock. A 48K: 312 lines of 224 T-states, the ROM's interrupt at each frame's start unless
// the interrupts are off. Each stretch of the program moves the clock on by its cost, and the
// interrupts that fall due on the way run there, their own time added; a turn of the main loop's
// wait for FRAMES moves it by that turn's T-states ({ tstates }). A stretch costs what it cost the
// game: its own T-states (seg, by the checkpoints it runs between), and each routine the port
// called in it at its own (call, and n for each of the count the routine keeps in P.N), measured
// on the game (scripts/costs.js). The clock moves as the routines are called, not once at the
// stretch's end. A sound plays in the T-states its loops take, each edge of the beeper at its own
// T-state (P.T); the bell, the tunes and the shields' sound play with the interrupts off, and the
// interrupts that fall due meanwhile are lost, as on the Spectrum.
(function (root) {
'use strict';
const LINE = 224, LINES = 312, FRAME = LINE * LINES;
// where the beam reaches the paper's first line, the T-state at which a frame's picture is taken
const PAPER = 64 * LINE;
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
// the sounds, which the page times by their own T-states; those played with the interrupts off
const SOUNDS = ['ring_bell', 'play_tune', 'play_opening_tune', 'play_term_tune', 'play_shields_tune', 'play_au_clair',
  'shield_sound', 'hit_sound', 'jump_sound', 'buzz', 'click', 'knocked_sound', 'sweep', 'pellet_sound', 'give_lines',
  'give_lines_776F'];
const DI = new Set(['ring_bell', 'play_tune', 'play_opening_tune', 'play_term_tune', 'play_shields_tune', 'play_au_clair',
  'shield_sound']);
// the frames kept ahead of the one shown, and the least a stretch between two checkpoints costs
const AHEAD = 200, MIN_STRETCH = 10;
// a byte for an address the page holds nothing at: the same every time, spread evenly over 0-255
function stand(a) {
  let h = Math.imul(a ^ 0x5BD1E995, 0x2C1B3C6D);
  h ^= h >>> 15; h = Math.imul(h, 0x297A2D39); h ^= h >>> 15;
  return h & 255;
}
const b64 = s => typeof Buffer !== 'undefined' ? new Uint8Array(Buffer.from(s, 'base64')) : Uint8Array.from(atob(s), c => c.charCodeAt(0));

function create(o) {
  const D = root.SDPort;
  const M = new Uint8Array(0x10000);
  M.set(b64(o.data.ram), o.data.from);
  const known = new Uint8Array(0x10000);
  known.fill(1, o.data.from);
  for (const r of o.data.rom || []) { const b = b64(r.bytes); M.set(b, r.from); known.fill(1, r.from, r.from + b.length); }
  for (const [a, n] of o.data.blank || []) known.fill(0, a, a + n);
  const input = { keys: new Set(), joy: 0, reads: 0 }, beepers = [];
  let border = o.data.border || 0, ear = 0;

  let t = 0, nextInt = 1, frameIdx = 0, taken = false, cur = null, target = null, di = false;
  const done = [];
  const frameNow = () => ({ frame: frameIdx, screen: M.slice(0x4000, 0x5B00), border, flash: (frameIdx >> 4) & 1, at: t });
  function roll() {
    for (;;) {
      if (!taken && t >= frameIdx * FRAME + PAPER) { cur = frameNow(); taken = true; }
      if (t < (frameIdx + 1) * FRAME) break;
      if (!taken) cur = frameNow();
      done.push(cur); if (done.length > AHEAD) done.shift();
      frameIdx++; taken = false;
    }
  }

  // a sound's T-states, as its loops count them (P.T), on the clock: a sound whose code is in the
  // lower 16 KB runs slower while the ULA draws the paper (lines 64 to 255 of the frame), k times
  // as slow there as in the border (cost.sound, measured on the game)
  const PAPER_END = PAPER + 192 * LINE;
  function real(s, T) {
    if (s.k === 1) return T;
    let t = s.t + s.r, left = T - s.u;
    while (left > 0) {
      const ph = t % FRAME;
      if (ph >= PAPER && ph < PAPER_END) {
        const room = (PAPER_END - ph) / s.k;
        if (left <= room) { t += left * s.k; left = 0; } else { t += PAPER_END - ph; left -= room; }
      } else {
        const room = (ph < PAPER ? PAPER : FRAME + PAPER) - ph;
        if (left <= room) { t += left; left = 0; } else { t += room; left -= room; }
      }
    }
    s.u = T; s.r = t - s.t;
    return s.r;
  }
  let sound = null;                                 // { t, k, u, r }: where the sound playing began
  const io = {
    in(port) {
      if ((port & 0xFF) === 0x1F) { input.reads++; return input.joy & 0x1F; }
      if (port & 1) return 0xFF;
      const high = port >> 8;
      let v = 0x1F;
      for (const name of input.keys) {
        const k = KEY[name];
        if (k !== undefined && !(high & (1 << (k >> 3)))) v &= ~(1 << (k & 7));
      }
      return 0xA0 | (ear << 6) | v;
    },
    readAt(a) { return known[a] ? M[a] : stand(a); },
    out(port, v, T) {
      if (port & 1) return;
      v &= 255;
      border = v & 7;
      const e = (v >> 4) & 1;
      if (e !== ear) {
        const at = sound && T !== undefined ? sound.t + (T >= sound.u ? real(sound, T) : T) : t;
        for (const f of beepers) f(e, at);
      }
      ear = e;
    },
  };

  const P = D.makePort(M, io, {});
  const model = o.cost || { seg: {}, call: {}, n: {}, irq: 0 };
  const COST = model.call || {}, PER = model.n || {}, IRQ = model.irq || 0, SLOW = model.sound || {};
  let owed = 0, counting = true;
  const GENERATOR = Object.getPrototypeOf(function* () {}).constructor;
  for (const name of Object.keys(COST)) {
    const f = P[name], c = COST[name];
    if (typeof f !== 'function' || (!c && !PER[name])) continue;
    P[name] = f instanceof GENERATOR
      ? function* (...a) { if (counting) charge(c); return yield* f.apply(this, a); }
      : function (...a) { if (counting) charge(c); return f.apply(this, a); };
  }
  function charge(c) { owed += c; if (owed >= LINE) pay(); }
  function callsCost() {
    let c = owed;
    owed = 0;
    for (const k in P.N) { if (P.N[k]) c += (PER[k] || 0) * P.N[k]; P.N[k] = 0; }
    return c;
  }
  function pay() { const c = callsCost(); if (c >= 1) advance(Math.round(c)); }
  const missing = new Set();
  function cost(from, to) {
    const k = from + '>' + to.toString(16);
    if (!(k in model.seg)) missing.add(k);
    return Math.round((model.seg[k] || 0) + callsCost());
  }
  // a sound: the clock moves on by its T-states, its edges at theirs
  let depth = 0;
  for (const name of SOUNDS) {
    const f = P[name];
    if (typeof f !== 'function') continue;
    P[name] = function (r) {
      if (depth++) { try { return f.call(this, r); } finally { depth--; } }
      pay();
      P.T = 0;
      const s = sound = { t, k: SLOW[name] || 1, u: 0, r: 0 };
      let res;
      try { res = f.call(this, r); } finally {
        depth--;
        const len = real(s, P.T);
        sound = null;
        di = DI.has(name);
        try { advance(len); } finally { di = false; }
      }
      return res;
    };
  }

  function advance(dt) {
    let end = t + dt, handled = 0;
    while (nextInt * FRAME <= end) {
      t = Math.max(t, nextInt * FRAME); nextInt++;
      roll();
      if (!di) {
        if (++handled > 1e5) throw new Error('the interrupt ran 100,000 times in one stretch');
        counting = false;
        try { P.interrupt({}); } finally { counting = true; }
        input.reads++;
        t += IRQ; end += IRQ;
        while (nextInt * FRAME < t) nextInt++;
      }
    }
    t = Math.max(t, end); roll();
  }

  const it = P.program(false);
  let lastCp = '6900';
  const cps = [];
  function step() {
    const r = it.next();
    if (r.done) throw new Error('the program ended');
    const y = r.value;
    if (y && y.cp !== undefined) {
      const dt = Math.max(MIN_STRETCH, cost(lastCp, y.cp));
      lastCp = y.cp.toString(16);
      advance(dt);
      for (const f of cps) f(y.cp, t);
    } else if (y && y.tstates !== undefined) {
      pay(); advance(y.tstates);
    } else {
      pay(); advance(LINE - t % LINE);
    }
  }
  function runUntil(until) {
    let guard = 0;
    while (t < until) {
      step();
      if (++guard > 2e6) throw new Error('runUntil: no progress');
    }
  }
  function frameAt(n) {
    if (!done.length) return undefined;
    const i = n - done[0].frame;
    return done[Math.max(0, Math.min(done.length - 1, i))];
  }
  let shown = -1, last = null;
  function runFrame() {
    if (target === null) target = t;
    target += FRAME;
    if (t < target) runUntil(target);
    shown = Math.floor(target / FRAME) - 1;
    return (last = frameAt(shown));
  }
  return {
    runFrame, now: frameNow, input, P, M, missing,
    lastFrame: () => last,
    get shown() { return shown; },
    onBeep(f) { beepers.push(f); },
    onCheckpoint(f) { cps.push(f); },
    known: a => !!known[a & 0xFFFF],
    get t() { return t; },
    get frames() { return frameIdx; },
  };
}
root.SDPage = { create, KEY, FRAME, LINE };
})(typeof window !== 'undefined' ? window : globalThis);
