// The shots, which are characters on the map: the player's eight ($F8-$FF) and the enemies' eight
// ($00-$07). Each is drawn into a character of its own over a copy of the landscape behind it
// ($0A6A, $17AF-$19D5, $2E24-$2EFC).
(function (root) {
'use strict';
const N = root.Play1942Names;
root.Play1942Groups.shots = function (P) {
  const M = P.M, r = P.r, w = P.w;

  P.cell_pointer = x => { M[N.cell_address] = M[N.row_address_low + x]; M[N.cell_address_high] = M[N.row_address_high + x]; };
  P.read_cell = (x, y) => { P.cell_pointer(x); return M[P.word(N.cell_address) + y]; };
  P.write_cell = (a, x, y) => { P.cell_pointer(x); M[P.word(N.cell_address) + y] = a; };

  // a character's picture: number times eight, in the landscape's character set
  P.times_eight = () => { const v = M[N.glyph_offset] << 3; M[N.glyph_offset] = v; M[N.glyph_offset_high] = v >> 8; };
  P.glyph = () => P.word(N.glyph_base) + P.word(N.glyph_offset) & 0xFFFF;
  P.find_shot_glyph = () => {
    M[N.glyph_base] = 0; M[N.glyph_base_high] = M[N.d018_value] === M[N.charset_choice] ? 0x48 : 0x50;
    P.times_eight(); P.setWord(N.glyph_from, P.glyph());
  };
  P.glyph_target = () => P.setWord(N.glyph_to, P.glyph());
  // the character c for a shot over the one at (row, column), which is returned; pixel(y) is what the
  // shot sets in row y of it
  P.draw_shot = (c, row, column, under, pixel) => {
    M[N.glyph_offset] = M[under] = P.read_cell(row, column);
    P.find_shot_glyph();
    M[N.shot_character] = M[N.glyph_offset] = c;
    P.times_eight(); P.glyph_target();
    const from = P.word(N.glyph_from), to = P.word(N.glyph_to);
    for (let y = 7; y >= 0; y--) M[to + y] = M[from + y] | pixel(y);
    P.write_cell(c, row, column);
    P.carry = 0;
  };

  // --- the player's shots: a row of characters a frame, and gone at row 3
  P.move_player_shots = () => {
    for (let x = 7; x >= 0; x--) { M[N.shot_number] = x; if (M[N.player_shot_on + x]) P.move_player_shot(x); }
    M[N.shot_number] = 0xFF;
  };
  P.move_player_shot = x => {
    const column = M[N.player_shot_column + x];
    if (M[N.player_shot_drawn + x]) P.write_cell(M[N.player_shot_under + x], M[N.player_shot_row + x], column);
    M[N.player_shot_drawn + x] = 1;
    if (P.dec(N.player_shot_row + x) === 3) { M[N.player_shot_on + x] = 0; P.carry = 1; return; }
    const mask = M[N.bullet_mask];
    P.draw_shot(M[N.player_shot_characters + x], M[N.player_shot_row + x], column, N.player_shot_under + x, () => mask);
  };
  P.erase_shots = () => {
    for (let x = 7; x >= 0; x--) if (M[N.player_shot_on + x]) P.write_cell(M[N.player_shot_under + x], M[N.player_shot_row + x], M[N.player_shot_column + x]);
    M[N.scratch_a] = 0xFF;
  };
  P.clear_player_shots = () => { for (let x = 7; x >= 0; x--) M[N.player_shot_on + x] = 0; M[N.shot_timer] = 1; };

  // --- a volley: four shots, in one of two sets
  P.fire_volley = () => {
    M[N.shot_timer] = M[N.shot_wait];
    if (!r(N.sfx_playing)) w(N.sfx_request, 11);
    const set = M[N.volley_set] ? 4 : 0;
    P.aim_volley();
    for (let x = 3; x >= 0; x--) { M[N.player_shot_row + set + x] = M[N.scratch_b]; M[N.player_shot_drawn + set + x] = 0; }
    M[N.volley_set] = set ? 0 : 1;
  };
  P.aim_volley = () => {
    // the plane's column, and which half of the character it stands on
    const at = (r(N.player_x) | r(N.player_x_high) << 8) - 0x24 & 0xFFFF, half = at >> 2 & 1;
    const column = at >> 3 & 255;
    M[N.scratch_a] = column; M[N.shot_quarter] = half;
    M[N.bullet_mask] = half ? 0x0C : 0xC0;
    M[N.scratch_b] = (r(N.player_y) - 0x32 & 255) >> 3;
    const x = 4 * M[N.volley_set] & 255, c = N.player_shot_column + x, on = N.player_shot_on + x;
    let v = column;
    P.carry = 0;
    for (let i = 0; i < 4; i++) { if (i) { v += 2 + P.carry; P.carry = v >> 8; v &= 255; } M[c + i] = v; }
    if (M[N.wide_gun]) { v = M[c + 1] + 1 + P.carry; P.carry = v >> 8; M[c + 3] = v; M[on + 3] = 1; }
    M[on + 1] = M[on + 2] = 1;
    if (r(N.left_wingman_on)) { const s = r(N.left_wingman_state); P.carry = s >= 1 ? 1 : 0; if (s === 1) M[on] = 1; }
    if (r(N.right_wingman_on)) { const s = r(N.right_wingman_state); P.carry = s >= 1 ? 1 : 0; if (s === 1) M[on + 3] = 1; }
  };

  // --- the enemies' shots: half a character a frame, in the directions their bits name
  P.move_enemy_shots = () => {
    for (let x = 7; x >= 0; x--) { M[N.shot_number] = x; if (r(N.enemy_shot_on + x)) P.move_enemy_shot(x); }
    M[N.shot_number] = 0xFF;
  };
  P.move_enemy_shot = x => {
    if (r(N.enemy_shot_drawn + x)) { const under = M[N.enemy_shot_under + x], row = r(N.enemy_shot_row + x); P.write_cell(under, row, r(N.enemy_shot_column + x)); }
    w(N.enemy_shot_drawn + x, 1);
    if (!P.steer_enemy_shot(x)) { w(N.enemy_shot_on + x, 0); return; }
    const row = r(N.enemy_shot_row + x), column = r(N.enemy_shot_column + x);
    P.draw_shot(x, row, column, N.enemy_shot_under + x, y => M[N.shot_picture + y]);
    r(N.enemy_shot_row + x); r(N.enemy_shot_column + x);      // the game looks the cell up again
  };
  // false when the shot has left the screen
  P.steer_enemy_shot = x => {
    const bits = N.enemy_shot_direction + x;
    if (r(bits) & 2) P.home_on_player(x);
    else {
      if (r(bits) & 0x10) P.shot_half_left(x);
      if (r(bits) & 8) P.shot_half_down(x);
      if (r(bits) & 4) P.shot_half_right(x);
    }
    const mask = r(N.enemy_shot_right_half + x) ? 0x0F : 0xF0, low = r(N.enemy_shot_lower_half + x);
    M[N.shot_mask] = mask;
    for (let y = 0; y < 8; y++) M[N.shot_picture + y] = (y > 3) === (low !== 0) ? mask : 0;
    let gone = r(N.enemy_shot_row + x) >= 0x19;
    P.carry = gone ? 1 : 0;
    if (!gone) { const c = r(N.enemy_shot_column + x); if (c) P.carry = c >= 0x28 ? 1 : 0; gone = c === 0 || c === 0x28; }
    if (!gone) return true;
    w(N.enemy_shot_on + x, 0); w(N.enemy_has_shot + r(N.enemy_shot_owner + x), 0);
    return false;
  };
  P.shot_half_left = x => {
    if (r(N.enemy_shot_right_half + x)) { P.dec(N.enemy_shot_right_half + x); return; }
    P.dec(N.enemy_shot_column + x); w(N.enemy_shot_right_half + x, 1);
  };
  P.shot_half_right = x => {
    if (!r(N.enemy_shot_right_half + x)) { P.inc(N.enemy_shot_right_half + x); return; }
    P.inc(N.enemy_shot_column + x); w(N.enemy_shot_right_half + x, 0);
  };
  // the half follows the landscape's fine scroll, so that the shot falls evenly
  P.shot_half_down = x => {
    if (r(N.enemy_shot_lower_half + x)) P.inc(N.enemy_shot_row + x);
    w(N.enemy_shot_lower_half + x, r(N.scroll_fine) & 1 ? 0 : 1);
  };
  P.home_on_player = x => {
    const at = (r(N.player_x) | r(N.player_x_high) << 8) - 0x14 & 0xFFFF, column = at >> 3 & 255;
    M[N.player_column] = column;
    const c = r(N.enemy_shot_column + x);
    if (column < c) P.shot_half_left(x); else if (column > c) P.shot_half_right(x);
    if (M[N.homing_half_step]) { M[N.homing_half_step] = 0; P.shot_half_down(x); } else M[N.homing_half_step] = 1;
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
