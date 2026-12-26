// The stage the demonstrations play on: the port (port/src) on the Play page's machine
// (port/page/runtime.js), started from the listing's memory, with its picture cropped to the
// fighters and drawn large. It runs in a page and in node (../../test_stage.js), without the DOM until mount.
//
//   const st = FistStage.create(ram, { flow, level, backdrop, each, over })
//     ram       the listing's 64 KB (C64.load('listing.json').ram)
//     flow      'spar' (default): exchange after exchange, each from the start positions, the clock
//               held; 'bull': bull round after bull round
//     level     the computer's level, 0-11, for the red fighter; none, and both are moved by the page
//     backdrop  0-3
//     clock     true: the bow stays and the clock runs, as in a bout; timeUp(st) as it ends
//     white     true: the computer moves the white fighter too, at the same level
//     each(st)  before each frame: the place to move the fighters
//     ended(st) as an exchange or a round ends
//   st.frame()          one frame of the game: the frame drawn, for C64.renderFrame
//   st.stick[x]         fighter x's joystick, active low, set by the page or by st.act
//   st.held[x]         the directions and fire a reader holds for fighter x, a set bit each: while there
//                       are any they are his stick, and end a move st.act had begun
//   st.act(x, m)        makes the stick moves for move m, once: held until the blow has struck or
//                       the pose is reached, then let go. st.busy(x) until the fighter stands again
//   st.hold(x, m)       holds the stick for move m until st.hold(x, 0)
//   st.place(x, at), st.face(x, f)   puts a fighter somewhere, turned right (0) or left (1)
//   st.on(name, f)      calls f(args, result) after the port's routine of that name
//
// The bow at the start of an exchange is left out, and the clock never runs down.
(function (root) {
'use strict';
const FP = () => root.FistPort, N = root.FistNames;
// each move's stick, facing right: up 1, down 2, left 4, right 8, fire 16
const STICK = { 1: 0, 2: 8, 3: 4, 4: 2, 5: 1, 6: 9, 0x18: 10, 7: 10, 8: 6, 9: 5, 0x0A: 18, 0x0B: 26, 0x0C: 24, 0x0D: 25, 0x0E: 17, 0x0F: 21, 0x10: 22, 0x11: 20, 0x12: 20 };
const b64 = a => { if (typeof Buffer !== 'undefined') return Buffer.from(a).toString('base64'); let s = ''; for (let i = 0; i < a.length; i += 8192) s += String.fromCharCode.apply(null, a.subarray(i, i + 8192)); return btoa(s); };

function create(ram, o = {}) {
  const mem = Uint8Array.from(ram);
  mem.copyWithin(0xC700, 0x0200, 0x0400);          // the speech periods, where the loader leaves them
  const rt = root.FistPage.create({ data: Object.assign({ ram: b64(mem), colour: b64(new Uint8Array(0x400)) }, root.FIST_STATE), cost: root.FIST_COST });
  const { M, P } = rt, scripts = [null, null], holds = [0, 0];
  const st = {
    rt, M, P, N, o, stick: [0x1F, 0x1F], held: [0, 0], keys: rt.input.keys, exchanges: 0, passes: 0, fresh: false, last: null,
    get level() { return M[N.fighter_level_f1]; },
    set level(v) { o.level = v; M[N.fighter_level_f1] = v; P.ai_level_setup(1); },
    computer(x, on) { M[N.is_computer + x] = on ? 1 : 0; },
    move: x => M[N.fighter_move + x], frameOf: x => M[N.fighter_frame + x], x: x => M[N.fighter_x + x],
    faces: x => M[N.fighter_facing + x], down: x => M[N.hit_state + x],
    // how far x's opponent stands ahead of x, along x's facing
    ahead: x => (M[N.fighter_x + (x ^ 1)] - M[N.fighter_x + x]) * (M[N.fighter_facing + x] ? -1 : 1),
    place(x, at) {
      at = Math.max(4, Math.min(0x90, Math.round(at)));
      M[N.fighter_x + x] = at; M[N.fighter_spr_x + x] = at << 1; M[N.fighter_spr_x_hi + x] = at >> 7;
    },
    face(x, f) { if (M[N.fighter_facing + x] === f) return; M[N.fighter_facing + x] = f; P.build_fighter_sprites(x); },
    act(x, m) { scripts[x] = { m, n: 0 }; },
    hold(x, m) { holds[x] = m; },
    busy: x => !!scripts[x] || M[N.fighter_move + x] !== 1,
    acting: x => (scripts[x] ? scripts[x].m : 0),
    on(name, f) { const g = P[name]; P[name] = function (...a) { const r = g.apply(this, a); f(a, r); return r; }; },
    backdrop(n) { M[N.stage] = n; P.select_backdrop(); },
  };
  // the stick for move m as fighter x stands now: the low punch starts from a crouch
  const bits = (x, m) => {
    let b = STICK[m] || 0;
    if (m === 7 && ![4, 7].includes(st.move(x))) b = 2;
    if (M[N.fighter_facing + x] && ((b & 12) === 4 || (b & 12) === 8)) b ^= 12;
    return 0x1F ^ b;
  };
  st.bits = bits;
  function drive(x) {
    const s = scripts[x];
    if (!s) return holds[x] ? bits(x, holds[x]) : null;
    if (M[N.hit_state + x] || ++s.n > 160) { scripts[x] = null; return 0x1F; }
    const m = st.move(x);
    // a turn round is a spinning kick let go before it lands
    if (s.m === 0x12) { if (m === 0x11) { scripts[x] = null; return 0x1F; } return bits(x, 0x12); }
    if (m === s.m) {
      s.seen = true;
      if (M[N.move_hold + x] || M[N.anim_reverse + x] || (M[N.move_end_kind + m] && s.n > 8)) { scripts[x] = null; return 0x1F; }
    } else if (s.seen) { scripts[x] = null; return 0x1F; }
    return bits(x, s.m);
  }
  const exchange = function* () {
    if (!o.clock || M[N.time_up] || !st.exchanges) { P.bout_clock_reset(); M[N.clock_frames] = 0x32; M[N.clock_seconds] = 0x1E; M[N.time_up] = 0; }
    st.fresh = true;
    const a = yield* P.run_exchange();
    st.last = { red: M[N.hit_state_f1], white: M[N.hit_state], value: [M[N.blow_value], M[N.blow_value_f1]], move: M[N.scoring_move] };
    st.exchanges++; scripts[0] = scripts[1] = null;
    if (o.ended) o.ended(st);
    if (o.timeUp && M[N.time_up]) o.timeUp(st);
    return a;
  };
  P.two_player_game = function* () {               // the page's own order of play in place of the four bouts
    M[N.is_computer] = o.white ? 1 : 0; M[N.is_computer_f1] = o.level === undefined ? 0 : 1;
    M[N.fighter_level] = o.white ? o.level : 0; M[N.fighter_level_f1] = o.level || 0;
    P.panel_clear_labels(); P.panel_clear_rank();
    M[N.game_running] = 1; M[N.song] = 0;
    M[N.random_state] = o.seed || 0x35;
    M[N.stage] = o.backdrop || 0;
    P.select_backdrop();
    st.ready = true;
    for (;;) {
      if (o.flow === 'bull') {
        st.exchanges++; st.fresh = true;
        yield* P.bull_round();
        st.last = { felled: M[N.bull_state] === 0x80, white: M[N.hit_state] };
        if (o.ended) o.ended(st);
        yield* P.wait_6x_frames(8);
      } else yield* exchange();
    }
  };
  P.play_end_animation = function* () {};
  st.on('fighter_read_control', a => { if (a[0] === 0) st.passes++; });
  st.pre = () => {
    if (!st.ready) { M[N.players_minus_one] = 1; rt.input.joy = 0x0F; return; }
    if (o.flow !== 'bull' && !o.clock) {
      M[N.clock_seconds] = 0x1E;
      for (const x of [0, 1]) if (M[N.fighter_move + x] === 0x17) { M[N.fighter_move + x] = 1; M[N.anim_loaded + x] = 0; }
    }
    if (o.each) o.each(st);
    st.fresh = false;
    for (const x of [0, 1]) {
      if (st.held[x]) { scripts[x] = null; st.stick[x] = 0x1F ^ st.held[x]; continue; }
      const d = drive(x); if (d !== null) st.stick[x] = d; else if (!st.free || !st.free[x]) st.stick[x] = 0x1F;
    }
    rt.input.joy = st.stick[0]; rt.input.joy1 = st.stick[1];
  };
  st.frame = () => { st.pre(); return rt.runFrame(); };
  // the way to the first exchange: the set-up and two backdrops, none of it shown
  st.boot = () => { for (let i = 0; i < 400 && !(st.ready && M[N.backdrop_shown] === (o.backdrop || 0) && M[N.game_running] && st.passes > 2); i++) st.frame(); return st; };
  return st;
}
root.FistStage = { create, STICK };
})(typeof window !== 'undefined' ? window : globalThis);
