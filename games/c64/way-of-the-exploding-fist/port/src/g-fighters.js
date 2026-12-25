// The fighters: the controls, what each control makes of the move under way, the automatic block,
// the hit test and what a blow does ($2808-$2D61). x is the fighter, 0 or 1; opponent the other.
(function (root) {
'use strict';
const N = root.FistNames;
root.FistGroups.fighters = function (P) {
  const M = P.M, io = P.io;
  const other = () => M[N.opponent];
  // how far a is ahead of b, modulo 256
  const ahead = (a, b) => (M[N.fighter_x + a] - M[N.fighter_x + b]) & 255;
  const LOW = m => m === 0x0A || m === 0x10;                // the sweeps
  P.fighter_update = function* (x) {
    P.fighter_hit_test(x);
    P.fighter_read_control(x);
    P.fighter_auto_block(x);
    P.fighter_choose_move(x);
    P.fighter_start_anim(x);
    P.fighter_anim_ended(x);
    // the sprites that touched since the last look: clear, and a striking fighter comes to the front
    yield { cp: 0x281D };
    if (io.vicRead(0x1E) & 7) return;
    const m = M[N.fighter_move + x];
    if (m === 0x11) M[N.spr012_fighter] = other();
    else if (M[N.move_is_blow + m]) M[N.spr012_fighter] = x;
  };
  P.fighter_read_control = x => {
    if (M[N.hit_state + x]) M[N.move_request + x] = M[N.hit_state + x];
    else if (M[N.is_computer + x]) P.ai_think(x);
    else if (M[N.keyboard_mode]) P.key_read(x);
    else P.joy_read(x);
  };
  P.joy_read = x => { io.ciaWrite(2, 0); P.joy_to_move(x, io.ciaRead(x) & 0x1F); };
  // the five port bits, left and right swapped for a fighter facing left, as a move
  P.joy_to_move = (x, bits) => {
    if (M[N.fighter_facing + x] && (bits & 0x0C) !== 0x0C) bits ^= 0x0C;
    M[N.move_request + x] = M[N.joy_move_table + bits];
  };
  P.key_read = x => {
    io.ciaWrite(2, 0xFF); io.ciaWrite(3, 0);
    const dir = x ? (P.key_fire_p2(), P.key_dir_p2()) : (P.key_fire_p1(), P.key_dir_p1());
    P.joy_to_move(x, dir + M[N.key_fire]);
  };
  const row = v => { io.ciaWrite(0, v); return io.ciaRead(1); };
  P.key_fire_p1 = () => { M[N.key_fire] = (row(0xFD) & 0xA0) === 0xA0 ? 0x10 : 0; };          // S, left SHIFT
  P.key_dir_p1 = () => {
    if (!(row(0x7F) & 0x40)) return 0x0A;                                                     // Q
    let v = M[N.key_scratch] = row(0xFD);
    if (!(v & 0x40)) return 0x06;                                                             // E
    if (!(v & 0x10)) return 0x09;                                                             // Z
    if (!(v & 0x02)) return 0x0E;                                                             // W
    v = M[N.key_scratch] = row(0xFB);
    if (!(v & 0x10)) return 0x05;                                                             // C
    if (!(v & 0x80)) return 0x0D;                                                             // X
    if (!(v & 0x04)) return 0x07;                                                             // D
    return row(0xFD) & 0x04 ? 0x0F : 0x0B;                                                    // A
  };
  P.key_fire_p2 = () => { M[N.key_fire] = !(row(0xBF) & 0x10) || !(row(0xDF) & 0x20) ? 0 : 0x10; };   // right SHIFT, :
  P.key_dir_p2 = () => {
    let v = M[N.key_scratch] = row(0xBF);
    if (!(v & 0x80)) return 0x05;                                                             // /
    if (!(v & 0x02)) return 0x06;                                                             // *
    v = M[N.key_scratch] = row(0xDF);
    if (!(v & 0x02)) return 0x0A;                                                             // P
    if (!(v & 0x40)) return 0x0E;                                                             // @
    if (!(v & 0x80)) return 0x09;                                                             // ,
    if (!(v & 0x10)) return 0x0D;                                                             // .
    if (!(v & 0x04)) return 0x0B;                                                             // L
    return row(0xBF) & 0x04 ? 0x0F : 0x07;                                                    // ;
  };

  // The move asked for (move_request) against the one under way
  P.fighter_choose_move = x => {
    const want = M[N.move_request + x], m = M[N.fighter_move + x], hold = N.move_hold + x;
    const take = v => { M[N.fighter_move + x] = v; };
    if (want === 0x1A || want === 0x1B || want === 0x16) {  // a fall, eight passes after the blow
      if (M[N.reaction_delay + x]) { M[N.reaction_delay + x]--; M[hold] = 1; return; }
      take(want);
      M[N.fighter_y + x] = 0x50; M[hold] = 0; M[N.anim_reverse + x] = 0;
      if (M[N.anim_new_step + x] && (M[N.fighter_frame + x] === 0x2C || M[N.fighter_frame + x] === 0x28)) P.speech_say_3(x);
      return;
    }
    if (want === m) return;
    if (m === 1) { take(want === 0x11 ? 0x12 : want === 7 || LOW(want) ? 4 : want); return; }   // from standing
    if (LOW(want) || want === 7) {                          // the low blows, from a held crouch
      if (m === 4) { if (M[hold]) take(want); }
      else if (m === 0x12) M[N.anim_reverse + x] = 1;
      return;
    }
    if (m === 0x12 && want === 0x11) { if (M[hold]) take(want); return; }   // the spinning kick, from a held turn
    if (m === 0x11 && M[hold]) {
      take(0x15);
      M[N.anim_reverse + x] = 1; M[N.fighter_flag_67 + x] = 0; M[N.anim_loaded + x] = 0; M[hold] = 0;
      return;
    }
    const kind = M[N.move_end_kind + m];
    M[hold] = 0;
    if (kind & 0x80) take(want === 0x11 ? 0x12 : want);     // walking: straight to the new move
    else if (!kind) M[N.anim_reverse + x] = 1;              // a held pose: back out of it
  };
  P.fighter_anim_ended = x => {
    if (!M[N.anim_ended + x]) return;
    M[N.anim_ended + x] = 0;
    if (M[N.hit_state + x]) { M[N.knockdown_result] = M[N.hit_state + x]; return; }
    const m = M[N.fighter_move + x];
    if (!M[N.anim_reverse + x]) {
      if (!M[N.move_end_kind + m]) { M[N.move_hold + x] = 1; return; }
      M[N.fighter_move + x] = 1; M[N.ai_chosen_move + x] = 1;
      M[N.fighter_flag_67 + x] = 0; M[N.anim_loaded + x] = 0;
      return;
    }
    if (m === 0x11) M[N.fighter_facing + x] ^= 1;
    M[N.anim_reverse + x] = 0; M[N.move_hold + x] = 0; M[N.fighter_flag_67 + x] = 0; M[N.anim_loaded + x] = 0;
    if (LOW(m) || m === 7) {                                // back to the crouch, at its last step
      M[N.fighter_move + x] = 4; M[N.anim_request + x] = 4;
      P.anim_start(x);
      M[N.anim_offset + x] = 8;
    } else M[N.fighter_move + x] = 1;
  };
  // pulling back while a blow is in reach becomes the block that answers it
  P.fighter_auto_block = x => {
    if (M[N.move_request + x] !== 3) { P.fighter_remap_req7(x); return; }
    const m = M[N.fighter_move + x], o = other();
    if (m === 0x13 || m === 0x14) { M[N.move_request + x] = m; return; }
    if (M[N.anim_reverse + o] || M[N.move_hold + o]) return;
    const blow = M[N.fighter_move + o];
    if (LOW(blow) || !M[N.move_is_blow + blow] || !P.blow_in_reach(x)) return;
    M[N.move_request + x] = M[N.move_block_answer + blow];
  };
  // down-forward is the low punch 7 from a crouch, the middle punch $18 from anything else
  P.fighter_remap_req7 = x => {
    const m = M[N.fighter_move + x];
    if (M[N.move_request + x] === 7 && m !== 4 && m !== 7) M[N.move_request + x] = 0x18;
  };
  P.fighter_start_anim = x => {
    const m = M[N.fighter_move + x];
    if (m !== M[N.anim_loaded + x]) {
      M[N.anim_request + x] = m;
      if (M[N.move_is_blow + m]) P.speech_say_2(x);
      M[N.anim_loaded + x] = 0; M[N.move_hold + x] = 0;
    } else M[N.anim_request + x] = M[N.move_hold + x] ? 0 : m;
    P.fighter_animate(x);
  };

  // --- blows
  P.fighter_hit_test = x => {
    const m = M[N.fighter_move + x];
    if (M[N.move_is_blow + m] && M[N.anim_new_step + x] && !M[N.anim_reverse + x] && !M[N.move_hold + x] &&
      M[N.move_strike_frame + m] === M[N.fighter_frame + x]) P.fighter_grade_blow(x);
  };
  // The fighters' distance against the reach profile of the blow, for the defender's frame: at the
  // aim or a little nearer a whole point, nearer still a half
  P.fighter_grade_blow = x => {
    const m = M[N.fighter_move + x], o = other(), same = M[N.fighter_facing + x] === M[N.fighter_facing + o];
    P.setWord(N.reach_ptr, P.word((same ? N.move_reach_ptr_same_facing : N.move_reach_ptr_facing) + 2 * m));
    const reach = M[P.word(N.reach_ptr) + M[N.fighter_frame + o]];
    if (reach === 0x80) return;                             // that frame cannot be hit
    const aim = M[N.reach_aim] = (reach + 0x80) & 255;
    const d = !M[N.fighter_facing + x] !== same ? ahead(o, x) : ahead(x, o);
    const at = M[N.fighter_distance] = (d + 0x80) & 255;
    const whole = M[N.move_full_window + m], half = M[N.move_half_window + m];
    if (at === aim) { P.blow_whole_point(x); return; }
    if (!M[N.move_reach_reversed + m] !== same) {
      if (at > aim) return;
      if (((at + whole) & 255) >= aim) P.blow_whole_point(x);
      else if (((at + half) & 255) >= aim) P.blow_half_point(x);
    } else {
      if (at < aim) return;
      if (((at - whole) & 255) < aim) P.blow_whole_point(x);
      else if (((at - half) & 255) < aim) P.blow_half_point(x);
    }
  };
  P.blow_whole_point = x => {
    M[N.blow_value + x] = 2;
    if (M[N.players_minus_one] === 1) P.draw_whole_yinyang(M[N.yinyang_column + x]);
    P.blow_reaction(x);
  };
  P.blow_half_point = x => {
    M[N.blow_value + x] = 1;
    if (M[N.players_minus_one] === 1) P.draw_half_yinyang(M[N.yinyang_column + x]);
    P.blow_reaction(x);
  };
  // the fall the defender takes, and his cry
  P.blow_reaction = x => {
    const m = M[N.fighter_move + x], o = other();
    M[N.scoring_move] = m;
    // the game crashes here if CIA 2's timer A was ever started; nothing in it starts the timer
    if (io.cia2Read(14)) throw new Error('CIA 2 timer A is running, which crashes the game at $2CAE');
    const same = M[N.fighter_facing + x] === M[N.fighter_facing + o];
    if (!M[N.move_reach_reversed + m] === same) { M[N.hit_state + o] = 0x1A; P.speech_say_1(x); }   // on his back
    else if (!same && (m === 0x18 || m === 7 || m === 0x0C)) { M[N.hit_state + o] = 0x1B; P.speech_say_1(x); }
    else { M[N.hit_state + o] = 0x16; P.speech_say_0(x); }
  };
  // is the opponent's blow near enough, and from the front, for x to block it?
  P.blow_in_reach = x => {
    const o = other(), same = M[N.fighter_facing + x] === M[N.fighter_facing + o];
    const d = M[N.fighter_distance] = !M[N.fighter_facing + x] !== same ? ahead(o, x) : ahead(x, o);
    const back = M[N.move_reach_reversed + M[N.fighter_move + o]] !== 0;
    return same ? back && d >= 3 && d < 0x20 : !back && (d >= 0xEF || d < 0x14);
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
