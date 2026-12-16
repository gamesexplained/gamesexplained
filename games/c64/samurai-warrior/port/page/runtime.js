// The Play page's machine: the port (src/) run as the C64 would run the game, on chips of its own.
// It runs in the browser and in node (../test_play.js), and refers to nothing but SWPort, the
// port's groups, site/lib/c64.js (the frames), site/lib/sid.js (the SID's bus) and the 6502 the
// music driver runs on (site/lib/cpu6502.js on the page).
//
//   const rt = SWPage.create({ data, cost })
//     data     the machine at the game's own cold start ($3800), in the form kit/c64/machine.js
//              saves a machine: memory, colour RAM, the chips, the timers and the clock;
//              scripts/pack-data.js makes it from the listing, every instruction of the game but
//              the music driver's left out
//     cost     the pacing, measured on the game (scripts/time-routines.js, cost.json): { call:
//              { routine or '#count': cycles }, seg: { 'from>to': cycles } }
//   rt.runFrame()      one frame of time: the program runs until the clock reaches the frame's end;
//                      returns the frame that ends there, for C64.renderFrame
//   rt.shown           that frame's number: the clock can be ahead of it
//   rt.input           { keys: Set of key names (kit/c64/machine.js's), joy: the joystick in port 2,
//                      joy1: port 1, both active low; reads: the reads of the keyboard and the
//                      joysticks so far }
//   rt.onSid(f)        f(register, value, cycle) for every write to the SID
//   rt.restore(state, entry)   a machine saved by the tests (kit/c64/machine.js's save()), and the
//                      program started at entry(P), a generator
//   rt.frameAt(n)      frame n, under way or among the last finished, with its memory as it began
//   rt.missing         the stretches the program ran that the cost has nothing for, as 'from>to'
//
// The clock. A PAL machine: 312 lines of 63 cycles. Each stretch of the main program moves the
// clock on by its cost, and the interrupts run when they fall due, their own time added; a turn of
// a polling loop moves the clock to the next line. A stretch costs what it cost the game: its own
// cycles between its checkpoints (seg) and each routine the port called in it at its own cycles,
// with each count of the work inside them (P.N, P.NI) at the cycles of one (call). The music
// driver's cycles are counted on its 6502 core as they come (P.N.sound, P.NI.sound). The clock
// moves as the routines are called, not once at a stretch's end.
//
// The video chip's own cycles. Those are the processor's cycles; the clock gives the video chip
// the cycles it takes from the processor on top, as the beam passes the lines it takes them on,
// by kit/c64/machine.js's rule (dma): cycles 12-54 of a bad line, and five cycles from 55 + 2n on
// each of the 21 lines sprite n is fetched on. The game's cycles were measured with the same rule,
// and these left out (scripts/time-routines.js).
//
// The interrupts. Three sources, as kit/c64/machine.js has them: the raster (the title's one
// handler, and in play the chain at lines $FC, $112, $28 and on, each setting the next), CIA 1's
// timers A and B through the IRQ, and CIA 2's timers A and B through the NMI. In play each timer
// carries one sprite pair down the screen: the raster handler at line $FC loads the four, the one
// at line $112 starts them together on line $113, and each pair's handler, when its timer runs out,
// moves the pair's sprites and loads its timer for the next band. The timers count the clock's
// cycles; an IRQ waits while the processor's flag holds it off, an NMI never does. The vector at
// $FFFE or $FFFA names the handler, which the port runs whole when it comes; then its time passes,
// and the interrupts that fall due in that time run there (the raster handlers let the timers'
// in, and the NMIs come when they will). A read or a write of a chip in a handler is placed as far
// into the handler as the routines it has called so far, and the work it has counted, have taken:
// so a sprite moved for the next band moves where the beam is then, and the line the handler at
// $12 polls for comes as its turns pass.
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
// The handlers, by the address the vectors point to: the cold start's bare RTI, the title's raster
// handler and its NMI, play's IRQ and NMI, and the RTI play leaves at the RESET vector
const HANDLERS = { 0x3820: 'rti_only', 0x3980: 'title_irq', 0x39A9: 'nmi_ack', 0x4076: 'irq_play', 0x409A: 'nmi_play', 0x40B3: 'rti_reset' };
// the frames kept ahead of the one shown
const AHEAD = 30;
// the least a stretch between two checkpoints costs
const MIN_STRETCH = 6;

