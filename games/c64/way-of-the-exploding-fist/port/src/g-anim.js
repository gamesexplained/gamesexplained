// The animations and the software sprites the fighters are built in ($37BD-$3E7F).
(function (root) {
'use strict';
const N = root.FistNames;
root.FistGroups.anim = function (P) {
  const M = P.M;
  P.fighter_animate = x => {
    if (!M[N.anim_request + x]) return;
    if (!M[N.anim_loaded + x]) P.anim_start(x);
    P.anim_tick(x);
  };
  P.anim_tick = x => {
    if (--M[N.anim_timer + x]) { M[N.anim_new_step + x] = 0; P.anim_apply_motion(x); }
    else P.anim_next_step(x);
  };
  // the next four bytes of the list, forwards or back: ticks, frame, X step, Y step
  P.anim_next_step = x => {
    const back = M[N.anim_reverse + x], at = M[N.anim_offset + x], next = (at + 4) & 255;
    M[N.anim_new_step + x] = 1;
    if (back ? !at : next === M[N.anim_length + x]) {       // the end
      M[N.anim_offset + x] = back ? at : next;
      M[N.anim_request + x] = 0; M[N.anim_new_step + x] = 0;
      M[N.anim_ended + x] = 1; M[N.anim_timer + x] = 1;
      return;
    }
    const y = M[N.anim_offset + x] = back ? (at - 4) & 255 : next;
    const list = P.word(N.anim_list_table + 2 * M[N.anim_request + x]);
    P.setWord(N.anim_list_ptr, list);
    M[N.anim_timer + x] = M[list + y];
    M[N.fighter_frame + x] = M[list + ((y + 1) & 255)];
    M[N.anim_dx + x] = M[list + ((y + 2) & 255)];
    M[N.anim_dy + x] = M[list + ((y + 3) & 255)];
    P.build_fighter_sprites(x);
    P.anim_apply_motion(x);
  };
  P.anim_apply_motion = x => {
    M[N.fighter_y + x] += M[N.anim_dy + x];
    M[N.fighter_spr_y + x] = M[N.fighter_y + x] << 1;
    const facing = M[N.fighter_facing + x], dx = M[N.anim_dx + x];
    let at = (M[N.fighter_x + x] + (facing === M[N.anim_reverse + x] ? dx : -dx)) & 255;
    if (M[N.fighter_frame + x] < 0x3B) {                    // a fighter, not the bull, keeps to the screen
      const min = M[N.x_min_by_facing + facing], max = M[N.x_max_by_facing + facing];
      if (at >= 0xC8 || at < min) at = min;
      if (at >= max) at = max;
    }
    M[N.fighter_x + x] = at;
    M[N.fighter_spr_x + x] = at << 1;
    M[N.fighter_spr_x_hi + x] = at >> 7;
  };
  P.anim_start = x => {
    const a = N.anim_list_table + 2 * M[N.anim_request + x];
    M[N.anim_ended + x] = 0; M[N.anim_dx + x] = 0; M[N.anim_dy + x] = 0;
    M[N.anim_timer + x] = 1;
    M[N.anim_loaded + x] = M[N.anim_request + x];
    M[N.anim_length + x] = M[a + 2] - M[a];
    M[N.anim_offset + x] = M[N.anim_reverse + x] ? M[N.anim_length + x] : 0xFC;
  };

  // --- a pose: nine cells of 64 bytes copied into the buffer not on the screen
  const SLOT = i => N.frame_cells_slot0 + 0x4F * i;         // a cell for each frame, a table a slot
  const cellAt = c => ((M[N.cell_page_table + c] + M[N.shape_direct]) & 255) << 8 | M[N.cell_lo_offsets + (c & 3)];
  P.build_fighter_sprites = x => {
    if (M[N.shape_direct]) { P.fighter_ptrs_direct(x); return; }
    const y = M[N.sprite_buffer + x] ^= 1;
    if (M[N.fighter_facing + x]) { P.build_fighter_sprites_mirror(x, y); return; }
    let to = M[N.sprite_buf_hi + y] << 8 | M[N.sprite_buf_lo + y];
    const preset = M[N.preset_addr_hi + y] << 8 | M[N.preset_addr_lo + y];
    P.setWord(0x3942, preset);
    for (let i = 0; i < 9; i++) M[N.build_ptr_0 + i] = M[preset + i];
    for (let i = 0; i < 9; i++) {
      const c = M[SLOT(i) + M[N.fighter_frame + x]];
      if (!c) M[N.build_ptr_0 + i] = 0;                     // nothing there: the blank sprite
      else {
        const from = cellAt(c);
        P.setWord(0x396C + 0x34 * i, from);                 // the address in the slot's LDA
        P.count('cell');
        M.copyWithin(to, from, from + 64);
      }
      if (i < 8) to += 64;
    }
    P.setWord(N.build_dst, to);
    P.fighter_store_ptrs(x);
  };
  P.fighter_store_ptrs = x => {
    for (let i = 0; i < 9; i++) M[N.fighter_ptr_r1c1 + 2 * i + x] = M[N.build_ptr_0 + i];
    // the fourth row, a shadow or the lowest part of a pose, for the eight frames that have one
    for (let y = 7; y >= 0; y--) {
      if (M[N.row4_frames + y] !== M[N.fighter_frame + x]) continue;
      if (M[N.fighter_facing + x]) y += 8;
      M[N.fighter_row4_ptr_c1 + x] = M[N.row4_ptr_col0 + y];
      M[N.fighter_row4_ptr_c2 + x] = M[N.row4_ptr_col1 + y];
      M[N.fighter_row4_ptr_c3 + x] = M[N.row4_ptr_col2 + y];
      return;
    }
  };
  // the bull: its cells are the sprites' pointers as they stand
  P.fighter_ptrs_direct = x => {
    for (let i = 0; i < 9; i++) M[N.fighter_ptr_r1c1 + 2 * i + x] = M[SLOT(i) + M[N.fighter_frame + x]];
  };
  // Facing left: each row's cells in the other order, and each row of three bytes turned round,
  // through a table that reverses a byte's four pixels. The three STAs' addresses are the buffer's
  // two bytes back, as it is and two bytes on.
  P.build_fighter_sprites_mirror = (x, y) => {
    let to = M[N.sprite_buf_hi + y] << 8 | M[N.sprite_buf_lo + y];
    const preset = M[N.preset_addr_hi + y] << 8 | M[N.preset_addr_lo + y];
    P.setWord(0x3C00, preset);
    for (let i = 0; i < 9; i++) M[N.build_ptr_0 + i] = M[preset + i];
    M[N.build_save_x] = x;
    [2, 1, 0, 5, 4, 3, 8, 7, 6].forEach((slot, i) => {
      P.setWord(0x3E66, to - 2); P.setWord(0x3E70, to); P.setWord(0x3E7A, to + 2);
      const c = M[SLOT(slot) + M[N.fighter_frame + x]];
      if (c) P.copy_cell_mirrored(c); else M[N.build_ptr_0 + i] = 0;
      to += 64;
    });
    P.fighter_store_ptrs(x);
  };
  P.copy_cell_mirrored = c => {
    const from = cellAt(c), to = P.word(0x3E70);
    for (const a of [0x3E60, 0x3E6A, 0x3E74]) P.setWord(a, from);
    for (let i = 0; i < 63; i++) M[to + i - i % 3 + 2 - i % 3] = M[N.mirror_pairs + M[from + i]];
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
