// The panel: scores, the bout clock, ranks, labels; and the waits by the frame ($1F5D-$1F92,
// $200A-$22CE).
(function (root) {
'use strict';
const N = root.FistNames;
root.FistGroups.panel = function (P) {
  const M = P.M;
  // a score's six digits start at $CC28 + x: 9 for player 1, $19 for player 2
  const DIGITS = 0xCC28, SPACE = 0x20, ZERO = 0x30;
  P.clear_score_field = x => { M.fill(SPACE, DIGITS + x, DIGITS + x + 5); M[DIGITS + 5 + x] = ZERO; };
  // 0 or 1, the player ahead, or $80 for a tie
  P.compare_scores = () => {
    for (let i = 0; i < 6; i++) {
      const a = M[DIGITS + 9 + i], b = M[DIGITS + 0x19 + i];
      if (a !== b) return a > b ? 0 : 1;
    }
    return 0x80;
  };
  // the game's best score in the panel, for one player or two
  P.hiscore_update = x => {
    const two = M[N.players_minus_one] !== 0;
    P.setWord(N.text_ptr, two ? N.hiscore_2p : N.hiscore_1p);
    const at = two && x ? 0x19 : 9;
    if (!P.score_compare6(at)) P.score_copy6(at);
  };
  // true when the score at text_ptr is the panel's or higher
  P.score_compare6 = x => {
    const p = P.word(N.text_ptr);
    for (let i = 0; i < 6; i++) if (M[p + i] !== M[DIGITS + x + i]) return M[p + i] > M[DIGITS + x + i];
    return true;
  };
  P.score_copy6 = x => { const p = P.word(N.text_ptr); for (let i = 0; i < 6; i++) M[p + i] = M[DIGITS + x + i]; };
  // the points of the blow that landed, halved for a half point
  P.score_add_award = x => {
    const pts = M[N.move_points + M[N.scoring_move]], value = M[(x === 9 ? N.blow_value : N.blow_value_f1)];
    if (M[DIGITS + 4 + x] === SPACE) M[DIGITS + 4 + x] = ZERO;
    let n = value === 2 ? pts : pts >> 1;
    do { P.score_add_100(x); n = (n - 1) & 255; } while (n);
  };
  P.score_add_100 = x => {
    for (let d = 3; d >= 0; d--) {
      const a = DIGITS + d + x;
      if (M[a] === SPACE) { M[a] = ZERO + 1; return; }
      if (++M[a] !== 0x3A) return;
      M[a] = ZERO;
    }
    M.fill(ZERO, DIGITS + x, DIGITS + x + 6);
  };
  P.panel_show_hiscore = () => {
    const from = M[N.players_minus_one] ? N.hiscore_2p : N.hiscore_1p;
    for (let i = 0; i < 6; i++) M[0xCCB1 + i] = M[from + i];
  };
  // one unit of the clock every 50 passes of the exchange loop, and time_up at the last
  P.bout_clock_tick = () => {
    if (--M[N.clock_frames]) return;
    M[N.clock_frames] = 0x32;
    if (M[0xCC3C] === ZERO) {
      if (M[0xCC3B] === ZERO + 1) M[0xCC3B] = SPACE; else M[0xCC3B]--;
      M[0xCC3C] = 0x39;
    } else M[0xCC3C]--;
    if (--M[N.clock_seconds] === 0) M[N.time_up] = 1;
  };
  P.bout_points_add = x => {
    const pts = M[N.move_points + M[N.scoring_move]];
    M[N.bout_points + x] += M[N.blow_value] === 2 ? pts : pts >> 1;
  };
  P.bout_clock_reset = () => { M[0xCC3B] = 0x33; M[0xCC3C] = ZERO; };
  const text = (from, to, n) => { for (let i = 0; i < n; i++) M[to + i] = M[from + i]; };
  P.panel_show_players = () => {
    if (M[N.players_minus_one] < 2) text(M[N.players_minus_one] ? N.str_2_player : N.str_1_player, 0xCCBF, 8);
  };
  P.panel_clear_labels = () => { M.fill(SPACE, 0xCCA0, 0xCCA8); M.fill(SPACE, 0xCC97, 0xCC9F); };
  P.panel_show_demo = () => { M.set([0x44, 0x45, 0x4D, 0x4F], 0xCCA0); };
  P.panel_clear_rank = () => { M.fill(SPACE, 0xCCA0, 0xCCA8); };
  P.panel_show_controls = () => text(M[N.keyboard_mode] ? N.text_keyboard : N.text_joystick, 0xCC97, 8);

  // n times y frames, each to the bottom of the picture (line 255)
  P.wait_y_frames = function* (x, y) {
    for (;;) {
      do yield* P.beam(0x21D8, 0xFF, true); while (--y);
      if (!--x) return;
      y = 6;
    }
  };
  P.wait_6x_frames = function* (x) { yield* P.wait_y_frames(x, 6); };
  // the seconds left on the clock, 100 points each
  P.time_bonus_count = function* () {
    while (!M[N.time_up]) {
      do P.bout_clock_tick(); while (M[N.clock_frames] !== 0x32);
      P.score_add_100(9);
      yield* P.wait_6x_frames(1);
    }
  };
  // a rank at text_ptr: 0 NOVICE, 1-9 1ST DAN to 9TH DAN, 10 10TH DAN
  P.rank_text_draw = rank => {
    const p = P.word(N.text_ptr), col = M[N.rank_text_col];
    if (rank === 0) { text(N.text_novice, p + 2 * col, 7); return; }
    if (rank === 0x0A) { text(N.text_10th_dan, p, 8); return; }
    const say = [...(['ST', 'ND', 'RD'][rank - 1] || 'TH') + ' DAN'];
    M[p + col] = ZERO + rank;
    say.forEach((c, i) => { M[p + col + 1 + i] = c.charCodeAt(0); });
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