function create(o) {
  const SP = root.SWPort;
  const M = new Uint8Array(new ArrayBuffer(0x10000));
  const colour = new Uint8Array(new ArrayBuffer(0x400));
  const vic = new Uint8Array(0x40), sidw = new Uint8Array(0x20), sidListeners = [];
  let cmp = 0, latch = 0, enable = 0;
  let pra = 0x7F, ddra = 0xFF, prb = 0xFF, ddrb = 0, pra2 = 0x3F, ddra2 = 0x3F;
  // the CIAs' timers, as kit/c64/machine.js keeps them (cia): latches, counters, controls, the
  // interrupt data and its mask; counted to the clock at ciaAt. flagAt: when CIA 1's interrupt
  // data last had a bit its mask lets through, for an IRQ; nmis: the clocks CIA 2's NMIs fall on.
  const newCia = () => ({ lat: [0xFFFF, 0xFFFF], cnt: [0xFFFF, 0xFFFF], cr: [0, 0], mask: 0, icr: 0 });
  let cia = [newCia(), newCia()], ciaAt = 0, flagAt = Infinity;
  const nmis = [];
  const bus = root.C64Sid ? root.C64Sid.engine().createBus(o.data.sid || '6581') : null;
  const input = { keys: new Set(), joy: 0x1F, joy1: 0x1F, reads: 0 };

  // ---- the clock, and the frames as the beam draws them
  let t = 0, lastLine = -1, irqsOn = false;
  // the video chip's next look at its registers (cycle 12 or 55 of a line), whether line 48 saw the
  // display on, the lines left of each sprite's fetches, and the holds it has set
  let dma = { at: -1, holds: [], bad: false, rows: [0, 0, 0, 0, 0, 0, 0, 0] };
  // The registers the video chip's fetches look at (the sprites' lines, their enables and the
  // display's), as they are at the beam: a handler's write reaches them as far into it as the
  // write comes (beam), not as the handler starts, so that a sprite whose line the handler moves
  // on from is still fetched on the line it began on. dvq: the writes the beam has not yet reached.
  const dv = new Uint8Array(0x40), dvq = [];
  const bank = () => 3 - ((pra2 | ~ddra2) & 3);
  const keep = {};
  const vm = root.C64 ? root.C64.videoMemory(M, colour, { keep, frames: AHEAD + 2 }) : null;
  let frameIdx = 0, cur = null;
  const done = [];
  function begin() {
    const f = vm ? vm.begin() : { mem: M.slice(), colour: colour.slice() };
    cur = { frame: frameIdx, vic: Array.from(vic.subarray(0, 47)), cia2: [pra2, ddra2], writes: [], mem: f.mem, colourMem: f.colour, keep };
  }
  // the lines the clock has passed (the raster latch set on the compare's) and the frames it has
  // finished
  function roll() {
    const ln = Math.floor(t / LINE);
    while (lastLine < ln) { lastLine++; if (lastLine % LINES === cmp) latch |= 1; }
    if (vm) vm.at(t, cur.writes, bank());
    while (t >= (frameIdx + 1) * FRAME) {
      done.push(cur); if (done.length > AHEAD) done.shift();
      frameIdx++;
      begin();
    }
  }
  // Where the beam is for what the program reads or writes now: in a handler, as far in as the
  // work it has done so far took (now), but not past the frame under way (beam)
  function now() { return depth ? t + Math.round(handlerSoFar()) : t; }
  function beam() { return depth ? Math.min(now(), (frameIdx + 1) * FRAME - 1) : t; }

  // The video chip's next look at its registers or the start of its next hold, as a cycle
  function dmaNext() {
    const d = dma;
    if (d.at < 0) {
      const o = t % LINE;
      d.at = t - o + (o <= 11 ? 11 : o <= 54 ? 54 : LINE + 11);
      d.bad = (dv[0x11] & 0x10) !== 0;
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
    while (dvq.length && dvq[0][0] <= d.at) { const [, r, v] = dvq.shift(); dv[r] = v; }
    const ls = d.at - d.at % LINE, ln = (ls / LINE) % LINES;
    if (d.at % LINE === 11) {
      if (ln === 0) d.bad = false;
      if (ln === 48 && (dv[0x11] & 0x10)) d.bad = true;
      if (d.bad && ln >= 48 && ln <= 247 && (ln & 7) === (dv[0x11] & 7)) d.holds.push([ls + 11, ls + 53]);
      d.at = ls + 54;
    } else {
      let hold = null;
      for (let n = 0; n < 8; n++) {
        if (!d.rows[n] && (dv[0x15] >> n & 1) && dv[1 + 2 * n] === (ln & 255)) d.rows[n] = dv[0x17] >> n & 1 ? 42 : 21;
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

  // ---- the CIAs' timers, counting the clock's cycles (kit/c64/machine.js, ciaCatchUp)
  function ciaCatchUp(to) {
    const dt = to - ciaAt;
    if (dt <= 0) return;
    for (let n = 0; n < 2; n++) {
      const c = cia[n];
      for (let k = 0; k < 2; k++) {
        if (!(c.cr[k] & 1)) continue;
        let left = dt, at = ciaAt;
        while (left > 0) {
          if (c.cnt[k] >= left) { c.cnt[k] -= left; break; }
          at += c.cnt[k] + 1; left -= c.cnt[k] + 1; c.cnt[k] = c.lat[k]; c.icr |= 1 << k;
          if (c.mask & (1 << k)) {
            if (n === 1) nmis.push(at);
            else if (flagAt === Infinity) flagAt = at;
          }
          if (c.cr[k] & 8) { c.cr[k] &= ~1; break; }
        }
      }
    }
    if (nmis.length > 1) nmis.sort((a, b) => a - b);
    ciaAt = to;
  }
  // the clock at which a timer next runs out with its interrupt let through, or Infinity
  function ciaNext() {
    let best = Infinity;
    for (const c of cia) for (let k = 0; k < 2; k++) if ((c.cr[k] & 1) && (c.mask & (1 << k))) best = Math.min(best, ciaAt + c.cnt[k] + 1);
    return best;
  }
  function ciaRead(n, r) {
    ciaCatchUp(now());
    const c = cia[n];
    if (r >= 4 && r <= 7) { const k = (r - 4) >> 1; return r & 1 ? c.cnt[k] >> 8 : c.cnt[k] & 255; }
    if (r === 13) {
      const v = c.icr | ((c.icr & c.mask) ? 0x80 : 0);
      c.icr = 0;
      if (n === 0) flagAt = Infinity;
      return v;
    }
    if (r === 14 || r === 15) return c.cr[r - 14];
    return 0;
  }
  function ciaWrite(n, r, v) {
    ciaCatchUp(now());
    const c = cia[n];
    if (r >= 4 && r <= 7) {
      const k = (r - 4) >> 1;
      c.lat[k] = r & 1 ? (c.lat[k] & 255) | (v << 8) : (c.lat[k] & 0xFF00) | v;
      if ((r & 1) && !(c.cr[k] & 1)) c.cnt[k] = c.lat[k];       // a stopped timer loads on the high byte
    } else if (r === 13) {
      if (v & 0x80) c.mask |= v & 0x1F; else c.mask &= ~v & 0x1F;
      if (n === 0 && (c.icr & c.mask) && flagAt === Infinity) flagAt = now();
    } else if (r === 14 || r === 15) { const k = r - 14; if (v & 0x10) c.cnt[k] = c.lat[k]; c.cr[k] = v & 0xEF; }
  }

  // ---- the chips
  // A loop that waits for a chip with no yield in it would hang the tab with nothing to say why: past
  // two million reads of the chips between two of the program's yields, the page stops and names
  // the address read most.
  let spins = 0;
  const spun = new Map();
  function spin(a) {
    if (++spins < 2e6) return;
    if (spins === 2e6) spun.clear();
    spun.set(a, (spun.get(a) || 0) + 1);
    if (spins > 2e6 + 1e5) {
      const [worst] = [...spun.entries()].sort((x, y) => y[1] - x[1])[0];
      throw new Error('a loop reads $' + worst.toString(16).toUpperCase() + ' with no yield in it');
    }
  }
  function ioRead(a) {
    spin(a);
    if (a >= 0xD000 && a < 0xD400) {
      // the raster line as far into a handler as its work has come, past the frame's end too (a
      // handler that waits for a line it came after waits for the next frame's)
      const r = a & 0x3F, ln = Math.floor(now() / LINE) % LINES;
      if (r === 0x12) return ln & 255;
      if (r === 0x11) return (vic[0x11] & 0x7F) | ((ln >> 8) << 7);
      if (r === 0x19) { roll(); return latch | 0x70 | ((latch & enable) ? 0x80 : 0); }
      if (r === 0x1A) return enable | 0xF0;
      if (r === 0x1E || r === 0x1F) return 0;              // the game never reads the collisions
      return vic[r];
    }
    if (a >= 0xD400 && a < 0xD800) {
      const r = a & 0x1F;
      if (r === 0x19 || r === 0x1A) return 0xFF;            // no paddles, as kit/c64/machine.js has it
      if (r === 0x1B || r === 0x1C) return 0;
      return bus ? bus.read(r, beam(), 0) : 0;
    }
    if (a >= 0xD800 && a < 0xDC00) return colour[a - 0xD800] | 0xF0;
    if (a >= 0xDC00 && a < 0xDD00) {
      const r = a & 15, joy = input.joy;
      if (r === 0) {
        input.reads++;
        let v = (ddra ? (pra | ~ddra) & 0xFF : 0xE0 | joy) & (0xE0 | joy);
        // port B driven (a scan the other way round): a held key pulls its port A bit low when its
        // port B bit is low
        if (ddrb) {
          const cols = (prb | ~ddrb) & 0xFF;
          for (const name of input.keys) { const k = KEY[name]; if (k !== undefined && !(cols & (1 << (k & 7)))) v &= ~(1 << (k >> 3)); }
        }
        return v & 0xFF;
      }
      if (r === 1) {
        input.reads++;
        let v = 0xFF;
        const rows = ddra ? pra & ddra : 0xFF;
        for (const name of input.keys) { const k = KEY[name]; if (k !== undefined && !(rows & (1 << (k >> 3)))) v &= ~(1 << (k & 7)); }
        if (ddrb) v &= (prb | ~ddrb) & 0xFF;
        return v & (0xE0 | input.joy1) & 0xFF;
      }
      if (r === 2) return ddra;
      if (r === 3) return ddrb;
      return ciaRead(0, r);
    }
    if (a >= 0xDD00 && a < 0xDE00) {
      const r = a & 15;
      if (r === 0) return (pra2 | ~ddra2) & 0xFF;
      if (r === 2) return ddra2;
      return ciaRead(1, r);
    }
    return 0;
  }
  function ioWrite(a, v) {
    v &= 255;
    if (a >= 0xD000 && a < 0xD400) {
      const r = a & 0x3F, b = beam();
      if (r < 47 && r !== 0x19 && r !== 0x1A) cur.writes.push([Math.floor(b / LINE) % LINES, b % LINE + 1, 0xD000 + r, v]);
      if (r === 0x11 || r === 0x15 || r === 0x17 || (r < 16 && (r & 1))) {
        if (b <= t) dv[r] = v;
        else { let i = dvq.length; while (i && dvq[i - 1][0] > b) i--; dvq.splice(i, 0, [b, r, v]); }
      }
      if (r === 0x12) cmp = (cmp & 0x100) | v;
      else if (r === 0x11) {
        cmp = (cmp & 0xFF) | ((v & 0x80) << 1); vic[r] = v;
        if ((v & 0x10) && Math.floor(t / LINE) % LINES === 48) dma.bad = true;
      }
      else if (r === 0x19) { roll(); latch &= ~v & 0x0F; }
      else if (r === 0x1A) enable = v & 0x0F;
      else vic[r] = v;
      return;
    }
    if (a >= 0xD400 && a < 0xD800) {
      const b = beam();
      sidw[a & 0x1F] = v;
      if (bus) bus.write(v, b);
      for (const f of sidListeners) f(a & 0x1F, v, b);
      return;
    }
    if (a >= 0xD800 && a < 0xDC00) { colour[a - 0xD800] = v & 15; return; }
    if (a >= 0xDC00 && a < 0xDD00) {
      const r = a & 15;
      if (r === 0) pra = v; else if (r === 1) prb = v; else if (r === 2) ddra = v; else if (r === 3) ddrb = v;
      else ciaWrite(0, r, v);
      return;
    }
    if (a >= 0xDD00 && a < 0xDE00) {
      const r = a & 15;
      if (r === 0 || r === 2) {
        const b = beam();
        if (r === 0) pra2 = v; else ddra2 = v;
        cur.writes.push([Math.floor(b / LINE) % LINES, b % LINE + 1, a & 0xFFFF, v]);
      } else ciaWrite(1, r, v);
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
    sei: () => flag(false), cli: () => flag(true), iflag: () => (irqsOn ? 0 : 1),
  };

  // ---- the program, and what its stretches cost
  const P = SP.makePort(M, io);
  const model = o.cost || { call: {}, seg: {} };
  const missing = new Set();
  // A routine's cycles are paid as it is called, so that a chip it reads or writes sees the beam
  // where the game's would be once its work is done. timers_start_irq is the exception: it polls
  // for raster line $113 as soon as it starts, on the line after its interrupt's, and its cycles
  // paid first would put the beam past that line before its first look, so that it waited for the
  // next frame's. Its cycles are paid once it returns; its turns are counted as they pass.
  const AFTER = new Set(['timers_start_irq']);
  let calls = Object.create(null), counting = true, owed = 0, depth = 0, icalls = Object.create(null);
  const GENERATOR = Object.getPrototypeOf(function* () {}).constructor;
  for (const name of Object.keys(model.call)) {
    const f = P[name];
    if (typeof f !== 'function' || name[0] === '#' || f instanceof GENERATOR) continue;
    const c = model.call[name];
    const pay = () => { if (counting) called(name, c); else icalls[name] = (icalls[name] || 0) + 1; };
    P[name] = AFTER.has(name)
      ? function (...a) { const r = f.apply(this, a); pay(); return r; }
      : function (...a) { pay(); return f.apply(this, a); };
  }
  // a routine called: its cycles, and what was called before it, are paid for once they come to a
  // line's time, before it runs, all of them: so a routine's work is done when the game's is, and
  // the interrupts in its time see the memory as they would
  function called(name, c) {
    calls[name] = (calls[name] || 0) + 1;
    owed += c;
    if (owed >= LINE) { const d = callsCost(); if (d >= 1) advance(Math.round(d)); }
  }
  // the routines called and the work counted since the clock last moved, at their cost
  function callsCost() {
    let c = owed;
    owed = 0;
    calls = Object.create(null);
    for (const k in P.N) { if (P.N[k]) c += (model.call['#' + k] || 0) * P.N[k]; P.N[k] = 0; }
    return c;
  }
  function cost(from, to) {
    const k = from.toString(16) + '>' + to.toString(16);
    if (model.seg[k] === undefined) missing.add(k);
    return Math.round((model.seg[k] || 0) + callsCost());
  }
  // A byte an interrupt writes, read in the middle of a stretch: the clock first moves on by what
  // the stretch has cost so far, so that the interrupts due in that time have run
  function irqByte(a) {
    if (counting) { const c = callsCost(); if (c >= 1) advance(Math.round(c)); }
    return M[a];
  }
  // the interrupt flag, changed once what the stretch has cost so far is paid. In a handler, its
  // CLI: the interrupts due in its time are let in.
  function flag(on) {
    if (counting) { const c = callsCost(); if (c >= 1) advance(Math.round(c)); }
    irqsOn = on;
  }

  // ---- the interrupts
  const irqPending = () => (latch & enable & 0x0F) !== 0 || ((cia[0].icr & cia[0].mask) !== 0 && flagAt <= t);
  // A handler through the vector at v, run whole; then its time, in which the interrupts its CLI
  // lets in, and the NMIs, come; then its RTI, the flag as the interrupt found it
  function runHandler(v) {
    const a = M[v] | M[v + 1] << 8, name = HANDLERS[a];
    if (!name) throw new Error('an interrupt through $' + v.toString(16).toUpperCase() + ' to $' + a.toString(16).toUpperCase() + ', where the port has no handler');
    const was = irqsOn, wasCounting = counting;
    irqsOn = false;                        // the processor sets I as it takes the interrupt
    counting = false; depth++; icalls = Object.create(null);
    for (const k in P.NI) P.NI[k] = 0;
    let c;
    try {
      P[name]();
      c = handlerSoFar();
      icalls = Object.create(null);
      for (const k in P.NI) P.NI[k] = 0;
    } finally { depth--; }
    try { advance(Math.max(1, Math.round(c))); }
    finally { counting = wasCounting; irqsOn = was; }
  }
  // the handler's cycles so far, not yet paid: the routines it called, and the work counted in them
  function handlerSoFar() {
    let c = 0;
    for (const k in icalls) c += (model.call[k] || 0) * icalls[k];
    for (const k in P.NI) c += (model.call['#' + k] || 0) * P.NI[k];
    return c;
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
  // way. No further than the clock's limit: what is left of dt
  function advance(dt, to, limit = Infinity) {
    let own = to ? Infinity : dt;
    const end = Math.min(to ? t + dt : Infinity, limit);
    for (;;) {
      roll(); ciaCatchUp(t);
      if (nmis.length && nmis[0] <= t) { nmis.shift(); runHandler(0xFFFA); continue; }
      if (irqsOn && irqPending()) { runHandler(0xFFFE); continue; }
      const next = Math.min(nextRaster(), ciaNext(), nmis.length ? nmis[0] : Infinity, irqsOn && flagAt > t ? flagAt : Infinity);
      own = spend(own, Math.min(next, end));
      if (own <= 0 || t >= end) { roll(); return own; }
    }
  }

  let it = null, lastCp = null;
  // What the program owes the clock at its last yield: the work's cycles (debt; -1, none to pay, not
  // even the interrupts due now), then the next line (wait). The clock pays them up to the end of
  // the frame it runs to and goes on with the rest in the next, before the program goes on.
  let debt = -1, wait = null;
  // the clock owed, paid up to limit: true once it is all paid
  function pay(limit) {
    if (debt >= 0) { debt = advance(debt, false, limit); if (debt > 0) return false; debt = -1; }
    if (!wait) return true;
    if (wait.next) wait = { clock: (Math.floor(t / LINE) + 1) * LINE };
    if (wait.clock > limit) { if (limit > t) advance(limit - t, true); return false; }
    if (wait.clock > t) advance(wait.clock - t, true);
    wait = null;
    return true;
  }
  function step(limit) {
    if (!pay(limit)) return;
    spins = 0;
    const r = it.next();
    if (r.done) throw new Error('the program ended');
    const y = r.value;
    if (y && y.cp !== undefined) {
      debt = lastCp === null ? Math.round(callsCost()) : Math.max(MIN_STRETCH, cost(lastCp, y.cp));
      lastCp = y.cp;
    } else {
      // a turn of a polling loop: what the stretch has cost so far, then on to the next line
      const c = callsCost();
      debt = c >= 1 ? Math.round(c) : -1;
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
  // the finished frame numbered n, or the nearest kept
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
  function restore(s, entry) {
    M.set(b64(s.ram)); colour.set(b64(s.colour).subarray(0, 0x400));
    M[0] = s.cpu.pdir; M[1] = s.cpu.pdata;
    for (let r = 0; r < 0x40; r++) vic[r] = dv[r] = s.vic[r];
    dvq.length = 0;
    for (let r = 0; r < 0x20; r++) sidw[r] = s.sidw ? s.sidw[r] : 0;
    if (bus && s.sidBus) bus.load(s.sidBus);
    cmp = s.cmp; latch = s.latch; enable = s.enable;
    pra = s.pra; ddra = s.ddra; ddrb = s.ddrb; prb = s.prb === undefined ? 0xFF : s.prb;
    if (s.pra2 !== undefined) { pra2 = s.pra2; ddra2 = s.ddra2; }
    t = s.cpu.cycles; lastLine = s.lastLine; target = null;
    cia = s.cia ? s.cia.map(c => ({ lat: c.lat.slice(), cnt: c.cnt.slice(), cr: c.cr.slice(), mask: c.mask, icr: c.icr })) : [newCia(), newCia()];
    ciaAt = s.lastCycles !== undefined ? s.lastCycles : t;
    flagAt = (cia[0].icr & cia[0].mask) ? ciaAt : Infinity;
    nmis.length = 0;
    if (s.nmiDue) nmis.push(t);
    dma = s.dma ? JSON.parse(JSON.stringify(s.dma)) : { at: -1, holds: [], bad: false, rows: [0, 0, 0, 0, 0, 0, 0, 0] };
    irqsOn = !(s.cpu.p & 4);
    depth = 0; counting = true;
    frameIdx = Math.floor(t / FRAME);
    if (vm) vm.at(-1, [], 0);
    done.length = 0; begin();
    it = entry(P); lastCp = null; calls = Object.create(null); owed = 0; debt = -1; wait = null;
    for (const k in P.N) P.N[k] = 0;
    P.inIrq = 0;
  }
  restore(o.data, p => p.main('cold_start'));
  return {
    M, colour, vic, sidw, input, KEY, P, missing,
    get t() { return t; }, get frame() { return frameIdx; }, get target() { return target; },
    get shown() { return target === null ? frameIdx - 1 : Math.floor(target / FRAME) - 1; },
    get irqsOn() { return irqsOn; },
    runFrame, runUntil, restore, lastFrame: () => (target === null ? done[done.length - 1] : frameAt(Math.floor(target / FRAME) - 1)),
    frameAt: n => (n === frameIdx ? cur : frameAt(n)),
    onSid: f => sidListeners.push(f),
  };
}
root.SWPage = { create, LINE, LINES, FRAME, KEY, HANDLERS };
})(typeof window !== 'undefined' ? window : globalThis);
