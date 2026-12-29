// The embassy: built at random for each game, and each room drawn from its record into the backdrop
// with its map of what stands where.
(function (root) {
'use strict';
(root.SpyGroups = root.SpyGroups || {}).rooms = P => {
const { M, T, V } = P, neg = v => (v & 0x80) !== 0;
const rec = (f, i) => M[P.rec(f, i)], set = (f, i, v) => { M[P.rec(f, i)] = v; }, set2 = (f, i, v) => { M[P.rec2(f, i)] = v; };

P.build_embassy = () => {
  const lv = M[V.level] & 7;
  M[0x241] = M[T.item_chance + lv];
  P.point(0x13, T.level_layout_lo, T.level_layout_hi, lv);
  P.point(0xE7, T.exit_choice_lo, T.exit_choice_hi, lv);
  M[V.exit_room] = M[P.ptr(0xE7) + (P.random() & 3)];
  const n = M[0x0C] = M[T.level_rooms + lv];
  M[V.last_room] = n - 1;
  M[V.room] = M[V.room + 1] = M[V.upstairs] = M[V.upstairs + 1] = 0;
  M[0xEF20] = M[0xEF50] = 1;
  for (let r = 0; r < n; r++) { M[0x0A] = r; P.count('room'); P.room_doors(r); }
  for (let r = 0; r < n; r++) { M[0x0A] = r; P.count('room'); P.room_places(r); }
  for (let r = 0; r < n; r++) { M[0x0A] = r; do P.count('furnish'); while (!P.furnish_room(r)); }
  P.hide_items(n);
  if (!M[V.show_airport]) { P.room_ptr_y(M[V.exit_room]); set(T.rec_link_back, 0, 0xFF); }
};
// A room's six links from the level's layout, its colour, and every door shut and untrapped
P.room_doors = r => {
  P.room_ptr_x(r);
  const row = P.ptr(0x13);
  for (let s = 0; s < 6; s++) set(T.rec_door_link, s, s === 2 && r === M[V.exit_room] ? r : M[row + s]);
  M[0x10] = rec(T.rec_link_down, 0) === 0xFF ? 0x8F : 0x0F;
  set(T.rec_colour, 0, M[T.room_colours + (P.random() & 0x1F)] & M[0x10]);
  for (let s = 5; s >= 0; s--) { set(T.rec_door_place, s, 0x80); set(T.rec_door_flags, s, 4); }
  P.setPtr(0x13, row + M[T.layout_stride]);
};
// Each door's place along its wall, the same on both sides, and where its frame is on the screen
P.room_places = r => {
  P.room_ptr_x(r);
  for (let s = 5; s >= 0; s--) {
    if (rec(T.rec_door_place, s) !== 0x80) continue;
    M[0x10] = s === 2 && r === M[V.exit_room] ? 1 : 0;
    const link = rec(T.rec_door_link, s);
    if (link === 0xFF) continue;
    P.other_room_ptr_y(link & 0x7F);
    const p = P.random() & 3;
    set(T.rec_door_flags, s, p);
    if (!M[0x10]) set2(T.rec_opposite_flags, s, p);
    const at = M[(s < 2 ? T.door_place_side : T.door_place_back) + p];
    set(T.rec_door_place, s, at);
    if (!M[0x10]) set2(T.rec_opposite_place, s, at);
  }
  for (let s = 5; s >= 0; s--) set(T.rec_door_mark, s, P.door_screen_pos(s, rec(T.rec_door_place, s)) & 0xFC);
};
// For a side door the screen's column, for the others the line
P.door_screen_pos = (s, place) => (s < 2 ? P.room_to_column(M[T.door_depth + s], place) : M[T.door_depth + s] + M[V.floor + M[7]] & 0xFF);
// Up to three pieces of furniture, one a wall, where the door leaves room. False when none of them
// is free of a remedy: the room is done again
P.furnish_room = r => {
  P.room_ptr_x(r);
  M[0x0B] = 0;
  for (let w = 2; w >= 0; w--) {
    M[0x0E] = w;
    P.point(0x17, T.furniture_place_lo, T.furniture_place_hi, w);
    let f = rec(T.rec_door_flags, w);
    if (w === 2 && f === 4) { f = rec(T.rec_door_flags, 4); if (f === 4) f = rec(T.rec_door_flags, 5); }   // no back door: the ladder's place, or the hole's
    M[0x0D] = f << (w === 2 ? 3 : 2);
    const and = M[T.furniture_random_mask + w], place = M[P.ptr(0x17) + ((P.random() & and) + M[0x0D] & 0xFF)];
    if (place === 0xFF) continue;
    M[0x0D] = place;
    const type = (M[V.rnd] & and) + M[T.furniture_type_base + w] & 0xFF;
    M[0x0F] = type;
    P.point(0x17, T.furniture_rec_lo, T.furniture_rec_hi, type);
    const wall = M[P.ptr(0x17)];
    M[V.at_x] = w < 2 ? wall : place; M[V.at_z] = w < 2 ? place : wall;
    const i = M[0x0B]++;
    set(T.rec_furn_type, i, type);
    set(T.rec_furn_across, i, M[V.at_x]); set(T.rec_furn_depth, i, M[V.at_z]);
    set(T.rec_furn_contents, i, M[T.furniture_contents + type]);
    set(T.rec_furn_trap, i, 0);
  }
  set(T.rec_furn_count, 0, M[0x0B]);
  for (let i = M[0x0B] - 1; i >= 0; i--) if (!rec(T.rec_furn_contents, i)) return true;
  return false;
};
// The five items, each in a room with none yet, by the level's chance in 32 for each empty piece
P.hide_items = n => {
  do {
    for (let i = 4; i >= 0; i--) M[V.item_room + i] = 0xFF;
    M[0x0F] = 0;
    for (let r = 0; r < n && M[0x0F] < 5; r++) {
      M[0x0A] = r;
      P.count('hide');
      if ([4, 3, 2, 1, 0].some(i => M[V.item_room + i] === r)) continue;
      P.room_ptr_x(r);
      for (let i = rec(T.rec_furn_count, 0) - 1; i >= 0; i--) {
        if (rec(T.rec_furn_type, i) === 0xFF || rec(T.rec_furn_contents, i) || (P.random() & 0x1F) >= M[0x241]) continue;
        M[V.item_room + M[0x0F]] = r; M[V.item_place + M[0x0F]] = i;
        M[0x0F]++;
        break;
      }
    }
  } while (M[0x0F] < 5);
};
P.place_spies = () => {
  for (const v of [V.box_left, V.box_right]) M[v] = M[v + 1] = 0x0E;
  M[V.across] = 0xFB; M[V.across + 1] = 5;
  for (let x = 1; x >= 0; x--) {
    M[V.depth + x] = 0x0C;
    M[V.box_top + x] = M[V.box_bottom + x] = 0x0C + M[T.floor_line] + 0x0A;
    for (const v of [V.score_neg, V.score_lo, V.score_hi, 0x2AF, 0x2B9, V.ahead, V.fuse, V.frozen, 0x239, V.on_map, V.height, V.facing, V.map_page,
      V.stun, V.finished, V.clock_out, V.clip_left, V.clip_right, V.clip_bottom, V.climbing, V.walking, V.action, V.traps, V.near, V.hit_time,
      V.recopy, V.hits, V.guard]) M[v + x] = 0;
    M[V.airport] = M[V.drawn] = M[0x242] = 0;
    for (const v of [V.doorway, V.swing_way, V.hit_frame]) M[v + x] = 0xFF;
    M[V.fire + x] = 0x80;
    M[V.floor + x] = M[T.floor_line];
    M[V.swing_frame + x] = M[T.move_frames + x];
    P.clear_trail(x);
  }
  P.reset_computer_player();
  for (let i = 4; i >= 0; i--) M[V.in_case + i] = 0xFF;
  for (let i = 0x23; i >= 0; i--) M[0xEF20 + i] = M[0xEF50 + i] = 0;
  M[V.other] = 1;
  M[V.spy] = M[V.front] = M[V.front_was] = M[V.host] = 0;
  P.draw_room(0);
  P.restore_room(0);
  P.save_both_backdrops();
  M[V.recopy] = 0;
  P.copy_shared_backdrop();
  P.blank_trail(1);
};

// ---- drawing a room
P.draw_room = x => {
  const sharing = !neg(M[V.host]), m = sharing ? M[V.host] : x;   // m: the monitor it is drawn in
  M[7] = m;
  P.room_ptr_y(M[V.room + m]);
  const colour = rec(T.rec_colour, 0);
  M[0x10] = colour & 0x0F;
  P.draw_room_shell(m, colour);
  P.clear_object_map(m);
  M[0xEB] = 1;
  for (let s = 5; s >= 0; s--) {
    const link = rec(T.rec_door_link, s);
    if (link === 0xFF) continue;
    const open = M[0x254] = link >> 7, place = rec(T.rec_door_place, s), fixed = M[T.door_depth + s];
    M[V.at_x] = s < 2 ? fixed : place; M[V.at_z] = s < 2 ? place : fixed;
    P.draw_door(s);
    if (s < 2) P.mark_left_door(s);
    else if (s < 4) P.mark_back_door(s);
    else if (s === 4) { M[V.at_x]--; P.mark_slot(s, 1, 0); }
    else {
      M[V.at_z]++; M[V.at_x] -= 3;
      if (open) { P.mark_slot(6, 7, 4); M[V.at_z]--; M[V.at_x]++; P.mark_slot(5, 5, 4); } else P.mark_slot(5, 7, 5);
    }
  }
  const n = M[0x0C] = rec(T.rec_furn_count, 0);
  for (let i = 0; i < n; i++) {
    M[0x0A] = i;
    const type = rec(T.rec_furn_type, i);
    if (type === 0xFF) continue;
    P.point(0x15, T.furniture_rec_lo, T.furniture_rec_hi, type);
    const f = P.ptr(0x15);
    M[V.at_x] = rec(T.rec_furn_across, i); M[V.at_z] = rec(T.rec_furn_depth, i);
    M[0x27] = M[f + 1]; M[0x28] = M[f + 2];
    M[0x0D] = i + 1;
    P.mark_block();
    P.draw_object_shape(m, M[f + (neg(rec(T.rec_furn_contents, i)) ? 4 : 3)]);
  }
  M[0xEB] = 0; M[V.drawn] = 1;
  M[V.recopy + m] = 1;
  M[V.colour + m] = M[0x10];
  if (sharing) P.copy_shared_backdrop();
};
P.draw_door = s => {
  const m = M[7], exit = s === 2 && M[V.room + m] === M[V.exit_room];
  P.draw_object_shape(m, (exit ? (M[V.guard + m] ? 0x32 : 0x30) : 2 * s) + M[0x254]);
};
// The object map: a block of cells, A + 1 across and Y + 1 deep for a door's slot
P.mark_slot = (s, a, y) => { M[0x27] = a; M[0x28] = y; M[0x0D] = s | 0x80; P.mark_block(); };
P.mark_block = () => {
  const wide = M[0x27] & 0x7F;
  M[V.probe_x] = neg(M[0x27]) ? M[V.at_x] - wide : M[V.at_x];
  P.count('cell', (wide + 1) * (M[0x28] + 1));
  for (let i = 0; i <= wide; i++) {
    M[V.probe_z] = M[V.at_z];
    for (let j = 0; j <= M[0x28]; j++) { M[P.map_cell_at(M[V.probe_x] + 0x19 & 0xFF, M[V.probe_z])] = M[0x0D]; M[V.probe_z]++; }
    M[V.probe_x]++;
  }
  M[0x0E] = M[0x0F] = 0xFF;
};
P.mark_cell = s => { M[0x0D] = s | 0x80; M[P.map_cell_at(M[V.at_x] + 0x19 & 0xFF, M[V.at_z])] = M[0x0D]; };
P.mark_left_door = s => { for (M[0x0E] = 6; M[0x0E]; M[0x0E]--) { P.mark_cell(s); M[V.at_z]--; } };
P.mark_back_door = s => { for (M[0x0E] = 6; M[0x0E]; M[0x0E]--) { P.mark_cell(s); M[V.at_x]++; } };
P.set_map_cell = v => { M[0x0D] = v; M[P.ptr(0x19) + (M[T.map_across_offset + M[V.at_x]] + M[T.map_depth_offset + M[V.at_z]] & 0xFF)] = v; };
P.clear_object_map = x => {
  M[0x19] = 0; M[0x1A] = 6 + M[V.map_page + x];
  M.fill(0, P.ptr(0x19), P.ptr(0x19) + 256);
  for (let z = 0x18; z >= 0; z--) for (const c of [0, 0x16]) { M[V.at_z] = z; M[V.at_x] = c; P.set_map_cell(0xFF); }
  for (let c = 0x16; c >= 0; c--) for (const z of [0, 0x18]) { M[V.at_x] = c; M[V.at_z] = z; P.set_map_cell(0xFF); }
  M[V.at_x] = 0xFF;
};
// The walls from one packed picture and the floor from one of two, then the skirting's pattern and
// the monitor's inner edges
P.draw_room_shell = (x, colour) => {
  M[0x0D] = colour; M[0x11] = x;
  P.point(T.unpack_dst_lo, T.backdrop_page_lo, T.backdrop_page_hi, x);
  P.point(T.unpack_zero_lo, T.backdrop_page_lo, T.backdrop_page_hi, x);
  P.unpack_rows(T.room_shell_packed, 5);
  const f = neg(colour) ? 1 : 0;
  P.unpack_rows(M[T.floor_pic_lo + f] | M[T.floor_pic_hi + f] << 8, 3);
  const at = x < 1 ? 0x3610 : 0x3F10;
  P.setPtr(T.floor_dest_lo, at); P.setPtr(0xE5, at);
  for (let i = 0; i < 0xC8; i++) M[at + i] = M[T.floor_pattern + (i & 7)];
  M[at] = M[at + 1] = 0x3F; M[at + 0xC0] = M[at + 0xC1] = 0xFC;
  const line = x < 1 ? 0x24 : 0x84;
  for (let i = 0; i < 0x31; i++) { const a = M[V.lines_lo + line + i] | M[V.lines_hi + line + i] << 8; M[a + 8] |= 3; M[a + 0xD8] |= 0xC0; }
};
// Run-length packed rows of 200 bytes: a zero is followed by how many
P.unpack_rows = (from, rows) => {
  const start = from;
  let to = P.ptr(T.unpack_dst_lo), x = 0, left = rows;
  const put = v => { M[to + x] = v; if (++x === 0xC8) { x = 0; to += 0x100; left--; } };
  while (left > 0) {
    const v = M[from++];
    if (v) { P.count('packed'); put(v); continue; }
    let n = M[from++] || 256;
    M[0x0F] = from - start;
    for (; n > 0 && left > 0; n--) { P.count('zero'); put(0); }
  }
  // where the game's loop, its operands changed as it goes, has got to
  M[T.unpack_src_lo] = M[T.unpack_src2_lo] = start;
  M[T.unpack_src_hi] = M[T.unpack_src2_hi] = (start >> 8) + (from - start >> 8);
  P.setPtr(T.unpack_dst_lo, to); P.setPtr(T.unpack_zero_lo, to);
};

// ---- the play screen, before the options
P.draw_screen = () => {
  P.draw_screen_colours();
  P.build_tables();
  M.fill(0, 0xE900, 0xEA00); M.fill(0, 0x6400, 0x6540);
  for (let n = 0; n < 5; n++) {                    // the trapulator's four sprites and its arrow
    P.point(0xE5, T.sprite_shape_lo, T.sprite_shape_hi, n);
    const from = P.ptr(0xE5), wide = M[T.sprite_shape_width + n], to = 0x6400 + 0x40 * n;
    for (let r = 0; r < M[T.sprite_shape_rows + n]; r++) for (let i = 0; i < wide; i++) M[to + 3 * r + i] = M[from + wide * r + i];
  }
  M[0x0F] = 0; M[0x0E] = 0; M[0x0D] = 0xFF;
  P.setPtr(0xE7, 0x6540); P.setPtr(T.sprite_dest_lo, 0x6540);
};
P.draw_screen_colours = () => {
  for (let i = 0; i < 0x400; i++) P.io.colourWrite(i, 0);
  P.unpack_colour_runs(0x6000); P.unpack_colour_runs(0x61E0);
};
P.unpack_colour_runs = to => {
  const runs = T.screen_colour_runs;
  P.setPtr(0xE7, runs);
  let i = 0;
  for (let r = 0; r < 0x60; r += 2) for (let n = M[runs + r + 1] || 256; n > 0; n--) M[to + i++] = M[runs + r];
  M[0x12] = i; P.setPtr(0xE5, (to & 0xFF | (to >> 8) + (i >> 8) << 8)); M[0x0F] = 0x5F; M[0x0D] = M[runs + 0x5E];
};
};
})(typeof window !== 'undefined' ? window : globalThis);
