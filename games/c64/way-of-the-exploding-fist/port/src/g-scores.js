// The high-score table: its place for a new score, the table on the screen, the name typed on the
// keyboard ($146A-$17BA).
(function (root) {
'use strict';
const N = root.FistNames;
root.FistGroups.scores = function (P) {
  const M = P.M, io = P.io;
  const ROW = 0x28;
  const move = (a, n) => P.setWord(a, P.word(a) + n);
  const fire = () => { io.ciaWrite(2, 0); return !(io.ciaRead(0) & 0x10); };
  P.hiscore_after_game = function* () {
    P.hiscore_insert();
    if (fire()) return;
    if (M[N.hiscore_place] === 5) {                // no place: the table for 250 frames, or until fire or F1
      P.hiscore_draw(); P.hiscore_draw_names(); P.hiscore_draw_scores();
      for (let x = 0xFA; x; x--) {
        yield* P.beam(0x14EE, 0xFE, true);
        if (fire()) return;
        io.ciaWrite(2, 0xFF); io.ciaWrite(0, 0xFE);
        if (!(io.ciaRead(1) & 0x10)) return;
      }
      return;
    }
    const name = P.word(N.text_ptr);
    P.hiscore_draw(); P.hiscore_draw_names(); P.hiscore_draw_scores();
    P.setWord(N.text_ptr, name);
    M[N.last_key] = 0x40;
    const at = 0xCC13 + ROW * M[N.hiscore_place];
    P.setWord(0x17B0, at);                         // the screen address in hiscore_put_char's STA
    P.setWord(N.colour_ptr, at - 0x0B + 0x0C00);
    P.colour_fill_24(0);
    yield* P.hiscore_type_name();
    P.colour_fill_24(6);
  };
  // the key held, by its number in the matrix, or $40
  P.keyboard_scan = () => {
    io.ciaWrite(2, 0xFF); io.ciaWrite(3, 0);
    for (let y = 7; y >= 0; y--) {
      io.ciaWrite(0, M[N.kbd_row_select + y]);
      const v = io.ciaRead(1) | M[N.kbd_ignore_mask + y];
      for (let b = 7; b >= 0; b--) if (!(v >> b & 1)) { M[N.key_scratch] = M[N.kbd_row_base + y]; return b | M[N.key_scratch]; }
    }
    return 0x40;
  };
  // a key newly down, as ASCII, or $40
  P.key_read_new = () => {
    const k = P.keyboard_scan();
    if (k === 0x40) return M[N.last_key] = 0x40;
    const c = M[N.key_ascii + k];
    if (c === M[N.last_key]) return 0x40;
    return M[N.last_key] = c;
  };
  P.hiscore_draw = () => {
    P.clear_top_rows();
    for (let i = 0; i < 5; i++) M[0xCC08 + ROW * i] = 0x31 + i;
    P.setWord(N.text_ptr, 0xCCAA);
    M[N.rank_text_col] = 1;
    for (let i = 4; i >= 0; i--) {
      M[N.hiscore_index] = i;
      const rank = M[N.hiscore_ranks + i];
      if (!(rank & 0x80)) P.rank_text_draw(rank);
      move(N.text_ptr, -ROW);
    }
    M[N.hiscore_index] = 0xFF;
  };
  // thirty characters, six a row, up from the row at text_ptr; from the address in the LDA at $15F5
  P.hiscore_copy_column = () => {
    const from = P.word(0x15F6);
    for (let x = 0x1D; x >= 0; x -= 6) {
      const p = P.word(N.text_ptr);
      for (let y = 5; y >= 0; y--) M[p + y] = M[from + x - 5 + y];
      move(N.text_ptr, -ROW);
    }
  };
  P.hiscore_draw_names = () => { P.setWord(N.text_ptr, 0xCCB3); P.setWord(0x15F6, N.hiscore_names); P.hiscore_copy_column(); };
  P.hiscore_draw_scores = () => { P.setWord(N.text_ptr, 0xCCBA); P.setWord(0x15F6, N.hiscore_scores); P.hiscore_copy_column(); };
  // player 1's score's place among the five, 5 for none; an equal score stays above it
  P.hiscore_insert = () => {
    P.setWord(N.text_ptr, N.hiscore_scores + 24);
    let i = 4;
    for (; i >= 0; i--) {
      if (P.score_compare6(9)) break;
      move(N.text_ptr, -6);
    }
    i++;
    M[N.hiscore_index] = i;
    move(N.text_ptr, 6);
    M[N.hiscore_place] = i;
    if (i === 5) return;
    if (i !== 4) { P.hiscore_shift_names(i); P.hiscore_shift_scores(i); }
    P.hiscore_insert_rank(i);
    P.score_copy6(9);
    move(N.text_ptr, -0x1E);
    P.hiscore_blank_name();
  };
  // rows place to 3 one row down
  const shift = (base, place) => { for (let r = 3; r >= place; r--) for (let i = 0; i < 6; i++) M[base + 6 * (r + 1) + i] = M[base + 6 * r + i]; };
  P.hiscore_shift_names = place => shift(N.hiscore_names, place);
  P.hiscore_shift_scores = place => shift(N.hiscore_scores, place);
  P.hiscore_insert_rank = place => {
    M[N.hiscore_index] = place;
    for (let r = 3; r >= place; r--) M[N.hiscore_ranks + r + 1] = M[N.hiscore_ranks + r];
    M[N.hiscore_ranks + place] = M[N.hiscore_rank];
  };
  P.clear_top_rows = () => { M.fill(0x20, 0xCC00, 0xCCC8); };
  P.hiscore_blank_name = () => { const p = P.word(N.text_ptr); M.fill(0x2E, p, p + 6); };
  P.hiscore_type_name = function* () {
    M[N.song] = 4;
    let y = 0;
    while (!fire()) {
      M[N.fighter_distance] = y;                   // the game keeps the letter's place there
      yield* P.wait_y_frames(1, 2);
      const c = P.key_read_new();
      if (c === 0x40) continue;
      if (c === 0x0D) break;
      if (c === 0x14) { if (y) { y--; P.hiscore_put_char(0x20, y); } continue; }
      P.hiscore_put_char(c, y);
      if (++y === 6) return;
    }
    do P.hiscore_put_char(0x20, y); while (++y !== 6);
  };
  P.hiscore_put_char = (c, y) => { M[P.word(N.text_ptr) + y] = c; M[P.word(0x17B0) + y] = c; };
  P.colour_fill_24 = c => { const p = P.word(N.colour_ptr); for (let y = 0x17; y >= 0; y--) P.wr(p + y, c); };
};
})(typeof window !== 'undefined' ? window : globalThis);
