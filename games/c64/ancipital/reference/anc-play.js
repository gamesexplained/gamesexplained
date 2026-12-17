/* anc-play */
// The Play tab's C64: the port (anc-port.js) on a clock and chips of its own, with the sprite
// collisions of the site's model (site/lib/collide.js), for play.html and for test_play.js, which
// runs it beside the kit's machine and compares the pace.
//
// AncipitalPlay.create({ M, Port, Collide, keep, cost, onPass }) gives the machine. M is the game's
// 64 KB as the listing holds it; Port is AncipitalPort and Collide C64Collide; keep is the object the
// page gives C64.drawFrame, whose record of the bytes the video chip reads narrows the memory
// compared (C64.videoMemory); cost the measured costs (COST, below, by default); onPass(S), if
// given, runs at the start of each turn of play ($45C0), once the clock has reached it.
//   run(t)    runs the port until the clock reaches cycle t (a PAL frame is 19,656 cycles)
//   joy       joystick port 2, the game's: five bits, 0 for pressed (up 1, down 2, left 4, right
//             8, fire 16)
//   keys      the C64's keys held, a Set of the KERNAL's numbers (row x 8 + column; F1 is 4)
//   shown     the last whole frame, for C64.drawFrame: { vic, cia2, writes, mem, colour }
//   sound     each frame's SID writes, in SLICES lists of [register, value, ...] by the part of
//             the frame they came in, until the page takes them
//   crashed   true once the port has stopped where the game crashes (room 68 in the attract demo)
//   track     false while running to a frame that will not be drawn: the memory's changes in the
//             frame are not logged for C64.drawFrame, which until a page has drawn a frame means
//             comparing all of memory at every line. The frame after tracking resumes is whole
//   reads     how many times the game has read the keyboard or the joystick ($DC00, $DC01), for
//             a page that holds a tapped key until the game has looked (PlayControls.hold)
//   clock, frames, passes, vic, colour, sid, P
//
// The clock. Nothing here runs 6502 code: the port is JavaScript, so its main program moves the
// clock on by what the game took: the game's own busy loops by the cycles the port names for them
// ({ cycles }), each call of one of the port's routines by its cost (@fn; for a few, by the work
// the state they are called in gives them, UNITS), and at each checkpoint a
// base for the stretch from the one before (@yield, by the two addresses; a stretch no run
// measured costs a line), all fitted to the game's cycles over test_play.js's sessions, none below
// zero. A turn of a polling loop moves the clock to the start of the next line. The cost is spent
// at the port's next yield, the clock running on to it and taking on the way what falls due:
// - the raster interrupt on its line (the compare line in $D012 and $D011's bit 7, when $D01A
//   enables it), and until the game turns it off CIA 1's timer A every 16,422 cycles; while the
//   game has interrupts off (SEI, P.I) one waits until they are on again. An interrupt costs its
//   handler's base (@irq, by the vector at $0314), the routines it calls (@fn), and the KERNAL's
//   handler at $EA31 it ends in, 22 cycles and what AncipitalPort.kernal says it took;
// - each bad line, where the video chip holds the processor for 43 cycles, on the lines 48-247
//   whose low three bits are $D011's vertical scroll in a frame whose line 48 had the display on,
//   and each line a sprite is fetched on, five cycles for sprite n from cycle 55 + 2n, holds that
//   overlap counting once (kit/skills/c64/c64-reference): the costs are the processor's own
//   cycles, so the page takes the video chip's from them as the machine does;
// - the collisions, worked out as the beam goes (site/lib/collide.js), and read by the port where
//   the game reads them;
// - the start of each frame, which closes the one before for the screen and the sound.
// The interrupt's sounds take the carry the main program last left (P.C): on a C64 it is the
// carry of whatever instruction the interrupt came after, which sets one bit of the zap's pitch.
//
// The screen. Each write to the video chip is kept with the line and cycle it came on, at the
// clock, and memory and colour RAM as each frame began with every change after it where the game
// made it (site/lib/c64.js, videoMemory), for C64.drawFrame.
globalThis.AncipitalPlay = (function () {
  'use strict';
  const LINE = 63, LINES = 312, FRAME = LINE * LINES, SLICES = 12;
  const TIMER = 0x4025 + 1;          // CIA 1's timer A as the KERNAL sets it: an interrupt each 16,422 cycles
  // the cycles the sprites' fetches hold the processor on a line, for each set of sprites fetched:
  // sprite n from cycle 55 + 2n to 59 + 2n, the holds that meet or overlap taken as one
  const STEAL = new Uint8Array(256);
  for (let mask = 1; mask < 256; mask++) {
    let total = 0, first = -1, last = -1;
    for (let n = 0; n < 8; n++) {
      if (!(mask >> n & 1)) continue;
      const a = 55 + 2 * n, b = a + 4;
      if (first >= 0 && a <= last) last = b;
      else { if (first >= 0) total += last - first + 1; first = a; last = b; }
    }
    STEAL[mask] = total + last - first + 1;
  }
  const COST = {"@yield":{"4032>c800":15381,"42ad>42c9":164,"42c9>45c0":15602,"45c0>45dd":27,"45c0>47fd":1,"45c0>4b5f":21,"45dd>4032":37,"45dd>45c0":355,"45dd>47fd":202,"45dd>5e6b":50777,"45dd>5f5a":28,"45dd>cb88":222,"47fd>42ad":8549,"47fd>ca58":8993,"4b5f>42c9":2047,"5e6b>45c0":8168,"5f5a>47fd":377,"810>4032":15686,"c800>c8de":29365,"c8de>42ad":903,"c8de>c8de":383,"c8de>cb01":102,"ca58>4032":46114,"cb01>c800":54,"cb01>cb01":30,"cb01>cb29":15347,"cb29>c800":201,"cb29>cb01":232,"cb29>cb29":136,"cb88>4032":273981},"@fn":{"add_digit":1,"add_points":213,"add_unless_high":68,"aim_shot":125,"animate_creature":147,"animate_player":57,"apply_drift":17,"become_type":307,"box_test":77,"chase_speed":134,"check_item_flag":119,"check_landing":2,"check_shot#0":160,"check_touch":41,"collect_item":75,"colour_bricks":167,"colour_help#0":1340,"count_opening":81,"count_room_done":45,"damage_wall":760,"drain":67,"drain_strength":5,"draw_lives":628,"draw_map_cell":65,"draw_openings":41,"draw_room_walls":56,"drift_specks#0":1155,"drift_specks#1":29,"expire_on_bounce":29,"fall_toward_wall":193,"find_touches":511,"find_touches#0":173,"flash_screen":2,"game_over":4,"game_won":6,"hit_bass_drum":39,"hit_snare":51,"hurt_player":22,"jump_turn":61,"landed_on_wall":42,"landed_on_wall#0":21,"load_room":8,"lose_life":14,"main_loop":2,"move_all_objects":447,"move_creature#0":87,"move_creature#2":11,"negate":18,"next_random":7,"next_source":43,"open_locks":18833,"place_sprites":854,"play_arrival":3,"play_drums#0":39,"play_ping":138,"point_at_cell":54,"read_keys":6,"refill_strength":2404,"remove_creature":99,"request_wall_damage":38,"resolve_shots":1,"scatter_frame":53,"shake_screen_rest":10,"sound_effects#0":58,"start_life":39,"start_on_type":46,"step_source":53,"take_goat":18,"tick_room_clock":47,"unpack_from_source":17924,"wait_beside_player":268,"wait_key_down":2,"wait_key_up":22119,"write_brick":78,"write_cell":16},"@irq":{"4084":0}};
  // The routines whose cost follows from the state they are called in: for each, the work it will
  // do, in units each with a cost of its own (name#0, name#1, ...) on top of the call's (name),
  // worked out from memory and the call's arguments as it is called.
  const on = (M, x) => M[0x411C + x];
  const UNITS = {
    // every other frame, each speck stepped its speed's number of times
    drift_specks: (M) => { if (!(M[0x4D17] & 1)) return [0, 0]; let n = 0; for (let x = 0; x < 8; x++) n += M[0x532F + x] || 256; return [1, n]; },
    // a creature moved, falling or flying, and its colour cycled
    move_creature: (M, [x]) => (!x || !on(M, x) || M[0x5E56] ? [0, 0, 0] : [M[0x410C + x] ? 0 : 1, M[0x410C + x] ? 1 : 0, M[0x4FD7 + M[0x5017 + x]] & 0x80 ? 1 : 0]),
    colour_help: (M) => [M[0x5E56] ? 1 : 0],
    check_shot: (M, [x]) => [M[0x500F + x] === 0xFF && M[0x4114 + x] & M[0x15] ? 1 : 0],
    find_touches: (M) => [M[0x15] & 1 ? 1 : 0],
    landed_on_wall: (M, [x]) => [!x && M[0x0E] !== 1 ? 1 : 0],
    play_drums: (M) => [M[0x23] === 1 ? 1 : 0],
    sound_effects: (M) => [M[0x59E0] ? 1 : 0],
  };
  const stretch = (from, to) => from.toString(16) + '>' + to.toString(16);
  // the interrupt's handler, by the vector at $0314, as its base cost is kept
  const irqKey = (M) => (M[0x0314] | M[0x0315] << 8).toString(16);

  function create(o) {
    const M = o.M, cost = o.cost || COST, IRQ = cost['@irq'] || {}, YIELD = cost['@yield'] || {}, FN = cost['@fn'] || {};
    const vic = new Uint8Array(64), colour = new Uint8Array(1024), sid = new Uint8Array(32);
    // the chips as the KERNAL leaves them after RUN (test_play.js's machine): the video chip's
    // modes, CIA 1's timer A interrupting, CIA 2's bank 0
    vic[0x11] = 0x1B; vic[0x16] = 0xC8; vic[0x18] = 0x15;
    const cia = { pra: 0x7F, ddra: 0xFF, ddrb: 0, mask: 1, flags: 0, due: TIMER, pra2: 0x97, ddra2: 0x3F };
    const keys = new Set();
    const S = { clock: 0, frames: 0, passes: 0, irqs: 0, irqCycles: 0, shown: null, sound: [], keys, joy: 0x1F, joy1: 0x1F, vic, colour, sid, M, crashed: false, reads: 0, track: true };
    const bank = () => (3 - ((cia.pra2 | ~cia.ddra2) & 3)) << 14;
    const C = o.Collide.create(vic, (a) => M[bank() | a], (i) => colour[i]);
    let done = -1, latch = 0, inIrq = false, owed = 0, irqOwed = 0, badFrame = false, pending = false, irqLeft = 0;
    const vm = globalThis.C64 && globalThis.C64.videoMemory ? globalThis.C64.videoMemory(M, colour, { keep: o.keep }) : null;
    const begin = (n) => {
      const m = vm ? vm.begin() : {};
      return { frame: n, vic: Array.from(vic.subarray(0, 47)), cia2: [cia.pra2, cia.ddra2], writes: [], mem: m.mem, colour: m.colour };
    };
    // the interrupt's handler runs at once, as it is taken, and its cycles are spent after it,
    // while irqLeft counts them down; the memory it changes is logged where they end
    const moved = () => { if (vm && S.track && irqLeft <= 0) vm.at(S.clock, cur.writes, bank() >> 14); };
    const irqEnded = () => {
      if (!vm || !S.track) return;
      const n = cur.writes.length, w = [line(), S.clock % LINE + 1];
      vm.at(S.clock, cur.writes, bank() >> 14);
      for (let i = n; i < cur.writes.length; i++) { cur.writes[i][0] = w[0]; cur.writes[i][1] = w[1]; }
    };
    const slices = () => Array.from({ length: SLICES }, () => []);
    let cur = begin(0), curSound = slices();
    function newFrame(n) {
      S.shown = cur; S.frames = n;
      cur = begin(n);
      S.sound.push(curSound); curSound = slices();
      if (S.sound.length > 100) S.sound.splice(0, S.sound.length - 100);
    }

    const line = () => Math.floor((S.clock % FRAME) / LINE);
    const cmp = () => vic[0x12] | (vic[0x11] & 0x80) << 1;
    const record = (a, v) => cur.writes.push([line(), S.clock % LINE + 1, a, v]);
    // CIA 1's port B: the columns of the rows port A drives low that have a key held, and joystick
    // port 1's lines; port A reads joystick port 2 as well
    function columns() {
      let v = 0xFF;
      const rows = (cia.pra | ~cia.ddra) & 0xFF;
      for (const k of keys) if (!(rows & (1 << (k >> 3)))) v &= ~(1 << (k & 7));
      return v & (0xE0 | S.joy1);
    }
    const io = {
      read(a) {
        if (a < 0xD400) {
          const r = a & 0x3F;
          if (r === 0x11) return (vic[0x11] & 0x7F) | (line() & 0x100) >> 1;
          if (r === 0x12) return line() & 255;
          if (r === 0x19) return latch | 0x70 | (latch & vic[0x1A] & 15 ? 0x80 : 0);
          if (r === 0x1A) return vic[0x1A] | 0xF0;
          if (r === 0x1E || r === 0x1F) return C.read(r, S.clock);
          if (r >= 0x20 && r <= 0x2E) return vic[r] | 0xF0;
          return r > 0x2E ? 0xFF : vic[r];
        }
        if (a < 0xD800) return 0;
        if (a < 0xDC00) return colour[a - 0xD800] | 0xF0;
        if (a < 0xDD00) {
          const r = a & 15;
          if (r === 0) { S.reads++; return (cia.ddra ? (cia.pra | ~cia.ddra) & 0xFF : 0xE0 | S.joy) & (0xE0 | S.joy); }
          if (r === 1) { S.reads++; return columns(); }
          if (r === 2) return cia.ddra;
          if (r === 3) return cia.ddrb;
          if (r === 13) { const v = cia.flags | (cia.flags & cia.mask ? 0x80 : 0); cia.flags = 0; return v; }
          return 0;
        }
        if (a < 0xDE00) return (a & 15) === 0 ? cia.pra2 : (a & 15) === 2 ? cia.ddra2 : 0xFF;
        return 0xFF;
      },
      write(a, v) {
        if (a < 0xD400) {
          const r = a & 0x3F;
          if (r === 0x19) { latch &= ~v & 15; return; }
          C.to(S.clock);
          vic[r] = v;
          if (r !== 0x12 && r !== 0x1A) record(0xD000 + r, v);
        } else if (a < 0xD800) {
          const r = a & 0x1F;
          sid[r] = v;
          curSound[Math.floor((S.clock % FRAME) * SLICES / FRAME)].push(r, v);
        } else if (a < 0xDC00) colour[a - 0xD800] = v & 15;
        else if (a < 0xDD00) {
          const r = a & 15;
          if (r === 0) cia.pra = v; else if (r === 2) cia.ddra = v; else if (r === 3) cia.ddrb = v;
          else if (r === 13) { if (v & 0x80) cia.mask |= v & 0x1F; else cia.mask &= ~v & 0x1F; }
        } else if (a < 0xDE00) {
          if ((a & 15) === 0) cia.pra2 = v; else if ((a & 15) === 2) cia.ddra2 = v;
        }
      },
      irqByte: (a) => M[a],
      store: (a, v) => { M[a] = v; },
    };
    const P = o.Port.create(M);
    P.io = io;
    P.onCall = (name, args) => {
      let c = FN[name] || 0;
      const u = UNITS[name];
      if (u) u(M, args).forEach((n, i) => { c += n * (FN[name + '#' + i] || 0); });
      if (inIrq) irqOwed += c; else owed += c;
    };
    S.P = P;

    // the interrupt, through the vector at $0314: its base, the routines it called, and the
    // KERNAL's handler it ends in (none when the game's handler leaves by its own exit)
    function irq() {
      pending = false;
      const f = P.irqs[M[0x0314] | M[0x0315] << 8];
      if (!f) return 0;
      const key = irqKey(M);
      inIrq = true; irqOwed = 0;
      let k;
      try { k = f.call(P); } finally { inIrq = false; }
      const c = (IRQ[key] !== undefined ? IRQ[key] : 40) + irqOwed + (k >= 0 ? 22 + k : 0);
      irqLeft += c; S.irqs++; S.irqCycles += c;
      if (S.onIrq) S.onIrq(c - (k >= 0 ? 22 + k : 0));
      return c;
    }
    const asserted = () => (latch & vic[0x1A] & 15) || (cia.flags & cia.mask);
    // Run the processor through `work` cycles, taking the frames, the interrupts, the bad lines and
    // the sprites' fetches on the way; an interrupt's cycles and the video chip's while there is
    // work to do are more work.
    function spend(work) {
      if (pending && !P.I && asserted()) work += irq();
      for (;;) {
        const ls = (Math.floor(done / LINE) + 1) * LINE, f0 = Math.floor(done / FRAME) * FRAME;
        // the next bad line's cycle 12 in this frame, or the next line's start
        const ys = vic[0x11] & 7, ln = Math.floor((done - f0) / LINE);
        let b = Infinity;
        if (o.dma !== false) {
          let bl = done - f0 - ln * LINE < 11 ? ln : ln + 1;
          if (bl < 48) bl = 48;
          if (bl > 48) bl += (ys - bl) & 7;
          if (bl <= 247) b = f0 + bl * LINE + 11;
        }
        const ie = irqLeft > 0 ? S.clock + irqLeft : Infinity;
        const t = cia.mask & 1 ? cia.due : Infinity;
        const e = Math.min(ls, b, ie, t), end = S.clock + work;
        if (e > end) { S.clock = end; done = end; C.to(S.clock); moved(); return; }
        if (e > S.clock) {
          work = Math.max(0, work - (e - S.clock));
          if (irqLeft > 0 && (irqLeft -= e - S.clock) <= 0) { irqLeft = 0; S.clock = e; irqEnded(); }
          S.clock = e;
        }
        done = e;
        if (e === t) {
          cia.due += TIMER; cia.flags |= 1;
          if (P.I || irqLeft > 0) pending = true; else work += irq();
          continue;
        }
        if (e === b) {
          const l = (e - f0 - 11) / LINE;
          if (l === 48) badFrame = (vic[0x11] & 0x10) !== 0;
          if (badFrame && (l & 7) === ys && work > 0) { work += 43; if (irqLeft > 0) irqLeft += 43; }
          continue;
        }
        if (e !== ls) continue;
        // a line begins: the one before worked out, its sprites' fetches, then the frame and the raster
        C.to(e);
        if (o.dma !== false && work > 0) { work += STEAL[C.mask]; if (irqLeft > 0) irqLeft += STEAL[C.mask]; }
        moved();
        const l = (e % FRAME) / LINE;
        if (l === 0) newFrame(e / FRAME);
        if (l === cmp()) {
          latch |= 1;
          if (vic[0x1A] & 1) { if (P.I || irqLeft > 0) pending = true; else work += irq(); }
        }
      }
    }

    const gen = P.program();
    let last = 0x0810;                 // the SYS
    function step() {
      if (S.crashed) { spend(LINE); return; }
      const r = gen.next();
      if (r.done) {
        if (!P.crashed) throw new Error('the program ended');
        S.crashed = true;
        return;
      }
      const y = r.value;
      if (y && y.cp !== undefined) {
        const c = YIELD[stretch(last, y.cp)];
        owed += c !== undefined ? c : LINE;
        last = y.cp;
      } else if (y && y.cycles !== undefined) owed += y.cycles;
      const work = Math.max(0, owed);
      owed -= work;
      if (!y) {                                                // a turn of a polling loop: to the next line
        spend(work);
        spend((Math.floor(S.clock / LINE) + 1) * LINE - S.clock);
      } else spend(work);
      // a turn of play, counted once the clock has reached it
      if (y && y.cp === 0x45C0) { S.passes++; if (o.onPass) o.onPass(S); }
      if (o.onCheckpoint && y && y.cp !== undefined) o.onCheckpoint(y.cp, S.clock);
    }
    S.run = function (t) {
      for (let n = 0; S.clock < t; n++) {
        if (n > 400000) throw new Error('the port ran 400,000 yields without the clock reaching its target');
        step();
      }
    };
    S.step = step;
    S.collide = C;
    C.at(0);
    spend(0);
    return S;
  }
  return { create, COST, UNITS, irqKey, stretch, STEAL, LINE, LINES, FRAME, SLICES, TIMER };
})();
if (typeof module !== 'undefined') module.exports = globalThis.AncipitalPlay;
