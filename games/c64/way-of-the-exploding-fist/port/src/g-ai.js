// The computer's fighter ($22CF-$27FF): what it asks for (move_request) each pass. x is its own
// number; most of its state is kept for each fighter, but the masks its level sets are shared.
(function (root) {
'use strict';
const N = root.FistNames;
root.FistGroups.ai = function (P) {
  const M = P.M;
  const mine = x => M[N.fighter_move + x], theirs = () => M[N.fighter_move + M[N.opponent]];
  const ask = (x, m) => { M[N.ai_chosen_move + x] = m; M[N.move_request + x] = m; };
  const again = x => { M[N.move_request + x] = M[N.ai_chosen_move + x]; };
  const low = m => m === 0x0A || m === 0x10 || m === 4 || m === 7;
  const walks = m => m === 1 || m === 2 || m === 3;
  const rnd = mask => P.random_next() & mask;
  const together = x => M[N.fighter_facing + x] === M[N.fighter_facing + M[N.opponent]];
  // how far ahead of x its opponent is, as x faces
  const distance = x => {
    const o = M[N.opponent], d = M[N.fighter_x + o] - M[N.fighter_x + x];
    return M[N.fighter_distance] = (M[N.fighter_facing + x] ? -d : d) & 255;
  };
  P.ai_level_setup = x => {
    const l = M[N.fighter_level + x], shared = (a, t) => { M[a] = M[t + l]; };
    shared(N.ai_hold_mask, N.ai_lvl_hold_mask); shared(N.ai_forced_wait, N.ai_lvl_hold_mask); shared(N.ai_forced_wait_f1, N.ai_lvl_hold_mask);
    shared(N.ai_attack_spread, N.ai_lvl_attack_spread);
    shared(N.ai_back_mask, N.ai_lvl_back_choice);
    M[N.ai_hold_timer] = 0x80; M[N.ai_hold_timer_f1] = 0x80;
    M[N.ai_chosen_move] = 1; M[N.ai_chosen_move_f1] = 1;
    shared(N.ai_close_mask, N.ai_lvl_close_wait);
    M[N.ai_close_timer] = 0x80; M[N.ai_close_timer_f1] = 0x80;
    M[N.ai_turning] = 0; M[N.ai_turning_f1] = 0; M[N.ai_plan] = 0; M[N.ai_plan_f1] = 0;
    shared(N.ai_defence_mask, N.ai_lvl_defence);
    shared(N.ai_walk_mask + x, N.ai_lvl_walk_time);
    shared(N.ai_pause_mask + x, N.ai_lvl_pause_time);
    M[N.ai_walk_timer] = 1; M[N.ai_walk_timer_f1] = 1;
    M[N.ai_react_timer + x] = 0x80;
    shared(N.ai_react_mask, N.ai_lvl_react_delay);
  };

  P.ai_think = x => {
    const o = M[N.opponent], m = mine(x);
    if (M[N.hit_state + o]) {                      // the opponent is down: stand up after a while
      if (m === 0x0E || --M[N.ai_forced_wait + x] === 0) M[N.move_request + x] = 1;
      return;
    }
    if (M[N.ai_plan + x]) { P.ai_plan_dispatch(x); return; }
    const blow = theirs();
    if (M[N.anim_reverse + o] || !M[N.move_is_blow + blow]) { P.ai_no_threat(x); return; }
    if (m === 0x13 || m === 0x14) {                // blocking already: hold it if it answers this blow
      const b = M[N.move_block_answer + blow];
      if (b) { if (b === m) again(x); else ask(x, 1); return; }
    }
    if (m === 0x12) { P.ai_no_threat(x); return; }
    if (walks(m)) { P.ai_threat_in_range(x); return; }
    if (M[N.move_hold + x] || M[N.anim_reverse + x]) { ask(x, 1); return; }
    if ((blow === 0x0A || blow === 0x10) && !low(m) && m !== 0x0B) ask(x, 1); else again(x);
  };
  // a blow is coming: wait the level's time, then counter, block, dodge or start a plan
  P.ai_threat_in_range = x => {
    const t = N.ai_react_timer + x;
    if (!P.blow_in_reach(x)) { P.ai_no_threat(x); return; }
    if (M[t] & 0x80) {
      const r = rnd(M[N.ai_react_mask]);
      if (r) { M[t] = r; P.ai_no_threat(x); return; }
    } else if (M[t]) {
      if (--M[t]) { P.ai_no_threat(x); return; }
      M[t] = 0x80;
    }
    const r = rnd(M[N.ai_defence_mask]), blow = theirs();
    if (r & 0x80) { P.ai_choose_attack(x); return; }
    if (!(r & 0x70)) {
      if (!(r & 0x0F)) { ask(x, P.random_next() & 0x80 ? 9 : 0x0B); return; }
      const plan = M[N.ai_plan_by_attack + blow];
      if (plan) { M[N.ai_plan + x] = plan; return; }
    }
    ask(x, M[N.move_block_answer + blow]);
  };
  P.ai_no_threat = x => {
    const m = mine(x), t = N.ai_hold_timer + x;
    if (M[N.anim_reverse + x]) { again(x); return; }
    if (!M[N.move_hold + x]) { if (walks(m)) P.ai_measure(x); else again(x); return; }
    if (m === 4) { again(x); return; }
    if (m === 0x12) {                              // the turn is done
      if (!M[N.ai_turning + x]) { again(x); return; }
      ask(x, 1);
      M[N.fighter_move + x] = 1; M[N.fighter_facing + x] ^= 1;
      M[N.move_hold + x] = 0; M[N.ai_turning + x] = 0;
      return;
    }
    if (M[t] & 0x80) { M[t] = rnd(M[N.ai_hold_mask]) + 5 + P.rc; again(x); return; }
    if (--M[t]) { again(x); return; }
    ask(x, 1);
    M[t] = 0x80;
  };
  P.ai_measure = x => {
    const d = distance(x);
    if (!together(x)) {
      if (d >= 0xD5 || d < 0x15) P.ai_close_range(x);
      else if (d >= 0x80) P.ai_turn_round(x);
      else P.ai_approach(x);
      return;
    }
    // facing the same way: the distance the other way round
    const e = M[N.fighter_distance] = -d & 255;
    if (e >= 0xDF || e < 0x1F) P.ai_close_range(x);
    else if (e >= 0x80) P.ai_approach(x);
    else P.ai_turn_round(x);
  };
  P.ai_approach = x => {
    const t = N.ai_walk_timer + x;
    if (--M[t]) { again(x); return; }
    if (mine(x) === 2) {
      const pause = rnd(M[N.ai_pause_mask + x]);
      if (pause) { M[t] = pause; ask(x, 1); return; }
    }
    M[t] = rnd(M[N.ai_walk_mask + x]);
    ask(x, 2);
  };
  P.ai_turn_round = x => { ask(x, 0x12); M[N.ai_turning + x] = 1; };
  P.ai_close_range = x => {
    const t = N.ai_close_timer + x;
    if (M[t] & 0x80) M[t] = rnd(M[N.ai_close_mask]);
    else if (--M[t] === 0) { M[t] = 0x80; P.ai_choose_attack(x); return; }
    ask(x, 1);
  };
  // the attack from a table by distance, with the level's spread
  const by_distance = (table, plus) => {
    M[N.ai_scratch] = M[N.fighter_distance] + plus;
    return M[table + ((rnd(M[N.ai_attack_spread]) + M[N.ai_scratch]) & 255)];
  };
  P.ai_choose_attack = x => {
    if (together(x)) { P.ai_attack_behind(x); return; }
    const block = theirs();
    if (block === 0x13) { ask(x, M[N.ai_beat_block_13 + rnd(3)]); return; }
    if (block === 0x14) {
      const a = M[N.ai_beat_block_14 + rnd(3)];
      if (a === 7) P.ai_crouch_then_plan5(x); else ask(x, a);
      return;
    }
    let a = by_distance(N.ai_attack_facing, 0x33);
    if (a === 0x0E) { ask(x, M[N.fighter_level + x] < 7 ? a : 2); return; }
    a = P.ai_lower_if_opponent_low(a);
    if (a === 0x0A) { if (M[N.fighter_level + x] >= 2) ask(x, a); }
    else if (a === 7) P.ai_crouch_then_plan5(x);
    else if (a === 0x0F || a === 0x10) P.ai_back_attack(x, a);
    else ask(x, a);
  };
  P.ai_crouch_then_plan5 = x => { M[N.ai_plan + x] = 5; ask(x, 4); };
  P.ai_attack_behind = x => {
    const a = P.ai_lower_if_opponent_low(by_distance(N.ai_attack_behind_table, 0x29));
    if (a === 0x0F || a === 0x10) P.ai_back_attack(x, a); else ask(x, a);
  };
  P.ai_back_attack = (x, a) => {
    const r = rnd(M[N.ai_back_mask]);
    if (r & 0x80) P.ai_turn_round(x);
    else ask(x, r >= 0x40 ? 3 : r >= 0x20 ? 8 : a);
  };
  P.ai_lower_if_opponent_low = a => { M[N.scratch_ce] = a; return low(theirs()) ? M[N.ai_low_answer + a] : a; };

  // --- the plans, by their number in ai_plan; each ends by clearing it
  const PLANS = ['', 'ai_plan_crouch_wait', 'ai_plan_move_0a', 'ai_plan_move_0e', 'ai_plan_move_09', 'ai_plan_crouch_spring',
    'ai_plan_move_06_or_18', 'ai_plan_0a_or_10', 'ai_plan_mixed', 'ai_plan_level_choice'];
  const last = (x, m) => { ask(x, m); M[N.ai_plan + x] = 0; };
  P.ai_plan_dispatch = x => {
    const plan = M[N.ai_plan + x];
    P.setWord(N.ai_plan_vector, P.word(N.ai_plan_handlers + 2 * plan));
    P[PLANS[plan]](x);
  };
  // crouch until the blow is spent, then sweep
  P.ai_plan_crouch_wait = x => {
    const o = M[N.opponent];
    const now = M[N.fighter_level + x] >= 7 ? M[N.fighter_frame + o] === 0x19 : M[N.fighter_move + o] === 1;
    if (now) last(x, 0x0A); else ask(x, 4);
  };
  P.ai_plan_move_0e = x => last(x, 0x0E);
  P.ai_plan_move_09 = x => last(x, 9);
  P.ai_plan_crouch_spring = x => { if (M[N.move_hold + x]) last(x, 7); else ask(x, 4); };
  P.ai_plan_mixed = x => {
    if (P.random_next() & 0x80) { M[N.ai_plan] = 5; P.ai_plan_crouch_spring(x); }   // fighter 0's plan, whoever's this is
    else P.ai_plan_move_06_or_18(x);
  };
  P.ai_plan_move_06_or_18 = x => last(x, P.random_next() & 0x80 ? 0x18 : 6);
  // the game compares with the byte 14 past fighter_facing (Y still holds the plan's offset), which
  // is fighter 0's move
  P.ai_plan_0a_or_10 = x => last(x, M[N.fighter_facing + x] === M[N.fighter_facing + 14] ? 0x0A : 0x10);
  P.ai_plan_move_0a = x => { if (mine(x) === 0x0A) M[N.ai_plan + x] = 0; else ask(x, 0x0A); };
  P.ai_plan_level_choice = x => {
    if (M[N.fighter_level + x] >= 7 && !(P.random_next() & 0x80)) { last(x, 0x0D); return; }
    M[N.ai_plan + x] = 1;
    P.ai_plan_crouch_wait(x);
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
