// What a spy does with his turn: walking and climbing, doors, fights, the traps and the deaths.
(function (root) {
'use strict';
(root.SpyGroups = root.SpyGroups || {}).spies = P => {
const { M, T, V } = P, neg = v => (v & 0x80) !== 0, shared = () => !neg(M[V.host]);

P.spy_action = function* (x) {
  const a = M[V.action + x];
  M[0x0D] = a;
  if (neg(a)) return yield* ((a & 0x40) ? P.spy_action_start(x) : P.spy_action_step(x));
  if (!a) return yield* P.spy_walk(x);
  if (a < 2) return yield* P.spy_sinking(x);
  // the water bucket's nine steps of four turns
  if (neg(P.dec(V.wait + x))) {
    M[V.wait + x] = 3;
    if (neg(P.dec(V.step + x))) { M[V.action + x]--; P.draw_room(x); return yield* P.spy_sinking(x); }
    const s = M[V.step + x];
    P.store(V.flash + x, M[T.seq9_flash + s]);
    P.sound(x, M[T.seq9_sound + s]);
  }
  const n = 2 * M[V.step + x];
  M[0x0D] = n;
  yield* P.set_frame(x, M[T.seq9_frames + x + n]);
};
// The angel: up a line every other turn until it leaves the room, then the stun
P.spy_sinking = function* (x) {
  if (neg(P.dec(V.wait + x))) { M[V.wait + x] = 1; M[V.height + x]--; }
  M[0x0D] = M[V.floor + x] - 0x0E;
  if ((M[V.floor + x] + M[V.depth + x] + M[V.height + x] & 0xFF) >= M[0x0D]) {
    P.sound(x, 0x10);
    return yield* P.set_frame(x, M[T.sink_frame + x] + (M[V.wait + x] & 1));
  }
  P.shift_rows(x, M[V.depth + x] + 0x0E);
  M[V.action + x] = 0;
  P.leave_shared_room();
  M[V.host] = M[V.other];
  yield* P.monitor_off();
  x = M[V.spy];
  M[V.host] = 0xFF;
  M[V.stun_left + x] = 0x90;
  M[V.stun + x]++;
  const out = P.irq(V.clock_out + x);
  if (out) {
    M[V.finished + x] = out;
    M[V.row] = M[T.out_of_time_row + x]; M[V.col] = 0x1A;
    P.draw_string(0x12);
  }
  yield* P.end_of_turn();
};
P.spy_action_start = function* (x) {
  const kind = M[V.action + x] & 7;
  M[V.action + x] &= 0xBF;
  M[V.held + x] = M[T.action_start_frame + x];
  M[V.step + x] = 8; M[V.wait + x] = 0x0C;
  if (shared()) {
    if (M[V.recopy + x]) P.restore_room(x); else if (M[V.recopy + M[V.other]]) P.restore_room(M[V.other]);
    M[V.recopy] = M[V.recopy + 1] = 0; M[V.drawn] = 1;
    P.draw_spies(M[V.front]); P.draw_spies(M[V.front] ^ 1);
  } else if (M[V.recopy + x]) {
    P.restore_room(x); P.draw_spies(x);
    M[V.recopy + x] = 0; M[V.drawn] = 1;
  }
  if (kind === 1) { M[V.facing + x] += 6; M[V.wait + x] = 2; return yield* P.action_frame(x); }
  P.bake_spy(x);
  M[0x242] = shared() && kind >= 2 && kind < 5 ? 1 : 0;
  yield* P.action_frame(x);
};
P.spy_action_step = function* (x) {
  if (!neg(P.dec(V.wait + x))) return yield* P.action_frame(x);
  const kind = M[V.action + x] & 7;
  if (!neg(M[V.held + x])) {                       // it goes off
    M[V.frozen + M[V.other]] = 0x28;
    M[V.held + x] = 0xFF;
    P.sound(x, M[T.action_sounds + kind]);
    if (kind === 1) { M[V.step + x]--; return yield* P.spy_anim_start(x, 0xFF); }
  }
  if (kind === 1) {                                // thrown by the spring or the guard
    M[V.wait + x] = 0;
    if (M[V.step + x] === 7) return yield* P.spy_anim_step(x);
    P.sound(x, 0x0F);
    P.store(V.flash, 0x84);                        // the screen shakes
    M[V.facing + x] -= 6;
    M[V.walking + x] = 0;
    P.guard_done(x);
    return yield* P.action_end(x, 1);
  }
  if (neg(P.dec(V.step + x))) {
    M[0x242] = 0;
    if (kind !== 2) return yield* P.action_end(x, 1);
    P.store(V.flash + x, 4);
    M[V.step + x] = 8;
    return yield* P.action_end(x, 2);
  }
  M[V.wait + x] = 2;
  const s = M[V.step + x];
  if (kind === 3 && (s & 1)) P.sound(x, 9);
  if (kind === 0) P.store(V.flash, 0x82);
  const y = 8 * kind + s;
  M[0xEB] = M[0x11] = M[0x12] = 0;
  if (y >= 0x20 && y < 0x28) {                     // the gun jumps on its string
    M[0x11] = M[T.bounce_base + y]; M[0x12] = M[T.bounce_height_base + y];
    if (y & 1) P.sound(x, 9);
  }
  M[V.at_x] = M[V.across + x]; M[V.at_z] = M[V.depth + x];
  P.draw_shape(x, M[T.action_frames + y]);
  yield* P.action_frame(x);
};
P.action_end = function* (x, state) {              // $6AC4
  M[V.action + x] = M[V.wait + x] = state;
  P.draw_room(x);
  yield* P.action_frame(x);
};
const standing = (x, facing) => M[T.stand_frames + (facing + M[T.spy_frame_base + x] & 0xFF)];
P.action_frame = function* (x) {
  const f = M[V.facing + x];
  M[V.standing + x] = standing(x, f < 4 ? f : 1);
  yield* P.set_frame(x, M[V.standing + x]);
};

P.spy_walk = function* (x) {
  if (M[V.frozen + x]) return yield* P.set_frame(x, M[T.flinch_frame + x] + (M[V.frozen + x] >> 1 & 1));
  const c = M[V.climbing + x];
  if (c) {
    if (c === M[V.facing + x]) return yield* P.spy_anim_step(x);
    M[V.facing + x] = c;
    return yield* P.spy_anim_start(x, 0xFF);
  }
  if (!M[V.fire + x]) M[V.trapulator + x] = 1;
  const down = !(M[V.stick + x] & 0x10);
  if (neg(M[V.fire + x])) {
    if (down) {
      M[V.fire + x] = 1;
      if (shared()) return yield* P.walk_by_stick(x);
      if (M[V.held + x] === 0xFF && M[T.stick_facing + (M[V.stick + x] & 0x0F)] === 0xFF) {   // the second press opens it
        if (neg(P.dec(V.trapulator + x))) { M[V.trapulator + x] = 0x80; return yield* P.trapulator(x); }
      } else M[V.trapulator + x] = 1;
    }
  } else if (!down) M[V.fire + x] = 0x80;
  if (M[V.hits + x] >= 0x0A) {                     // knocked out
    M[V.hits + x] = 0;
    P.score_event(5, x);
    M[V.frozen + M[V.other]] = 0x28;
    P.score_event(0, M[V.other]);
    return yield* P.action_end(M[V.spy], 1);
  }
  if (!neg(M[V.hit_frame + x])) return yield* P.spy_move(x);
  if (M[V.hits + x] && P.dec(V.hit_fade + x) === 0) { M[V.hits + x]--; M[V.hit_fade + x] = 0x19; }
  if (shared() && !neg(M[V.fire + x])) return yield* P.spy_move(x);
  yield* P.walk_by_stick(x);
};
// Fighting: the stick thrown from one side to the other swings the club
P.spy_move = function* (x) {
  M[0x10] = M[V.across] + 0x19;
  const b = M[V.across + 1] + 0x19 & 0xFF, right = b >= M[0x10];
  M[V.fight_facing] = right ? 0 : 2; M[V.fight_facing + 1] = right ? 2 : 0;
  let gap = b - M[0x10] & 0xFF;
  if (neg(gap)) gap = -gap;
  M[4] = gap;
  let a;
  if (neg(M[V.hit_frame + x]) && (M[V.fire + x] & 1)) {
    M[V.fire + x] = 0; M[0x0D] = 0xFF; M[V.swing_way + x] = 1; a = 1;
  } else {
    M[V.walking + x] = 0;
    M[V.facing + x] = M[V.fight_facing + x];
    if (!neg(M[V.hit_frame + x])) {
      if (P.dec(V.hit_time + x)) return yield* P.set_frame(x, M[V.hit_frame + x]);
      M[V.hit_frame + x] = 0xFF;
      if (neg(M[V.fire + x])) return yield* P.walk_by_stick(x);
    }
    a = M[T.stick_move + (M[V.stick + x] & 0x0F)];
    M[0x0D] = a;
    const was = M[V.swing_way + x];
    if (a && a !== was) {
      M[V.swing_way + x] = a;
      if (was && Math.abs(was - a) === 2) P.swing_club(x, a);
    }
  }
  const i = (4 * a & 0xFF) + M[V.fight_facing + x] + x & 0xFF, f = M[T.move_frames + i], d = M[0x0D];
  M[0x10] = x;
  if (f !== M[V.swing_frame + x] && d) { if (!neg(d)) P.sound(x, 0x0E); M[V.swing_frame + x] = f; }
  yield* P.set_frame(x, M[V.swing_frame + x]);
};
P.swing_club = (x, way) => {
  const i = 4 * way + M[V.fight_facing + x] + x, hit = M[T.swing_frames + i], o = M[V.other];
  M[0x10] = x;
  if (hit === 0xFF) return;
  M[0x10] = hit; M[0x12] = M[T.swing_depth + i];
  if (!P.club_in_reach(x) || M[V.hit_frame + o] === hit) return;
  M[V.hit_frame + o] = hit; M[V.hit_time + o] = 6; M[V.hit_fade + o] = 0x19;
  P.sound(o, 0x0F);
  M[V.hits + o]++;
  P.score_event(7, o);
};
P.club_in_reach = x => Math.abs(M[V.depth + x] - M[V.depth + M[V.other]]) < 3 && M[T.club_reach + ((M[V.depth + x] >> 1 & 0xFE) | M[0x12])] >= M[4];

P.walk_by_stick = function* (x) {
  const f = M[T.stick_facing + (M[V.stick + x] & 0x0F)];
  if (f === 0xFF) {                                // the stick at rest
    const g = M[V.facing + x];
    M[V.standing + x] = M[V.frame + x] = standing(x, g < 4 ? g : 1);
    M[V.to_x] = M[V.probe_x] = M[V.across + x];
    M[V.to_z] = M[V.probe_z] = M[V.depth + x];
    M[V.to_y] = M[V.height + x];
    if (P.map_at_probe(x) === 0x85) {              // over the hole, open
      M[0x0F] = 5;
      if (neg(M[P.rec(T.rec_link_down)])) return yield* P.door_or_ladder(x);
    }
    return yield* P.draw_turn(x);
  }
  M[0x0D] = f;
  M[V.trapulator + x] = 1;
  const was = M[V.facing + x];
  if (f === was && M[V.walking + x]) { M[V.standing + x] = 0xFF; return yield* P.spy_anim_step(x); }
  M[V.facing + x] = f;
  let first = 0xFF;
  if (was < 4) { const t = M[T.fight_turn + 4 * was + f]; if (t !== 0xFF) first = standing(x, t); }
  yield* P.spy_anim_start(x, first);
};
P.spy_anim_start = function* (x, first) {
  M[V.first_frame] = first;
  M[V.standing + x] = M[V.walking + x] = 0xFF;
  P.point(0x13, T.anim_seq_lo, T.anim_seq_hi, M[V.facing + x]);
  const s = P.ptr(0x13);
  M[V.seq_len + x] = M[s]; M[V.seq_step + x] = 0;
  M[V.seq_frames + x] = M[s + 1] + M[T.anim_frame_base + x];
  M[V.seq_across + x] = M[s + 2]; M[V.seq_height + x] = M[s + 3]; M[V.seq_depth + x] = M[s + 4];
  yield* P.spy_anim_step(x);
};
P.spy_anim_step = function* (x) {
  if (M[V.standing + x] !== 0xFF) return yield* P.set_frame(x, M[V.standing + x]);
  if (M[V.first_frame] !== 0xFF) return yield* P.set_frame(x, M[V.first_frame]);
  if (neg(P.dec(V.seq_step + x))) M[V.seq_step + x] = M[V.seq_len + x];
  P.point(0x13, T.step_depth_lo, T.step_depth_hi, M[V.seq_depth + x]);
  let v = M[V.depth + x] + M[P.ptr(0x13) + M[V.seq_step + x]] & 0xFF;
  M[V.to_z] = neg(v) ? 0 : Math.min(v, 0x18);
  P.point(0x13, T.step_across_lo, T.step_across_hi, M[V.seq_across + x]);
  v = M[V.across + x] + M[P.ptr(0x13) + M[V.seq_step + x]] & 0xFF;
  if (neg(v) ? v >= 0xE7 : v < 0x1A) M[V.to_x] = v;
  else {                                           // past a side wall: the room beyond its door
    const left = neg(v), link = M[left ? T.rec_door_link : T.rec_link_right];
    M[V.to_x] = left ? 0x15 : 0xEB;
    if (!P.door_leads_to_other(x, link)) { P.shift_columns(x, left ? 0x0E : 0xF2); yield* P.change_room(x, link); }
  }
  yield* P.spy_climb_step(x);
};
P.spy_climb_step = function* (x) {
  P.point(0x13, T.step_height_lo, T.step_height_hi, M[V.seq_height + x]);
  const v = M[V.height + x] + M[P.ptr(0x13) + M[V.seq_step + x]] & 0xFF, c = M[V.climbing + x];
  if (!c) { M[V.to_y] = v; return yield* P.spy_step_done(x); }
  M[0x0D] = v;
  M[V.doorway + x] = neg(v) ? 4 : 5;
  let off = false;                                 // off the ladder and on to the floor
  if (c === 5) {                                   // down the hole
    if (neg(v)) { if (v < 0xFD) M[V.to_y] = v; else off = true; }
    else if (v < 0x18) M[V.to_y] = v;
    else {
      const link = M[T.rec_link_down];
      if (P.door_leads_to_other(x, link)) M[V.climbing + x] = 4;
      else { yield* P.change_room(x, link); M[V.upstairs + x] = 0; P.set_height(x, 0xF2); M[V.to_y] = 0xF2; }
    }
  } else if (!neg(v)) { if (v >= 5) M[V.to_y] = v; else off = true; }
  else {                                           // up the ladder
    const link = M[T.rec_link_up];
    if (v < 0xF2 && !P.door_leads_to_other(x, link)) {
      yield* P.change_room(x, link); M[V.upstairs + x] = 1; P.set_height(x, 0x18); M[V.to_y] = 0x18;
    } else if (v < 0xF2 || !neg(M[P.rec(T.rec_link_up)])) { M[V.climbing + x] = 5; M[V.to_y] = M[0x0D]; }
    else M[V.to_y] = v;
  }
  if (off) {
    M[V.to_z] = Math.min(M[V.to_z] + 5, 0x18);
    M[V.facing + x] = 1; M[V.climbing + x] = 0; M[V.walking + x] = 0; M[V.to_y] = 0;
  }
  yield* P.spy_step_done(x);
};
P.spy_step_done = function* (x) {
  P.near_other_spy(x, 0);
  M[V.probe_x] = M[V.to_x]; M[V.probe_z] = M[V.to_z];
  const at = P.map_at_probe(x);
  M[0x0D] = at;
  if (M[V.climbing + x]) return yield* P.store_position(x);
  M[V.doorway + x] = 0xFF;
  if (!at) return yield* P.walk_redraw(x);
  if (at < 0x80 || at === 0xFF) return yield* P.stand_frame(x);
  const s = at & 7;
  if (s === 6) return yield* P.walk_redraw(x);
  M[0x0F] = s;
  if (neg(M[P.rec(T.rec_door_link, s)])) return yield* P.door_or_ladder(x);
  yield* (s < 4 ? P.stand_frame(x) : P.walk_redraw(x));
};
const allItems = () => [4, 3, 2, 1].every(i => !neg(M[V.in_case + i]));
P.has_everything = x => M[V.held + x] === 0x0A && allItems();
P.door_or_ladder = function* (x) {
  const s = M[0x0F], o = M[V.other];
  M[V.doorway + x] = s;
  if (s < 2) return yield* P.door_clip(x, s);
  if (s >= 4) {
    // one spy at a time on a ladder, from either end
    if ((shared() || (M[P.rec(T.rec_door_link, s)] & 0x7F) === M[V.room + o]) && M[V.climbing + o]) return yield* P.stand_frame(x);
    if (M[V.facing + x] >= 6) return yield* P.stand_frame(x);
    if (!M[V.climbing + x]) {
      M[V.climbing + x] = s;
      M[V.to_z] = M[T.door_depth + s];
      M[V.to_x] = M[P.rec(T.rec_door_place, s)];
    }
    return yield* P.store_position(x);
  }
  if (s === 2 && M[V.room + x] === M[V.exit_room]) {
    if (P.has_everything(x)) return yield* P.escape_to_airport(x);
    M[V.action + x] = M[V.guard + x] = 0xC1;       // the guard
    P.score_event(4, x);
    return yield* P.stand_frame(x);
  }
  M[V.to_z] = M[T.door_step_depth + s];
  const link = M[T.rec_door_link + s];
  if (P.door_leads_to_other(x, link)) return yield* P.stand_frame(x);
  yield* P.change_room(x, link);
  M[V.box_top + x] = M[V.box_bottom + x] = M[V.to_z] + M[V.floor + x] + 0x0A;
  yield* P.store_position(x);
};
P.door_clip = function* (x, s) {
  const c = M[P.rec(T.rec_door_mark, s)];
  if (s) M[V.clip_right + x] = c + 4; else M[V.clip_left + x] = c;
  yield* P.store_position(x);
};
P.stand_frame = function* (x) {
  if (M[V.facing + x] >= 6) M[V.step + x]--;
  M[V.standing + x] = standing(x, M[V.facing + x]);
  yield* P.set_frame(x, M[V.standing + x]);
};
P.walk_redraw = function* (x) {
  M[V.clip_right + x] = M[V.clip_left + x] = 0;
  if (P.close_furniture(x)) { P.draw_room(x); P.spy_room_ptr(x); }
  yield* P.store_position(x);
};
P.store_position = function* (x) {
  M[V.across + x] = M[V.to_x]; M[V.height + x] = M[V.to_y]; M[V.depth + x] = M[V.to_z];
  P.point(0x13, T.step_frames_lo, T.step_frames_hi, M[V.seq_frames + x]);
  const s = M[V.seq_step + x];
  if ((s === 4 || s === 3 || s === 1) && P.irq(V.sfx + x) !== 0x12) P.sound(x, 1);   // a footstep
  yield* P.set_frame(x, M[P.ptr(0x13) + s]);
};
P.set_frame = function* (x, f) { M[V.frame + x] = f; yield* P.draw_turn(x); };
P.draw_turn = function* (x) {                      // $7056
  if (M[V.recopy + x]) { P.restore_room(x); M[V.recopy + x] = 0; M[V.drawn] = 1; }
  if (neg(M[V.action + x])) {
    if ((M[V.action + x] & 7) !== 1) return yield* P.search_target();
    M[0x0D] = x;
    M[V.frame + x] = M[T.action_frames_spy + 2 * (M[V.facing + x] - 6 & 7) + x];
  }
  const h = M[V.height + x];
  M[V.clip_bottom + x] = h && !neg(h) ? M[V.floor + x] + 0x11 : 0;
  if (M[V.held + x] === 8) {                       // the string follows his hand
    M[0xA6 + x] = M[V.screen_x + x]; M[0xAA + x] = M[V.screen_y + x] - 0x0D;
    P.sound(x, 0x0A);
    P.redraw_string(x);
  }
  P.draw_spies(x);
  if (!M[V.airport]) yield* P.search_target();
};
P.search_target = function* () {
  const x = M[V.spy];
  if (!neg(M[V.action + x])) {
    M[V.to_x] = M[V.across + x]; M[V.to_z] = M[V.depth + x];
    if (M[V.fire + x] & 1) { if (P.look_ahead(x) && P.look_ahead(x)) P.drop_object(x); }
    else if (P.look_ahead(x) && P.look_ahead(x)) M[V.near + x] = 0;
    else if (!M[V.near + x]) { M[V.near + x] = 1; P.sound(x, 6); P.store(V.flash + x, 2); }
  }
  yield* P.end_of_turn();
};

// ---- between rooms
P.door_leads_to_other = (x, link) => {
  M[0x0F] = link;
  const o = M[V.other];
  if (M[V.stun + o] | M[V.finished + o]) return 0;
  return (M[P.ptr(0x1B) + link] & 0x7F) === M[V.room + o] ? P.too_near(x) : 0;
};
P.near_other_spy = (x, y) => { M[0x0F] = y; return shared() ? P.too_near(x) : 0; };
P.too_near = x => {                                // $752C: within 4 across and 1 deep, he stays where he is
  const a = M[V.action + x], o = M[V.other];
  if (a && (!neg(a) || (a & 7) === 1)) return 0;
  M[V.at_x] = M[V.to_x] + 0x19; M[0x0E] = M[V.across + o] + 0x19;
  if (Math.abs(M[V.at_x] - M[0x0E]) >= 5 || Math.abs(M[V.to_z] - M[V.depth + o]) >= 2) return 0;
  M[V.to_x] = M[V.across + x]; M[V.to_z] = M[V.depth + x]; M[V.to_y] = M[V.height + x];
  return 1;
};
P.change_room = function* (x, link) {
  const o = M[V.other];
  if (M[V.held + x] === 8) { M[V.held + x] = 0xFF; M[0x9E + x] = 0xFF; P.redraw_string(x); }
  M[V.room + x] = M[P.ptr(0x1B) + link] & 0x7F;
  P.trail_step(x, link);
  P.point(0x15, T.visited_list_lo, T.visited_list_hi, x);
  M[P.ptr(0x15) + M[V.room + x]] = 1;
  if (M[V.room + x] === M[V.room + o] && !M[V.stun + o] && !M[V.stun + x]) return yield* P.enter_shared_room();
  P.leave_shared_room();
  P.draw_room(M[V.spy]);
  P.spy_room_ptr(M[V.spy]);
};
P.enter_shared_room = function* () {
  M[V.host] = M[V.other];
  P.drop_object(0); P.drop_object(1);
  M[V.trapulator] = M[V.trapulator + 1] = 1;
  for (const v of [V.fire, V.on_map, V.recopy]) M[v] = M[v + 1] = 0;
  P.copy_shared_backdrop();
  yield* P.monitor_off();
  const x = M[V.spy];
  P.draw_room(x);
  M[V.map_page + x] = M[V.map_page + M[V.other]];
  M[V.floor + x] = M[T.floor_line + M[V.other]];
  M[V.box_top + x] += M[T.shared_row_shift + x]; M[V.box_bottom + x] += M[T.shared_row_shift + x];
  M[V.front] = M[V.front_was] = M[V.depth] < M[V.depth + 1] ? 1 : 0;
};
P.leave_shared_room = () => {
  if (!shared()) return;
  const host = M[V.host] === M[V.spy], g = host ? M[V.other] : M[V.spy];
  M[0x0D] = host ? 0 : 1;
  M[V.front] = M[V.host] = 0xFF;
  M[V.floor + g] = M[T.floor_line + g];
  M[V.map_page + g] = g;
  M[V.box_top + g] -= M[T.shared_row_shift + g]; M[V.box_bottom + g] -= M[T.shared_row_shift + g];
  P.draw_room(M[V.other]);
};
P.set_height = (x, h) => { M[0x0D] = h; P.shift_rows(x, h - M[V.height + x]); };
P.shift_rows = (x, d) => { M[0x0F] = d; M[V.box_top + x] += d; M[V.box_bottom + x] += d; };
P.shift_columns = (x, d) => { M[0x0D] = d; M[V.box_left + x] += d; M[V.box_right + x] += d; };
P.guard_done = x => {
  M[V.guard + x] = 0;
  P.room_ptr_y(M[V.exit_room]);
  const a = P.rec(T.rec_link_back);
  if (neg(M[a]) && M[a] !== 0xFF) M[a] &= 0x7F;
  P.sound(x, 2);
  P.spy_room_ptr(x);
};

// ---- the score
P.score_event = (cause, x) => {
  M[7] = x;
  const pts = M[T.score_points + cause], bcd = v => (v >> 4) * 10 + (v & 15), put = n => { M[V.score_lo + x] = (n % 100 / 10 | 0) << 4 | n % 10; n = n / 100 | 0; M[V.score_hi + x] = (n % 100 / 10 | 0) << 4 | n % 10; };
  const was = bcd(M[V.score_hi + x]) * 100 + bcd(M[V.score_lo + x]);
  if (!neg(M[T.score_sign + cause])) {
    const n = was + bcd(pts);
    put(n % 10000);
    if (n > 9999) { if (neg(M[V.score_neg + x])) M[V.score_neg + x] = 0; else M[V.score_hi + x] = 0x99; }
  } else {
    const n = was - bcd(pts);
    put((n + 10000) % 10000);
    if (n < 0) { if (neg(M[V.score_neg + x])) M[V.score_hi + x] = 0; else M[V.score_neg + x] = 0x80; }
  }
  // the time, added to what tick_clock has still to pay: bit 7 set to take away
  const p = P.irq(V.penalty + x), t = (neg(p) ? -(p & 0x7F) : p) + M[T.score_time + cause] & 0xFF;
  P.store(V.penalty + x, neg(t) ? -t & 0xFF | 0x80 : t);
};
};
})(typeof window !== 'undefined' ? window : globalThis);
