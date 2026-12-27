// The bull ($12F8-$1469): fighter 1's place taken by the bull, and one low punch to fell it.
(function (root) {
'use strict';
const N = root.FistNames;
root.FistGroups.bull = function (P) {
  const M = P.M, io = P.io;
  P.bull_round_player_step = () => {
    M[N.shape_direct] = 0;
    P.fighter_read_control(0);
    P.fighter_remap_req7(0);
    P.fighter_choose_move(0);
    P.fighter_start_anim(0);
    P.fighter_anim_ended(0);
  };
  P.bull_round_place_player = () => {
    M[N.fighter_x] = 0x3E; M[N.fighter_y] = 0x50;
    M[N.fighter_facing] = 0; M[N.anim_reverse] = 0; M[N.move_hold] = 0; M[N.anim_loaded] = 0;
    M[N.anim_request] = 1; M[N.fighter_move] = 1;
    P.fighter_animate(0);
  };
  const points = hundreds => { while (hundreds--) P.score_add_100(9); };
  P.bull_round = function* () {
    io.vicWrite(0x15, 0x3F);
    P.bull_round_place_player();
    M[N.spr012_fighter] = 1;
    M[N.shape_direct] = 0x40;
    M[N.fighter_y_f1] = 0x50; M[N.fighter_x_f1] = 0xB0;
    M[N.anim_request_f1] = 0x1C;
    P.store(N.speech_state, 0x7F);
    M[N.knockdown_result] = 0; M[N.bull_state] = 0; M[N.anim_loaded_f1] = 0; M[N.anim_reverse_f1] = 0; M[N.fighter_facing_f1] = 0;
    M[N.fighter_colour_f1] = 9;
    P.fighter_animate(1);
    do {
      yield* P.beam(0x1368, 0xFD);
      if (!M[N.bull_state]) P.bull_meets_player();
      if (!M[N.knockdown_result]) P.bull_round_player_step();
    } while (P.bull_round_bull_step());
  };
  // the part of the loop from $136C: the low punch as it lands, with the bull $19-$1D ahead, fells
  // it; otherwise the bull floors a player within its reach
  P.bull_meets_player = () => {
    const d = (M[N.fighter_x_f1] - M[N.fighter_x]) & 255;
    if (M[N.fighter_frame] === 0x0D && M[N.anim_new_step] && d >= 0x19 && d <= 0x1D) {
      points(0x1E);
      M[N.bull_state] = 0x80;
      M[N.anim_request_f1] = 0x1D; M[N.anim_loaded_f1] = 0; M[N.anim_ended_f1] = 0;
      return;
    }
    if (M[N.fighter_x_f1] < M[N.fighter_x]) return;
    M[N.fighter_distance] = d;
    const reach = M[N.bull_hit_reach + M[N.fighter_frame]];
    if (reach & 0x80 || reach < d) return;
    M[N.hit_state] = 0x16;
    P.speech_say_1(1);
    M[N.bull_state] = 1;
  };
  // 0 once the round is over
  P.bull_round_bull_step = () => {
    M[N.shape_direct] = 0x40;
    P.fighter_animate(1);
    if (M[N.bull_state] & 0x80) return M[N.anim_ended_f1] ^ 1;
    if (!M[N.anim_ended_f1]) return 1;
    let run = 0x1C;
    switch (M[N.fighter_x_f1]) {                   // the charge, and two shorter ones at the left edge
      case 0: M[N.fighter_x_f1] = 0x0C; run = 0x1E; break;
      case 2: M[N.fighter_x_f1] = 0x0E; run = 0x1F; break;
      case 1:                                      // gone by: 500 points if the player is still up
        P.store(N.mux_b_x, 0);
        if (!M[N.hit_state] && !M[N.knockdown_result]) points(5);
        return 0;
    }
    M[N.anim_request_f1] = run; M[N.anim_loaded_f1] = 0;
    if (P.irqByte(N.speech_state)) P.speech_say_3(1);
    return 1;
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
