// The sprite drawers ($8CFD-$8F1E): every moving thing is drawn a character at a time into the back
// screen at $6000 (or straight onto the screen), each character only where the character map at
// $7E00 says the place is empty, and marked there with the sprite's number.
(function (root) {
'use strict';
const G = root.RTGroups = root.RTGroups || {};
G.draw = function (P) {
  const M = P.M;

  // test_char_free ($8EC2): the map cell for row b, column c (de) and whether a character may be
  // drawn there (carry): the cell must be empty, and while the back screen is the target ($8F10
  // holds RET NC) the cell to its right must not be background, nor, on the scroll's last pixel
  // ($7A82 = 7), the one after it, since the scroll is about to move the background left into
  // them. With RET C at $8F10 (drawing to the screen) a free right-hand cell is enough. While the
  // scroll is stopped $8F0B holds SCF, RET: an empty cell is enough.
  P.def(0x8EC2, 'test_char_free', (b, c) => {
    const d = (((b >> 3) & 3) + 0x7E) & 255, e = (((b & 7) << 5) + c) & 255;
    const de = d << 8 | e;
    if (M[de]) {
      // with a NOP in place of the RET at $8EDA (the ship's shots are being drawn) the hit is noted
      if (M[0x8EDA] === 0x00) P.note_hit(de, b, c);
      else if (M[0x8EDA] !== 0xC9) throw new Error('test_char_free: $8EDA holds ' + M[0x8EDA].toString(16));
      return { de, c: false };
    }
    if (M[0x8F0B] === 0x37) return { de, c: true };
    const right = M[d << 8 | ((e + 1) & 255)] < 0xDC;
    if (M[0x8F10] === 0xD0) { if (!right) return { de, c: false }; }
    else if (M[0x8F10] === 0xD8) { if (right) return { de, c: true }; }
    else throw new Error('test_char_free: $8F10 holds ' + M[0x8F10].toString(16));
    const ph = M[0x7A82];
    if (ph !== 7) return { de, c: ph < 7 };
    return { de, c: M[d << 8 | ((e + 2) & 255)] < 0xDC };
  });
  // mark_and_colour ($8EA2): the cell at de takes the sprite's number ($7A9C), the attribute buffer
  // ($7800) takes the character's colour from the data at hl, or the colour that overrides every
  // sprite's while it is not 0 ($8EB1: the ship flashing, a hit alien). Returns the back screen's
  // (or the screen's: $8EBF) address of the character's top line.
  const markAndColour = (de, hl) => {
    M[de] = M[0x7A9C];
    const at = de - 0x0600;
    P.wr(at, M[0x8EB1] ? M[0x8EB1] : M[hl]);
    return (((((de >> 8) - 6) & 3) << 3) + M[0x8EBF] & 255) << 8 | (de & 255);
  };
  P.def(0x8EA2, 'mark_and_colour', (de, hl) => markAndColour(de, hl));

  // The four drawers, entered with b the top row, c the left column, d the height and e the width
  // in characters and hl the data: for each character either $36 (nothing there) or its colour and
  // its eight bytes. A character is left out off the playfield (row 20 down, column 0, or from the
  // clip column on: the operand at $8D19, $8D83, $8DEF or $8E49, set by set_sprite_clip) or where
  // test_char_free says no. mirror draws the columns right to left with every byte reversed
  // through the table at $5D00; flip draws the rows bottom up and each character's lines upside
  // down. Each returns the data's end (hl, which the processor holds in the other register set
  // then) and the registers the caller holds after it: the drawer leaves its own counting set in
  // place of the caller's (an odd number of EXX), b and h the end row, c and l the end column, d
  // the column each row starts at, e the width.
  const drawer = (name, clipAt, mirror, flip) => (b, c, de, hl) => {
    const d = de >> 8, e = de & 255;
    let row = flip ? (b - 1 + d) & 255 : b;
    const rowEnd = flip ? (b - 1) & 255 : (b + d) & 255;
    const colStart = mirror ? (c - 1 + e) & 255 : c;
    const colEnd = mirror ? (c - 1) & 255 : (c + e) & 255;
    let col = colStart;
    for (;;) {
      P.count(name + ':char');
      if (M[hl] !== 0x36) {
        let ok = row < 0x14 && col < M[clipAt] && col !== 0;
        let t = null;
        if (ok) { t = P.test_char_free(row, col); ok = t.c; }
        if (ok) {
          const scr = markAndColour(t.de, hl);
          hl = (hl + 1) & 0xFFFF;
          const hi = scr >> 8, lo = scr & 255;
          for (let k = 0; k < 8; k++) {
            const v = mirror ? M[0x5D00 | M[hl]] : M[hl];
            const line = flip ? 7 - k : k;
            M[((hi + line) & 255) << 8 | lo] = v;
            if (k < 7) hl = (hl + 1) & 0xFFFF;
          }
          P.count(name + ':cell');
        } else hl = (hl + 8) & 0xFFFF;
      }
      hl = (hl + 1) & 0xFFFF;
      col = mirror ? (col - 1) & 255 : (col + 1) & 255;
      if (col !== colEnd) continue;
      row = flip ? (row - 1) & 255 : (row + 1) & 255;
      if (row === rowEnd) return { hl, a: rowEnd, b: rowEnd, c: colEnd, d: colStart, e, h: rowEnd, l: colEnd };
      col = colStart;
    }
  };
  P.def(0x8CFD, 'draw_sprite', drawer('draw_sprite', 0x8D19, false, false));
  P.def(0x8D65, 'draw_mirrored', drawer('draw_mirrored', 0x8D83, true, false));
  P.def(0x8DD3, 'draw_flipped', drawer('draw_flipped', 0x8DEF, false, true));
  P.def(0x8E29, 'draw_both', drawer('draw_both', 0x8E49, true, true));

  // level_sprite ($8E85, the level's table at ($C4BA)) and engine_sprite ($8E8C, the table at
  // $BC67, the number noted in $7A9C for the map): sprite a's size (d high, e wide) and data
  const sprite = (a, table) => {
    const at = (table + ((a - 1) & 255) * 4) & 0xFFFF;
    return { de: P.w(at), hl: P.w(at + 2) };
  };
  P.def(0x8E85, 'level_sprite', a => sprite(a, P.w(0xC4BA)));
  P.def(0x8E8C, 'engine_sprite', a => { M[0x7A9C] = a; return sprite(a, 0xBC67); });

  // note_hit ($8EDB): up to 14 hits are noted at $7AD8 up (the count in $7A95), until
  // hits_and_scores or clear_hit_records clears the list, with what the cell at de held; a hit on an egg ($FA) also notes its column and row (c and b) in the list
  // at $71E1 (the count in $71E0)
  P.def(0x8EDB, 'note_hit', (de, b, c) => {
    if (M[0x7A95] === 0x0E) return;
    const n = M[0x7A95] = (M[0x7A95] + 1) & 255;
    const v = M[de];
    M[0x7A00 | ((0xD7 + n) & 255)] = v;
    if (v !== 0xFA) return;
    const k = M[0x71E0];
    M[0x71E0] = (k + 1) & 255;
    const at = (0xE1 + k * 2) & 255;
    M[0x7100 | at] = c;
    M[0x7100 | ((at + 1) & 255)] = b;
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
