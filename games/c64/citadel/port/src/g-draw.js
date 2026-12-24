// What the main program draws: a level's map from its blocks, the window on it, a quarter of the
// screen a frame, and the panel ($2811-$2872, $29D9-$2B39, $341C-$36E0, $1FA5, $A015).
(function (root) {
'use strict';
const N = root.CitadelNames;
root.CitadelGroups.draw = function (P) {
  const M = P.M, io = P.io, st = P.store, rd = P.irqByte;
  const H = y => M[P.word(N.level_header) + y];

  // --- the map: 128 columns of 64 characters from $8000
  P.build_level = function* () {
    const l = M[N.current_level];
    M[N.map_blocks] = M[N.map_blocks_low + (l & 7)]; M[N.map_blocks_high] = (l >> 3) + 0xF2;
    st(N.trap_columns, M[N.trap_columns_low + l]); st(N.trap_columns_high, M[N.trap_columns_page + l]);
    st(N.trap_rows, M[N.trap_rows_low + l]); st(N.trap_rows_high, M[N.trap_rows_page + l]);
    M[N.level_header] = M[N.door_switches] = M[N.door_columns] = M[N.door_rows] = l << 4;
    M[N.city_style] = H(0);
    const blocks = P.word(N.map_blocks);
    for (let i = 0x1F; i >= 0; i--) {              // eight across, four down
      M[N.block_x] = i << 2 & 0xF0; M[N.block_y] = (i & 3) << 4;
      const from = 0xE000 + (M[blocks + i] << 4 & 255 | (M[blocks + i] >> 4 & 1) << 8);
      M[N.cell_pointer] = from; M[N.cell_pointer_high] = from >> 8;
      for (let y = 15; y >= 0; y--) M[N.block_buffer + y] = M[from + y];
      P.draw_block(); yield* P.rest();
    }
    M[N.block_index] = 0xFF;
    const lid = H(5);
    M[N.lid_pictures] = M[N.lid_picture_counts + lid]; M[N.lid_sound] = M[N.lid_sounds + lid];
    P.copy_lid(M[N.lid_source_low + lid] | M[N.lid_source_high + lid] << 8);
    if (M[N.next_city_flag] & 0x80 && !(M[N.monitor_dying] & 0x80)) yield* P.set_up_traps();
    st(N.trap_status, l & 1 ? 0x80 : 0x40); M[N.guards_in_hatch] = M[N.trap_status];
    P.draw_traps(); P.draw_doors(); P.draw_shafts();
  };
  // the lid's pictures, into the sprites at $4280: two pages and a half, but for the last half's first
  P.copy_lid = from => {
    for (let i = 0; i < 0x280; i++) if (i !== 0x200) M[0x4280 + i] = M[from + i];
    M[N.copy_from] = from; M[N.copy_from_high] = (from >> 8) + 3; M[N.copy_to] = 0x80; M[N.copy_to_high] = 0x45;
  };
  P.draw_block = () => {
    for (let i = 15; i >= 0; i--) {
      M[N.tile_x] = M[N.block_x] + M[N.tile_offsets_x + i]; M[N.tile_y] = M[N.block_y] + M[N.tile_offsets_y + i];
      const tile = M[N.block_buffer + i] << 4 & 255 | M[N.city_style] + 0xE2 << 8;
      M[N.block_pointer] = tile; M[N.block_pointer_high] = tile >> 8;
      P.tile_from(tile);
    }
    M[N.tile_index] = 0xFF;
  };
  // sixteen characters from a, drawn at tile_x, tile_y
  P.tile_from = a => { for (let y = 15; y >= 0; y--) M[N.tile_buffer + y] = M[a + y]; P.draw_tile(); };
  P.draw_tile = () => {
    const x = M[N.tile_x], low = M[N.column_low_bits] = x << 6;
    M[N.map_pointer_high] = x >> 2 | 0x80; M[N.map_pointer] = M[N.tile_y] | low & 255;
    const to = P.word(N.map_pointer);
    for (let i = 15; i >= 0; i--) M[to + M[N.tile_layout + i]] = M[N.tile_buffer + i];
  };
  const place = (x, y) => { M[N.tile_x] = x; M[N.tile_y] = y; };
  P.draw_traps = () => {
    const S = P.word(N.trap_status), C = P.word(N.trap_columns), R = P.word(N.trap_rows);
    let y = 0;
    for (; M[S + y]; y++) {
      const type = M[S + y] & 0x1F;
      place(M[C + y], M[R + y]);
      P.tile_from(type < 0x10 ? N.pod_tile : type < 0x18 ? N.hatch_tile : N.gun_tile);
    }
    M[N.trap_index] = y;
  };
  // sixteen doorways, a forcefield with half a tile on each side, or lifts
  P.draw_doors = () => {
    const s = M[N.city_style], D = P.word(N.door_switches), R = P.word(N.door_rows);
    M[N.doorway_pointer] = M[N.doorway_tiles_low + s]; M[N.doorway_pointer_high] = M[N.doorway_tiles_high + s];
    const T = P.word(N.doorway_pointer);
    for (let y = 15; y >= 0; y--) {
      const d = M[D + y];
      M[N.door_index] = y;
      if (d & 0x80) { if (d === 0x80) P.draw_lift(y); continue; }
      P.draw_beam(y);
      if (M[R + y] & 0x80) { M[N.tile_x] -= 4; P.tile_from(T + 0x20); M[N.tile_x] += 8; P.tile_from(T + 0x30); }
      else { M[N.tile_y] -= 4; P.tile_from(T); M[N.tile_y] += 8; P.tile_from(T + 0x10); }
    }
    M[N.door_index] = 0xFF;
  };
  P.draw_beam = y => {
    const c = M[P.word(N.door_columns) + y], r = M[P.word(N.door_rows) + y];
    place(c & 0x7F, r & 0x7F);
    if (c & 0x80) return P.tile_from(r & 0x80 ? N.beam_level_tile : N.beam_upright_tile);
    for (let x = 15; x >= 0; x--) M[N.tile_buffer + x] = 0x23;
    P.draw_tile();
  };
  P.draw_lift = y => { place(M[P.word(N.door_columns) + y], M[P.word(N.door_rows) + y]); P.tile_from(N.lift_tile); };
  P.draw_shafts = () => {
    for (let x = 15; x >= 0; x--) M[N.tile_buffer + x] = M[N.exit_tile + x];
    if (H(8)) { place(H(8), H(9)); P.draw_tile(); M[P.word(N.map_pointer) + 0x41] = 0x22; }
    if (H(0x0A)) { place(H(0x0A), H(0x0B)); P.draw_tile(); }
  };

  // --- a city's traps
  P.set_up_traps = function* () {
    const page = M[N.trap_status_high] << 8, l = M[N.current_level], D = P.word(N.door_switches), C = P.word(N.door_columns);
    for (let y = 0x7F; y >= 0; y--) M[page + 0x40 + y] = 0;
    st(N.trap_status, 0x40); yield* P.load_traps(l);
    st(N.trap_status, 0x80); yield* P.load_traps(l + 1);
    for (let y = 0x1F; y >= 0; y--) if (!(M[D + y] & 0x80)) M[C + y] |= 0x80;
    st(N.trap_status, 0x40); M[N.guards_in_hatch] = 0x40;
    for (let y = 0x7F; y >= 0; y--) {
      const type = M[page + 0x40 + y] & 0x1F;
      M[P.word(N.guards_in_hatch) + y] = type >= 0x10 && type < 0x18 ? M[N.hatch_guard_counts + type - 0x10] : 0xFF;
    }
  };
  // a level's traps. Dealt at random, they come from two lists of sixteen, from the place the clock's
  // tenths of a second give
  P.load_traps = function* (l) {
    M[N.trap_contents] = M[N.trap_contents_low + l]; M[N.trap_contents_high] = M[N.trap_contents_page + l];
    const T = P.word(N.trap_contents), S = P.word(N.trap_status);
    yield* P.at(0x366E);
    let x = io.ciaRead(8) & 15;
    for (let y = M[N.last_trap + l]; ; y--) {
      let type = M[T + y] & 0x1F;
      if (type) {
        if (type !== 7 && M[N.random_traps] & 0x80) { x = x ? x - 1 : 15; type = M[(type >= 0x10 ? N.random_hatches : N.random_pods) + x]; }
        type |= 0x40;
      }
      M[S + y] = type;
      if (y === 0 || y - 1 & 0x80) break;
    }
  };

  // --- the window: a quarter's columns, from the one given down to the one after last_column, in the
  // screen that is not shown
  const window = (screen, x) => {
    const last = M[N.last_column];
    do {
      P.count('column');
      const c = x + M[N.scroll_column] & 0x7F, bits = c << 6 & 0xC0, page = (c >> 2 | 0x80) << 8;
      let r = M[N.scroll_row];
      for (let row = 0; row < 23; row++) { r = r + 1 & 255; M[screen + 80 + 40 * row + x] = M[page | bits | r & 0x3F]; }
      M[N.window_column_bits] = bits; M[N.window_row] = r; M[N.map_pointer] = bits | r & 0x3F; M[N.map_pointer_high] = page >> 8;
      x = x - 1 & 255;
    } while (x !== last);
  };
  P.draw_window_a = x => window(0x7000, x);
  P.draw_window_b = x => window(0x7400, x);
  P.clear_playfield = () => { for (let y = 255; y >= 0; y--) for (const a of [0x7050, 0x7100, 0x7200, 0x72F7]) M[a + y] = 0x22; };

  P.draw_and_check = function* () {
    const x = rd(N.frame_phase);
    if (rd(N.quarter_0_drawn + x) & 0x80) return;
    yield* P.at(0x217F);
    st(N.quarter_0_drawn + x, 0xFF);
    M[N.last_column] = M[N.quarter_last_column + x];
    if (M[N.shown_screen]) P.draw_window_a(M[N.quarter_first_column + x]); else P.draw_window_b(M[N.quarter_first_column + x]);
    yield* P.at(0x219B); P.check_monitor();
    yield* P.at(0x219E); P.check_background();
    const l = M[N.current_level];                  // the fourth city's hum comes and goes with its forcefields
    if (l !== 6 && l !== 7 && !M[N.effect_tail_frames]) { st(N.effect_request_1, 0x1E); st(N.effect_request_2, 0x1F); }
    if (!(M[N.leaving_level] & 0x80)) { yield* P.at(0x21BF); P.play_sound(); }
    yield* P.at(0x21C2); P.draw_panel();
  };

  // --- the panel, once in four frames, on both screens
  P.draw_panel = () => {
    if (M[N.frame_phase]) return;
    const both = (a, v) => { M[a] = M[a + 0x400] = v; };
    for (let i = 0; i < 6; i++) { const b = M[N.score_low + 2 - (i >> 1)]; both(N.panel_score + i, i & 1 ? b & 15 : b >> 4); }
    if (M[N.energy_refilling] & 0x80) {
      if (M[N.energy] >= 0x0F) { M[N.energy_refilling] = 0; st(N.effect_request_3, 0x14); }
      M[N.energy]++;
    }
    const e = M[N.energy];
    for (let x = 0; x < Math.max(8, e + 1 >> 1); x++) both(N.panel_energy + x, x < e >> 1 ? 0x24 : x === e >> 1 && e & 1 ? 0x25 : 0x20);
    // a warning flashes between two colours, with a bleep: these two share one flash
    const flash = (delay, half) => {
      if (--M[delay] & 0x80) { M[delay] = 4; M[half] ^= 0xFF; if (!M[half]) st(N.effect_request_3, 0x13); }
      return M[half] & 0x80 ? 4 : 1;
    };
    const w = M[N.weapon];
    both(N.panel_weapon, w);
    P.wr(0xD833, w && M[N.ammunition] < 0x19 ? flash(N.energy_flash_delay, N.energy_flash) : 7);
    const c = !(M[N.energy_refilling] & 0x80) && e < 5 ? flash(N.energy_flash_delay, N.energy_flash) : 7;
    for (let y = 7; y >= 0; y--) P.wr(0xD843 + y, c);
    P.wr(0xD831, P.flash_monitors());
    P.wr(0xD84C, M[N.panel_robot] < 1 ? flash(N.armour_flash_delay, N.armour_flash) : 7);
  };
  P.flash_monitors = () => {
    if (!(M[N.monitors_flashing] & 0x80)) return 7;
    if (--M[N.monitors_flash_delay] & 0x80) {
      if (--M[N.monitors_flash_count] & 0x80) { M[N.monitors_flashing] = 0; return 7; }
      M[N.monitors_flash_delay] = 2; M[N.monitors_flash] ^= 0xFF;
      if (!M[N.monitors_flash]) st(N.effect_request_3, 0x14);
    }
    return M[N.monitors_flash] & 0x80 ? 4 : 1;
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
