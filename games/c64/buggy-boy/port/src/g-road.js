// The road in the bitmap ($289C-$35CD, $9288-$92E5): 72 rows, four lines a row (the left edge, two
// lane lines, the right edge), each a pattern of a few bytes at the line's X. A row first rubs out
// the last pass's lines, whose places it keeps in the tables at $04D8-$06D0.
(function (root) {
'use strict';
const N = root.BuggyNames;
root.BuggyGroups.road = function (P) {
  const M = P.M, I = P.shared;
  const LEFT = N.road_right_kerb_x, TWO = N.road_left_kerb_x, THREE = N.verge_right_line_x, RIGHT = N.verge_left_line_x;
  // where each row's lines were last drawn: the tables' high and low bytes
  const AT_LEFT = [0x04D8, 0x0520], AT_TWO = [0x0568, 0x05B0], AT_THREE = [0x05F8, 0x0640], AT_RIGHT = [0x0688, 0x06D0];
  const kept = (t, row) => M[t[0] + row] << 8 | M[t[1] + row];
  const keep = (t, row, a) => { M[t[0] + row] = a >> 8; M[t[1] + row] = a; };
  const base = row => M[N.road_row_base_hi + row] << 8 | M[N.road_row_base_lo + row];
  P.ROAD = { AT_LEFT, AT_TWO, AT_THREE, AT_RIGHT, kept, keep, base };

  let ptr = 0;                                     // $FB/$FC, which the game keeps in zero page
  const point = a => { ptr = a & 0xFFFF; P.setWord(N.ptr_lo, ptr); };
  const put = (y, v) => { P.drawn++; M[ptr + y & 0xFFFF] = v; };
  const puts = (v, ...ys) => { for (const y of ys) put(y, v); };
  // the byte the line's X falls in, and in temp_4E which pattern: by the pixel pair, from the row's set
  const find = row => {
    const x = M[N.line_x], a = M[N.road_row_hi + row] << 8 | M[N.road_row_lo + row];
    point(x < 0x80 ? a + M[N.x_to_row_offset + x] : a - M[N.x_to_row_offset + (3 - x & 255)]);
    return M[N.temp_4E] = 2 * (x & 3) + M[N.road_row_pixel_set + row];
  };
  // bytes left of the pointer, through temp_4E
  const before = (by, v, ys, write = true) => {
    const a = ptr - by & 0xFFFF;
    P.setWord(N.temp_4E, a);
    if (write) for (const y of ys) { P.drawn++; M[a + y & 0xFFFF] = v; }
  };
  const neg = v => v >= 0x80;
  const bridged = row => row >= I.bridges_near_row && row < I.bridges_far_row;
  const watered = row => I.water_kind && row >= I.water_near_row && row < I.water_far_row;
  const tunnel = () => I.tunnel_out_stage || I.tunnel_in_stage;
  const under = row => row < M[N.road_top_cover], underRight = row => row < M[N.road_top_cover_right];

  P.draw_road_if_moving = function* () { if (I.road_speed) yield* P.draw_road_rows(); };
  P.draw_road_rows = function* () {
    M[N.road_row] = 0;
    do {
      yield { cp: 0x28A0 };
      const row = M[N.road_row];
      if (!I.bridges_far_row) P.rub_out_row(row);
      M[N.line_x] = M[LEFT + row];
      P.draw_right_kerb_row(row);
      P.draw_left_kerb_row(row);
      P.draw_right_line_row(row);
    } while (M[N.road_row] !== 0x48);
  };
  P.rub_out_row = row => {
    const stage = M[N.ramp_stage], near = I.water_near_row, far = I.water_far_row;
    M[N.erased_flag] = 0;
    if (!neg(stage)) { point(kept(AT_TWO, row)); puts(0xFF, 0x20, 0x28); M[N.erased_flag]++; }
    if (I.water_kind) return;
    if (!(row < M[N.water_top_row] || M[N.ramp_cover_row] || (far && (row < near || row < far)))) return;
    point(kept(AT_THREE, row)); puts(0xFF, 0, 8);
    if (row >= near && row >= far) {
      if (neg(stage) ? row >= M[N.ramp_cover_row] : stage < 0x0C && row < M[N.ramp_first_row]) return;
    }
    point(kept(AT_RIGHT, row)); puts(0xFF, 0, 8);
  };
  P.next_road_row = row => { M[N.road_row] = row + 1; };

  // --- the left edge
  P.draw_right_kerb_row = row => {
    const x = M[N.line_x], right = x < 0x80;
    const fill = () => { puts(M[N.edge_fill_pattern], 0x10, 8, 0); keep(AT_LEFT, row, ptr); };
    const rest = () => { puts(0xFF, 0x28, 0x30, 0x38); fill(); };
    if (right && x >= 0x40) {
      const a = base(row) - 0x18;
      keep(AT_LEFT, row, a); point(a);
      return bridged(row) ? fill() : rest();
    }
    if (!right && x < 0xB0) return keep(AT_LEFT, row, base(row));
    const p = find(row);
    if (!right) put(0x28, 0xFF);
    if (watered(row)) {
      put(0x20, M[N.water_edge_patterns + 1 + p]); put(0x18, M[N.water_edge_patterns + p]);
      puts(0xAA, 0x10, 8); if (p >= 0x20) put(0, 0xAA);
      put(0x28, 0x55);
      if (!right) puts(0x55, 0x30, 0x38); else if (x < 0x34) puts(0x55, 0x30, 0x38, 0x40);
      return keep(AT_LEFT, row, ptr);
    }
    if ((right ? edgeRight : edgeLeft)(row, x, p)) {
      put(0x20, M[N.edge_patterns + 1 + p]); put(0x18, M[N.edge_patterns + p]);
      return rest();
    }
    if (bridged(row)) {
      put(0x20, 0xFF); put(0x18, M[N.bridge_side_patterns + (p >> 1)]);
      if (!right || x < 0x38) { put(0x28, 0xFF); if (row >= 0x20) put(0x30, 0xFF); }
      puts(0x55, 0x10, 8);
      M[N.edge_fill_pattern] = 0x55;
      return fill();
    }
    put(0x20, M[N.kerb_patterns + 1 + p]); put(0x18, M[N.kerb_patterns + p]);
    M[N.edge_fill_pattern] = 0xAA;
    rest();
  };
  // Is the edge here behind a wall, a log or a tunnel's mouth, whose sides are the limits? One for a
  // line right of the bitmap's left side, one for a line off it, where the limits compare as they do
  const edgeRight = (row, x, p) => {
    const s = M[N.structure_stage], two = M[N.edge_limit_2];
    // a log's first stages with its side off the left: the game goes on with the pattern's number
    // where the row should be, and compares that row's edge
    if (s < 0x0A) { if (neg(two)) { row = p; x = M[LEFT + p]; } else if (x < two) return true; }
    else {
      if (neg(M[N.wall_stage]) && !tunnel()) return false;
      const one = M[N.edge_limit_1];
      if (!(!(!neg(two) && x < two) && !neg(one) && x < one) && under(row)) return true;
    }
    if (x >= M[N.edge_limit_3] && underRight(row)) return true;
    return !neg(M[N.edge_limit_4]) && x < M[N.edge_limit_4] && underRight(row);
  };
  const edgeLeft = (row, x, p) => {
    const s = M[N.structure_stage], two = M[N.edge_limit_2];
    if (s < 0x0A) return p < 0x10 && (!neg(two) || two >= x);
    if (neg(M[N.wall_stage]) && !tunnel()) return false;
    const one = M[N.edge_limit_1];
    if (!(neg(two) && x >= two && (!neg(one) || x < one)) && under(row)) return true;
    if (neg(M[N.edge_limit_3]) && x >= M[N.edge_limit_3] && underRight(row)) return true;
    return x < M[N.edge_limit_4] && underRight(row);
  };

  // --- the second line, with the grass or the water on its right
  P.draw_left_kerb_row = row => {
    const x = M[N.line_x] = M[TWO + row];
    if (neg(x)) return P.draw_left_kerb_off(row);
    if (x >= 0x4C) return keep(AT_TWO, row, base(row));
    const p = find(row);
    if (watered(row)) {
      put(0x28, M[N.water_line_patterns + 1 + p]); put(0x20, M[N.water_line_patterns + p]);
      if (row >= 4) put(0x30, 0xAA);
      if (row >= 0x20) puts(0xAA, 0x38, 0x40);
      puts(0x55, 0x18, 0x10, 8, 0);
      return keep(AT_TWO, row, ptr);
    }
    if (lineRight(row, x)) { put(0x28, M[N.pattern_9470 + 1 + p]); put(0x20, M[N.pattern_9470 + p]); }
    else if (bridged(row)) {
      put(0x28, 0x55); put(0x20, M[N.bridge_side_patterns_2 + (p >> 1)]); put(0x30, 0x55);
      puts(0xFF, 0x18, 0x10);
      M[N.edge_fill_pattern] = 0x55;
    } else {
      put(0x28, M[N.pattern_93F8 + 1 + p]); put(0x20, M[N.pattern_93F8 + p]);
      M[N.edge_fill_pattern] = 0xAA;
    }
    const fill = M[N.edge_fill_pattern], erased = M[N.erased_flag];
    if (row >= 4) put(0x30, fill);
    if (!erased) puts(0xFF, 0x18, 0x10);
    if (erased || row >= 0x10) {
      put(0x38, fill);
      if (row >= 0x20) put(0x40, fill);
      if (!erased) put(8, 0xFF);
    }
    keep(AT_TWO, row, ptr);
  };
  const lineRight = (row, x) => {
    if (neg(M[N.wall_stage]) && M[N.structure_stage] >= 9 && !tunnel()) return false;
    const six = M[N.edge_limit_6], five = M[N.edge_limit_5];
    if (!(!(!neg(six) && x < six) && !neg(five) && x < five) && under(row)) return true;
    if (x >= M[N.edge_limit_7] && underRight(row)) return true;
    return !neg(M[N.edge_limit_8]) && x < M[N.edge_limit_8] && underRight(row);
  };
  const lineLeft = (row, x) => {
    if (neg(M[N.wall_stage]) && M[N.structure_stage] >= 0x0A && !tunnel()) return false;
    const six = M[N.edge_limit_6], five = M[N.edge_limit_5];
    if (!(neg(six) && x >= six && (!neg(five) || x < five)) && under(row)) return true;
    if (neg(M[N.edge_limit_7]) && x >= M[N.edge_limit_7] && underRight(row)) return true;
    return x < M[N.edge_limit_8] && underRight(row);
  };
  P.draw_left_kerb_off = row => {
    const x = M[N.line_x], off = () => keep(AT_TWO, row, ptr);
    if (x < 0x9C) {
      point(kept(AT_TWO, row)); puts(0xAA, 0x20, 0x28);
      point(base(row) - 0x20); off();
      if (bridged(row)) return;
    } else {
      const p = find(row);
      if (watered(row)) {
        put(0x28, M[N.water_line_patterns + 1 + p]); put(0x20, M[N.water_line_patterns + p]);
        if (x >= 0xAC) {
          if (row >= 4) put(0x30, 0xAA);
          if (row >= 0x20) puts(0xAA, 0x38, 0x40);
          puts(0x55, 0x18, 0x10, 8, 0);
        }
        return off();
      }
      const behind = lineLeft(row, x);
      if (!behind && bridged(row)) {
        put(0x28, 0x55); put(0x20, M[N.bridge_side_patterns_2 + (p >> 1)]); put(0x30, 0x55);
        if (x >= 0xA8) puts(0xFF, 0x18, 0x10);
      } else {
        const set = behind ? N.pattern_9470 : N.pattern_93F8;
        put(0x28, M[set + 1 + p]); put(0x20, M[set + p]);
        if (!behind) M[N.edge_fill_pattern] = 0xAA;
        if (!I.bridges_far_row || row < 8) put(0x18, 0xFF);
      }
    }
    const fill = M[N.edge_fill_pattern], erased = M[N.erased_flag];
    if (row >= 4) put(0x30, fill);
    if (x >= 0xA0 && !erased) put(0x18, 0xFF);
    if (x >= 0xA4 && !erased) put(0x10, 0xFF);
    if (row >= 0x10) {
      put(0x38, fill);
      if (row >= 0x20) put(0x40, fill);
      if (x >= 0xA8 && !erased) put(8, 0xFF);
    }
    off();
  };

  // --- the third line
  const past = limit => M[limit] + 0x0A & 255;     // a limit, and five characters on
  P.draw_right_line_row = row => {
    if (I.water_far_row && row >= I.water_near_row && row < I.water_far_row) {
      keep(AT_THREE, row, base(row)); keep(AT_RIGHT, row, base(row));
      return P.next_road_row(row);
    }
    P.draw_right_line_body(row);
  };
  const threeHidden = (row, x) => {                // a line right of the bitmap's left side
    if (row < M[N.water_top_row]) return true;
    const two = past(N.edge_limit_2), one = past(N.edge_limit_1), three = past(N.edge_limit_3);
    let hidden = false;
    if (!neg(M[N.structure_stage]) && !neg(two)) hidden = two >= x;
    else if (!neg(M[N.wall_stage]) && M[N.wall_stage] >= 0x0A) hidden = neg(one) || one < x;
    else if (tunnel() && !(row >= M[N.road_top_cover_right])) hidden = neg(three) || three < x || (!neg(two) && two >= x);
    return hidden || x >= 0x4C;
  };
  P.draw_right_line_body = row => {
    const x = M[N.line_x] = M[THREE + row];
    const end = () => { P.step_ramp_stage(row); P.draw_left_line_row(row); };
    if (row < M[N.water_top_row] || !neg(x)) {
      if (threeHidden(row, x)) {
        const a = base(row);
        keep(AT_THREE, row, a);
        point(a & 0xFF00 | (a - 0x18 & 255));      // with no borrow
        if (bridged(row)) { if (x >= 0x7C) puts(0x55, 0x10, 0x28); else put(0x10, 0xFF); }
        else if (x < 0x60) puts(0xFF, 0, 8, 0x10);
        return end();
      }
    } else {
      const two = past(N.edge_limit_2);
      if ((!neg(M[N.structure_stage]) && neg(two) && two >= x) || x < 0xB0) { keep(AT_THREE, row, base(row)); return end(); }
    }
    const p = find(row);
    if (bridged(row)) {
      puts(0x55, 8, 0x10);
      if (x < 0x44) put(0x18, 0x55);
      put(0, M[N.table_3FC9 + (neg(x) ? p : p >> 1)]);   // off the left, the pattern's number is not halved
      if (row >= 8) before(0x10, 0xFF, [0, 8]);
    } else {
      put(8, M[N.pattern_93D0 + 1 + p]); put(0, M[N.pattern_93D0 + p]);
      if (neg(x) || x < 0x44) puts(0xFF, 0x10, 0x18, 0x20);
      before(0x18, 0xFF, [0, 8, 0x10], row >= 0x12);
    }
    keep(AT_THREE, row, ptr);
    end();
  };
  // the ramp's stage steps on the first row; a buggy too far left for it stops there
  P.step_ramp_stage = row => {
    const height = I.ramp_height;
    if (row || !height || neg(height)) return;
    I.ramp_height = height - 1;
    if (M[N.ramp_stage] === 0x12) return;
    if (M[N.ramp_stage] === 6) {
      if (I.buggy_stopped) return;
      if ((2 * M[N.road_left_kerb_low] - 0x40 & 255) >= P.io.vicRead(0)) { I.road_speed = 0; I.buggy_stopped = 1; return; }
    }
    if (M[N.ramp_stage] !== 9 || !I.structure_flag) M[N.ramp_stage]++;
    M[N.ramp_cover_row] = M[N.stage_cover_row + M[N.ramp_stage]];
  };

  // --- the right edge
  const rightHidden = (row, x) => {
    const s = M[N.structure_stage], two = past(N.edge_limit_2), one = past(N.edge_limit_1);
    if (!neg(x)) {
      let hidden = false;
      if (!neg(s) && s >= 9 && !neg(two)) hidden = two >= x;
      else if (!neg(M[N.wall_stage])) hidden = neg(one) || one < x;
      else if (tunnel() && underRight(row)) {
        const three = past(N.edge_limit_3);
        hidden = neg(one) || one < x || (!neg(two) && two >= x) || neg(three) || three < x;
      }
      return hidden || x >= 0x4C;
    }
    let hidden = false;
    if (!neg(s) && s >= 0x0A) hidden = !neg(two) || two >= x;
    else if (!neg(M[N.wall_stage])) hidden = neg(one) && one < x;
    else if (tunnel() && underRight(row)) {
      const four = past(N.edge_limit_4);
      hidden = !neg(four) || four >= x || (neg(one) && one < x);
    }
    return hidden || x < 0xB0;
  };
  P.draw_left_line_row = row => {
    if (row >= M[N.ramp_foot_row] && row < M[N.ramp_cover_row]) { keep(AT_RIGHT, row, base(row)); return P.next_road_row(row); }
    const x = M[N.line_x] = M[RIGHT + row];
    if (rightHidden(row, x)) {
      if (!neg(x)) keep(AT_RIGHT, row, base(row));
      else {
        const a = P.word(N.ramp_row_addresses + 2 * row);
        P.setWord(N.temp_4E, a);
        keep(AT_RIGHT, row, a);
        if (!bridged(row) && x >= 0xA0) for (const y of [0, 8, 0x10, 0x18]) { P.drawn++; M[a + y] = 0xFF; }
      }
      return P.next_road_row(row);
    }
    const p = find(row);
    if (bridged(row)) {
      put(8, 0xFF);
      if (row >= (neg(x) ? 0x14 : 0x20)) puts(0xFF, 0x10, 0x18);
      put(0, M[N.bridge_side_patterns + (p >> 1)]);
      if (!neg(x) || x >= 0xB8) before(0x10, 0x55, [0, 8]);
    } else {
      put(8, M[N.pattern_93D0 + 1 + p]); put(0, M[N.pattern_93D0 + p]);
      if (!M[N.erased_flag]) {
        if (row >= 0x12) puts(0xFF, 0x10, 0x18, 0x20);
        before(0x18, 0xFF, [0, 8, 0x10], !neg(x) || x >= 0xB8);
      }
    }
    keep(AT_RIGHT, row, ptr);
    P.next_road_row(row);
  };

  // --- where the lines cross each row: an offset, plus the row times a slope kept as a whole part
  // and a fraction of 96, plus the row's share of the bend
  P.compute_road_lines = () => {
    const bend = 0x0490;
    const lines = [
      [LEFT, N.temp_4E, N.line1_fraction, N.line1_slope_frac, N.line1_slope_whole, N.line1_offset],
      [TWO, N.temp_4F, N.line2_fraction, N.line2_slope_frac, N.line2_slope_whole, N.line2_offset],
      [THREE, N.line3_offset, N.line3_fraction, N.line3_slope_frac, N.line3_slope_whole, N.line3_offset_far],
      [RIGHT, N.line4_offset, N.line4_fraction, N.line4_slope_frac, N.line4_slope_whole, N.line4_offset_far],
    ];
    lines.forEach(([to, at, frac, slope, whole, offset], i) => {
      let x = 0, f = 0xA0;
      for (let row = 0; row < 72; row++) {
        f += M[slope];
        if (f > 255) {
          f &= 255;
          // the first line goes on until the fraction runs out, the others while its top bit is clear
          for (;;) {
            x += M[whole];
            f -= 0x60;
            const out = f < 0;
            f &= 255;
            if (i ? f >= 0x80 : out) break;
          }
        }
        M[to + row] = x + M[offset] + M[bend + row];
      }
      M[at] = x; M[frac] = f;
    });
  };
  P.build_row_bend_unused = () => {
    for (let x = 0x47; x >= 0; x--) {
      let y = 0;
      M[N.temp_4E] = M[N.line1_slope_frac];
      do {
        const f = 0x0448 + x;
        let go = true;
        if (M[f] >= 0x80) { const v = M[f] + M[0x0400 + x]; M[f] = v; if (v < 256) go = false; else y--; }
        while (go) { const v = M[f] - M[N.zp_53]; M[f] = v; if (v < 0) go = false; else y--; }
      } while (P.dec(N.temp_4E));
      M[LEFT + x] = y;
    }
  };
  // a step of a bend: the far rows move most
  const bendRows = (by) => {
    M[N.bend_step] = 0x24;
    for (let x = 0; x < 0x48; x++) {
      const f = 0x0448 + x, off = 0x0490 + x, right = by > 0;
      let go = true;
      if (right ? M[f] < 0x80 : M[f] >= 0x80) {
        const v = M[f] - by * M[N.bend_step];
        M[f] = v;
        if (right ? v >= 0 : v < 256) go = false; else M[off] += by;
      }
      while (go) {
        const v = M[f] + by * M[0x0400 + x];
        M[f] = v;
        if (right ? v > 255 : v < 0) go = false; else M[off] += by;
      }
      if (x + 1 & 2) M[N.bend_step]--;
    }
  };
  P.bend_rows_right = () => bendRows(1);
  P.bend_rows_left = () => bendRows(-1);
  P.apply_bend = () => {
    if (!I.road_speed || I.crash_count) return;
    M[N.bend_rate] = 0x21 - I.road_speed;
    const b = I.bend_pending;
    if (!b) return;
    if (b >= 0x80) { I.bend_pending = b + 1; I.bend_now++; P.bend_rows_left(); }
    else { I.bend_pending = b - 1; I.bend_now--; P.bend_rows_right(); }
    P.compute_road_lines();
  };
  P.colour_kerbs = () => {
    for (let row = 0; row < 72; row++) {
      point(kept(AT_TWO, row));
      let y = 0x30;
      while (M[ptr + y & 0xFFFF] === 0xFF || M[ptr + y & 0xFFFF] === 0xAA) { put(y, 0xAA); y = y + 8 & 255; }
    }
  };

  // --- steering: the four slopes together
  P.steer_and_edges = function* () {
    if (I.jump_stage) return;
    const stopped = I.buggy_stopped;
    if (!stopped) return P.steer_from_stick();
    if (stopped === 0xFF) return;
    const stage = I.stop_stage;
    if (stage && stage !== 4) return;
    M[N.turn_rate] = 4;                            // stopped by something: the road turns back under it
    yield* P.draw_road_rows();
    let left;
    if (I.bridges_far_row) {
      const side = M[N.bridges_side_flag], at = P.io.vicRead(0);
      M[N.temp_4E] = side ? 2 * M[N.verge_left_line_low2] - 0x2C : 2 * M[N.road_right_kerb_low] - 0x18;
      if ((M[N.temp_4E] - at & 255) < (side ? 0x0A : 8)) { I.buggy_stopped = 0xFF; return; }
      left = M[N.temp_4E] < at;
    } else {
      const e = M[N.road_right_kerb_low];
      if (e >= 0x0A && e <= 0x0D) { I.buggy_stopped = 0xFF; return; }
      left = neg(e) || e < 0x0C;
    }
    if (left) P.turn_road_left(); else P.turn_road_right();
  };
  P.steer_from_stick = () => {
    let x = (I.road_speed >> 1) << 2 & 255;
    if (x < 4) x = 4;
    if (I.bridges_far_row && x > 0x34) x = 0x34;
    if (I.crash_count) return;
    const d = M[N.last_turn] = I.stick_direction;
    if (d === 6 || d > 0x0C || d & 1) return;
    M[N.turn_rate] = M[N.turn_rates + x + (d < 6 ? 4 - d >> 1 : d - 8 >> 1)];
    if (d < 6) P.turn_left_if_moving(); else P.turn_right_if_moving();
  };
  P.turn_left_if_moving = () => { if (I.road_speed) P.turn_road_left(); };
  P.turn_right_if_moving = () => { if (I.road_speed) P.turn_road_right(); };
  const SLOPES = [[N.line1_slope_frac, N.line1_slope_whole], [N.line2_slope_frac, N.line2_slope_whole], [N.line3_slope_frac, N.line3_slope_whole], [N.line4_slope_frac, N.line4_slope_whole]];
  const turn = left => {
    const by = M[N.turn_rate];
    I.edge_touch = 0;
    M[N.road_heading] += left ? -by : by;
    for (const [frac, whole] of SLOPES) {
      if (neg(M[whole]) !== left) { M[frac] += by; continue; }
      const v = M[frac] - by;
      M[frac] = v;
      if (v < 0) { M[frac] = -M[frac]; M[whole] = left ? 1 : 0xFF; }
    }
    P.compute_road_lines();
  };
  P.turn_road_left = () => {
    const sprite = P.io.vicRead;
    if (I.bridges_far_row) { if (I.stop_stage) M[N.last_turn] = 0; }
    else {
      const e = (2 * M[N.verge_left_line_low] & 255) - 0x4C;
      if (e >= 0 && e >= sprite(2)) { I.edge_touch = 1; return; }
    }
    const s = M[N.structure_stage];
    if ((!neg(s) && s >= 8) || I.tunnel_out_stage >= 0x28 || I.tunnel_in_stage >= 0x48) {
      if ((2 * M[N.road_left_kerb_low] - 0x24 & 255) >= sprite(0)) { I.edge_touch = 1; return; }
    } else {
      const e = M[N.road_right_kerb_low];
      if (e >= 0x40 && e < 0x80) { if (I.buggy_stopped) I.buggy_stopped = 0xFF; return; }
    }
    turn(true);
  };
  P.turn_road_right = () => {
    const sprite = P.io.vicRead, w = M[N.wall_stage];
    if (!neg(w) && w >= 7) {
      const e = 2 * M[N.road_right_kerb_low] - 0x40 & 255;
      if (e >= 0x50 && e < sprite(2)) { I.edge_touch = 2; return; }
    }
    if (I.bridges_far_row) { if (I.stop_stage) M[N.last_turn] = 0x0C; }
    else {
      const e = (2 * M[N.verge_right_line_low] & 255) - 0x4C;
      if (e < 0 && (e & 255) < sprite(2)) { I.edge_touch = 2; return; }
    }
    if (I.tunnel_out_stage >= 0x28 || I.tunnel_in_stage >= 0x48) {
      if ((2 * M[N.road_right_kerb_low] - 0x60 & 255) < sprite(0)) { I.edge_touch = 2; return; }
    } else if (M[N.road_heading] >= 0xDC) { if (I.buggy_stopped) I.buggy_stopped = 0xFF; return; }
    turn(false);
  };
  // never called
  const everyEighth = (stop, by) => {
    if (P.inc(N.byte_02B3) !== 8) return;
    M[N.byte_02B3] = 0;
    if (M[N.turn_rate] !== stop) M[N.turn_rate] += by;
  };
  P.lower_turn_rate_unused = () => everyEighth(1, -1);
  P.raise_turn_rate_unused = () => everyEighth(0x10, 1);
  P.turn_and_slow_unused = function* () { P.lower_turn_rate_unused(); yield* P.steer_and_edges(); };
};
})(typeof window !== 'undefined' ? window : globalThis);
