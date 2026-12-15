/* amc-play */
// The Play tab's C64: the port (amc-core.js and its groups, amc-g*.js) on a clock and chips of its
// own, for play.html and for test_play.js, which runs it beside the kit's machine and compares the
// pace.
//
// AmcPlay.create({ M, groups, cost, keep, onYield }) gives the machine. M is the game's 64 KB as the
// listing holds it; groups the port's installers (window.AMC_GROUPS); cost the measured costs (COST,
// below, by default); keep the object the page gives C64.drawFrame (C64.videoMemory).
//   run(t)    runs the port until the clock reaches cycle t (a PAL frame is 19,656 cycles)
//   joy       joystick port 1: five bits, 0 for pressed (up 1, down 2, left 4, right 8, fire 16)
//   keys      the C64's keys held, a Set of the KERNAL's numbers (row x 8 + column: F1 4, F3 5,
//             F5 6, SPACE 60, the Commodore key 61)
//   shown     the last whole frame, for C64.drawFrame: { vic, cia2, writes, mem, colour }
//   sound     each frame's SID writes, in SLICES lists of [register, value, ...] by the part of the
//             frame they came in, until the page takes them
//   clock, frames, vic, colour, sid, M, P
//   track     false while running to a frame that will not be drawn: the memory's changes are not
//             followed then, which a page with keep would otherwise compare at every line. Set it
//             true again two frames before the first frame to draw
//
// The clock. Nothing here runs 6502 code. The game paces itself with delay loops (the title's logo,
// the explosion, the turn's sweep, the hyperwarp and the arrival), and the port names each delay's
// cycles as it reaches it ({ cycles }, P.clocked). The rest of the game's work is fitted by
// test_play.js --cost to the cycles the game took on the kit's machine, its delays, polls and
// interrupts taken out: a base for each pair of checkpoints (@yield, from the stretch's first to its
// last) and a cost for each call of one of P's routines (@fn, charged as the call is made). A pair
// no session met takes the cost of the stretches that end at the same checkpoint (@to), and with
// none of those either, a line, so that a wait along it still moves the clock. A turn of a polling
// loop (the title's keys, the pause) runs the clock to the start of the next line.
// The interrupt is CIA 1's timer A, which the KERNAL left counting down from $4025 and the game never
// changes: one every 16,422 cycles, through the vector at $0314 ($EA34 on the first title page, the
// game's $1AA8 after it). Each costs the cycles of the KERNAL's code it ran, which its handler counts
// as the ROM's code would take them (AmcCore.kernal), and what test_play.js's sessions fitted for the
// rest: the way in, the game's own part, by the vector in hex (@irq; all for one they never met), and
// the camel's walk on every sixteenth of the game's (tick).
//
// The chips. CIA 1's port A ($DC00) picks the keyboard's rows and port B ($DC01) reads their keys,
// with joystick port 1 pulling the same lines, as the KERNAL's scan and the game read them. The
// sprite collisions ($D01E) are site/lib/collide.js, given the clock at each write to the video chip
// and each line; the game reads them, and reads them again to clear them. Each write to the video
// chip is kept with the line and cycle it came on, and memory and colour RAM as each frame began
// with every change after it where the game made it (site/lib/c64.js, videoMemory), for
// C64.drawFrame. The SID's writes go to the page's sound in twelfths of a frame.
globalThis.AmcPlay = (function () {
  'use strict';
  const LINE = 63, LINES = 312, FRAME = LINE * LINES, SLICES = 12, TIMER = 0x4025;
  const COST = {"@yield":{"1000>2c2b":-10365,"1500>1503":19,"1503>1506":19,"1506>1509":20,"1509>150c":20,"150c>150f":19,"150f>1512":20,"1512>1515":20,"1515>1518":22,"1518>151b":19,"151b>151e":17,"151b>25cf":2771,"151e>1521":20,"1521>1524":19,"1524>1527":17,"1527>152a":18,"1527>2dd4":22,"152a>152d":50,"152a>1e2d":258,"152d>1530":20,"152d>1e2d":4575,"1530>1500":113,"1530>2ea6":28,"1e2d>1500":17011,"1e2d>1e2d":2323,"1e2d>2c2b":-26644,"25cf>1e2d":189,"25cf>25cf":0,"25cf>2746":21,"2746>25cf":85,"2c2b>1500":9642,"2dd4>152a":9,"2ea6>1500":-8637},"@to":{"1500":114,"1503":19,"1506":19,"1509":20,"1512":20,"1515":20,"1518":22,"1521":20,"1524":19,"1527":17,"1530":20,"2746":21,"150c":20,"150f":19,"151b":19,"151e":17,"152a":18,"152d":50,"1e2d":2306,"25cf":0,"2c2b":-18500,"2dd4":22,"2ea6":28},"@fn":{"accelerate_ship":36,"bolt_if_camel":8,"build_row_tables":25622,"bullet_tick_work":53,"camel_alive_test":2,"check_camel_number":28,"check_camel_page":13,"clear_lower_screen":3169,"count_lives":212,"count_scroll_delay":6,"destroy_ship":857,"draw_ground":2099,"draw_mountains":2143,"draw_scanner_camels":10,"end_of_death":51,"find_camel_on_screen":44,"fire_gate":97,"flip_speed":47,"home_rocket":112,"hyperwarp_steer":76,"landscape_page":15,"main_loop":335,"mid_jump_entry":131,"place_by_speed":8,"place_debris":89,"place_ship_sprite":135,"plot_char":76,"read_stick_move_ship":29,"reload_march":54,"remove_bullet":56,"reset_camels":3317,"sample_collisions":1,"scanner_column":103,"scroll_if_flying":16,"scroll_landscape":148,"scroll_mountains":670,"scroll_world_step":41,"search_step":23,"show_turn_and_return":523,"slow_ship":80,"start_bolt_sound":39,"start_life":37911,"step_scroll":80,"swap_player_state":123,"switch_players":2280,"take_life_in_play":861,"thrust_or_turn":81,"title_logo":8439,"title_then_game":16878,"twinkle_star":82,"warp_through_rockets":9},"@irq":{"all":27,"1aa8":17,"ea34":7,"tick":185}};

  const stretch = (from, to) => from.toString(16) + '>' + to.toString(16);
  // the KERNAL's bytes as the tape's loader hands over (work/entry.vsf): the screen editor's, the
  // keyboard's (no key, the buffer empty, KEYLOG at $EB48, SHIFT and Commodore not switching the
  // character set), the jiffy clock, and the interrupt's vector at $EA34
  const HANDOVER = [[0x01, 0x27], [0xCC, 1], [0xCD, 2], [0xCE, 0x20], [0xCF, 0], [0xD1, 0xA8], [0xD2, 6], [0xD3, 0], [0xD6, 0x11],
    [0xC5, 0x40], [0xCB, 0x40], [0xC6, 0], [0x028D, 0], [0x028E, 0], [0x028F, 0x48], [0x0290, 0xEB], [0x91, 0xFF],
    [0xA0, 0], [0xA1, 3], [0xA2, 4], [0x0314, 0x34], [0x0315, 0xEA], [0x0286, 0x0E], [0x0287, 0x0E], [0xF3, 0xA8], [0xF4, 0xDA],
    [0xF5, 0], [0xF6, 0], [0x028A, 0], [0x028B, 4], [0x028C, 0x0A], [0x0289, 0x0A], [0x0291, 0x80], [0xC0, 7], [0x0288, 4]];

  function create(o) {
    const M = o.M, cost = o.cost || COST, YIELD = cost['@yield'] || {}, IRQ = cost['@irq'] || {}, FN = cost['@fn'] || {}, TO = cost['@to'] || {};
    for (const [a, v] of HANDOVER) M[a] = v;
    const vic = new Uint8Array(64), colour = new Uint8Array(1024), sid = new Uint8Array(32);
    vic[0x11] = 0x1B; vic[0x16] = 0xC8; vic[0x18] = 0x16;          // the screen as the loader leaves it
    const cia2 = [0x97, 0x3F];
    const cia1 = { pra: 0x7F, ddra: 0xFF, ddrb: 0 };
    const keys = new Set();
    const S = { clock: 0, frames: 0, shown: null, sound: [], keys, joy: 0x1F, vic, colour, sid, M, yields: 0, track: true };
    const bus = globalThis.C64Sid ? globalThis.C64Sid.engine().createBus('6581') : null;
    const coll = globalThis.C64Collide.create(vic, (a) => M[a & 0x3FFF], (i) => colour[i]);
    coll.at(0);
    let done = -1, owed = 0, irqLeft = 0, nextIrq = TIMER + 1;
    const vm = globalThis.C64 && globalThis.C64.videoMemory ? globalThis.C64.videoMemory(M, colour, { keep: o.keep }) : null;
    const begin = (n) => {
      const m = vm ? vm.begin() : {};
      return { frame: n, vic: Array.from(vic.subarray(0, 47)), cia2: cia2.slice(), writes: [], mem: m.mem, colour: m.colour };
    };
    const slices = () => Array.from({ length: SLICES }, () => []);
    let cur = begin(0), curSound = slices();
    const moved = () => { if (vm && S.track) vm.at(S.clock, cur.writes, 0); };
    const line = () => Math.floor((S.clock % FRAME) / LINE);
    const record = (a, v) => cur.writes.push([line(), S.clock % LINE + 1, a, v]);
    // CIA 1's port B: the keys in the rows port A selects pull their columns low, and so does the
    // joystick in port 1, whichever rows are selected
    function portB() {
      const rows = cia1.ddra ? cia1.pra & cia1.ddra : 0xFF;
      let v = 0xFF;
      for (const k of keys) if (!(rows & (1 << (k >> 3)))) v &= ~(1 << (k & 7));
      return v & (0xE0 | S.joy) & 0xFF;
    }
    function ciaRead(r) {
      r &= 15;
      if (r === 0) return ((cia1.pra | ~cia1.ddra) & 0xFF) & 0xFF;
      if (r === 1) return portB();
      if (r === 2) return cia1.ddra;
      if (r === 3) return cia1.ddrb;
      if (r === 4) return timerLo();
      return 0;
    }
    const io = {
      vicRead(r) {
        r &= 0x3F;
        if (r === 0x11) return (vic[0x11] & 0x7F) | (line() & 0x100) >> 1;
        if (r === 0x12) return line() & 255;
        if (r === 0x1E || r === 0x1F) { coll.to(S.clock + 1); return coll.read(r, S.clock); }
        if (r === 0x19) return 0x70;
        if (r === 0x1A) return vic[0x1A] | 0xF0;
        return r > 0x2E ? 0xFF : vic[r];
      },
      vicWrite(r, v) {
        r &= 0x3F;
        if (r === 0x1E || r === 0x1F || r === 0x19) return;
        coll.to(S.clock + 1);
        vic[r] = v;
        if (r !== 0x12 && r !== 0x1A) record(0xD000 + r, v);
      },
      sidRead(r) { return 0; },
      sidWrite(r, v) {
        r &= 0x1F;
        sid[r] = v; if (bus) bus.write(v, S.clock);
        curSound[Math.floor((S.clock % FRAME) * SLICES / FRAME)].push(r, v);
      },
      colourRead(i) { return colour[i & 0x3FF]; },
      colourWrite(i, v) { colour[i & 0x3FF] = v & 15; },
      ciaRead,
      ciaWrite(r, v) { io.write(0xDC00 | (r & 15), v); },
      read(a) {
        if (a >= 0xDC00 && a < 0xDD00) return ciaRead(a & 15);
        if (a >= 0xDD00 && a < 0xDE00) { const r = a & 15; return r === 0 ? (cia2[0] | ~cia2[1]) & 0xFF : r === 2 ? cia2[1] : 0xFF; }
        return 0xFF;
      },
      write(a, v) {
        if (a >= 0xDC00 && a < 0xDD00) { const r = a & 15; if (r === 0) cia1.pra = v; else if (r === 2) cia1.ddra = v; else if (r === 3) cia1.ddrb = v; return; }
        if (a >= 0xDD00 && a < 0xDE00) { const r = a & 15; if (r === 0) { cia2[0] = v; record(0xDD00, v); } else if (r === 2) { cia2[1] = v; record(0xDD02, v); } }
      },
      // the reads the port takes from the chips: the collisions and the raster
      live(chip) {
        if (chip === 'collide') { coll.to(S.clock + 1); return coll.read(0x1E, S.clock); }
        if (chip === 'raster') return line() & 255;
        throw new Error('no chip ' + chip);
      },
    };
    // CIA 1's timer A: loaded with the latch at cycle 0, an underflow every latch + 1 cycles
    function timerLo() { return (TIMER - (S.clock % (TIMER + 1))) & 255; }
    const P = globalThis.AmcCore.makePort(M, o.groups);
    P.io = io; P.clocked = true;
    S.P = P;
    // each call of one of P's routines from the main program moves the clock on by its cost (@fn)
    let inIrq = false;
    for (const k of Object.keys(P)) {
      const f = P[k];
      if (typeof f !== 'function' || k === 'program') continue;
      P[k] = function (...a) { if (!inIrq) owed += FN[k] || 0; return f.apply(this, a); };
    }

    function newFrame(n) {
      S.shown = cur; S.frames = n;
      cur = begin(n);
      S.sound.push(curSound); curSound = slices();
      if (S.sound.length > 100) S.sound.splice(0, S.sound.length - 100);
    }
    // the interrupt, through the vector at $0314
    function irq() {
      const v = M[0x0314] | M[0x0315] << 8, f = P.irqs[v], h = v.toString(16);
      if (!f) throw new Error('no handler for the interrupt at $' + h);
      const tick = v === 0x1AA8 && M[0x45] === 1;      // the camel's walk, every sixteenth
      let k = 0;
      inIrq = true;
      try { k = f.call(P) || 0; } finally { inIrq = false; }
      const c = k + (IRQ[h] !== undefined ? IRQ[h] : IRQ.all || 0) + (tick ? IRQ.tick || 0 : 0);
      irqLeft += c;
      return c;
    }
    // Run the processor through `work` cycles, taking the lines, the frames and the timer's interrupts
    // on the way; an interrupt's cycles while there is work to do are more work.
    function spend(work) {
      for (;;) {
        const ls = (Math.floor(done / LINE) + 1) * LINE;
        const ie = irqLeft > 0 ? S.clock + irqLeft : Infinity;
        const e = Math.min(ls, ie, nextIrq), end = S.clock + work;
        if (e > end) { S.clock = end; done = end; moved(); return; }
        if (e > S.clock) {
          work = Math.max(0, work - (e - S.clock));
          if (irqLeft > 0 && (irqLeft -= e - S.clock) <= 0) irqLeft = 0;
          S.clock = e;
        }
        done = e;
        if (e === nextIrq) { nextIrq += TIMER + 1; work += irq(); }
        if (e !== ls) continue;
        moved();
        coll.to(e);
        if ((e % FRAME) === 0) newFrame(e / FRAME);
      }
    }

    let gen = P.program(), last = 0x1000;                        // the stretch from the start is $1000's
    function step() {
      const r = gen.next();
      if (r.done) throw new Error('the program ended');
      const y = r.value;
      S.yields++;
      if (o.onYield) o.onYield(y, S.clock);
      if (y && y.cycles !== undefined) owed += y.cycles;
      else if (y && y.cp !== undefined) {
        const c = YIELD[stretch(last, y.cp)], e = TO[y.cp.toString(16)];
        owed += c !== undefined ? c : e !== undefined ? e : LINE;
        last = y.cp;
      } else {                                                   // a turn of a polling loop: to the next line
        const work = Math.max(0, owed); owed -= work; spend(work);
        spend((Math.floor(S.clock / LINE) + 1) * LINE - S.clock);
        return;
      }
      const work = Math.max(0, owed);
      owed -= work;
      spend(work);
    }
    S.run = function (t) {
      for (let n = 0; S.clock < t; n++) {
        if (n > 400000) throw new Error('the port ran 400,000 yields without the clock reaching its target');
        step();
      }
    };
    S.step = step;
    spend(0);
    return S;
  }
  return { create, COST, HANDOVER, stretch, LINE, LINES, FRAME, SLICES, TIMER };
})();
if (typeof module !== 'undefined') module.exports = globalThis.AmcPlay;
