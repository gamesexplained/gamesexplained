// What crosses the road, drawn by the main program a stage at a time ($395A-$3F71, $8000-$92xx,
// $F750-$FF7B): the ramp, the wall, the log, water and its rails, the double bridge, the tunnel.
// Above the bitmap they are characters and colours; in it, colours over the road's own pixels.
(function (root) {
'use strict';
const N = root.BuggyNames;
root.BuggyGroups.structures = function (P) {
  const M = P.M, I = P.shared;
  const { AT_LEFT, AT_TWO, AT_THREE, AT_RIGHT, kept, base } = P.ROAD;
  const LEFT = N.road_right_kerb_x, TWO = N.road_left_kerb_x;
  const neg = v => v >= 0x80;
  const colour = i => P.io.colourRead(i), paint = (i, v) => P.io.colourWrite(i, v & 15);
  const twice = (a, less) => 2 * M[a] - less & 255;
  // (pointer),y with y a byte
  const at = (p, y, v) => { P.drawn++; P.wr(M[p] + 256 * M[p + 1] + (y & 255) & 0xFFFF, v); };
  const see = (p, y) => P.rd(M[p] + 256 * M[p + 1] + (y & 255) & 0xFFFF);
  const CELL = N.temp_4E, CHAR = N.ramp_ptr_lo;    // the two pointers: a row's colours, its characters
  const cells = row => { M[CELL + 1] = M[N.stage_row_hi + row]; M[CELL] = M[N.stage_row_lo + row]; };
  const chars = row => { M[CHAR + 1] = M[N.table_970B + row]; M[CHAR] = M[N.stage_row_lo + row]; };
  const roadRow = row => M[N.stage_road_row + row];

  // the screen's column for a road line's X
  const column = x => (neg(x) ? M[N.x_to_column_left + ((-x & 255) >> 2)] : M[N.x_to_column_right + (x >> 2)]);
  P.road_x_to_column = x => { if (neg(x)) M[N.line3_offset] = x; return column(x); };
  // the raster past line 240, off the bottom of the road, at the instruction after the wait
  const below = function* (at) { yield { cp: at, line: 0xF1 }; };

  // --- the ramp
  P.draw_ramp = function* () {
    if (neg(M[N.ramp_stage])) return;
    yield* below(0x3967);
    const s = M[N.ramp_stage], g = M[N.course_ground_colour];
    M[N.ramp_first_row] = M[N.stage_cover_row + s];
    if (s >= 0x0C) {
      M[N.ramp_search] = 0;
      do {
        const r = M[N.ramp_search];
        cells(r);
        if ((see(CELL, P.road_x_to_column(M[N.verge_left_line_x + roadRow(r)]) + 0xF8) & 0x0C) === 0x0C) { M[N.ramp_foot_row] = roadRow(r); break; }
      } while (P.inc(N.ramp_search) !== 0x0A);
    }
    M[N.ramp_row] = s;
    if (s === 1) M[N.ramp_stage9_flag] = 0;
    M[N.ramp_same_flag] = 0;
    const r = roadRow(s), a = 2 * r;
    M[N.ptr_hi] = M[N.ramp_row_addresses + 1 + a]; M[N.ptr_lo] = M[N.ramp_row_addresses + a];
    let c = M[CELL] = M[N.ramp_column] = P.road_x_to_column(M[TWO + r]) - 4 & 255;
    if (neg(c)) {
      if (s !== 0x12 && neg(M[TWO + r]) && M[TWO + r] < 0x98) return;
      c = 0;
    } else if (c >= 0x20) { c = M[CELL] = c - 0x20; M[N.ptr_hi]++; }
    P.setWord(N.ptr_lo, P.word(N.ptr_lo) + (c << 3 & 255));
    if (M[N.ptr_lo] === M[N.ramp_draw_lo] && M[N.ptr_hi] === M[N.ramp_draw_hi] && s !== 0x12 && s !== 9) M[N.ramp_same_flag]++;
    M[CHAR] = M[N.ramp_draw_lo]; M[CHAR + 1] = M[N.ramp_draw_hi];
    if (s !== 9) { M[N.ramp_draw_hi] = M[N.ptr_hi]; M[N.ramp_draw_lo] = M[N.ptr_lo]; }
    do {
      // its slope in the bitmap: the last one out, this one in, a character row up each time
      if (!M[N.ramp_same_flag] && !M[N.ramp_stage9_flag] && P.word(CHAR) >= 0x73FF && !(M[CHAR + 1] === 0x73 && M[CHAR] !== 0xFF)) for (let y = 1; y <= 16; y++) at(CHAR, y, 0xFF);
      if (s !== 0x12 && s !== 9 && (!neg(M[N.ramp_column]) || M[N.ramp_column] === 0xFF)) {
        const set = s < 0x0A ? N.ramp_side_bytes : N.ramp_top_bytes;
        for (let y = 16; y > 0; y--) at(N.ptr_lo, y, M[set + y]);
        P.setWord(N.ptr_lo, P.word(N.ptr_lo) - 0x150);
      }
      P.setWord(CHAR, P.word(CHAR) - 0x150);
      if (s !== 0x12) {
        const row = M[N.ramp_row], col = M[N.ramp_column];
        cells(row);
        let y = P.road_x_to_column(M[TWO + roadRow(row)]) + 3;
        for (let i = 0; i < 3; i++) at(CELL, y + i, g);
        y = y - 1 & 255;
        const down = v => { do { at(CELL, y, v); y = y - 1 & 255; } while (!neg(y)); };
        // as far as the ramp's side; true when that is off the screen
        const to = v => { for (;;) { at(CELL, y, v); y = y - 1 & 255; if (neg(y)) return true; if (y === col) return false; } };
        if (s === 9) down(0x0C);
        else if (s < 9) { if (!to(0x0C)) down(0x0F); }
        else {
          to(g);
          if (!neg(col) || col === 0xFF) {
            y = y + 2 & 255;
            M[CELL + 1] = M[N.table_970B + row];
            at(CELL, y, g << 4 | 0x0F); at(CELL, y - 1, g << 4 | 0x0F);
            M[CELL + 1] = M[N.stage_row_hi + row];
            down(0x0C);
          }
        }
      }
      M[N.ramp_column] -= 2;
      M[N.ramp_row]--;
    } while (!neg(M[N.ramp_row]) && M[N.ramp_row] !== 9);
    P.finish_ramp_stage();
  };
  P.finish_ramp_stage = () => {
    const s = M[N.ramp_stage], g = M[N.course_ground_colour];
    M[N.ramp_stage9_flag] = s === 9 ? 1 : 0;
    if (s < 0x0A) return;
    if (s !== 0x12) {
      for (let x = s + 1; x < 0x13; x++) {
        cells(x);
        let y = P.road_x_to_column(M[TWO + roadRow(x)]) + 3 & 255;
        for (let i = 0; i < 3; i++) at(CELL, y + i, g);
        for (y = y - 1 & 255; !neg(y); y = y - 1 & 255) at(CELL, y, 0x0C);
      }
      return;
    }
    for (let i = 0; i < 256; i++) {                // over: the ground again
      if ((colour(0x280 + i) & 3) !== 3) paint(0x280 + i, g);
      if ((colour(0x300 + i) & 3) !== 3) paint(0x300 + i, g);
      M[0x4680 + i] = M[0x4700 + i] = M[N.course_horizon_char];
    }
    M[N.ramp_stage] = 0xFF; I.ramp_height = 0xF0;
    M[N.water_top_row] = M[N.ramp_foot_row] = M[N.ramp_cover_row] = M[N.ramp_first_row] = M[N.ramp_draw_lo] = 0;
    M[N.ramp_draw_hi] = 0x74;
  };

  // --- the wall on the right and the log on the left: the same stages, 0 to $13, from their timers.
  // True when there is something to draw
  const nextStage = (timer, stage, blocks) => {
    const left = I.at(timer);
    if (neg(left)) return false;
    if (!left) return !neg(M[stage]);
    I.add(timer, -1);
    if (M[stage] === 0xFF) for (let x = 0x27; x >= 0; x--) M[N.saved_horizon_row + x] = M[0x4658 + x];
    const s = M[stage];
    if (s === 0x13) return true;
    if (s === 6) {
      if (I.buggy_stopped) return true;
      if (blocks()) { I.road_speed = 0; I.buggy_stopped = 1; return true; }
    }
    if (s !== 9 || !I.structure_flag) M[stage]++;
    return true;
  };
  const DARK = 0x0B, FACE = 0x6C;
  P.draw_roadside_wall = function* () {
    if (!nextStage(N.wall_stage_timer, N.wall_stage, () => { const e = twice(LEFT + 56, 0x46); return e >= 0x50 && e < P.io.vicRead(0); })) return;
    yield* below(0x3C84);
    const s = M[N.wall_stage], g = M[N.course_ground_colour], sky = M[N.course_horizon_char];
    M[N.wall_stage_row] = s;
    M[N.water_top_row] = M[N.road_top_cover] = M[N.stage_cover_row + s];
    const c = M[N.wall_column] = P.road_x_to_column(M[LEFT + roadRow(s)]);
    M[N.edge_limit_1] = M[N.wall_edge_table + c]; M[N.edge_limit_5] = M[N.edge_limit_1] - 4;
    M[N.edge_limit_2] = M[N.edge_limit_6] = 0x81;
    if (s < 0x0A) {                                // rising
      do {
        const row = M[N.wall_stage_row];
        M[N.byte_3F74] = P.road_x_to_column(M[LEFT + roadRow(row)]) - 4 + (row ? 0 : 2);
        cells(row); chars(row);
        let y = c - 1 & 255;
        const side = M[N.byte_3F74];
        if (y >= side) while (y !== side) { at(CELL, y, DARK); at(CHAR, y, sky); y = y - 1 & 255; if (!y) break; }
        at(CHAR, y, sky);
        for (let i = 0; i < 4; i++) at(CELL, y - i, g);
        y = c;
        do { at(CELL, y, s < 9 ? FACE : DARK); at(CHAR, y, s < 9 ? FACE : sky); y = y + 1 & 255; } while (y !== 0x28);
        M[N.wall_stage_row]--;
      } while (!neg(M[N.wall_stage_row]));
      return P.restore_horizon_row();
    }
    M[N.road_top_cover] = M[N.water_top_row] = 0;  // passing
    M[N.byte_3F76] = 0;
    M[N.line3_offset] = s;
    for (;;) {
      cells(M[N.wall_stage_row]);
      let y = M[N.wall_column];
      for (let i = 1; i < 5; i++) at(CELL, y - i, g);
      do { at(CELL, y, s === 0x13 ? g : DARK); y = y + 1 & 255; } while (y !== 0x28);
      if (!M[N.byte_3F76]) {
        if (P.dec(N.wall_stage_row) !== 9) continue;
        if (s === 0x13) return P.end_wall_structure();
        M[N.byte_3F76]++;
        M[N.wall_stage_row] = M[N.line3_offset];
      }
      M[N.wall_column] = P.road_x_to_column(M[LEFT + roadRow(M[N.wall_stage_row])]);
      if (P.inc(N.wall_stage_row) === 0x13) return P.restore_horizon_row();
    }
  };
  P.end_wall_structure = () => { M[N.wall_stage] = 0xFF; I.wall_stage_timer = 0xF0; P.restore_horizon_row(); };
  const horizonEdge = x => ((colour(0x280 + x) & 0x0B) === 0x0B ? 0x3D : 0x3E);
  P.restore_horizon_row = () => {
    const g = M[N.course_ground_colour];
    let x = 0;
    for (; ; x++) {
      if (x === 0x28) return;
      M[0x4658 + x] = M[N.saved_horizon_row + x];
      if (colour(0x280 + x) !== g) break;
    }
    for (; x < 0x28; x++) M[0x4658 + x] = horizonEdge(x);
  };
  P.draw_left_wall = function* () {
    if (!nextStage(N.left_wall_stage, N.structure_stage, () => { const hit = twice(N.road_left_kerb_low, 0x2C) >= P.io.vicRead(0); if (hit) I.left_wall_stage = 0; return hit; })) return;
    yield* below(0xF94C);
    const s = M[N.structure_stage], g = M[N.course_ground_colour], sky = M[N.course_horizon_char];
    M[N.structure_width] = s;
    M[N.ramp_cover_row] = M[N.road_top_cover] = M[N.stage_cover_row + s];
    const c = M[N.structure_column] = P.road_x_to_column(M[TWO + roadRow(s)]), end = M[N.structure_column_copy] = c - 1 & 255;
    M[N.edge_limit_2] = M[N.wall_edge_table + c]; M[N.edge_limit_6] = M[N.edge_limit_2] - 4;
    M[N.edge_limit_1] = M[N.edge_limit_5] = 0;
    if (s < 0x0A) {
      do {
        const row = M[N.structure_width];
        const side = M[N.structure_column2] = P.road_x_to_column(M[TWO + roadRow(row)]) + (row ? 3 : 0);
        cells(row); chars(row);
        at(CHAR, side, sky); at(CHAR, side + 1, sky);
        for (let i = 0; i < 4; i++) at(CELL, side + i, g);
        for (let i = 0; i < 3; i++) at(CELL, end + i, g);
        for (let i = 2; i >= 0; i--) at(CHAR, end + i, sky);
        for (let y = side & 255; y > end;) { at(CELL, y, DARK); at(CHAR, y, sky); if (!--y) break; }
        for (let y = end; y; y--) { at(CELL, y, s < 9 ? FACE : DARK); at(CHAR, y, s < 9 ? FACE : sky); }
        M[N.structure_width]--;
      } while (!neg(M[N.structure_width]));
      return P.restore_horizon_left();
    }
    M[N.edge_limit_2] += 4;
    M[N.road_top_cover_right] = M[N.ramp_cover_row] = 0;
    M[N.structure_row] = 0;
    M[N.line3_offset] = s;
    for (;;) {
      cells(M[N.structure_width]);
      for (let i = 1; i < 7; i++) at(CELL, end + i, g);
      let y = M[N.structure_column];
      do { at(CELL, y, s === 0x13 ? g : DARK); y = y - 1 & 255; } while (y);
      if (!M[N.structure_row]) {
        if (P.dec(N.structure_width) !== 9) continue;
        if (s === 0x13) { M[N.structure_stage] = 0xFF; I.left_wall_stage = 0xF0; return P.restore_horizon_left(); }
        M[N.structure_row]++;
        M[N.structure_width] = M[N.line3_offset];
      }
      M[N.structure_column] = P.road_x_to_column(M[TWO + roadRow(M[N.structure_width])]);
      if (P.inc(N.structure_width) === 0x13) return P.restore_horizon_left();
    }
  };
  P.restore_horizon_left = () => {                 // from the right, and never the first cell
    const g = M[N.course_ground_colour];
    let x = 0x27;
    for (; ; x--) {
      if (!x) return;
      M[0x4658 + x] = M[N.saved_horizon_row + x];
      if (colour(0x280 + x) !== g) break;
    }
    for (; x; x--) M[0x4658 + x] = horizonEdge(x);
  };

  // --- water: the road's rows from the horizon down, in the bitmap
  const patterns = (row, x) => 2 * (x & 3) + M[N.road_row_pixel_set + row];
  // fills from one address to another, a character at a time; the game does not stop at the end of
  // the row if the two never meet
  const run = (from, to, by, v, y = 0) => {
    for (let n = 0; from !== to; n++) {
      if (n > 8192) throw new Error('a fill that never ends at $' + to.toString(16));
      M[from + y & 0xFFFF] = v; from = from + by & 0xFFFF;
      P.drawn += 2;                                // a longer loop than the others', by twice
    }
    P.setWord(N.ptr_lo, from);
    return from;
  };
  const pair = (a, set, p) => { M[a] = M[set + p]; M[a + 8 & 0xFFFF] = M[set + 1 + p]; };
  const two = (a, v, w) => { M[a] = v; M[a + 8 & 0xFFFF] = w; };
  // the end of a fill is kept high byte first
  const target = a => { M[N.temp_4E] = a >> 8; M[N.temp_4F] = a; return a & 0xFFFF; };
  P.draw_water_ahead = function* () {
    const kind = I.water_kind;
    if (!kind) return;
    if (I.water_far_row >= 0x40 && I.water_near_row < 0x3C && !I.buggy_stopped) {
      const sprite = P.io.vicRead(0);
      let off = true;
      if (twice(N.road_left_kerb_low, 0x38) >= sprite) M[N.buggy_lane] = 1;
      else if (twice(LEFT + 56, 0x4C) < sprite) { M[N.turn_rate] = 0x0C; M[N.buggy_lane] = 0; }
      else off = false;
      if (off && (!I.jump_stage || P.io.vicRead(1) >= 0xD0)) {
        I.jump_stage = 0;
        I.road_speed = 0;
        I.buggy_stopped = I.stop_stage = 1;
      }
    }
    if (I.buggy_stopped && I.crash_count) I.buggy_stopped = I.stop_stage = 0;
    while (I.water_rows_to_add) {
      yield { cp: 0xF7CE };
      I.water_rows_to_add--;
      const coming = kind === 0x55;
      I.add(coming ? N.water_far_row : N.water_near_row, 1);
      const row = I.add(N.water_row, 1), x = M[TWO + row];
      if (!neg(x) || x >= 0xA0) {
        const a = run(P.word(N.ramp_row_addresses + (2 * row & 255)), target(kept(AT_TWO, row) + 0x20), 8, kind), p = patterns(row, x);
        if (coming) two(a, M[N.water_line_patterns + p], 0xAA); else pair(a, N.pattern_93F8, p);
      }
      const a = run(base(row), target(kept(AT_LEFT, row) + 0x18), -8, kind), p = patterns(row, M[LEFT + row]);
      if (coming) two(a, M[N.water_edge_patterns + p], 0x55); else pair(a, N.kerb_patterns, p);
    }
  };
  // what the water and its rails colour above that, in nine character rows; from the left edge right,
  // or from the second line left. The operand of a load is the colour: 3, or the ground's at the end
  const overRows = o => {
    if (!I.at(o.on)) return;
    const end = () => { P.store(o.on, 0); if (o.on === N.bridge_rails_on) M[o.cover] = 0; };
    M[o.count] = 0;
    M[o.operand] = 3;
    if (neg(I.at(o.on))) { P.store(o.on, 0); M[o.cover] = 0; M[o.operand] = M[N.course_ground_colour]; } else M[o.cover] = 0x48;
    do {
      if (I.tunnel_in_stage === 0x48) return end();
      const s = M[o.stage], n = M[o.count];
      if (!neg(s)) { if (s === 9) return end(); if (n < s) continue; }
      cells(n);
      if (8 * n < I.tunnel_in_stage) continue;
      const y = P.road_x_to_column(M[o.line + 3 + 8 * n]);
      if ((see(CELL, y) & 15) === 1) continue;
      const g = M[N.course_ground_colour], v = M[o.operand];
      if (o.line === LEFT) { for (let i = 4; i > 1; i--) at(CELL, y - i, g); let q = y - 1 & 255; do { at(CELL, q, v); q = q + 1 & 255; } while (q !== 0x28); }
      else { for (let i = 4; i > 1; i--) at(CELL, y + i, g); let q = y + 1 & 255; do { at(CELL, q, v); q = q - 1 & 255; } while (!neg(q)); }
    } while (P.inc(o.count) !== 9);
  };
  P.draw_water_rows = () => overRowsOf(N.water_colour_on);
  P.draw_bridge_rails = () => overRowsOf(N.bridge_rails_on);
  const overRowsOf = on => overRows(on === N.water_colour_on
    ? { on, cover: N.water_top_row, count: N.water_row_count, operand: 0x909C, stage: N.wall_stage, line: LEFT }
    : { on, cover: N.ramp_cover_row, count: N.rail_stage, operand: 0xFBB2, stage: N.structure_stage, line: TWO });

  // --- the double bridge
  P.drive_on_bridges = function* () {
    for (;;) {
      yield { cp: 0xFBD2 };
      const far = I.bridges_far_row;
      if (far) {
        if (far < 0x38 || I.bridges_near_row >= 0x3C) P.end_bridge_rails();
        else if (!I.buggy_stopped && (yield* offTheBridge()) && (!I.jump_stage || P.io.vicRead(1) >= 0xD0)) {
          I.road_speed = I.jump_stage = 0;
          I.buggy_stopped = I.stop_stage = 1;
        }
      }
      if (!I.bridges_rows) return;
      P.draw_bridge_sides();
    }
  };
  P.end_bridge_rails = () => { I.buggy_stopped = I.stop_stage = 0; };
  const offTheBridge = function* () {              // which side of which, and how far it is moved back
    const sprite = P.io.vicRead, set = (side, move, lane) => { M[N.bridges_side_flag] = side; I.bridge_side_move = move; M[N.buggy_lane] = lane; };
    const right = (2 * M[N.verge_left_line_low2] & 255) - 0x44;
    if (right >= 0 && right >= sprite(2)) { set(1, 0x28, 3); M[N.bridge_side] = twice(N.verge_left_line_low2, 0x80); return true; }
    const left = twice(LEFT + 56, 0x28);
    if (left < 0x50 || left >= sprite(2)) {
      if (left >= 0x50) M[N.buggy_lane] = 0;
      if (twice(N.road_left_kerb_low, 0x40) >= sprite(0)) { set(1, 0xD8, 1); return false; }
      if (!I.bridge_side_move) { set(1, 0xD8, 1); yield* P.draw_road_rows(); }
      return true;
    }
    set(0, 0x28, 1);
    const third = twice(N.verge_right_line_low, 0x64);
    if (third < 0xA0 || third >= sprite(0)) return false;
    set(0, 0xD8, 2);
    yield* P.draw_road_rows();
    M[N.turn_rate] = 6;
    P.turn_road_right();
    yield* P.draw_road_rows();
    P.turn_road_right();
    return true;
  };
  P.draw_bridge_sides = () => {
    I.bridges_rows--;
    M[N.bridges_row_count] = 0;
    const far = I.bridges_far_row, near = I.bridges_near_row, row = far === 0x48 ? near : far;
    if (far === 0x48) { M[N.bridges_row_count]++; I.bridges_far_row = near; }
    const going = M[N.bridges_row_count], kind = I.bridges_kind;
    const ends = (a, x, sides, v, road = N.pattern_93D0) => { const p = patterns(row, x); if (going) pair(a, road, p); else two(a, M[sides + (p >> 1)], v); };
    const right = M[N.verge_left_line_x + row], third = M[N.verge_right_line_x + row], second = M[TWO + row];
    if (right >= 0xB0) ends(run(P.word(N.ramp_row_addresses + (2 * row & 255)), target(kept(AT_RIGHT, row)), 8, kind), right, N.bridge_side_patterns, 0xFF);
    if (neg(third) ? third >= 0xB0 : third < 0x4C) ends(run(base(row), target(kept(AT_THREE, row)), -8, kind), third, N.table_3FC9, 0x55);
    const to = target(kept(AT_LEFT, row) + 0x18);
    const from = neg(second) && second < 0x9C ? P.word(N.ramp_row_addresses + (2 * row & 255)) : kept(AT_TWO, row) + 0x20 & 0xFFFF;
    ends(from, second, N.bridge_side_patterns_2, 0x55);
    ends(run(from, to, 8, near ? 0xAA : 0x55, 8), M[LEFT + row], N.bridge_side_patterns, 0xFF, N.kerb_patterns);
    if (going) { I.bridges_near_row = near + 1; I.bridges_far_row = 0x48; } else I.bridges_far_row = row + 1;
  };

  // --- the tunnel. Its settings, by the listing's addresses: the sky's colours and the ground's
  // character and colour, and what the tunnel is drawn with
  const T = { sky13: N.tunnel_colours, sky: 0x8F41, panel: 0x8F43, ground: 0x8F44, groundColour: 0x8F45, wide: 0x8F46, from: 0x8F47,
    inside: 0x8F48, edge: 0x8F49, face: 0x8F4A, above: 0x8F4B, dark: 0x8F4C, mask: 0x8F4D, mouth: 0x8F4E };
  const SCREEN = 0x4400;
  const cell = (row, x, v) => { M[SCREEN + 40 * row + x] = v; };
  const tint = (row, x, v) => paint(40 * row + x, v);
  P.init_tunnel_tables = () => P.prepare_tunnel();
  P.prepare_tunnel = () => {
    for (let x = 0x77; x >= 0; x--) M[N.saved_sky_row_13 + x] = M[SCREEN + 40 * 13 + x];
    for (let i = 0; i < 6; i++) M[N.tunnel_colours + i] = M[N.course_colours + 5 * i + M[N.course]];
    (I.tunnel_lit ? [0x0B, 0x3F, 0x11, 0x20, 0x20, 0, 0x3D] : [0, 0x3E, 0xCC, 0x3E, 0x3F, 0x0F, 0x3F]).forEach((v, i) => { M[T.inside + i] = v; });
  };
  // a stage covers one more row of the ground, and from the fourth on rows of the sky above
  const colourRows = n => [15, ...(n >= 4 ? [14] : []), ...(n >= 7 ? [13] : []), ...(n >= 9 ? [12] : []), ...Array.from({ length: n - 1 }, (_, i) => 16 + i)];
  const skyRows = n => [13, 12, 11, 10].slice(0, n < 4 ? 0 : n === 4 ? 1 : n < 7 ? 2 : n === 7 ? 3 : 4);
  const STAGE = Array.from({ length: 11 }, (_, n) => n && { colours: colourRows(n), ground: Array.from({ length: n - 1 }, (_, i) => 16 + i), sky: skyRows(n), dark: n < 7 ? 0 : n < 9 ? 1 : 2 });
  const WIDE = [0, 4, 5, 7, 9, 0x0B, 0x0C, 0x0D, 0x0E, 0x10, 0x11];
  const NAMES = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'all'];
  NAMES.forEach((name, i) => {                     // one column beside the mouth
    const S = STAGE[i + 1];
    P['fill_tunnel_rows_' + name] = x => {
      for (const r of S.colours) tint(r, x, M[T.face]);
      for (const r of S.ground) cell(r, x, M[T.face]);
      for (const r of S.sky) cell(r, x, M[T.above]);
      cell(14, x, M[T.edge]); cell(15, x, M[T.edge]);
    };
  });
  const limits = (a, b, col) => { M[a] = M[N.tunnel_edge_x + col]; M[b] = M[a] - 4; };
  P.draw_tunnel_entrance = function* () {
    if (I.tunnel_in_stage) yield* entrance();
    yield* P.draw_tunnel_exit();
  };
  const entrance = function* () {
    const stage = I.tunnel_in_stage;
    M[N.road_top_cover] = stage - 8;
    yield* below(0x8019);
    if (stage >= 0x50) return deep();
    const mouth = M[N.temp_4E] = column(M[0x3E40 + stage]);
    limits(N.edge_limit_2, N.edge_limit_6, mouth);
    const n = I.buggy_stopped ? 8 : stage === 0x4F ? 10 : stage & 7 ? 0 : stage >> 3;
    if (!n) return;
    const S = STAGE[n], fill = P['fill_tunnel_rows_' + NAMES[n - 1]];
    let x = 0;
    do { fill(x); x = x + 1 & 255; } while (x !== mouth);
    M[T.wide] = WIDE[n]; M[T.from] = x;
    for (let y = WIDE[n]; y; y--) {
      for (const r of S.colours) tint(r, x, M[T.inside]);
      for (const r of S.ground) cell(r, x, 0xCC);
      cell(15, x, 0x3F); cell(14, x, n < 4 ? 0x3E : 0x3F);
      S.sky.forEach((r, i) => cell(r, x, M[i < S.dark ? T.dark : T.above]));
      x = x + 1 & 255;
      if (n > 6 && x === 0x28) break;
    }
    if (n > 1) limits(N.edge_limit_1, N.edge_limit_5, x);
    if (n < 7 || x !== 0x28) do { fill(x); x = x + 1 & 255; } while (x !== 0x28);
    P.draw_tunnel_edge();
    if (n === 8) {                                 // into the wall beside the mouth
      yield { cp: 0x853E };
      const sprite = P.io.vicRead(0);
      const stopped = I.buggy_stopped, hit = !stopped && (twice(N.road_left_kerb_low, 0x38) >= sprite || twice(LEFT + 56, 0x40) < sprite);
      if (hit) { I.road_speed = 0; I.buggy_stopped = 1; }
      if (hit || stopped) { I.water_far_row = 0x38; I.tunnel_in_steps = 0; return; }
    }
    I.water_far_row = 8 * (n - 1);
    if (!I.tunnel_in_steps) return;
    I.tunnel_in_steps--;
    I.tunnel_in_stage = n === 9 ? 0x4F : n === 10 ? 0x50 : 8 * n + 8;
  };
  const deep = () => {                             // inside
    for (let x = 0; x < 0x28; x++) {
      P.fill_tunnel_column(x);
      if (I.tunnel_in_stage === 0x50) for (let r = 16; r < 25; r++) cell(r, x, 0xCC);
    }
    if (!I.tunnel_out_stage) P.draw_tunnel_edge();
    I.water_far_row = 0x48; I.tunnel_in_stage = 0x51;
    M[N.edge_limit_2] = 0xA4; M[N.edge_limit_6] = 0xA0; M[N.edge_limit_1] = 0x44; M[N.edge_limit_5] = 0x40;
    if (!I.tunnel_lit) I.sky_colour = 0;
  };
  P.fill_tunnel_column = x => {
    for (let r = 12; r < 25; r++) tint(r, x, M[T.inside]);
    for (let r = 9; r < 12; r++) tint(r, x, M[T.inside]);
    cell(14, x, M[T.mouth]); cell(15, x, M[T.mouth]);
    for (let r = 9; r < 14; r++) cell(r, x, M[T.dark]);
  };
  P.ground_column = x => { for (let r = 16; r < 25; r++) cell(r, x, M[T.ground]); };
  P.draw_tunnel_edge = () => {
    if (!I.tunnel_lit) return;
    for (let x = 0x27; x >= 0; x--) { tint(14, x, 9); tint(15, x, 9); }
    const inside = I.tunnel_in_stage >= 0x50;
    let x = inside ? 0 : M[T.from], n = inside ? 0x27 : M[T.wide];
    do { cell(14, x, 0x3D); cell(15, x, 0x3D); x = x + 1 & 255; n = n - 1 & 255; } while (n);
    const y = column(M[TWO]) + 1 & 255;
    if (!inside) {
      if (y < M[N.temp_4E]) return;
      M[T.wide] = M[T.wide] + M[N.temp_4E] - 1;
      if (y >= M[T.wide]) return;
    }
    for (let r = 11; r < 16; r++) { cell(r, y, 0x20); cell(r, y + 1, 0x20); }
  };

  // --- and out of it: the sky and the ground put back
  const skyBack = (row, saved, c, was) => x => { if (M[SCREEN + 40 * row + x] !== was()) return; cell(row, x, M[saved + x]); tint(row, x, M[c]); };
  P.restore_row_15 = skyBack(15, N.saved_sky_row_15, T.sky, () => M[T.mouth]);
  P.restore_row_14 = skyBack(14, N.saved_sky_row_14, T.sky, () => M[T.mouth]);
  P.restore_row_13 = skyBack(13, N.saved_sky_row_13, T.sky13, () => 0x3F);
  for (const r of [12, 11, 10]) P['restore_row_' + r + '_unused'] = x => { if (M[SCREEN + 40 * r + x] === 0x3F) { cell(r, x, 0x20); tint(r, x, 0x0C); } };
  for (let r = 16; r < 25; r++) P['ground_cell_row_' + r] = x => { if (!(colour(40 * r + x) & M[T.mask])) { tint(r, x, M[T.groundColour]); cell(r, x, M[T.ground]); } };
  const OUT = { 0x08: [4, 0x18], 0x18: [6, 0x20], 0x20: [8, 0x28], 0x28: [10, 0x30], 0x30: [12, 0x38], 0x38: [13, 0x40], 0x40: [14, 0x48], 0x48: [15, 0x4F], 0x4F: [17, 0x50] };
  P.draw_tunnel_exit = function* () {
    const stage = I.tunnel_out_stage;
    if (!stage) return;
    M[N.road_top_cover_right] = I.water_near_row = stage - 8;
    if (I.tunnel_in_stage) yield { cp: 0x886E }; else yield* below(0x886E);
    if (stage === 0x50) return P.draw_tunnel_exit_last();
    const mouth = M[N.temp_4E] = column(M[0x3E40 + stage]);
    limits(N.edge_limit_4, N.edge_limit_8, mouth);
    if (!OUT[stage]) return;
    const [wide, next] = OUT[stage], last = stage === 0x4F ? 24 : 15 + (stage >> 3) - (stage > 8 ? 1 : 0);
    const dark = x => { for (let r = 16; r <= last; r++) cell(r, x, 0); };
    const black = x => !(colour(40 * 16 + x));
    let x = mouth;
    if (stage < 0x38) {
      if (stage > 8) for (let q = mouth; black(q);) { dark(q); q = q - 1 & 255; if (!q) break; }
      for (let n = wide; n; n--) {
        if (stage === 0x30) P.restore_row_13(x);
        P.restore_row_14(x); P.restore_row_15(x);
        for (let r = 16; r <= last; r++) P['ground_cell_row_' + r](x);
        x = x + 1 & 255;
      }
      limits(N.edge_limit_3, N.edge_limit_7, x);
      if (stage > 0x18) while (black(x)) { dark(x); x = x + 1 & 255; if (x === 0x28) break; }
    } else {
      x = 0;
      do { P.fill_tunnel_column(x); dark(x); x = x + 1 & 255; } while (x !== mouth);
      for (let n = wide; n; n--) {
        for (const r of stage === 0x4F ? [10, 11, 12] : stage === 0x48 ? [11, 12] : [12]) cell(r, x, 0x20);
        cell(13, x, M[N.saved_sky_row_13 + x]); cell(14, x, M[N.saved_sky_row_14 + x]); cell(15, x, M[N.saved_sky_row_15 + x]);
        tint(13, x, M[T.sky13]); tint(14, x, M[T.sky]); tint(15, x, M[T.sky]);
        for (let r = 16; r <= last; r++) tint(r, x, M[T.groundColour]);
        P.ground_column(x);
        x = x + 1 & 255;
      }
      limits(N.edge_limit_3, N.edge_limit_7, x);
      do { P.fill_tunnel_column(x); if (black(x)) dark(x); x = x + 1 & 255; } while (x !== 0x28);
    }
    if (!I.tunnel_out_steps) return;
    if (stage === 0x28) I.tunnel_in_stage = I.tunnel_in_steps = 0;
    I.tunnel_out_stage = next;
    if (stage !== 0x40) I.tunnel_out_steps--;   // the one stage that takes no step
  };
  P.draw_tunnel_exit_last = () => {
    for (let x = 0; x < 0xA0; x++) { M[0x4568 + x] = 0x20; paint(0x168 + x, 0x0C); }
    for (let x = 0; x < 0x28; x++) {
      cell(13, x, M[N.saved_sky_row_13 + x]); cell(14, x, M[N.saved_sky_row_14 + x]); cell(15, x, M[N.saved_sky_row_15 + x]);
      tint(13, x, M[T.sky13]); tint(14, x, M[T.sky]); tint(15, x, M[T.sky]);
    }
    for (let i = 0; i < 0x168; i++) { paint(0x280 + i, M[T.groundColour]); M[0x4680 + i] = M[T.ground]; }
    for (const a of [N.tunnel_in_steps, N.tunnel_out_steps, N.tunnel_in_stage, N.tunnel_out_stage, N.water_far_row, N.water_near_row, N.road_top_cover, N.road_top_cover_right]) P.store(a, 0);
    I.sky_colour = M[T.panel];
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
