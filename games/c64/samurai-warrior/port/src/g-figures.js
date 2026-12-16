// The figures and their scripts. Each of the four figures (Usagi is figure 0) runs a script of its
// own, a step each time its wait runs out (figure_step): pose bytes, which set its frame, move it on
// by its speed and its height and set the next wait, and commands $50-$7D, which the game runs
// through its table of handlers (command_low/command_high, command_call). Events (a stroke, a call
// from another figure, the ground, a limit reached) send a figure's script to its action table's
// handler; a watch calls a test before each step and jumps when it answers carry. The tests and
// the routines the scripts name by address (native_call, table_jump) are found by their address.
(function (root) {
'use strict';
const G = root.SWGroups = root.SWGroups || {};
// The camera, which the raster interrupt's scroll_step moves on in the middle of a figure's step,
// and the sprite pairs' speeds ($28-$2B), which it counts down there: fig_place reads one back
// after writing it, for figure 3's pair. And the ground's heights and events by column
// ($5913-$5963), which the interrupt's scroll_flip moves a column left (ground_shift): fig_place
// reads them after the camera, and an interrupt between the two reads gives the game the column
// beside the one under the figure.
root.SWIrqBytes = (root.SWIrqBytes || []).concat([0xA4, 0xA5, 0x28, 0x29, 0x2A, 0x2B],
  Array.from({ length: 0x5964 - 0x5913 }, (_, i) => 0x5913 + i));
G.figures = function (P) {
  const M = P.M, B = P.B, io = P.io, N = root.SWNames;
  // The figures' variables, by figure (+ X): in zero page ...
  const FX = 0x56, FXH = 0x5A, FH = 0x5E, FL = 0x62, FS = 0x66, FA = 0x6A, FM = 0x6E;
  // ... and at $26C0 on: the pose, speed, wait, script, action table, damage taken, repeat count,
  // watch (its test and where it jumps), the return of a gosub, what an event saved, the controls
  // remembered, health, reach, width, the turn's offset, the frame table, colour and the limit
  const POSE = 0x26C0, SPEED = 0x26C4, WAIT = 0x26C8, SCR = 0x26CC, SCRH = 0x26D0, ACT = 0x26D4, ACTH = 0x26D8;
  const DAMAGE = 0x26DC, REPEAT = 0x26E0, WTEST = 0x26E4, WTESTH = 0x26E8, WTO = 0x26EC, WTOH = 0x26F0;
  const RET = 0x26F4, RETH = 0x26F8, SAVED = 0x26FC, SAVEDH = 0x2700, SAVED_MASK = 0x2704, SAVED_RET = 0x2708;
  const SAVED_RETH = 0x270C, KEPT = 0x2710, HEALTH = 0x2714, REACH = 0x2718, WIDTH = 0x271C, OFFSET = 0x2720;
  const FRAMES = 0x2724, FRAMESH = 0x2728, COLOUR = 0x272C, LIMIT = 0x2730, LIMITH = 0x2734;
  const { fig_piece_set, figure_pair, figure_buffer, step_waits, command_low, command_high, pair_colour,
    ground_height, ground_event, portrait_faces, robe_colours, demo_input } = N;
  // the script's pointer ($3F/$40) and a byte of it, as (zp),Y reads it
  const arg = y => M[P.ind(0x3F, y & 255)];
  const setPtr = a => { M[0x3F] = a & 255; M[0x40] = (a >> 8) & 255; };
  // a command's end: the script moved on n bytes, X as the command leaves it
  const skip = (n, x) => Object.assign(P.script_skip({ a: n }), x === undefined ? {} : { x });
  // a routine's result, given to its caller as the registers it leaves (a generator's by yield*)
  function* call(name, r) {
    const out = P[name](r);
    return out && typeof out.next === 'function' ? (yield* out) || {} : out || {};
  }

  // The handlers command_call and native_call jump to, by address: the commands, the tests a watch
  // or a command names and the routines the scripts call. Command $51 enters cmd_branch_y at $4CD4,
  // where the listing has no label (cmd_branch here).
  const ROUTINES = `cmd_goto cmd_call_table cmd_call_test cmd_gosub cmd_return cmd_event_done cmd_watch
    cmd_repeat cmd_controls_jump cmd_face cmd_reach cmd_strike cmd_listen cmd_say cmd_portrait cmd_priority
    cmd_nothing cmd_if_distance cmd_call_near cmd_call_close cmd_if_random cmd_frames cmd_controls_table
    cmd_hurt cmd_call cmd_height_21 cmd_karma_up cmd_karma_down cmd_flags_set cmd_state_set cmd_if_state
    cmd_state_clear cmd_spawn cmd_scroll_hold cmd_if_stage cmd_other_exit cmd_take_path cmd_colour
    cmd_usagi_event cmd_pay cmd_bars cmd_if_controls cmd_ryo_up cmd_sound controls_changed fire_released
    distance_band usagi_threat_test camera_side call_out_of_reach stage_get behind_usagi_test
    sword_reach_test health_regain in_front_test others_gone_test fig_settle boss_test scroll_moving_test
    pay_test`.trim().split(/\s+/);
  const BY_ADDRESS = new Map(ROUTINES.map(n => [N[n], n]));
  BY_ADDRESS.set(0x4CD4, 'cmd_branch');
  const handler = a => {
    const name = BY_ADDRESS.get(a);
    if (!name || typeof P[name] !== 'function') throw new Error('figures: no routine for ' + a.toString(16).toUpperCase() + ', the address a script names');
    return name;
  };

  // figure_step ($4916): one step of figure X's script, when the figure is active ($62 bit 6) and
  // its wait has run out. Usagi's controls are read first (usagi_input). An event waiting (bits
  // 2-3 of $62, cleared here) that the figure listens for ($6E) sends the script to the handler
  // its action ($6A) picks from the action table, the script it leaves saved for cmd_event_done;
  // an action of 8 or more reaches only Usagi. Without one, a watch ($62 bit 4) calls its test
  // and jumps when it answers carry. Then the script runs: commands until a pose or $66 (the
  // figure removed). A pose (bit 7: a speed byte follows, negated facing left) moves the figure,
  // sets its wait and height from the next byte, may start the scroll, tests its limit and places
  // it. A command that ends an event's handler (cmd_event_done, $45) goes back to the watch.
  P.figure_step = function* (r) {
    let x = r.x;
    if (!(M[FL + x] & 0x40)) return { a: 0 };
    M[WAIT + x] = (M[WAIT + x] - 1) & 255;
    if (M[WAIT + x]) return {};
    M[0x43] = x;
    if (M[FL + x] & 0x80) P.usagi_input({ a: 0x80, x });
    let at = 'watch';
    const ev = M[FL + x] & 0x0C;
    if (ev) {
      M[0x02] = ev;
      M[FL + x] ^= ev;
      if ((ev & M[FM + x]) && (M[FA + x] < 8 || (M[FL + x] & 0x80))) {
        M[0x41] = M[ACT + x]; M[0x42] = M[ACTH + x];
        const y = (M[FA + x] << 1) & 255;
        M[0x02] = M[P.ind(0x41, y)]; M[0x03] = M[P.ind(0x41, (y + 1) & 255)];
        if (M[0x02] | M[0x03]) {
          M[SAVED + x] = M[SCR + x]; M[SAVEDH + x] = M[SCRH + x];
          M[SAVED_MASK + x] = (M[FL + x] & 0x10) | M[FM + x];
          M[SAVED_RET + x] = M[RET + x]; M[SAVED_RETH + x] = M[RETH + x];
          M[FL + x] &= 0xEF;
          M[FM + x] = 0;
          M[SCR + x] = M[0x02]; M[SCRH + x] = M[0x03];
          at = 'load';
        }
      }
    }
    for (;;) {
      if (at === 'watch') {
        at = 'load';
        if (M[FL + x] & 0x10) {
          M[0x0F] = M[WTEST + x]; M[0x10] = M[WTESTH + x];
          const t = yield* P.command_call({ a: M[0x10], x });
          if (t.x !== undefined) x = t.x;
          if (t.c) {
            M[0x3F] = M[WTO + x]; M[0x40] = M[WTOH + x];
            M[FL + x] &= 0xEF;
            at = 'read';
          }
        }
      }
      if (at === 'load') { M[0x3F] = M[SCR + x]; M[0x40] = M[SCRH + x]; }
      for (;;) {
        let a = arg(0);
        if (a & 0x80) {
          a &= 0x7F;
          setPtr(P.ind(0x3F, 1));
          M[SPEED + x] = arg(0);
          if (M[FL + x] & 1) M[SPEED + x] = -M[SPEED + x] & 255;
        }
        if (a < 0x50) {
          // a pose
          P.count('figure_pose');
          M[POSE + x] = a;
          P.figure_move({ a: M[SPEED + x], x });
          setPtr(P.ind(0x3F, 1));
          const b = M[0x02] = arg(0);
          M[WAIT + x] = M[step_waits + (b >> 6)];
          M[0x03] = b & 0x1F;
          let h = M[FH + x];
          if (!(b & 0x20)) h = (h + M[0x03]) & 255;
          else { h -= M[0x03]; if (h < 0) h = 0; }
          M[FH + x] = h;
          setPtr(P.ind(0x3F, 1));
          M[SCR + x] = M[0x3F]; M[SCRH + x] = M[0x40];
          P.scroll_start_test({ a: M[0x40], x, y: 0 });
          P.limit_test({ x });
          const o = P.fig_place({ x });
          M[0x39] = 0;
          return { a: 0, x: o.x !== undefined ? o.x : x };
        }
        if (a === 0x66) {
          // the figure removed
          P.wide_test({ x });
          const o = P.fig_hide({ x });
          M[0x39] = 0;
          return { a: 0, x: o.x !== undefined ? o.x : x };
        }
        P.count('figure_command');
        const y = a - 0x50;
        M[0x0F] = M[command_low + y]; M[0x10] = M[command_high + y];
        M[0x45] = 0;
        setPtr(P.ind(0x3F, 1));
        const o = yield* P.command_call({ a: 0, x });
        if (o.x !== undefined) x = o.x;
        if (M[0x45]) {
          M[SCR + x] = M[0x3F]; M[SCRH + x] = M[0x40];
          at = 'watch';
          break;
        }
      }
    }
  };
  // command_call ($4A99): the handler at the address in $0F/$10, entered with Y = 0: a command,
  // or the test a watch names.
  P.command_call = function* (r) {
    const name = handler(M[0x0F] | M[0x10] << 8);
    const out = yield* call(name, Object.assign({}, r, { y: 0 }));
    return Object.assign({}, r, { y: 0 }, out);
  };

  // fig_place ($4A9E): figure X on screen, or hidden (fig_hide) when it is more than 120 pixels
  // left of the camera or 440 or more to its right. Its sprite pair gets its screen X
  // (screen_column), its Y (line $B7 less its height and the ground's height under it, no
  // higher than line $7F), speed and colour. Usagi low over a column with an event (ground_event)
  // gets the event. A frame wider than two sprites puts figure 3's pair 48 pixels on (or back,
  // facing left) as its third column. Then the pose's frame is built from the figure's frame table.
  P.fig_place = function (r) {
    let x = r.x;
    M[0x3A] = M[fig_piece_set + x];
    P.wide_test({ x });
    const lo = M[FX + x] - B(0xA4);
    M[0x02] = lo & 255;
    const hi = (M[FXH + x] - B(0xA5) - (lo < 0 ? 1 : 0)) & 255;
    let show;
    if (hi & 0x80) show = hi === 0xFF && M[0x02] >= 0x88;
    else show = hi === 0 || (hi < 2 && M[0x02] < 0xB8);
    if (!show) {
      P.fig_hide({ x });
      return { x: M[0x43] };
    }
    const col = M[0x06] = P.screen_column({ x }).a;
    let a = (0xB7 - M[FH + x]) & 255;
    a = (a - B(ground_height + col)) & 255;
    if (a < 0x7F) a = 0x7F;
    M[0x48] = a;
    x = M[0x43];
    if ((M[FL + x] & 0x80) && M[FH + x] < 0x16) {
      const e = B(ground_event + M[0x06]);
      if (e) {
        x = M[0x43];
        M[FA + x] = e;
        M[FL + x] |= 8;
      }
    }
    x = M[0x43];
    const y = M[figure_pair + x];
    M[0x1C + y] = M[0x46]; M[0x20 + y] = M[0x47]; M[0x24 + y] = M[0x48];
    a = M[SPEED + x];
    if (a & 0x80) a = 0;
    M[0x28 + y] = a;
    M[pair_colour + y] = M[COLOUR + x];
    if (M[0x39] && !(M[0x65] & 0x40)) {
      M[0x25] = M[0x48];
      M[0x29] = B(0x28 + y);
      M[pair_colour + 1] = M[pair_colour + y];
      M[0x2D] = B(0x2C + y);
      x = M[0x43];
      if (!(M[FL + x] & 1)) {
        const v = M[0x46] + 0x30;
        M[0x1D] = v & 255;
        M[0x21] = (M[0x47] + (v >> 8)) & 255;
      } else {
        const v = M[0x46] - 0x30;
        M[0x1D] = v & 255;
        M[0x21] = (M[0x47] - (v < 0 ? 1 : 0)) & 255;
        if (M[0x21] & 0x80) {
          if (M[0x1D] >= 0xE7) { M[0x21] = 0; M[0x1D] = 2; }
          else { M[0x1D] = 0x96; M[0x21] = 1; }
        }
      }
    }
    M[0x41] = M[FRAMES + x]; M[0x42] = M[FRAMESH + x];
    M[0x02] = M[FL + x] & 1;
    const frame = M[P.ind(0x41, M[POSE + x])];
    P.fig_frame_build({ a: frame, x: M[figure_buffer + x], y: M[0x02] });
    return { x: M[0x43] };
  };
  // fig_hide ($4BAF): figure X removed: its sprites get the empty frame $CE, its pair's priority
  // and its flags are cleared.
  P.fig_hide = function (r) {
    M[0x3A] = 0;
    P.fig_frame_build({ a: 0xCE, x: M[figure_buffer + r.x], y: 0 });
    const x = M[0x43], y = M[figure_pair + x];
    M[0x2C + y] = 0;
    M[FL + x] = 0;
    return { a: 0, x, y };
  };
  // limit_test ($4BC9): figure X with no event waiting that has reached its limit X ($2730/$2734)
  // gets event 8 (bit 3) with action 2.
  P.limit_test = function (r) {
    const x = r.x;
    if (M[FL + x] & 0x0C) return {};
    if (M[FXH + x] < M[LIMITH + x]) return {};
    if (M[FXH + x] === M[LIMITH + x] && M[FX + x] < M[LIMIT + x]) return {};
    M[FL + x] |= 8;
    M[FA + x] = 2;
    return { a: 2 };
  };
  // screen_column ($4BEA): figure X's screen X in $46/$47 (its X less the camera's, 406 when it is
  // that or more, or left of the camera), and in A the screen column under it: X / 8 less 1, less
  // 1 more facing right, held between 0 and 40.
  P.screen_column = function (r) {
    const x = r.x;
    const lo = M[FX + x] - B(0xA4);
    M[0x46] = lo & 255;
    let a = (M[FXH + x] - B(0xA5) - (lo < 0 ? 1 : 0)) & 255;
    if (a >= 2 || (a === 1 && M[0x46] >= 0x96)) { M[0x46] = 0x96; a = 1; }
    M[0x47] = a;
    let c = ((((M[0x47] & 1) << 8) | (M[0x46] & 0xF8)) >> 3) & 255;
    c = (c - 1) & 255;
    if (!(M[FL + x] & 1)) c = (c - 1) & 255;
    M[0x02] = c;
    if (c & 0x80) c = 0;
    if (c >= 0x29) c = 0x28;
    return { a: c };
  };
  // figure_move ($4C2E): figure X moved by the signed speed in A. Usagi is kept on screen: no
  // further left than the camera, no further right than 321 pixels past it.
  P.figure_move = function (r) {
    const x = r.x, a = r.a & 255;
    if (a & 0x80) {
      M[0x02] = -a & 255;
      const v = M[FX + x] - M[0x02];
      M[FX + x] = v & 255;
      if (v < 0) M[FXH + x] = (M[FXH + x] - 1) & 255;
    } else {
      const v = M[FX + x] + a;
      M[FX + x] = v & 255;
      M[FXH + x] = (M[FXH + x] + (v >> 8)) & 255;
    }
    if (!(M[FL + x] & 0x80)) return {};
    const lo = M[FX + x] - B(0xA4);
    M[0x46] = lo & 255;
    const hi = (M[FXH + x] - B(0xA5) - (lo < 0 ? 1 : 0)) & 255;
    if (hi & 0x80) {
      M[FX + x] = B(0xA4);
      M[FXH + x] = B(0xA5);
      return {};
    }
    if (hi === 0) return {};
    if (hi < 2 && M[0x46] < 0x41) return {};
    const v = 0x41 + B(0xA4);
    M[FX + x] = v & 255;
    M[FXH + x] = (1 + B(0xA5) + (v >> 8)) & 255;
    return {};
  };
  // wide_test ($4C89): $39 set when figure X is wider than two sprites ($62 bit 1); Usagi gets it
  // too when no other figure is wide and figure 3 is off, so his frames can borrow figure 3's pair.
  P.wide_test = function (r) {
    const x = r.x;
    M[0x39] = M[FL + x] & 2;
    if (M[0x39]) return { a: 2 };
    if (!(M[FL + x] & 0x80)) return { a: 0 };
    if ((M[0x63] | M[0x64] | M[0x65]) & 2) return { a: 2 };
    if (M[0x65] & 0x40) return { a: 0x40 };
    M[0x39] = 2;
    return { a: 2 };
  };

  // cmd_goto ($4CBC): command $50, and the end of every command that jumps: the script goes on at
  // the address at ($3F)+Y.
  P.cmd_goto = function (r) {
    const y = r.y & 255;
    const lo = arg(y), hi = arg(y + 1);
    M[0x40] = hi; M[0x3F] = lo;
    return { a: lo, y: (y + 1) & 255 };
  };
  // cmd_branch_y ($4CC8): the script moved on Y bytes, then by the signed byte there.
  P.cmd_branch_y = function (r) {
    setPtr(P.ind(0x3F, r.y & 255));
    return P.cmd_branch({ y: 0 });
  };
  // cmd_branch ($4CD4, no label in the listing): command $51, a relative jump by the signed byte at
  // the script.
  P.cmd_branch = function () {
    const d = arg(0);
    M[0x02] = d & 0x80 ? 0xFF : 0;
    const v = M[0x3F] + d;
    M[0x3F] = v & 255;
    const h = M[0x02] + M[0x40] + (v >> 8);
    M[0x40] = h & 255;
    return { a: h & 255, y: 0, c: h >> 8 };
  };
  // cmd_call_table ($4CEA): command $52, the routine its first two bytes name called, and the
  // script set to the entry its result A picks from the table the next two name.
  P.cmd_call_table = function (r) {
    const o = P.native_call({ a: r.a, x: r.x, y: 0 });
    const x = o.x !== undefined ? o.x : r.x;
    return Object.assign(P.table_jump({ a: o.a, x, y: 2 }), { x });
  };
  // cmd_call_test ($4CF3): command $53, the routine its first two bytes name called; carry jumps
  // to the address in the next two, else the script goes on past the four.
  P.cmd_call_test = function (r) {
    const o = P.native_call({ a: r.a, x: r.x, y: 0 });
    const x = o.x !== undefined ? o.x : r.x;
    if (o.c) return Object.assign(P.cmd_goto({ y: 2 }), { x });
    return skip(4, x);
  };
  // cmd_gosub ($4CFF): command $54, the script after its address remembered ($26F4/$26F8) and the
  // address jumped to.
  P.cmd_gosub = function (r) {
    const x = r.x, v = M[0x3F] + 2;
    M[RET + x] = v & 255;
    M[RETH + x] = (M[0x40] + (v >> 8)) & 255;
    return P.cmd_goto({ y: r.y });
  };
  // cmd_return ($4D11): command $55, back to the script after the last gosub.
  P.cmd_return = function (r) {
    const x = r.x;
    M[0x3F] = M[RET + x]; M[0x40] = M[RETH + x];
    return { a: M[0x40] };
  };
  // cmd_event_done ($4D1C): command $56, the end of an event's handler ($45 = 1): the script the
  // event interrupted, its listening mask, watch and gosub return restored.
  P.cmd_event_done = function (r) {
    const x = r.x;
    M[0x45] = 1;
    M[FM + x] = M[SAVED_MASK + x] & 0x0C;
    M[FL + x] |= M[SAVED_MASK + x] & 0x10;
    M[RET + x] = M[SAVED_RET + x]; M[RETH + x] = M[SAVED_RETH + x];
    M[0x3F] = M[SAVED + x]; M[0x40] = M[SAVEDH + x];
    return { a: M[0x40] };
  };
  // cmd_watch ($4D47): command $57, a watch set: the test its first two bytes name called before
  // each step, the script jumping to the next two's address when it answers carry. The controls
  // are remembered ($2710) for a test that looks for a change.
  P.cmd_watch = function (r) {
    const x = r.x;
    M[FL + x] |= 0x10;
    M[WTEST + x] = arg(0); M[WTESTH + x] = arg(1);
    M[WTO + x] = arg(2); M[WTOH + x] = arg(3);
    M[KEPT + x] = M[0x44];
    return Object.assign(skip(4), { y: 3 });
  };
  // cmd_repeat ($4D6E): command $58, a loop: the count loaded from its first byte the first time;
  // counted down each time, the script jumps back by the signed byte after until it reaches zero.
  P.cmd_repeat = function (r) {
    const x = r.x;
    if (!M[REPEAT + x]) M[REPEAT + x] = arg(0);
    M[REPEAT + x] = (M[REPEAT + x] - 1) & 255;
    if (M[REPEAT + x]) return P.cmd_branch_y({ y: 1 });
    return skip(2);
  };
  // cmd_controls_jump ($4D86): command $59, the script the controls ($44) pick from Usagi's control
  // table ($4D/$4E); the controls remembered ($2710).
  P.cmd_controls_jump = function (r) {
    const x = r.x;
    M[KEPT + x] = M[0x44];
    const y = (M[0x44] << 1) & 255;
    M[0x3F] = M[P.ind(0x4D, y)];
    M[0x40] = M[P.ind(0x4D, (y + 1) & 255)];
    return { a: M[0x40], y: (y + 1) & 255 };
  };
  // cmd_face ($4D97): command $5A, the figure turned: $FF towards Usagi, $FE away from him, $FD to a
  // random side, $FC round, another byte below $80 sets the facing bit itself. A figure that turns
  // is moved by its offset ($2720, negated facing left) so it turns on the spot, and then waits for
  // raster line $B3.
  P.cmd_face = function* (r) {
    let x = r.x;
    M[0x02] = M[FL + x];
    const b = arg(0);
    let f;
    const right = () => M[FL + x] & 0xFE, left = () => M[FL + x] | 1;
    if (!(b & 0x80)) f = (M[FL + x] & 0xFE) | b;
    else if (b === 0xFF) {
      const lt = M[FXH + x] < M[FXH] || (M[FXH + x] === M[FXH] && M[FX + x] < M[FX]);
      f = lt ? right() : left();
    } else if (b === 0xFE) {
      const lt = M[FXH + x] < M[FXH] || (M[FXH + x] === M[FXH] && M[FX + x] < M[FX]);
      f = lt ? left() : right();
    } else if (b === 0xFD) {
      const a = P.random_next({ x, y: 0 }).a;
      x = M[0x43];
      f = a & 1 ? right() : left();
    } else if (b === 0xFC) f = M[FL + x] ^ 1;
    else return skip(1, x);
    M[FL + x] = f;
    if (f === M[0x02]) return skip(1, x);
    M[0x02] = M[OFFSET + x];
    if (M[FL + x] & 1) M[0x02] = -M[0x02] & 255;
    P.figure_move({ a: M[0x02], x });
    while (io.vicRead(0x12) < 0xB3) yield;
    return skip(1, x);
  };
  // cmd_reach ($4E24): command $5B, the reach of the figure's strokes ($2718).
  P.cmd_reach = function (r) {
    M[REACH + r.x] = arg(0);
    return skip(1);
  };
  // cmd_strike ($4E2E): command $5C, a sword stroke: damage, height and event bytes, then two
  // addresses. A figure other than Usagi strikes at Usagi; Usagi at figures 1 to 3 in turn
  // (strike_test, with the figure's reach). A hit gives the target the event (bit 3, its action)
  // and the damage ($26DC), and the script goes on at the first address, or at the second when the
  // damage is its health or more. A miss goes on after the command.
  P.cmd_strike = function (r) {
    const x = r.x;
    M[0x4C] = arg(0); M[0x50] = arg(1); M[0x4F] = arg(2);
    let y = -1;
    if (!(M[FL + x] & 0x80)) {
      if (P.strike_test({ a: M[REACH + x], x, y: 0 }).c) y = 0;
    } else {
      for (let t = 1; t < 4; t++) if (P.strike_test({ a: M[REACH + x], x, y: t }).c) { y = t; break; }
    }
    if (y < 0) return Object.assign(skip(7), { y: M[FL + x] & 0x80 ? 4 : 0 });
    M[FL + y] |= 8;
    M[FA + y] = M[0x4F];
    M[DAMAGE + y] = M[0x4C];
    return P.cmd_goto({ y: M[0x4C] >= M[HEALTH + y] ? 5 : 3 });
  };
  // cmd_listen ($4E87): command $5D, the events the figure listens for ($6E): bit 2 the calls of
  // other figures, bit 3 strokes.
  P.cmd_listen = function (r) {
    M[FM + r.x] = arg(0);
    return skip(1);
  };
  // cmd_say ($4E90): command $5E, message N shown, its first byte plus a random number ANDed with its
  // second (message_show).
  P.cmd_say = function* (r) {
    const a = ((P.random_next({ x: r.x, y: 0 }).a & arg(1)) + arg(0)) & 255;
    yield* P.message_show({ a, x: r.x, y: 0 });
    return skip(2, M[0x43]);
  };
  // cmd_portrait ($4EA5): command $5F, Usagi's face in the panel's portrait as frame N; $FF goes back
  // to the face before. The face now and the one before are kept at $4EC9/$4ECA.
  P.cmd_portrait = function () {
    let a = arg(0);
    if (a === 0xFF) a = M[portrait_faces + 1];
    M[portrait_faces + 1] = M[portrait_faces];
    M[portrait_faces] = a;
    M[0x3A] = 0;
    P.portrait_frame_build({ a, x: 8, y: 0 });
    return skip(1, M[0x43]);
  };
  // cmd_priority ($4ECB): command $60, the figure's sprites in front of the scenery (0) or behind.
  P.cmd_priority = function (r) {
    const y = M[figure_pair + r.x];
    M[0x2C + y] = arg(0);
    return Object.assign(skip(1), { y });
  };
  // cmd_nothing ($4ED8): command $61, its byte passed over.
  P.cmd_nothing = function () { return skip(1); };
  // cmd_if_distance ($4EDD): command $62, a jump when Usagi's distance from the figure is in the
  // band its byte names (distance_band).
  P.cmd_if_distance = function (r) {
    const band = P.distance_band({ x: r.x, y: 0 }).a;
    if (band === arg(0)) return P.cmd_goto({ y: 1 });
    return skip(3);
  };
  // cmd_call_near ($4EED): command $63, event N given to every other active figure that listens
  // for calls ($6E bit 2) and is within reach of the camera (call_out_of_reach).
  P.cmd_call_near = function () {
    const e = arg(0);
    for (let x = 0; x < 4; x++) {
      if (!(M[FL + x] & 0x40) || !(M[FM + x] & 4) || x === M[0x43]) continue;
      if (P.call_out_of_reach({ x }).c) continue;
      M[FA + x] = e;
      M[FL + x] |= 4;
    }
    return skip(1, M[0x43]);
  };
  // cmd_call_close ($4F1E): command $64, event N given to every other active figure that listens
  // for calls and has this one 1 to 129 pixels ahead of it (figure_gap).
  P.cmd_call_close = function () {
    M[0x4F] = arg(0);
    for (let x = 0; x < 4; x++) {
      M[0x53] = x;
      if (!(M[FL + x] & 0x40) || !(M[FM + x] & 4) || x === M[0x43]) continue;
      const g = P.figure_gap({ x, y: M[0x43] }).x;
      if (g === 0 || g >= 0x82) continue;
      M[FA + x] = M[0x4F];
      M[FL + x] |= 4;
    }
    return skip(1, M[0x43]);
  };
  // cmd_if_random ($4F5E): command $65, a jump when a random number ANDed with its byte is zero.
  P.cmd_if_random = function (r) {
    if (!(P.random_next({ x: r.x, y: 0 }).a & arg(0))) return P.cmd_goto({ y: 1 });
    return skip(3);
  };
  // cmd_frames ($4F6E): command $67, the figure's frame table ($2724/$2728).
  P.cmd_frames = function (r) {
    M[FRAMES + r.x] = arg(0); M[FRAMESH + r.x] = arg(1);
    return Object.assign(skip(2), { y: 1 });
  };
  // cmd_controls_table ($4F7E): command $68, Usagi's control table ($4D/$4E).
  P.cmd_controls_table = function () {
    M[0x4D] = arg(0); M[0x4E] = arg(1);
    return Object.assign(skip(2), { y: 1 });
  };
  // cmd_hurt ($4F8C): command $69, its byte taken from the figure's health ($7F: the damage the
  // stroke that hit it carried, $26DC), no lower than 0 (a result with bit 7 set counts as below),
  // and the health bars redrawn; a jump when the health is 0.
  P.cmd_hurt = function (r) {
    let x = r.x;
    let d = arg(0);
    if (d === 0x7F) d = M[DAMAGE + x];
    M[0x02] = d;
    let h = (M[HEALTH + x] - d) & 255;
    if (h & 0x80) h = 0;
    M[HEALTH + x] = h;
    P.health_bar({ a: h, x, y: 0 });
    x = M[0x43];
    if (M[HEALTH + x]) return skip(3, x);
    return Object.assign(P.cmd_goto({ y: 1 }), { x });
  };
  // cmd_call ($4FB8): command $6A, the routine its two bytes name called.
  P.cmd_call = function (r) {
    const o = P.native_call({ a: r.a, x: r.x, y: 0 });
    return skip(2, o.x);
  };
  // cmd_height_21 ($4FC0): command $6B, the figure's height set to 21.
  P.cmd_height_21 = function (r) {
    M[FH + r.x] = 0x15;
    return { a: 0x15 };
  };
  // karma printed, at the end of cmd_karma_up and cmd_karma_down
  const karmaShown = () => {
    P.karma_print({ a: 0x1E, x: 0, y: 0 });
    return skip(1, M[0x43]);
  };
  // cmd_karma_up ($4FC5): command $6C, its byte (BCD) added to the karma, which is printed.
  P.cmd_karma_up = function (r) {
    P.karma_add({ a: arg(0), x: r.x, y: 0 });
    return karmaShown();
  };
  // cmd_karma_down ($4FCD): command $6D, its byte taken from the karma, which is printed; at zero
  // Usagi gets event $0F, his shame.
  P.cmd_karma_down = function (r) {
    if (P.karma_take({ a: arg(0), x: r.x, y: 0 }).c) P.usagi_event({ a: 0x0F });
    return karmaShown();
  };
  // cmd_flags_set ($4FE7): command $6E, bits set in the figure's flags $62.
  P.cmd_flags_set = function (r) {
    M[FL + r.x] |= arg(0);
    return skip(1);
  };
  // cmd_state_set ($4FF2): command $6F, bits set in the figure's state $66.
  P.cmd_state_set = function (r) {
    M[FS + r.x] |= arg(0);
    return skip(1);
  };
  // cmd_if_state ($4FFD): command $70, a jump when any of its byte's bits are set in the state $66.
  P.cmd_if_state = function (r) {
    if (M[FS + r.x] & arg(0)) return P.cmd_goto({ y: 1 });
    return skip(3);
  };
  // cmd_state_clear ($500C): command $71, bits cleared in the figure's state $66.
  P.cmd_state_clear = function (r) {
    M[FS + r.x] &= ~arg(0) & 255;
    return skip(1);
  };
  // cmd_spawn ($5019): command $72, figure type N brought in at screen column M (fig_spawn); M = $7F
  // puts it where this figure stands. The new figure faces as this one does.
  P.cmd_spawn = function () {
    const t = arg(0);
    const o = P.fig_spawn({ a: t, x: arg(1), y: 1 });
    if (o.c) {
      M[0x02] = o.x;
      const x = M[0x43];
      if (arg(1) === 0x7F) {
        M[FX + M[0x02]] = M[FX + x];
        M[FXH + M[0x02]] = M[FXH + x];
      }
      const y = M[0x02];
      M[0x02] = M[FL + x] & 1;
      M[FL + y] = (M[FL + y] & 0xFE) | M[0x02];
      return Object.assign(skip(2, M[0x43]), { y });
    }
    return Object.assign(skip(2, M[0x43]), { y: o.y });
  };
  // cmd_scroll_hold ($5057): command $73, $BC set; while it is not zero Usagi does not move the
  // screen on.
  P.cmd_scroll_hold = function () {
    M[0xBC] = arg(0);
    return skip(1);
  };
  // cmd_if_stage ($5060): command $74, a jump when the stage ($55) is N or more.
  P.cmd_if_stage = function () {
    if (M[0x55] >= arg(0)) return P.cmd_goto({ y: 1 });
    return skip(3);
  };
  // cmd_other_exit ($506F): command $75, the area left at once by its second exit ($AD).
  P.cmd_other_exit = function () {
    M[0xAC] = M[0xAD];
    M[0xAE] = 1;
    return { a: 1 };
  };
  // cmd_take_path ($5078): command $76, the second exit ($AD) chosen and the area's end set at the
  // camera's place ($A8/$A9); then the ground raised from the figure's column to the right edge
  // (ground_height, 8 up to 24 by 4 a column).
  P.cmd_take_path = function (r) {
    M[0xAC] = M[0xAD];
    M[0xAA] = M[0xA8]; M[0xAB] = M[0xA9];
    let y = P.screen_column({ x: r.x }).a, a = 8;
    P.count('path_column', 0x28 - y);
    for (; y !== 0x28; y = (y + 1) & 255) {
      M[ground_height + y] = a;
      if (a < 0x18) a += 4;
      M[0xAF] = a;
    }
    return { a, y };
  };
  // cmd_colour ($509F): command $77, the figure's colour; $FF one of eight at random (robe_colours).
  P.cmd_colour = function (r) {
    let x = r.x, a = arg(0);
    if (a === 0xFF) {
      a = M[robe_colours + (P.random_next({ x, y: 0 }).a & 7)];
      x = M[0x43];
    }
    M[COLOUR + x] = a;
    return skip(1, x);
  };
  // cmd_usagi_event ($50C0): command $78, Usagi given event N.
  P.cmd_usagi_event = function () {
    P.usagi_event({ a: arg(0) });
    return skip(1);
  };
  // cmd_pay ($50CA): command $79, one ryo paid when Usagi is offering ($F2): one ryo less ($F1), the
  // offer one less, the panel redrawn.
  P.cmd_pay = function () {
    if (!M[0xF2]) return { a: 0 };
    M[0xF1] = (M[0xF1] - 1) & 255;
    M[0xF2] = (M[0xF2] - 1) & 255;
    P.ryo_print({});
    return { x: M[0x43] };
  };
  // cmd_bars ($50D8): command $7A, the health bars redrawn.
  P.cmd_bars = function (r) {
    P.health_bar({ a: r.a, x: r.x, y: 0 });
    return { x: M[0x43] };
  };
  // cmd_if_controls ($50DE): command $7B, a relative jump by its second byte when any control in its
  // first is held ($44).
  P.cmd_if_controls = function () {
    if (M[0x44] & arg(0)) return P.cmd_branch_y({ y: 1 });
    return skip(2);
  };
  // cmd_ryo_up ($50EF): command $7C, one ryo more, the panel redrawn.
  P.cmd_ryo_up = function () {
    M[0xF1] = (M[0xF1] + 1) & 255;
    P.ryo_print({});
    return { x: M[0x43] };
  };
  // cmd_sound ($50F7): command $7D, tune or sound N (tune_start).
  P.cmd_sound = function () {
    P.tune_start({ a: arg(0) });
    return skip(1);
  };
  // script_skip ($5101): the script moved on A bytes, the end of every command that does not jump.
  P.script_skip = function (r) {
    const v = (r.a & 255) + M[0x3F];
    M[0x3F] = v & 255;
    const h = M[0x40] + (v >> 8);
    M[0x40] = h & 255;
    return { a: h & 255, c: h >> 8 };
  };
  // native_call ($510D): the routine whose address the script holds at Y called.
  P.native_call = function (r) {
    let y = r.y & 255;
    M[0x0F] = arg(y); y = (y + 1) & 255;
    M[0x10] = arg(y);
    const name = handler(M[0x0F] | M[0x10] << 8);
    const regs = Object.assign({}, r, { a: M[0x10], y });
    const out = P[name](regs);
    if (out && typeof out.next === 'function') throw new Error('figures: native_call reached ' + name + ', which waits');
    return Object.assign({}, regs, out);
  };
  // table_jump ($5119): the script set to entry A of the address table the script holds at Y.
  P.table_jump = function (r) {
    let y = r.y & 255;
    M[0x41] = arg(y); y = (y + 1) & 255;
    M[0x42] = arg(y);
    y = (r.a << 1) & 255;
    M[0x3F] = M[P.ind(0x41, y)];
    y = (y + 1) & 255;
    M[0x40] = M[P.ind(0x41, y)];
    return { a: M[0x40], y };
  };
  // usagi_event ($5130): Usagi (figure 0) given event A: action A, bit 3 of his flags.
  P.usagi_event = function (r) {
    M[FA] = r.a & 255;
    M[FL] |= 8;
    return { a: M[FL] };
  };
  // usagi_input ($5195): Usagi's controls in $44 at each of his steps. In the demo they come from
  // the recording at demo_input (pairs: a number of steps and the controls held for them; a negative
  // byte ends the demo, $AE); otherwise port 1 or the keys ($C3) with port 2 ($C4). Facing left, left
  // and right are swapped, so the scripts see "back" and "forward".
  P.usagi_input = function (r) {
    let a;
    if (M[0xDC]) {
      if (!M[0xE0]) {
        let y = M[0xE2];
        a = M[(demo_input + y) & 0xFFFF];
        if (a & 0x80) {
          M[0xAE] = a;
          M[0x44] = 0;
          return { a: 0, y };
        }
        M[0xE0] = a;
        y = (y + 1) & 255;
        M[0xE1] = M[(demo_input + y) & 0xFFFF];
        y = (y + 1) & 255;
        M[0xE2] = y;
      }
      M[0xE0] = (M[0xE0] - 1) & 255;
      a = M[0xE1];
    } else {
      P.controls_read({ a: 0, x: r.x, y: r.y });
      a = M[0xC3] | M[0xC4];
    }
    M[0x02] = a;
    if (M[FL] & 1) {
      M[0x03] = (a & 4) << 1;
      M[0x03] |= (a & 8) >> 1;
      a = (a & 0x13) | M[0x03];
    }
    M[0x44] = a;
    return { a, x: M[0x43] };
  };
  // controls_changed ($51F1): a watch test, carry when the controls differ from those remembered
  // ($2710).
  P.controls_changed = function (r) {
    return { a: M[0x44], c: M[0x44] !== M[KEPT + r.x] ? 1 : 0 };
  };
  // fire_released ($51FC): a watch test, carry when fire is not held.
  P.fire_released = function () {
    const a = M[0x44] & 0x10;
    return { a, c: a ? 0 : 1 };
  };
  // distance_band ($5206): Usagi's distance from figure X, measured from where his speed takes him
  // (his X plus twice his speed), in bands: 0 for 25 to 44 pixels (the sword's length), 1 under 52
  // otherwise, 2 under 122, 3 further.
  P.distance_band = function (r) {
    const x = r.x;
    let s = M[SPEED];
    M[0x04] = s & 0x80 ? 0xFF : 0;
    s = (s << 1) & 255;
    const lo = s + M[FX];
    M[0x03] = lo & 255;
    M[0x04] = (M[0x04] + M[FXH] + (lo >> 8)) & 255;
    const d = M[0x03] - M[FX + x];
    M[0x02] = d & 255;
    const hs = M[0x04] - M[FXH + x] - (d < 0 ? 1 : 0);
    let hi = hs & 255, c = hs < 0 ? 0 : 1;
    if (hi & 0x80) {
      const c2 = M[0x02] === 0 ? 1 : 0;
      M[0x02] = -M[0x02] & 255;
      const v = (hi ^ 0xFF) + c2;
      hi = v & 255; c = v >> 8;
    }
    if (hi) return { a: 3, c };
    const a = M[0x02];
    if (a >= 0x19 && a < 0x2D) return { a: 0, c: 1 };
    if (a < 0x34) return { a: 1, c: 0 };
    if (a < 0x7A) return { a: 2, c: 0 };
    return { a: 3, c: 1 };
  };
  // figure_gap ($5259): the gaps from figure X to figure Y along the way X faces, from the figures'
  // boxes (48 pixels wide) and Y's width ($271C): X the gap to Y's near side, Y to its far side,
  // each held between 0 and 255.
  P.figure_gap = function (r) {
    const x = r.x, y = r.y;
    M[0x05] = M[FX + y]; M[0x06] = M[FXH + y];
    // a 16-bit result in two bytes
    const put = (lo, v) => { M[lo] = v & 255; M[lo + 1] = (v >> 8) & 255; };
    const yx = M[0x05] | M[0x06] << 8, xx = M[FX + x] | M[FXH + x] << 8, w = M[WIDTH + y];
    if (!(M[FL + x] & 1)) {
      if (!(M[FL + y] & 1)) { put(0x02, yx - xx); put(0x04, (M[0x02] | M[0x03] << 8) + w); }
      else { put(0x04, yx - xx + 0x30); put(0x02, (M[0x04] | M[0x05] << 8) - w); }
    } else if (!(M[FL + y] & 1)) { put(0x04, xx - yx + 0x30); put(0x02, (M[0x04] | M[0x05] << 8) - w); }
    else { put(0x02, xx - yx); put(0x04, (M[0x02] | M[0x03] << 8) + w); }
    const clamp = (lo, hi) => (hi & 0x80 ? 0 : hi ? 0xFF : lo);
    return { a: M[0x05], x: clamp(M[0x02], M[0x03]), y: clamp(M[0x04], M[0x05]) };
  };
  // strike_test ($5323): carry when a stroke of reach A from figure X hits figure Y: Y active and
  // open to strokes ($6E bit 3), the stroke's height ($50 plus X's height) from Y's height up to 62
  // above it, and the reach past Y's near side but not past its far side. X and Y are kept.
  P.strike_test = function (r) {
    const x = r.x, y = r.y;
    M[0x51] = r.a & 255; M[0x52] = x; M[0x53] = y;
    const no = { x: M[0x52], y: M[0x53], c: 0 };
    if (!(M[FL + y] & 0x40) || !(M[FM + y] & 8)) return no;
    const d = ((M[0x50] + M[FH + x]) & 255) - M[FH + y];
    if (d < 0 || d >= 0x3F) return no;
    const g = P.figure_gap({ x, y });
    if (g.x >= M[0x51] || g.y < M[0x51]) return no;
    return { a: g.y, x: M[0x52], y: M[0x53], c: 1 };
  };
  // usagi_threat_test ($535F): a script test, carry when Usagi is within distance band 2 with his
  // sword drawn (his control table the fighting one, $6AA7).
  P.usagi_threat_test = function (r) {
    const band = P.distance_band({ x: r.x }).a;
    if (band >= 3) return { a: band, c: 0 };
    if (M[0x4D] !== 0xA7) return { a: M[0x4D], c: 0 };
    return { a: M[0x4E], c: M[0x4E] === 0x6A ? 1 : 0 };
  };
  // camera_side ($5376): figure X against the camera: $02 its X less the camera's, low byte; A the
  // high byte; carry when it is left of the camera.
  P.camera_side = function (r) {
    const x = r.x;
    const lo = M[FX + x] - B(0xA4);
    M[0x02] = lo & 255;
    const a = (M[FXH + x] - B(0xA5) - (lo < 0 ? 1 : 0)) & 255;
    return { a, c: a & 0x80 ? 1 : 0 };
  };
  // call_out_of_reach ($5387): carry when figure X is too far from the camera for a call to reach
  // it: left of it, or 320 pixels or more to its right (camera_side).
  P.call_out_of_reach = function (r) {
    const a = P.camera_side({ x: r.x }).a;
    if (a >= 2) return { a, c: 1 };
    if (a !== 1) return { a, c: 0 };
    return { a: M[0x02], c: M[0x02] >= 0x40 ? 1 : 0 };
  };
  // stage_get ($539C): a script's table routine, the stage ($55) in A.
  P.stage_get = function () { return { a: M[0x55] }; };
  // behind_usagi_test ($539F): a script test, carry when figure X is left of Usagi.
  P.behind_usagi_test = function (r) {
    const x = r.x;
    if (M[FXH + x] !== M[FXH]) return { a: M[FXH + x], c: M[FXH + x] < M[FXH] ? 1 : 0 };
    return { a: M[FX + x], c: M[FX + x] < M[FX] ? 1 : 0 };
  };
  // sword_reach_test ($53B1): a watch test, carry when Usagi is in distance band 0 of figure X.
  P.sword_reach_test = function (r) {
    const a = P.distance_band({ x: r.x }).a;
    return { a, c: a === 0 ? 1 : 0 };
  };
  // health_regain ($53BC): Usagi's health ($2714) up by 3 to 6, at random, and figure X's bar
  // redrawn.
  P.health_regain = function (r) {
    const a = ((P.random_next({ x: r.x, y: r.y }).a & 3) + 3 + M[HEALTH]) & 255;
    M[HEALTH] = a;
    return Object.assign({}, P.health_bar({ a, x: r.x, y: r.y }), { x: M[0x43] });
  };
  // in_front_test ($53D0): a script test, carry when figure X is level with Usagi or to his right.
  P.in_front_test = function (r) {
    const o = P.behind_usagi_test({ x: r.x });
    return { a: o.a, c: o.c ? 0 : 1 };
  };
  // others_gone_test ($53D9): a script test, carry when no figure but this one is active among
  // figures 1 to 3.
  P.others_gone_test = function (r) {
    let a = r.a;
    for (let y = 1; y < 4; y++) {
      if (y === M[0x43]) continue;
      a = M[FL + y] & 0x40;
      if (a) return { a, y, c: 0 };
    }
    return { a, y: 4, c: 1 };
  };
  // fig_settle ($53EF): the figure switched to the second set of sprite pieces ($2738), its repeat
  // count and its wide flag ($62 bit 1) cleared.
  P.fig_settle = function (r) {
    const x = r.x;
    M[fig_piece_set + x] = 1;
    M[REPEAT + x] = 0;
    M[FL + x] &= 0xFD;
    return { a: M[FL + x] };
  };
  // boss_test ($5414): a script test, carry when any of figures 0 to 2 has flag $62 bit 5, the
  // flag that holds the area's exit.
  P.boss_test = function () {
    const a = (M[FL] | M[FL + 1] | M[FL + 2]) & 0x20;
    return { a, c: a ? 1 : 0 };
  };
  // scroll_moving_test ($5422): a script test, carry while the screen scrolls ($B4).
  P.scroll_moving_test = function () {
    return { a: M[0xB4], c: M[0xB4] ? 1 : 0 };
  };
  // pay_test ($542A): a script test for an offering: with any ryo, one is offered ($F2) and carry is
  // clear; with none, carry.
  P.pay_test = function () {
    if (!M[0xF1]) return { a: 0, c: 1 };
    M[0xF2] = 1;
    return { a: 1, c: 0 };
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
