// What a spy finds in front of him: furniture and doors, the traps in them, the five items and the
// briefcase, the trapulator, the map and the trail of arrows.
(function (root) {
'use strict';
(root.SpyGroups = root.SpyGroups || {}).search = P => {
const { M, T, V } = P, neg = v => (v & 0x80) !== 0, shared = () => !neg(M[V.host]);

P.spy_room_ptr = x => P.room_ptr_y(M[V.room + x]);
P.room_ptr_y = P.room_ptr_x = r => P.point(0x1B, T.room_rec_lo, T.room_rec_hi, r);
P.other_room_ptr_y = P.other_room_ptr_x = r => P.point(0x1D, T.room_rec_lo, T.room_rec_hi, r);
// The object map's cell for a place in the room: col 0-50 across, z 0-24 deep, in page x
P.map_cell_at = (col, z) => P.ptr(0x19) + (M[T.map_across_offset + M[T.map_across_index + col]] + M[T.map_depth_offset + z] & 0xFF);
P.map_at_probe = x => { M[0x19] = 0; M[0x1A] = 6 + M[V.map_page + x]; return M[P.map_cell_at(M[V.probe_x] + 0x19 & 0xFF, M[V.to_z])]; };

// One place ahead. 1 for nothing there, 0 for something, which fire searches
P.look_ahead = x => {
  const f = M[V.facing + x];
  M[V.to_x] += M[T.probe_dx + f];
  const c = M[V.to_x] + 0x19 & 0xFF;
  M[V.at_x] = neg(c) ? 0 : Math.min(c, 0x32);
  M[V.to_z] += M[T.probe_dz + f];
  M[V.at_z] = neg(M[V.to_z]) ? 0 : Math.min(M[V.to_z], 0x18);
  M[0x19] = 0; M[0x1A] = 6 + M[V.map_page + x];
  const at = M[P.map_cell_at(M[V.at_x], M[V.at_z])];
  M[V.ahead + x] = at;
  if (at === 0 || at === 0xFF) return 1;
  M[0x0F] = at;
  if (!(M[V.fire + x] & 1)) return 0;
  if (at < 0x80) return shared() ? 1 : P.search_furniture(x, at - 1);
  let s = at & 7;
  if (s >= 6) s--;
  M[0x0F] = s;
  const link = M[P.rec(T.rec_door_link, s)];
  P.other_room_ptr_y(link & 0x7F);
  if (link >= 0x80) return P.search_door(x);
  if (s === 2 && M[V.room + x] === M[V.exit_room]) return P.exit_door(x);
  const trap = M[P.rec(T.rec_door_flags, s)] & 0xF0, held = M[V.held + x];
  if (trap) {                                      // disarmed by its remedy, or sprung
    M[0x0D] = trap;
    if (held !== (trap === 0x60 ? 2 : trap > 0x60 ? 3 : 1)) { M[V.action + x] = (trap >> 4) - 4 & 0xFF | 0xC0; P.score_event(4, x); }
    M[P.rec(T.rec_door_flags, s)] &= 0x0F;
    M[P.rec2(T.rec_opposite_flags, s)] &= 0x0F;
    x = P.drop_object(x);
    P.score_event(3, x);
    return P.toggle_door(x);
  }
  if (s < 4 && (held === 8 || held === 6)) {       // the gun or the bucket, set on both sides
    M[0x0D] = held << 4;
    M[P.rec(T.rec_door_flags, s)] |= M[0x0D];
    M[P.rec2(T.rec_opposite_flags, s)] |= M[0x0D];
    x = P.drop_object(x);
    P.trap_set(x);
    return P.end_search(x);
  }
  return P.search_door(x);
};
// The way out: for the briefcase with everything in it, or the guard comes
P.exit_door = x => {
  if (!P.has_everything(x)) {
    M[V.action + x] = M[V.guard + x] = 0xC1;
    x = P.drop_object(x);
    P.score_event(4, x);
  }
  return P.toggle_door(x);
};
P.search_door = x => {
  const s = M[0x0F], o = M[V.other];
  if (s === 2 && M[V.room + x] === M[V.exit_room]) return P.exit_door(x);
  if (M[V.doorway + x] === s) return P.end_search(x);
  if (shared()) { if (M[V.doorway + o] === s) return P.end_search(x); }
  else if ((M[P.rec(T.rec_door_link, s)] & 0x7F) === M[V.room + o] && M[T.door_trail_arrow + M[V.doorway + o]] === s) return P.end_search(x);
  P.sound(x, 2);
  return P.toggle_door(x);
};
P.toggle_door = x => {
  const s = M[0x0F], o = M[V.other], exit = s === 2 && M[V.room + x] === M[V.exit_room];
  if (!exit) M[P.rec2(T.rec_door_opposite, s)] ^= 0x80;
  const link = M[P.rec(T.rec_door_link, s)] ^= 0x80;
  if ((link & 0x7F) === M[V.room + o] && !(M[V.stun + o] | M[V.finished + o] | M[V.on_map + o]) && !shared() && !exit) P.draw_room(o);
  return P.end_search(x);
};
P.search_furniture = (x, s) => {
  M[0x0F] = s;
  const trap = M[P.rec(T.rec_furn_trap, s)], held = M[V.held + x];
  if (neg(trap)) {
    let remedy = (trap & 7) - 4;
    if (remedy >= 4) remedy--;
    const safe = remedy === held;
    if (!safe) M[V.action + x] = (trap & 7) - 4 & 0xFF | 0xC0;
    M[P.rec(T.rec_furn_trap, s)] = 0;
    x = P.drop_object(x);
    P.score_event(safe ? 3 : 4, x);
    return safe ? P.open_furniture(x) : P.end_search(x);
  }
  if (neg(held)) return P.open_furniture(x);
  if (held === 7) { P.tie_string(x); return P.end_search(x); }
  if (held === 4 || held === 5) {
    M[P.rec(T.rec_furn_trap, s)] = held | 0x80;
    x = P.drop_object(x);
    P.trap_set(x);
    return P.end_search(x);
  }
  M[V.slot] = s;
  if ((M[P.rec(T.rec_furn_contents, s)] & 3) === 2 ? held >= 0x0A : !neg(P.take_item(x))) return P.end_search(x);
  return P.open_furniture(P.drop_object(x));
};
P.open_furniture = x => {
  const s = M[0x0F], a = P.rec(T.rec_furn_contents, s), c = M[a];
  M[0x0D] = c;
  M[a] = c ^ 0x80;
  M[V.slot] = s;
  let snd = 4;
  if (neg(P.take_item(x))) { if ((M[0x0D] & 3) === 2) M[V.held + x] = M[0x0D] >> 2 & 3; else snd = 3; }
  P.sound(x, snd);
  return P.end_search(x);
};
P.end_search = x => { P.draw_room(x); P.spy_room_ptr(x); M[V.fire + x] = 0; return 0; };

// ---- the five items: 0 is the briefcase, which holds the other four
P.take_item = x => {
  let i = 0;
  while (i < 5 && !(M[V.item_room + i] === M[V.room + x] && M[V.item_place + i] === M[V.slot])) i++;
  if (i === 5) return !neg(M[V.held + x]) && M[V.held + x] >= 0x0A ? P.drop_item(x) : 0xFF;
  M[V.item] = i;
  if (i) P.add_to_briefcase(x, i);
  else for (let j = 4; j >= 1; j--) if (!neg(M[V.in_case + j])) P.add_to_briefcase(x, j);
  return P.hold_item(x);
};
P.add_to_briefcase = (x, i) => {
  const bit = M[T.item_bits + i - 1], o = M[V.other];
  M[0x223] = i;
  M[V.items + x] |= bit;
  if (M[V.items + o] & bit) { M[V.items + o] &= ~bit; P.score_event(2, M[V.spy]); }
};
P.hold_item = x => {
  P.sound(x, 4);
  const h = M[V.held + x];
  if (!neg(h)) { if (h >= 0x0A) return P.drop_item(x); x = P.drop_object(x); }
  M[V.held + x] = M[V.item] + 0x0A;
  M[V.item_place + M[V.item]] = x | 0x80;
  P.follow_briefcase();
  return 1;
};
P.drop_item = x => {
  const i = M[V.held + x] - 0x0A;
  M[V.item_room + i] = M[V.room + x]; M[V.item_place + i] = M[V.slot];
  x = P.check_full_briefcase(x);
  P.follow_briefcase();
  M[V.held + x] = 0xFF;
  return 1;
};
P.check_full_briefcase = x => {
  for (let i = 4; i >= 1; i--) if (M[V.item_room] === M[V.item_room + i] && M[V.item_place] === M[V.item_place + i]) M[V.in_case + i] = 1;
  for (let i = 4; i >= 1; i--) if (neg(M[V.in_case + i])) return x;
  const e = M[V.exit_room], o = M[V.other];
  P.point(0xE5, T.room_rec_lo, T.room_rec_hi, e);
  const a = P.ptr(0xE5) + M[T.rec_link_back];
  if (M[a] !== 0xFF) return x;
  M[a] = e;                                        // the exit shows itself
  if (shared() || M[V.finished + o] | M[V.stun + o] | M[V.on_map + o] || M[V.room + o] !== e) return x;
  P.draw_room(o);
  return M[V.spy];
};
P.follow_briefcase = () => {
  for (let i = 4; i >= 1; i--) if (!neg(M[V.in_case + i])) { M[V.item_room + i] = M[V.item_room]; M[V.item_place + i] = M[V.item_place]; }
};
P.drop_object = x => {
  const h = M[V.held + x];
  if (!neg(h) && h >= 0x0A) {                      // an item goes into a piece of furniture here
    M[V.item] = h - 0x0A;
    P.spy_room_ptr(x);
    let s;
    for (s = -1; s < 0;) {
      for (s = M[P.rec(T.rec_furn_count)]; ;) {
        const r = P.random();
        if (--s < 0) break;
        if (s && (r & 1)) continue;
        if ((M[P.rec(T.rec_furn_contents, s)] & 3) < 2) break;
      }
    }
    M[V.item_place + M[V.item]] = s; M[V.item_room + M[V.item]] = M[V.room + x];
    x = P.check_full_briefcase(x);
    P.follow_briefcase();
  } else if (h === 8) { M[0x9E + x] = 0xFF; P.redraw_string(x); }
  M[V.held + x] = 0xFF;
  return x;
};
P.trap_set = x => { P.score_event(1, x); M[V.traps + x]++; };
P.close_furniture = x => {
  P.spy_room_ptr(x);
  M[0x0D] = 0;
  for (let s = 2; s >= 0; s--) { const a = P.rec(T.rec_furn_contents, s); if (neg(M[a])) { M[a] &= 0x7F; M[0x0D]++; } }
  if (M[0x0D]) P.sound(M[V.spy], 3);
  return M[0x0D];
};
P.tie_string = x => {
  const s = M[0x0F];
  M[V.at_x] = M[P.rec(T.rec_furn_across, s)]; M[V.at_z] = M[P.rec(T.rec_furn_depth, s)];
  P.point(0xE5, T.furniture_rec_lo, T.furniture_rec_hi, M[P.rec(T.rec_furn_type, s)]);
  const shape = M[P.ptr(0xE5) + 3];
  M[0x0D] = M[T.object_shape_dx + shape]; M[0x10] = M[T.object_shape_dy + shape];
  const c = P.room_to_column(M[V.at_x], M[V.at_z]) + M[0x0D] + 4 & 0xFC;
  M[0x204 + x] = M[0x9E + x] = M[0x208 + x] = c;
  M[0x206 + x] = M[V.at_z] + M[0x10] + M[V.floor + x];
  M[0xA2 + x] = M[0x20A + x] = M[V.at_z] + M[V.floor + x] - 0x18;
  M[0xA0 + x] = 0xFF;
  M[V.held + x]++;
};

// ---- the trapulator: an arrow over six buttons, three across and two down
P.trapulator = function* (x) {
  if (M[V.trapulator + x] === 0x80) { M[0x200 + x] = M[0x202 + x] = 0; M[V.trapulator + x]++; M[V.arrow_wait + x] = 2; }
  if (P.dec(V.arrow_wait + x)) return yield* P.end_of_turn();
  M[V.arrow_wait + x] = 4;
  const f = M[T.stick_facing + (M[V.stick + x] & 0x0F)];
  if (f !== 0xFF) {
    M[V.at_x] = M[0x200 + x] + M[T.arrow_dcol + f];
    M[0x202 + x] = M[T.arrow_row_clamp + (M[0x202 + x] + M[T.arrow_drow + f] + 1 & 0xFF)];
    M[0x200 + x] = M[T.arrow_col_clamp + (M[V.at_x] + 1 & 0xFF)];
  }
  if (M[V.stick + x] & 0x10) M[V.trapulator + x] = 0x82;
  else if (M[V.trapulator + x] === 0x82) {
    const b = 2 * M[0x200 + x] + M[0x202 + x];
    if (b === 5) { yield* P.show_map(x); M[V.on_map + x] = 1; P.score_event(6, x); }
    else if (M[V.traps + x] > (2 * M[V.last_room] & 0xFF)) P.sound(x, 0x0B);
    else if (b !== 3) M[V.held + x] = M[T.button_objects + b];
    else if (!M[V.fuse + x]) { M[V.bomb_room + x] = M[V.room + x]; M[V.fuse + x] = 0xC8; }
    M[V.trapulator + x] = 1; M[V.fire + x] = 0;
  }
  yield* P.end_of_turn();
};

// ---- the map, one cell of 16 bytes a room, for the floor the spy is on
P.show_map = function* (x) {
  if (M[V.on_map + x]) {                           // his own room blinks
    M[0x239 + x] ^= 1;
    P.point(0x19, T.map_cell_lo, T.map_cell_hi, M[0x239 + x] + M[0x23F + x]);
    M[0xE5] = M[0x23B + x]; M[0xE6] = M[0x23D + x];
    P.copy_map_cell();
    return;
  }
  M[V.host] = M[V.other];
  yield* P.monitor_off();
  M[V.host] = 0xFF;
  P.draw_map(x);
};
P.draw_map = x => {
  const lv = M[V.level];
  P.point(0x17, T.visited_list_lo, T.visited_list_hi, x);
  P.point(0x15, T.level_map_lo, T.level_map_hi, lv);
  M[0x235] = M[T.map_rows + lv]; M[0x236] = M[T.map_columns + lv];
  const at = (M[T.map_origin_lo + x] | M[T.map_origin_hi + x] << 8) + (M[T.map_origin_dx_lo + lv] | M[T.map_origin_dx_hi + lv] << 8);
  P.setPtr(0xE5, at); P.setPtr(0xE7, at);
  M[0x234] = (M[V.upstairs + x] & 1) << 7;
  for (;;) {
    P.count('place');
    P.map_room(x);
    P.setPtr(0xE5, P.ptr(0xE5) + 0x10);
    if (!neg(P.dec(0x236))) { M[0x234]++; continue; }
    if (neg(P.dec(0x235))) return;
    M[0x234] = (M[0x234] & 0xF0) + 0x10;
    P.setPtr(0xE7, P.ptr(0xE7) + 0x140); P.setPtr(0xE5, P.ptr(0xE7));
    M[0x236] = M[T.map_columns + lv];
  }
};
P.copy_map_cell = () => { const from = P.ptr(0x19), to = P.ptr(0xE5); for (let i = 0; i < 16; i++) M[to + i] = M[from + i]; };
P.map_room = x => {
  const codes = P.ptr(0x15);
  let r = M[V.last_room];
  while (r >= 0 && M[codes + r] !== M[0x234]) r--;
  if (r < 0) return;
  M[0x0F] = r;
  let dot = 0;
  for (let i = 4; i >= 0 && !dot; i--) { const p = M[V.item_place + i]; if ((neg(p) ? M[V.room + (p & 1)] : M[V.item_room + i]) === r) dot = 2; }
  const cell = M[P.ptr(0x17) + r] + dot & 0xFF;
  if (r === M[V.room + x]) { M[0x23B + x] = M[0xE5]; M[0x23D + x] = M[0xE6]; M[0x23F + x] = cell & 2; }
  P.point(0x19, T.map_cell_lo, T.map_cell_hi, cell);
  P.copy_map_cell();
};

// ---- the trail of arrows under a spy's room: ten, each the way back
P.clear_trail = x => { M[V.trail_at + x] = 0; P.point(0xE5, T.trail_list_lo, T.trail_list_hi, x); const a = P.ptr(0xE5); for (let i = 9; i >= 0; i--) M[a + i] = 0xFF; };
P.trail_step = (x, link) => {
  const back = M[T.door_trail_arrow + (link >> 2)];
  M[0x0D] = back;
  P.point(0xE5, T.trail_list_lo, T.trail_list_hi, x);
  const list = P.ptr(0xE5), last = M[list + M[V.trail_at + x]];
  if (!neg(last) && M[T.trail_opposite + last] === back) { M[list + M[V.trail_at + x]] = 0xFF; P.trail_prev(x); }   // retracing his steps
  else { P.trail_next(x); M[list + M[V.trail_at + x]] = back; }
  P.draw_trail(x);
};
P.trail_next = x => { const n = M[V.trail_at + x] + 1; M[V.trail_at + x] = n < 10 ? n : 0; };
P.trail_prev = x => { const n = M[V.trail_at + x] - 1; M[V.trail_at + x] = n >= 0 ? n : 9; };
P.draw_trail = x => {
  M[7] = x;
  if (M[V.level] >= 4) return;
  P.count('trail');
  P.point(0xE5, T.trail_list_lo, T.trail_list_hi, x);
  const list = P.ptr(0xE5);
  for (let d = 9; d >= 0; d--) {
    const e = M[list + M[V.trail_at + x]], g = neg(e) ? 6 : e, glyph = M[T.trail_glyph_lo + g] | M[T.trail_glyph_hi + g] << 8;
    const to = (M[T.trail_strip_lo + x] | M[T.trail_strip_hi + x] << 8) + 16 * d;
    P.setPtr(T.tr_glyph_op_lo, glyph); P.setPtr(T.trail_glyph2_lo, glyph + 5);
    P.setPtr(T.trail_dest_lo, to); P.setPtr(T.trail_dest2_lo, to + 8);
    for (let i = 4; i >= 0; i--) { M[to + i] = M[glyph + i]; M[to + 8 + i] = M[glyph + 5 + i]; }
    P.trail_prev(x);
  }
  M[0x0D] = 0xFF;
};
P.blank_trail = x => {
  P.point(T.blank_dest_lo, T.trail_strip_lo, T.trail_strip_hi, x);
  const to = P.ptr(T.blank_dest_lo);
  for (let c = 0; c < 0xA0; c += 8) for (let i = 0; i < 5; i++) M[to + c + i] = 0x55;
};
};
})(typeof window !== 'undefined' ? window : globalThis);
