// The road ($5160-$53AA, $3DC6-$43AF, $16C4-$1766): unpacking a stage's road, drawing it from tiles, and
// turning the background far below.
(function (root) {
'use strict';
const N = root.LedStormNames;
root.LedStormGroups.road = function (P) {
  const M = P.M;
  const P2 = N.pointer_or_temporary, P4 = N.second_pointer, P6 = N.third_pointer;
  const PLACE = N.ground_row_6_column_3, DEPTH = N.ground_row_6_column_4;   // the unpacking's own use of them

  // --- unpacking: 512 rows, a strip and its place across the road each, from the road's program
  P.unpack_road = function* () {
    const x = M[N.stage_number];
    M[P2] = M[N.road_program_low + x]; M[P2 + 1] = M[N.road_program_high + x];
    M[N.strip_pointer] = M[N.strip_list_low + x]; M[N.strip_pointer_high] = M[N.strip_list_high + x];
    M[P4 + 1] = 0x9C; M[P6 + 1] = 0x9E; M[P4] = M[P6] = 0; M[DEPTH] = 0;
    while (P.run_road_command()) yield { cycles: 0 };
    return P.first_rows();
  };
  P.run_road_command = () => {
    const command = M[P.word(P2)];
    M[N.road_command_operand_low] = M[N.road_commands + command]; M[N.road_command_operand_high] = M[N.road_commands_high + command];
    const y = P.ROAD_COMMANDS[command >> 1]();
    if (y < 0) return false;
    P.setWord(P2, P.word(P2) + y);
    return true;
  };
  // each command returns how many bytes of the program it used, and -1 ends the road. unpack_road
  // returns what the last row leaves in Y, which the panel's text keeps
  P.road_put_strip = () => {
    const at = P.word(P2);
    M[P.word(P4)] = M[at + 1]; M[P.word(P6)] = M[PLACE];
    M[P4]++; M[P6]++;
    if (M[P6] !== 0) return 2;
    M[P4 + 1]++; M[P6 + 1]++;
    if (M[P4 + 1] !== 0x9E) return 2;
    return -1;
  };
  P.first_rows = () => {
    P.setWord(N.road_row_low, 0x9DFF); P.setWord(N.road_place_low, 0x9FFF);
    M[N.cache_row] = 7; M[N.cache_first_row] = 2;
    let y;
    do { y = P.unpack_road_row(); M[N.road_row_low]--; M[N.road_place_low]--; M[N.cache_row]--; } while (M[N.cache_row] !== 1);
    M[N.road_fine_row] = 2;
    return y;
  };
  P.road_move_right = () => { const a = M[P.word(P2) + 1] + M[PLACE] & 255; M[PLACE] = a < 0x14 ? a : a - 0x14; return 2; };
  P.road_move_left = () => { const a = M[PLACE] - M[P.word(P2) + 1]; M[PLACE] = a >= 0 ? a : a + 0x14; return 2; };
  P.road_set_place = () => { M[PLACE] = M[P.word(P2) + 1]; return 2; };
  P.road_repeat = () => {
    const x = M[DEPTH], at = P.word(P2);
    M[N.ground_samples + x] = at + 4; M[N.ground_row_1_column_4 + x] = at + 4 >> 8;
    M[N.ground_row_5_column_5 + x] = M[at + 1];
    M[P2] = M[N.ground_row_3_column_1 + x] = M[at + 2];
    M[P2 + 1] = M[N.ground_row_2_column_5 + x] = M[at + 3];
    M[DEPTH] = x + 1;
    return 0;
  };
  P.road_repeat_end = () => {
    const x = M[DEPTH] - 1 & 255;
    if (--M[N.ground_row_5_column_5 + x] !== 0) { M[P2] = M[N.ground_row_3_column_1 + x]; M[P2 + 1] = M[N.ground_row_2_column_5 + x]; return 0; }
    M[P2] = M[N.ground_samples + x]; M[P2 + 1] = M[N.ground_row_1_column_4 + x];
    M[DEPTH] = x;
    return 0;
  };
  P.ROAD_COMMANDS = ['road_set_place', 'road_put_strip', 'road_repeat', 'road_repeat_end', 'road_move_right', 'road_move_left'].map(name => () => P[name]());

  // one row of 20 tiles for the cache: the tile between the roads, and the strip laid over it
  P.unpack_road_row = () => {
    const row = M[N.cache_row], to = M[N.row_cache_low + row] | M[N.row_cache_high + row] << 8;
    P.setWord(P2, to); P.setWord(N.cache_row_operand, to);
    M.fill(M[N.background_tile], to, to + 0x14);
    let x = M[P.word(N.road_place_low)];
    const strip = M[P.word(N.road_row_low)];
    if (strip & 0x80) return 0;
    const list = P.word(N.strip_pointer) + 2 * strip;
    M[N.work_1] = M[list]; M[N.work_2] = M[list + 1];
    const from = P.word(N.work_1), length = M[from];
    M[P6 + 1] = length;
    let y = 0;
    do { y = y + 1 & 255; M[to + x] = M[from + y]; if (++x === 0x14) x = 0; } while (y !== length);
    return y;
  };

  // --- the road's movement
  P.scroll_road = () => {
    const moved = M[N.player_speed] + M[N.road_fine_scroll] & 255, rows = moved >> 2;
    M[N.road_fine_scroll] = moved & 3;
    M[P2] = rows;
    const row = M[N.road_fine_row] - rows;
    M[N.road_fine_row] = row & 3;
    if (row < 0) {
      if (--M[N.progress_rows] === 0 && M[N.road_end_flag] === 0) { M[N.progress]++; M[N.progress_rows] = 0x10; }
      M[N.road_row_low]--; M[N.road_place_low]--;
      if (M[N.road_row_low] === 0xFF) {
        M[N.road_row_high]--; M[N.road_place_high]--;
        if (M[N.road_row_high] < 0x9C) { M[N.road_row_high]++; M[N.road_place_high]++; M[N.road_end_flag] = 0xFF; }
      }
      const cache = M[N.cache_row] - 1 & 7;
      M[N.cache_row] = cache;
      M[N.cache_first_row] = cache + 1 & 7;
    }
    P.draw_road();
  };
  // the 22 rows under the panel, 40 characters each, from tiles of four by four
  P.draw_road = () => {
    M[N.work_2] = M[N.cache_first_row];
    P.setWord(P4, 0xC478);
    M[N.road_scroll_y] = M[N.fine_scroll_values + M[N.road_fine_scroll]] | 0x50;
    M[N.road_scroll_x] = M[N.road_fine_column] | 0x10;
    M[N.work_1] = M[N.road_column] >> 2;
    P.read_tiles();
    M[P6 + 1] = 0x16;
    M[N.saved_stack_pointer] = M[N.road_column] & 3;
    let line = M[N.road_fine_row];
    for (;;) {
      P.draw_tile_row(line);
      P.setWord(P4, P.word(P4) + 0x28);
      if (--M[P6 + 1] === 0) return;
      if (++line === 4) { line = 0; M[N.work_2] = M[N.work_2] + 1 & 7; P.read_tiles(); }
    }
  };
  // the 11 tiles that are on the screen in the cache's row work_2
  P.read_tiles = () => {
    const from = M[N.row_cache_low + M[N.work_2]] | M[N.row_cache_high + M[N.work_2]] << 8;
    P.setWord(P2, from);
    let y = M[N.work_1];
    for (let x = 0; x < 11; x++) { M[N.tile_numbers + x] = M[from + y]; if (++y === 0x14) y = 0; }
  };
  P.draw_tile_row = line => {
    const to = P.word(P4), shapes = N.tiles_row_0_column_0 + 0x400 * line;
    let column = M[N.saved_stack_pointer], tile = N.tile_numbers;
    for (let y = 0; y < 40; y++) {
      M[to + y] = M[shapes + 0x100 * column + M[tile]];
      if (++column === 4) { column = 0; tile++; }
    }
  };

  // --- the background: 32 by 32 pixels at $0400, in four columns written twice
  P.move_background = () => {
    if (M[N.stage_background_switch] !== 0) { P.add_stage_hazards(); return; }
    if (P.r(N.frame_count) & 1) return;
    const way = M[N.background_column];
    if (way === 0) return;
    M[N.background_column] = 0;
    if (way & 0x80) P.background_step(v => v << 1 | v >>> 31); else P.background_step(v => v >>> 1 | v << 31);
  };
  P.background_step = turn => {
    for (let x = 0x1F; x >= 0; x--) {
      const once = turn(M[0x0400 + x] << 24 | M[0x0440 + x] << 16 | M[0x0480 + x] << 8 | M[0x04C0 + x]), twice = turn(once);
      for (let c = 0; c < 4; c++) {
        M[P2 + c] = once >>> 24 - 8 * c;
        M[0x0400 + 0x40 * c + x] = M[0x0420 + 0x40 * c + x] = twice >>> 24 - 8 * c;
      }
    }
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
