/* mission-play */
// The Play tab's C64: the port (mission-port.js) on a clock and chips of its own, for play.html and
// for test_play.js, which runs it beside the kit's machine and compares the pace.
//
// MissionPlay.create({ M, Port, say, keep }) gives the machine. M is the game's 64 KB, as the
// listing holds it; Port is MissionPort; say(M, line) is the port of the speech driver (speech.js):
// the levels it writes to the volume register, one for each of its timer's interrupts; keep is the
// object the page gives C64.drawFrame (C64.videoMemory). The costs are COST below, which
// test_play.js --cost measures and writes.
//   run(t)      runs the port until the clock reaches cycle t (a PAL frame is 19,656 cycles)
//   joy, keys   joystick 2's five bits, 0 for pressed (up 1, down 2, left 4, right 8, fire 16), and
//               the keys held, a Set of row * 8 + column
//   restore()   the RESTORE key: a new game, unless a line is being spoken
//   shown       the last whole frame, for C64.drawFrame (frame is its number)
//   sound       each frame's SID writes, [register, value, ...], until the page takes them
//   onSpeech    called with a line's levels as it starts, and with null when it is cut off
//   clock, frames, passes, vic, colour, sid, P
//
// The clock. Nothing here runs 6502 code: the port is JavaScript, so each of its routines moves
// the clock on by what the game's own routine costs, the game's mean over test_play.js's sessions,
// and the main program's own code by @yield for each stretch between two checkpoints. The cost is
// charged at the port's next yield, where the clock then runs to it, a line at a time, taking on
// the way what falls due: the raster interrupt on its line, held back while the port has the I flag
// set; the cycles the video chip takes from the processor (43 on a bad line, and 3 and 2 a sprite
// on a line that fetches sprites); while a line is spoken, the driver's interrupt every 101 cycles
// (@nmi); and the start of each frame. A bare yield, one turn of a polling loop, runs the clock to
// the next line, and { wait: line } to that line.
globalThis.MissionPlay = (function () {
  'use strict';
  const LINE = 63, LINES = 312, FRAME = LINE * LINES, NMI = 101;
  const GENERATOR = Object.getPrototypeOf(function* () {}).constructor;
  // Measured by test_play.js --cost: each routine's own cycles, @yield, the interrupts' (@irq) and
  // the speech driver's (@nmi).
  const COST = {"copy_pages":20963,"move_high_tables":85,"detect_pal":26,"wait_frame_top":17,"nmi_normal":18,"irq_normal":14,"agent_reset_sprites":76,"random":35,"random_row":21,"claim_grid_square":104,"add_to_ptr":18,"map_cell_ptr":91,"place_room":514,"may_join":19,"cut_corridor":249,"join_rooms":134,"make_map":11191,"reset_counters_text":39,"addr_up1":28,"scroll_shaft_up":14413,"map_cell":65,"map_cell_above":7,"shaft_new_row_top":834,"shaft_step":34,"map_room_index_a":48,"corridor_colour_above":64,"draw_pocket_computer":10818,"draw_shaft_view":3185,"draw_corridor_marker":134,"lift_car_sprites":97,"randomise_robots":9323,"reset_room_platforms":19210,"choose_password":268,"frame_image":1446,"make_puzzle_images":29147,"mask_pair_free":81,"make_pieces":8289,"random_empty_slot":56,"hide_items":5457,"new_game_setup":42,"addr_down2":27,"addr_up6":29,"addr_up4":30,"addr_down1":26,"draw_rock":13744,"say_line":401,"wait_ticks":11,"wait_tick":2,"clear_message":2086,"game_clock":43,"irq_tick_extras":67,"lift_sprite_pointer":12,"draw_map_frame":5124,"show_map":17573,"wait_tick_or_end":17,"reveal_map_cell":62,"show_map_marker":114,"lift_down":33,"wait_below_sprite3":14,"footstep_sound":47,"agent_top":23,"agent_bottom":18,"agent_left":45,"agent_right":45,"agent_read_stick":43,"agent_move":92,"agent_animate":31,"agent_bounds":183,"agent_exit_check":26,"shaft_hide_sprite0":17,"agent_hit_check":50,"agent_sprites_out":113,"agent_frame":1264,"agent_update":69,"map_room_index":7,"clear_two_rows":689,"room_wipe_out":1910,"robots_run":60,"ball_run":16,"place_agent":101,"cell_address":86,"setup_robots":489,"setup_ball":29,"draw_platform_top":90,"draw_room":16991,"copy_buffer_rows":1093,"room_wipe_in":1888,"robot_colours":66,"sound_robot_hum":47,"sound_zap":53,"robot_zap":104,"robot_step":28,"robot_set_mode":68,"command_count":21,"robot_move":127,"robot_turn":28,"sound_robot_turn":48,"robot_face_agent":98,"solid_at":101,"probe_right":53,"lift_platforms":115,"ground_at":38,"check_ground_now":69,"check_ground":11,"random_irq":35,"agent_shift_down":64,"agent_step_right":74,"agent_fall":163,"robot_test":206,"copy_agent_shapes":3724,"reset_platforms":1539,"delay":16723,"add_minutes":30,"agent_death":71126,"agent_shift_up":67,"probe_left":53,"reveal_room_cell":15,"map_cell_below":10,"draw_corridor_bottom":14,"enter_shaft":17850,"robot_stop":63,"agent_centre":60,"platform_at":18,"ball_walls":168,"ball_home":127,"save_search_area":1084,"show_search_box":878,"restore_search_area":989,"search_object":3146,"search_check":52,"draw_platform_cap":158,"addr_up5":33,"addr_down6":30,"agent_lower4":82,"addr_up_page":37,"platform_down":25,"platform_up":122,"draw_terminal_line":474,"draw_pointer":52,"check_password":13,"terminal_select":39,"terminal_menu":1791,"security_terminal":77845,"draw_code_room":4676,"code_room_flicker":26,"agent_killed":21,"sound_crackle":82,"death_flash":64,"random_bit_mask":37,"agent_step_left":74,"lift_sound":99,"lift_up":39,"mark_searched":430,"search_result":5334,"agent_shift_right":142,"invert_picture":2597,"copy_display_chars":9976,"sound_tone":45,"paint_slot":273,"paint_slots":159,"show_status_line":1433,"show_hand":3202,"show_slot_frame":41,"show_memory_frame":742,"draw_bcd":41,"draw_clock":47,"move_hand":66,"sound_click":4,"show_message":999,"flip_piece_v":211,"slot_address":128,"check_solution":2998,"undo_piece":12,"clear_slot":1344,"flip_piece_h":273,"agent_raise4":82,"agent_shift_left":147,"clear_platform_column":105,"code_room_sound":54,"draw_square":292,"play_tone":1791,"flash_squares":6100,"code_room_puzzle":9736,"memory_back":3289,"draw_piece":3617,"show_hand_at_slot":79,"save_undo":2498,"phone":7307,"phone_sound_setup":83,"dial_tone":59,"phone_click":32,"phone_line":1021,"show_phone_answer":603,"phone_answer_enough":1078,"phone_call":387,"phone_menu_click":13,"phone_hang_up":3141,"recolour_piece":8,"redraw_piece":260,"flip_h_step":262,"phone_answer_orient":97,"draw_frame_rows":137,"scroll_shaft_down":6662,"colour_row16":245,"colour_corridors":473,"shaft_new_row_bottom":868,"corridor_colour_below":67,"piece_pointers":180,"build_piece":5993,"memory_forward":9854,"flip_v_step":341,"set_slot_colour":5,"remove_piece":871,"test_overlap":2415,"end_twinkle":8685,"end_mouth":241,"fill_screen":6407,"fill_colour_ram":6409,"draw_box_top":607,"draw_box_side":83,"draw_box_bottom":752,"draw_tally_line":332,"count_hundreds":186,"print_tally_counts":55,"add_score_hundreds":17,"count_five_hundreds":109,"print_digit":24,"add_score":14,"add_e5":17,"add_e4":14,"print_bcd6":160,"compute_score":1280,"compare_score":25,"read_key":189,"hall_of_fame":9930,"@yield":5,"@irq":{"speech":39,"panel":74,"shaft":109,"room":177},"@nmi":62};
  // Which of the interrupt's ways a call takes, as its cost is measured.
  const band = (M, line) => (line < 0xF0 ? 'panel' : M[0x1A] ? 'room' : 'shaft');

  function create(o) {
    const M = o.M, cost = o.cost || COST, IRQ = cost['@irq'] || {};
    const vic = new Uint8Array(64), colour = new Uint8Array(1024), sid = new Uint8Array(32);
    vic[0x11] = 0x1B; vic[0x16] = 0xC8; vic[0x24] = 0x0A;            // as the loader leaves them
    const S = { clock: 0, frames: 0, passes: 0, shown: null, sound: [], joy: 0x1F, keys: new Set(), vic, colour, sid, M, onSpeech: null };
    let latch = 0, inIrq = 0, owed = 0, irqOwed = 0, bad = false, tall = [0, 0, 0, 0, 0, 0, 0, 0];
    let pra = 0x7F, ddra = 0xFF, pra2 = 0x3F, ddra2 = 0x3F;
    let nmiAt = Infinity, nmiLeft = 0;                               // the line being spoken
    const vm = globalThis.C64 ? globalThis.C64.videoMemory(M, colour, { keep: o.keep }) : null;
    const begin = (n) => {
      const m = vm ? vm.begin() : {};
      return { frame: n, lines: LINES, cycles: LINE, vic: Array.from(vic.subarray(0, 47)), cia2: [pra2, ddra2], writes: [], mem: m.mem, colourMem: m.colour, keep: o.keep };
    };
    let cur = begin(0), curSound = [];
    const moved = () => { if (vm) vm.at(S.clock, cur.writes, 0); };
    const line = () => Math.floor(S.clock / LINE) % LINES;
    const hits = globalThis.C64Collide.create(vic, (a) => M[(3 - ((pra2 | ~ddra2) & 3)) << 14 | a], (i) => colour[i]);
    hits.at(0);
    function record(a, v) {
      // the interrupt's writes come 45 cycles after its line begins, six apart, by its instructions
      const at = inIrq ? 45 + 6 * (inIrq++ - 1) : S.clock % LINE + 1;
      cur.writes.push([line() + (at > LINE ? 1 : 0), at > LINE ? at - LINE : at, a, v]);
    }
    const io = {
      vicRead(r) {
        r &= 0x3F;
        if (r === 0x11) return (vic[0x11] & 0x7F) | (line() & 0x100) >> 1;
        if (r === 0x12) return line() & 255;
        if (r === 0x19) return latch | 0x70 | (latch & vic[0x1A] & 15 ? 0x80 : 0);
        if (r === 0x1E || r === 0x1F) return hits.read(r, S.clock);
        return vic[r];
      },
      vicWrite(r, v) {
        r &= 0x3F;
        if (r === 0x19) { latch &= ~v & 15; return; }
        hits.to(S.clock);
        vic[r] = v;
        if (r !== 0x12 && r !== 0x1A) record(0xD000 | r, v);
      },
      sidWrite(r, v) { r &= 0x1F; sid[r] = v; if (r < 25) curSound.push(r, v); },
      ciaRead(r) {
        if (r === 0) return (ddra ? (pra | ~ddra) & 0xFF : 0xFF) & (0xE0 | S.joy);
        if (r !== 1) return 0;
        let v = 0xFF;
        for (const k of S.keys) if (!((pra & ddra) & 1 << (k >> 3))) v &= ~(1 << (k & 7));
        return v;
      },
      ciaWrite(r, v) { if (r === 0) pra = v; else if (r === 2) ddra = v; },
      cia2Read(r) { return r === 0 ? (pra2 | ~ddra2) & 0xFF : r === 2 ? ddra2 : 0; },
      cia2Write(r, v) { if (r === 0) pra2 = v; else if (r === 2) ddra2 = v; else return; record(0xDD00 | r, v); },
      read(a) {
        if (a < 0xD400) return io.vicRead(a);
        if (a < 0xD800) return 0;
        if (a < 0xDC00) return colour[a - 0xD800] | 0xF0;
        return a < 0xDD00 ? io.ciaRead(a & 15) : io.cia2Read(a & 15);
      },
      write(a, v) {
        if (a < 0xD400) io.vicWrite(a, v);
        else if (a < 0xD800) io.sidWrite(a, v);
        else if (a < 0xDC00) colour[a - 0xD800] = v & 15;
        // The search box's colours can run on past colour RAM into the chips' page, when the agent
        // dies on the tick a search begins ($983F): the C64's processor can hang there (facts.md).
      },
    };
    const P = o.Port.create(M, io);
    S.P = P;
    P.speak = (n) => {
      const levels = o.say(M.slice(), n);
      nmiLeft = levels.length; nmiAt = S.clock + NMI;
      if (S.onSpeech) S.onSpeech(levels);
    };
    P.speaking = () => nmiLeft > 0;
    // each routine's cost, charged as the port calls it: in the interrupt, to the interrupt's
    for (const name of Object.keys(P)) {
      const f = P[name], c = cost[name] || 0;
      if (typeof f !== 'function' || !c || name === 'irq' || name === 'irq_trampoline') continue;
      P[name] = f instanceof GENERATOR ? function* (...a) { owed += c; return yield* f.apply(this, a); }
        : function (...a) { if (inIrq) irqOwed += c; else owed += c; return f.apply(this, a); };
    }

    function irq() {
      const speech = (M[0xFFFE] | M[0xFFFF] << 8) === 0x8396, k = speech ? 'speech' : band(M, line() & 255);
      inIrq = 1; irqOwed = 0;
      try { if (speech) P.irq_trampoline(); else P.irq(); } finally { inIrq = 0; }
      return (IRQ[k] || 0) + irqOwed;
    }
    // The start of a line: the frame's, the raster compare, the cycles the video chip takes.
    function newLine() {
      const n = line();
      hits.to(S.clock);
      moved();
      if (n === 0) {
        S.shown = cur; S.frames++;
        cur = begin(S.frames);
        S.sound.push(curSound); curSound = [];
        if (S.sound.length > 100) S.sound.splice(0, S.sound.length - 100);
      }
      if (n === (vic[0x12] | (vic[0x11] & 0x80) << 1)) latch |= 1;
      if (n === 48) bad = (vic[0x11] & 0x10) !== 0;
      let sprites = 0;
      for (let i = 0; i < 8; i++) {
        if (!tall[i] && vic[0x15] & 1 << i && vic[1 + 2 * i] === (n & 255)) tall[i] = vic[0x17] & 1 << i ? 42 : 21;
        if (tall[i]) { tall[i]--; sprites++; }
      }
      return (sprites ? 3 + 2 * sprites : 0) + (bad && n >= 48 && n <= 247 && (n & 7) === (vic[0x11] & 7) ? 43 : 0);
    }
    let nextLine = 0;
    // Run the processor through `work` cycles, and on to cycle `until` if that is later (a wait).
    function spend(work, until) {
      for (;;) {
        if (latch & vic[0x1A] & 15 && !P.i) work += irq();
        const next = Math.min(nextLine, nmiAt), end = Math.max(S.clock + work, until);
        if (next > end) { S.clock = end; return; }
        work = Math.max(0, work - (next - S.clock));
        S.clock = next;
        if (next === nmiAt) {
          if (work > 0) work += cost['@nmi'] || 0;
          nmiAt = --nmiLeft > 0 ? nmiAt + NMI : Infinity;
          if (!nmiLeft) io.sidWrite(0x18, 7);                        // the driver leaves the volume at 7
        }
        if (next === nextLine) { nextLine += LINE; const taken = newLine(); if (work > 0) work += taken; }
      }
    }

    let gen = P.program();
    function step() {
      const r = gen.next();
      if (r.done) throw new Error('the program ended');
      const y = r.value;
      if (y && y.pay) owed += y.pay;
      if (y && (y.cp !== undefined || y.wait !== undefined)) owed += cost['@yield'] || 0;
      const work = owed;
      owed = 0;
      spend(work, -1);
      if (!y) spend(0, (Math.floor(S.clock / LINE) + 1) * LINE);
      else if (y.wait !== undefined && line() !== y.wait) {
        let t = Math.floor(S.clock / FRAME) * FRAME + y.wait * LINE;
        if (t <= S.clock) t += FRAME;
        spend(0, t);
      }
      if (y && y.cp === 0x7F6D) { S.passes++; if (S.onPass) S.onPass(S.clock); }
    }
    S.run = function (t) {
      for (let n = 0; S.clock < t; n++) {
        if (n > 400000) throw new Error('the port ran 400,000 yields without the clock reaching its target');
        step();
      }
    };
    S.restore = function () {
      if (nmiLeft > 0) return;                                       // the driver has the interrupt while it speaks
      gen = P.games(); owed = 0;
    };
    // the same program from another place, for the tests: a generator of P's
    S.start = (g) => { gen = g; owed = 0; };
    S.chips = (c) => { if (c.latch !== undefined) latch = c.latch; if (c.pra !== undefined) { pra = c.pra; ddra = c.ddra; pra2 = c.pra2; ddra2 = c.ddra2; } if (c.clock !== undefined) { S.clock = c.clock; nextLine = (Math.floor(c.clock / LINE) + 1) * LINE; hits.at(S.clock); } };
    return S;
  }
  return { create, COST, band, LINE, LINES, FRAME };
})();
