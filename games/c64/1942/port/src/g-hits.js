// A pass of play and every collision ($1628-$17AE, $19D6-$1D9D): the video chip's own test of the
// player's sprite against the enemies', the characters under each plane for a shot, and the pickup.
(function (root) {
'use strict';
const N = root.Play1942Names;
root.Play1942Groups.hits = function (P) {
  const M = P.M, r = P.r, w = P.w, vic = P.vic, sfx = n => w(N.sfx_request, n);

  // One pass; false when neither a row nor a frame was due. see reads the two flags (game_loop).
  P.play_frame = function* (see) {
    if (see(N.row_scrolled)) {
      yield { cp: 0x162C };
      w(N.row_scrolled, 0);
      for (let x = 7; x >= 0; x--) { M[N.player_shot_drawn + x] = 0; w(N.enemy_shot_drawn + x, 0); }
      yield* P.draw_landscape();
      P.carry = 1;
      if (r(N.pickup_out)) P.draw_pickup();
      P.move_player_shots(); P.shots_hit_small();
      return true;
    }
    if (!see(N.frame_passed)) return false;
    yield { cp: 0x166C };
    w(N.frame_passed, 0);
    if (M[N.shot_timer]) P.dec(N.shot_timer);
    P.move_player_shots(); P.move_enemy_shots();
    yield* P.check_player();
    P.check_shots(); P.check_bullets_and_pickup();
    return true;
  };
  P.draw_pickup = () => {
    const row = r(N.pickup_row);
    let y = r(N.pickup_column);
    P.cell_pointer(row);
    const cell = P.word(N.cell_address);
    for (let x = 2; x >= 0; x--) { M[cell + y] = M[N.pickup_characters + x]; y = y - 1 & 255; if (!y) break; }
    P.inc(N.pickup_row);
    const now = r(N.pickup_row);
    P.carry = now >= 0x19 ? 1 : 0;
    if (now === 0x19) w(N.pickup_out, 0);
  };

  // --- the player and the wingmen against the enemies' sprites
  P.check_player = function* () {
    yield { cp: 0x1685 };
    M[N.scratch_a] = P.io.vicRead(0x1E);
    if (!M[N.dying]) { P.check_sprite_hits(); return; }
    if (M[N.respawn_wait]) {
      // the message is over once the interrupts are play's again
      P.carry = r(0xFFFF) >= 0x80 ? 1 : 0;
      if (!P.carry) { M[N.dying] = 0; M[N.controls_on] = M[N.scroll_on] = 1; }
      return;
    }
    if (P.dec(N.explosion_left) === 0) { yield* P.lose_life(); return; }
    const x = 0x1E - M[N.explosion_left] - (1 - P.carry);
    P.carry = 1;
    P.show(0x47FF, M[N.explosion_pictures + x]); vic(0x2E, M[N.explosion_colours + x]);
  };
  P.lose_life = function* () {
    P.dec(N.lives_left); P.draw_lives_and_rolls();
    if (r(N.lives_left) & 0x80) { M[N.game_over] = 1; return; }
    if (r(N.waves_sent) < 3) { P.set_stage_pointers(); P.next_record(); w(N.waves_sent, 0); } else {
      M[N.record_pointer] = r(N.restart_record); M[N.record_pointer_high] = r(N.restart_record_high);
      w(N.wave_pointer, r(N.restart_wave)); w(N.wave_pointer_high, r(N.restart_wave_high));
      P.next_record(); w(N.waves_sent, 2);
    }
    P.clear_enemies(); P.read_landscape_record();
    w(N.scroll_fine, 3);
    yield* P.draw_landscape();
    P.reset_hit_points(); P.clear_shots();
    w(N.pickup_out, 0); M[N.wide_gun] = M[N.wide_gun_kept] = 0;
    P.reset_wingmen();
    M[N.scroll_on] = 0; w(N.rolling, 0); M[N.stage_ending] = 0; w(N.banking, 0);
    P.centre_player(); P.show_roll_frame();
    vic(0x25, 1);
    P.inc(N.respawn_wait);
    vic(0x2E, 15);
    yield* P.show_overlay(5, r(N.lives_left), 2);
  };
  P.check_sprite_hits = () => {
    let x = 11;
    while (x >= 0 && !r(N.enemy_present + x)) x--;
    if (x < 0) return;
    const hit = M[N.scratch_a];
    if (!r(N.rolling)) { if (M[N.stage_ending]) return; if (hit & 0x80) P.kill_player(); }
    for (const [on, state, picture, bit] of [[N.left_wingman_on, N.left_wingman_state, N.left_wingman_picture, 8], [N.right_wingman_on, N.right_wingman_state, N.right_wingman_picture, 0x10]]) {
      if (!r(on)) continue;
      const s = r(state);
      P.carry = s >= 1 ? 1 : 0;
      if (s === 1 && hit & bit) { w(state, 3); w(picture, 1); }
    }
  };
  P.kill_player = () => {
    w(N.rolls_left, 2); P.draw_lives_and_rolls();
    M[N.dying] = 1; M[N.controls_on] = 0; M[N.explosion_left] = 0x1E; M[N.respawn_wait] = 0;
    sfx(6);
  };

  // --- characters: which one lies x columns along the row under a plane
  // a sprite's position as the cell it covers
  P.sprite_to_cell = (x, a, y) => {
    const at = (x | a << 8) - 0x18 & 0xFFFF, down = y - 0x32 & 255;
    M[N.checked_x_high] = a;
    M[N.checked_column] = M[N.column_or_saved_x] = at >> 3; M[N.cell_work_high] = at >> 11;
    M[N.checked_row] = M[N.cell_work] = down >> 3;
    P.carry = down >> 2 & 1;
  };
  // 0 off the play area, which the test for bullets takes for one
  P.char_at_offset = x => {
    const y = x + M[N.checked_column] & 255, row = M[N.checked_row];
    M[N.column_or_saved_x] = x; M[N.saved_y] = M[N.cell_work];
    return y < 1 || y >= 0x27 || row >= 0x18 || row < 3 ? 0 : P.read_cell(row, y);
  };
  // is a player's shot in one of the n + 1 columns from the cell on?
  const shot_in_row = n => { for (let x = n; x >= 0; x--) if (P.char_at_offset(x) >= 0xF8) { P.carry = 1; return true; } P.carry = 0; return false; };
  P.small_plane_row = () => shot_in_row(2);

  P.check_shots = () => { P.shots_hit_small(); P.shots_hit_medium(); P.shots_hit_big(); P.shots_hit_giant(); };
  P.shots_hit_small = () => {
    for (let x = 6; x >= 0; x--) { M[N.checked_slot] = x; if (!r(N.enemy_exploding + x) && r(N.enemy_present + x)) P.shots_hit_plane(x); }
    M[N.checked_slot] = 0xFF;
  };
  // enemy x's cell, from its record; false while its delay runs
  const cell_of = x => {
    const e = N.enemy_records + 16 * x;
    P.carry = 0;
    if (r(e)) return false;
    const y = r(e + 1);
    M[N.glyph_offset] = r(e + 2);
    P.sprite_to_cell(M[N.glyph_offset], r(e + 3), y);
    return true;
  };
  P.shots_hit_plane = x => {
    if (r(N.sprite_pictures + x) === 0xFF) { P.carry = 1; return; }
    if (!cell_of(x)) return;
    if (!P.small_plane_row()) { M[N.checked_row]++; if (!P.small_plane_row()) return; }
    w(N.explosion_step + x, 0); w(N.enemy_exploding + x, 1);
    P.erase_shots(); P.clear_player_shots(); P.count_kill();
  };
  // a volley on a large plane: points, the volley gone, a hit point or two, and at none the explosion
  // with the prize; hp, timer, flash, step and exploding are the plane's own bytes
  const volley = (points, prize, full, hp, timer, flash, step, exploding) => {
    P.add_score(points, 4);
    P.erase_shots(); P.clear_player_shots();
    if (M[N.wide_gun]) P.dec(hp);
    P.dec(hp);
    const left = r(hp);
    w(timer, 2 * left); P.carry = left >> 7;
    if (left && left < 0x80) return;
    w(hp, full); w(flash, 0); w(step, 0); w(exploding, 1);
    P.add_score(prize, 3);
  };
  P.shots_hit_medium = () => {
    for (let x = 2; x >= 0; x--) { M[N.checked_slot] = x; if (!r(N.medium_exploding + x) && r(N.medium_present + x)) P.shots_hit_bomber(x); }
    M[N.checked_slot] = 0xFF;
  };
  P.shots_hit_bomber = x => {
    if (!cell_of(7 + x)) return;
    M[N.checked_row] += 3;
    if (shot_in_row(5)) volley(1, 1, 12, N.medium_hit_points + x, N.medium_flash_timer + x, N.medium_flash + x, N.medium_explosion_step + x, N.medium_exploding + x);
  };
  // the cells of the two largest planes: a row for the wings, and others further along the count
  const shot_in_shape = (n, rows) => {
    for (let x = n; x >= 0; x--) {
      if (rows[x] !== undefined) M[N.checked_row] = rows[x];
      if (P.char_at_offset(x) >= 0xF8) { P.carry = 1; return true; }
    }
    P.carry = 0;
    return false;
  };
  P.shots_hit_big = () => { if (!r(N.big_exploding) && r(N.big_present)) P.big_bomber_cells(); };
  P.big_bomber_cells = () => {
    const y = r(N.big_y), x = r(N.big_x_low);
    P.sprite_to_cell(x, r(N.big_x_top), y);
    const wings = M[N.scratch_a] = M[N.checked_row] = M[N.checked_row] + 2, body = M[N.scratch_b] = wings + 4;
    if (shot_in_shape(6, { 4: body, 2: wings })) volley(1, 2, 16, N.big_hit_points, N.big_flash_timer, N.big_flash, N.big_explosion_step, N.big_exploding);
  };
  P.shots_hit_giant = () => { if (!r(N.giant_exploding) && r(N.giant_present)) P.giant_cells(); };
  P.giant_cells = () => {
    if (r(N.giant_record)) return;
    const y = r(N.giant_y), x = r(N.giant_x_low);
    P.sprite_to_cell(x, r(N.giant_x_top), y);
    const wings = M[N.scratch_a] = M[N.checked_row] = M[N.checked_row] + 5, tail = M[N.scratch_b] = wings + 5;
    M[N.checked_column]++;
    if (shot_in_shape(0x15, { 0x0D: tail, 8: wings })) volley(2, 5, 16, N.giant_hit_points, N.giant_flash_timer, N.giant_flash, N.giant_explosion_step, N.giant_exploding);
  };

  // --- bullets and the pickup under the player: characters 0 to 10
  const bullet_in_row = () => { for (let x = 3; x >= 0; x--) { const c = P.char_at_offset(x); if (c < 11) { P.carry = 0; return c; } } P.carry = 1; return -1; };
  P.player_row = bullet_in_row;
  P.wingman_row = () => bullet_in_row() >= 0;
  const player_cell = () => { const y = r(N.player_y), x = r(N.player_x); P.sprite_to_cell(x, r(N.player_x_high), y); };
  P.check_bullets_and_pickup = () => {
    P.check_bullets_on_wingmen();
    if (M[N.dying]) return;
    player_cell();
    let c = P.player_row();
    if (c < 0) { M[N.checked_row]++; c = P.player_row(); }
    if (c < 0) return;
    P.carry = c >= 8 ? 1 : 0;
    if (c >= 8) P.take_pickup(); else P.bullet_hits_player();
  };
  P.bullet_hits_player = () => { if (!r(N.rolling) && !M[N.stage_ending]) P.kill_player(); };
  P.check_bullets_on_wingmen = () => {
    if (!r(N.left_wingman_on) && !r(N.right_wingman_on)) return;
    player_cell();
    const side = (on, state, picture) => {
      if (!r(on)) return;
      const s = r(state);
      P.carry = s >= 1 ? 1 : 0;
      if (s === 1 && P.wingman_row()) { w(state, 3); w(picture, 1); }
    };
    P.carry = M[N.checked_column] >= 2 ? 1 : 0;
    M[N.checked_column] -= 2;
    side(N.left_wingman_on, N.left_wingman_state, N.left_wingman_picture);
    P.carry = M[N.checked_column] + 5 >> 8;
    M[N.checked_column] += 5;
    side(N.right_wingman_on, N.right_wingman_state, N.right_wingman_picture);
  };
  // what it gives depends on the stage: 0 the wide gun, 1 the rolls, 2 the wingmen, 3 every enemy shot down
  P.take_pickup = () => {
    sfx(12);
    P.add_score(1, 4);
    w(N.pickup_out, 0);
    const kind = M[N.stages_left] & 3;
    if (kind === 0) { M[N.wide_gun] = 1; return; }
    if (kind === 1) { P.carry = 1; w(N.rolls_left, 2); P.draw_lives_and_rolls(); return; }
    if (kind === 3) {
      P.carry = 1;
      for (let x = 11; x >= 0; x--) { P.carry = 0; if (!r(N.enemy_records + 16 * x) && r(N.enemy_present + x)) { w(N.explosion_step + x, 0); w(N.enemy_exploding + x, 1); } }
      return;
    }
    P.carry = 1;
    if (M[N.wide_gun]) M[N.wide_gun_kept] = M[N.wide_gun];
    if (r(N.left_wingman_on) || r(N.right_wingman_on)) return;
    w(N.left_wingman_on, 1); w(N.right_wingman_on, 1); w(N.left_wingman_timer, 5); w(N.right_wingman_timer, 5);
    M[N.wide_gun] = 0;
    for (const a of [N.left_wingman_picture, N.right_wingman_picture, N.left_wingman_state, N.right_wingman_state]) w(a, 0);
    w(N.left_wingman_y, 0x26); w(N.right_wingman_y, 0x26); w(N.left_limit, 0x3B); w(N.right_limit, 0x1A);
    P.free_wingman_sprites();
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
