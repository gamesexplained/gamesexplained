// What is drawn on the screen once a round or a life: the playfield's background, its walls and its
// bricks, the panel on the right with its numbers, and Doh's round.
(function (root) {
'use strict';
const N = root.ArkanoidNames;
root.ArkanoidGroups.screen = function (P) {
  const M = P.M, io = P.io;
  const round = () => M[N.round_p1 + M[N.current_player]];
  P.round = round;
  const colPage = hi => (hi & 3) + 0xD8;             // the page of colour RAM beside a screen page

  P.draw_playfield_background = () => {
    const from = round() & 2 ? N.tiles_set_b : N.tiles_set_a;
    M.copyWithin(N.charset_tiles, from, from + 0x200);
    M[N.row_counter] = 1; M[N.pattern_phase] = 4;
    P.setWord(N.scr_ptr, 0xC000);
    const kind = round() & 3;
    M[N.bg_colour] = M[N.background_colour_by_round + kind]; M[N.bg_char_base] = M[N.background_char_base_by_round + kind];
    for (;;) {
      const p = P.word(N.scr_ptr) + 40;
      P.setWord(N.scr_ptr, p); M[N.col_ptr] = p; M[N.col_ptr_hi] = colPage(p >> 8);
      for (let y = 0x1A, x = 1; y; y--, x = x - 1 & 3) {
        M[p + y] = x + M[N.bg_char_base] + M[N.pattern_phase];
        P.setColour(N.col_ptr, y, M[N.bg_colour]);
      }
      if (++M[N.row_counter] >= 0x19) break;
      M[N.pattern_phase] = (M[N.row_counter] & 3) << 2;
    }
    const a = M[N.enemy_anim_start + kind];
    M[N.enemy_anim] = a; M[N.enemy_anim_1] = a; M[N.enemy_anim_2] = a;
    io.vicWrite(0x22, 0x0C);
  };
  P.draw_walls = () => {
    M[N.row_counter] = 0; M[N.anim_tick] = 4;
    M[N.scr_ptr] = 0x28; M[N.col_ptr] = 0x28; M[N.scr_ptr_hi] = 0xC0; M[N.col_ptr_hi] = 0xD8;
    for (let y = 0x1B; y >= 0; y--) { M[0xC000 + y] = M[N.top_wall_row + y]; M[0xC028 + y] |= 0x10; P.col(0xD800 + y, 0x0E); }
    for (;;) {
      const p = P.word(N.scr_ptr), k = M[N.anim_tick] + 0xF1;
      M[p] = k; P.setColour(N.col_ptr, 0, 0x0E);
      M[p + 1] |= 0x10;
      M[p + 0x1B] = k + 5; P.setColour(N.col_ptr, 0x1B, 0x0E);
      if (++M[N.row_counter] >= 0x18) break;
      M[N.anim_tick] = (M[N.anim_tick] + 1) % 5;
      M[N.scr_ptr] = p + 40; M[N.col_ptr] = p + 40;
      if ((p & 255) + 40 > 255) { M[N.col_ptr_hi]++; M[N.scr_ptr_hi]++; }
    }
    P.exit_gate_close();
    M[N.exit_cells] = 0xE8; M[0xC3B3] = 0xE9; M[0xC3DB] = 0xEA;
  };
  P.exit_gate_close = () => {
    for (let y = 0x18; y >= 0; y--) M[N.chars_exit + y] = M[N.chars_wall_right + y];
    for (const a of [0xDB8B, 0xDBB3, 0xDBDB]) P.col(a, 0x0E);
  };

  // ---- the bricks
  P.draw_round_wall = () => {
    P.draw_round_numbers();
    const r = round(), at = r * 160;
    M[N.bricks_left] = 0; M[N.metal_count] = 0;
    P.setWord(N.bits_lo, r << 7);
    P.setWord(N.src_ptr, N.round_01_bricks + at);
    P.draw_wall();
  };
  P.rebuild_wall_from_buffer = () => {
    const y = M[N.current_player];
    M[N.src_ptr] = M[N.wall_buffer_lo + y]; M[N.src_ptr_hi] = M[N.wall_buffer_hi + y];
    M[N.metal_count] = 0; M[N.bricks_left] = 0;
    P.draw_wall();
  };
  // 16 rows of a map: two bytes of a bit a column, then a nibble of type a column
  P.draw_wall = () => {
    M[N.col_ptr] = 0x29; M[N.scr_ptr] = 0x29; M[N.scr_ptr_hi] = 0xC0; M[N.col_ptr_hi] = 0xD8;
    const map = P.word(N.src_ptr);
    let s = 0;
    while (s < 0xA0) {
      let bits = M[map + s] << 8 | M[map + s + 1];
      s += 2;
      for (let x = 0; x < 16; x += 2, s++) { M[N.row_nibbles + x] = M[map + s] >> 4; M[N.row_nibbles + x + 1] = M[map + s] & 15; }
      M[N.save_y] = s;
      const p = P.word(N.scr_ptr);
      for (let x = 0; x < 14; x++) {
        const y = 2 * x, there = bits & 0x8000;
        bits = bits << 1 & 0xFFFF;
        M[N.row_bits_lo] = bits; M[N.row_bits_hi] = bits >> 8;
        if (!there) continue;
        const type = M[N.row_nibbles + x];
        if (type < 8) {
          M[N.bricks_left]++;
          P.setColour(N.col_ptr, y + 1, type | 8); P.setColour(N.col_ptr, y, type | 8);
          M[p + y] = 0x80; M[p + y + 1] = 0x81;
        } else metal(p, y, x, type);
        // its shadow, on the cell under its right half and on the next one's when that is no brick
        M[p + y + 41] |= 0x10;
        if (!(M[p + y + 42] & 0x80)) M[p + y + 42] |= 0x10;
      }
      M[N.scr_ptr] = p + 40; M[N.col_ptr] = p + 40;
      if ((p & 255) + 40 > 255) { M[N.scr_ptr_hi]++; M[N.col_ptr_hi]++; }
    }
  };
  function metal(p, y, x, type) {
    P.setColour(N.col_ptr, y + 1, 9); P.setColour(N.col_ptr, y, 9);
    const silver = (type & 3) === 1, c = silver ? 0x85 : 0x8D;
    M[p + y] = c; M[p + y + 1] = c + 4;
    M[N.x_save] = x;
    const k = M[N.metal_count] + 1;
    if (silver) M[N.bricks_left]++;
    M[N.metal_hits + k] = silver ? M[N.silver_hits_by_round + round()] + 1 : 0x80;
    M[N.metal_state + k] = 0x80;
    M[N.metal_count] = k;
    P.setWord(N.metal_pos + 2 * k, p + y);
  }
  // the current player's wall as it stands on the screen, into that player's buffer
  P.save_wall_of_player = () => {
    M[N.row_counter] = 1;
    const y = M[N.current_player];
    M[N.src_ptr] = M[N.wall_buffer_lo + y]; M[N.src_ptr_hi] = M[N.wall_buffer_hi + y];
    do {
      const p = P.word(N.screen_row_addresses + 2 * M[N.row_counter]) + 1, to = P.word(N.src_ptr);
      P.setWord(N.scr_ptr, p); M[N.col_ptr] = p; M[N.col_ptr_hi] = colPage(p >> 8);
      let bits = 0;
      for (let k = 0; k < 0x1A; k += 2) bits = bits << 1 | (M[p + k] & 0x80 ? 1 : 0);
      bits = bits << 3 & 0xFFFF;
      P.setWord(N.bits_lo, bits);
      M[to] = bits >> 8; M[to + 1] = bits;
      for (let x = 0; x < 13; x++) {
        const c = P.colour(N.col_ptr, 2 * x), s = M[p + 2 * x];
        M[N.row_nibbles + x] = c !== 9 ? c & 7 : s < 0x82 ? 1 : s < 0x86 ? 9 : 0x0A;
      }
      for (let x = 0; x < 16; x += 2) M[to + 2 + x / 2] = M[N.row_nibbles + x] << 4 | M[N.row_nibbles + x + 1];
      P.setWord(N.src_ptr, to + 10);
    } while (++M[N.row_counter] < 0x11);
  };

  // ---- the panel
  P.draw_side_panel = () => {
    let from = 0x7800, to = 0xC01C;
    for (let row = 0x18; row >= 0; row--) {
      P.setWord(N.scr_ptr, from); P.setWord(N.col_ptr, to); M[N.src_ptr] = to; M[N.src_ptr_hi] = colPage(to >> 8);
      for (let y = 0x0C; y >= 0; y--) { M[to + y] = M[from + y]; P.setColour(N.src_ptr, y, 0x0E); }
      from += 13; to += 40;
    }
    for (let y = 0x0A; y >= 0; y--) { P.col(0xD81C + y, 2); P.col(0xD844 + y, 1); P.col(0xD894 + y, 1); }
    for (let y = 8; y >= 0; y--) for (const a of [0xD8BE, 0xD95E, 0xD986, 0xD9AE, 0xD9D6, 0xDAC6, 0xDAEE, 0xDB16, 0xDB3E]) P.col(a + y, 1);
    P.col(0xD89F, 1);
    P.draw_lives(); P.draw_round_numbers(); P.update_scores_display();
  };
  P.draw_round_numbers = () => {
    for (const [a, to] of [[N.round_p1, 0xC1DD], [N.round_p2, 0xC345]]) { const n = M[a] + 1; M[to + 1] = n % 10 + 0x30; M[to] = Math.floor(n / 10) + 0x30; }
  };
  P.draw_lives = () => {
    for (const [a, to] of [[N.lives_p1, 0xC1B5], [N.lives_p2, 0xC31D]]) {
      const v = M[a], tens = v >> 4;
      M[to] = tens === 0 || tens === 9 ? 0x1C : tens | 0x30;
      M[to + 1] = v === 0x99 ? 0x1C : v & 15 | 0x30;
    }
  };
  // three BCD bytes at a, as six digits
  const digits = (a, to) => { for (let x = 2; x >= 0; x--) { M[to++] = (M[a + x] >> 4) + 0x30; M[to++] = (M[a + x] & 15) + 0x30; } };
  P.update_scores_display = () => {
    P.check_extra_life();
    const mine = N.score_p1 + (M[N.current_player] ? 3 : 0);
    M[N.index_save] = mine - N.score_p1 + 2;
    let x = 2;
    while (x >= 0 && M[mine + x] === M[N.high_score + x]) x--;
    if (x < 0 || M[mine + x] > M[N.high_score + x]) for (let k = 2; k >= 0; k--) M[N.high_score + k] = M[mine + k];
    digits(N.high_score, N.hiscore_digits); digits(N.score_p1, N.p1_score_digits); digits(N.score_p2, N.p2_score_digits);
    // the marker over the current player's box flashes
    const f = P.rb(N.frame_counter) & 8;
    if (f === M[N.blink_phase]) return;
    M[N.blink_phase] = f;
    const [on, off] = M[N.current_player] ? [0xDA57, 0xD8EF] : [0xD8EF, 0xDA57];
    P.col(on, io.colourRead(on - 0xD800) ^ 7); P.col(off, 0x0E);
  };
  P.add_score = () => {
    const at = N.score_p1 + (M[N.current_player] ? 3 : 0);
    let c = 0;
    for (let k = 0; k < 3; k++) { [M[at + k], c] = P.bcdAdd(M[N.points_pending + k], M[at + k], c); M[N.points_pending + k] = 0; }
  };
  P.check_extra_life = () => {
    const p = M[N.current_player], s = N.score_p1 + (p ? 3 : 0), e = N.extra_life_p1 + (p ? 3 : 0);
    for (let k = 2; k >= 0; k--) { if (M[s + k] < M[e + k]) return; if (M[s + k] > M[e + k]) break; }
    let c;
    [M[e + 1], c] = P.bcdAdd(0x20, M[e + 1], 0);
    [M[e + 2], c] = P.bcdAdd(M[e + 2], 0, c);
    const [lives] = P.bcdAdd(M[N.lives_p1 + p], 1, 0);
    if (lives >= 0x88) return;
    M[N.lives_p1 + p] = lives;
    P.store(N.tune_hold, 0x28); M[N.tune_hold_kind] = 2;
    P.music_start_tune(0x2F);
    P.draw_lives();
  };

  // ---- round 33
  P.doh_setup = () => {
    M.copyWithin(N.charset_tiles, N.tiles_round33, N.tiles_round33 + 0x200);
    M.copyWithin(N.charset_upper, N.glyphs_80_9f, N.glyphs_80_9f + 0x400);
    let from = 0x7B90, to = 0xC029;
    for (let row = 0x17; row >= 0; row--) {
      P.setWord(N.scr_ptr, from); P.setWord(N.col_ptr, to); M[N.src_ptr] = to; M[N.src_ptr_hi] = colPage(to >> 8);
      for (let y = 0x19; y >= 0; y--) { M[to + y] = M[from + y]; P.setColour(N.src_ptr, y, 0x0E); }
      from += 26; to += 40;
    }
    io.vicWrite(0x22, 0x0F);
  };
  P.doh_flash = () => {
    if (!M[N.doh_flash_count]) return;
    if (!(M[N.doh_flash_count] & 0x80)) M[N.doh_flash_count] = 0x80;
    const x = (M[N.doh_flash_count] & 7) >> 1, c = M[N.doh_flash_colours + x];
    for (let row = 0; row < 10; row++) for (let y = 0; y < 6; y++) P.col(0xD8D3 + 40 * row + y, c);
    M[N.doh_flash_count]++;
    if (x === 3) M[N.doh_flash_count] = 0;
  };
  P.doh_mouth = () => {
    if (M[N.doh_mouth_timer] < 4) { M[N.doh_mouth_timer]++; return; }
    M[N.doh_mouth_timer] = 0;
    let y = M[N.doh_mouth_frame] + 1 & 255;
    for (;;) {
      const c = M[N.doh_mouth_chars + y];
      if (c) { M[0xC19D] = c; M[0xC19E] = c + 1; M[0xC1C5] = c + 2; M[0xC1C6] = c + 3; M[N.doh_mouth_frame] = y; return; }
      // the end of the list: a shot from the first slot free, and round again
      y = 0;
      for (let x = 2; x >= 0; x--) {
        if (M[N.enemy_state + x]) continue;
        M[N.enemy_x + x] = 0x7E; M[N.enemy_y + x] = 0x7B; M[N.enemy_state + x] = 1;
        M[N.enemy_anim + x] = M[N.doh_shot_anim + x]; M[N.slot_shape_8 + x] = 0x60; M[N.enemy_anim_delay + x] = 2;
        P.aim_at_vaus(x);
        break;
      }
    }
  };
  P.move_doh_shots = () => {
    const a = M[N.doh_shot_acc] + 0xA1;
    M[N.doh_shot_acc] = a;
    if (a < 256) return;
    for (let x = 2; x >= 0; x--) { if (M[N.enemy_state + x]) P.move_object(x); P.animate_object(x); }
  };
  // Doh dissolves: every seventh frame a few more bits cleared from the characters of its face,
  // until the sound of it ends
  P.doh_dissolve = function* () {
    for (let row = 0; row < 10; row++) for (let y = 0; y < 6; y++) M[N.ending_chars + 6 * row + y] = M[0xC0D3 + 40 * row + y];
    do {
      for (let x = 6; x >= 0; x--) yield* P.wait_tick();
      for (let x = 0x3C; x >= 0; x--) {
        const c = 0xC800 + 8 * M[N.ending_chars + x];
        P.setWord(N.src_ptr, c);
        for (let y = 7; y >= 0; y--) if (M[N.dissolve_rows + y]) M[c + y] &= M[N.dissolve_masks + y];
      }
      const turn = (a, n) => { const last = M[a + n]; M.copyWithin(a + 1, a, a + n); M[a] = last; };
      turn(N.dissolve_masks, 10); turn(N.dissolve_rows, 8);
    } while (P.sound_busy());
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
