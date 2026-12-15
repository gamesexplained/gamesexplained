// The view (scroll_view, $83B6, to shift_buffer_window, $8A61): the world is a map of tiles,
// decoded by the main program into a character buffer of 52 by 32 characters (13 by 8 tiles of 4
// by 4) at $0880, and the screen's 40 by 20 window copied out of the buffer whenever the view moves
// by a character. Jack stays in the middle of the screen; the world moves.
(function (root) {
'use strict';
const G = root.JackGroups = root.JackGroups || {};
G.view = function (P) {
  const M = P.M, io = P.io;
  const sub16 = (a, n) => P.sw(a, (P.w(a) - n) & 0xFFFF);
  const add16 = (a, n) => P.sw(a, (P.w(a) + n) & 0xFFFF);

  // scroll_view ($83B6): view_x and view_y moved by the frame's speeds, in the directions given,
  // up to the world's edges; fine_x and fine_y carried into view_buffer_pointer a character at a
  // time (screen_redraw), and that into map_pointer a tile at a time (map_redraw, with the tile
  // crossed for shift_buffer_window).
  P.scroll_view = function () {
    const sx = M[0x02AF];
    if (!M[0x02B1]) {
      if (M[0x02B5] || M[0x02B6]) {
        sub16(0x02B5, sx);
        M[0x02AC] = (M[0x02AC] + sx) & 255;
        if (M[0x02AC] >= 0x10) {
          M[0x02AC] -= 0x10;
          sub16(0x02A7, 1);
          M[0x02E1] = 1;
          M[0x02B3] = (M[0x02B3] - 1) & 255;
          if (M[0x02B3] & 0x80) {
            M[0x02B9] = 1;
            M[0x02B3] = (M[0x02B3] + 4) & 255;
            M[0x02BA] = 1;
            sub16(0x02A9, 1);
          }
        }
      }
    } else if (!(M[0x02B5] === 0xFC && M[0x02B6] === 0x30)) {
      add16(0x02B5, sx);
      M[0x02AC] = (M[0x02AC] - sx) & 255;
      if (M[0x02AC] & 0x80) {
        M[0x02AC] = (M[0x02AC] + 0x10) & 255;
        add16(0x02A7, 1);
        M[0x02E1] = 1;
        M[0x02B3] = (M[0x02B3] + 1) & 255;
        if (M[0x02B3] >= 4) {
          M[0x02B9] = 1;
          M[0x02B3] -= 4;
          M[0x02BA] = 2;
          add16(0x02A9, 1);
        }
      }
    }
    const sy = M[0x02B0];
    if (!M[0x02B2]) {
      if (!M[0x02B7] && !M[0x02B8]) return;
      sub16(0x02B7, sy);
      M[0x02AD] = (M[0x02AD] + sy) & 255;
      if (M[0x02AD] < 0x10) return;
      M[0x02AD] -= 0x10;
      sub16(0x02A7, 0x34);
      M[0x02E1] = 1;
      M[0x02B4] = (M[0x02B4] - 1) & 255;
      if (!(M[0x02B4] & 0x80)) return;
      M[0x02B9] = 1;
      M[0x02B4] = (M[0x02B4] + 4) & 255;
      M[0x02BB] = 1;
      sub16(0x02A9, 0xD0);
      return;
    }
    if (M[0x02B7] === 0x3C && M[0x02B8] === 0x08) return;
    add16(0x02B7, sy);
    M[0x02AD] = (M[0x02AD] - sy) & 255;
    if (!(M[0x02AD] & 0x80)) return;
    M[0x02AD] = (M[0x02AD] + 0x10) & 255;
    add16(0x02A7, 0x34);
    M[0x02E1] = 1;
    M[0x02B4] = (M[0x02B4] + 1) & 255;
    if (M[0x02B4] < 4) return;
    M[0x02B9] = 1;
    M[0x02B4] -= 4;
    M[0x02BB] = 2;
    add16(0x02A9, 0xD0);
  };

  // shift_sprites_with_view ($85A5): sprites 2-7 (the creatures) moved the other way by half the
  // view's speeds, so they stay where they are in the world; an expanded sprite that crosses the
  // ninth bit's edge is put back on the right side of it.
  P.shift_sprites_with_view = function () {
    const dx = M[0x02AF] >> 1, dy = M[0x02B0] >> 1;
    M[0x02CD] = dx; M[0x02CE] = dy;
    for (let s = 2; s < 8; s++) {
      const r = 2 * s, x = io.vicRead(r), bit = 1 << s;
      if (!M[0x02B1]) {
        io.vicWrite(r, (x + dx) & 255);
        if (x + dx > 255) io.vicWrite(0x10, io.vicRead(0x10) ^ bit);
      } else {
        io.vicWrite(r, (x - dx) & 255);
        if (x - dx < 0) io.vicWrite(0x10, io.vicRead(0x10) ^ bit);
      }
    }
    for (let s = 2; s < 8; s++) {
      const r = 2 * s + 1, y = io.vicRead(r);
      io.vicWrite(r, (M[0x02B2] ? y - dy : y + dy) & 255);
    }
    for (let x = 0; x < 6; x++) {
      const bit = M[0x9F2D + x];
      if (!(io.vicRead(0x1D) & bit) || !(io.vicRead(0x10) & bit)) continue;
      const r = 4 + 2 * x, v = io.vicRead(r);
      if (v >= 0xFC) io.vicWrite(r, v - 8);
      else if (v >= 0xF8) {
        io.vicWrite(r, (v + 8) & 255);
        io.vicWrite(0x10, io.vicRead(0x10) ^ bit);
      }
    }
    return { x: 6, y: 12 };
  };

  // buffer_not_ready ($876A): 1 while decode_map_to_buffer is still filling the buffer and the
  // view, at its speed, would scroll past the character it holds on its next step: the game's
  // frame then waits.
  P.buffer_not_ready = function () {
    const yes = { a: 1 }, no = { a: 0 };
    if (!M[0x02AE]) return no;
    const sx = M[0x02AF];
    if (sx) {
      const c = M[0x02AC] >> 1;
      if (!M[0x02B1] ? c === (sx === 4 ? 6 : 7) : c === 0) return yes;
    }
    const sy = M[0x02B0];
    if (!sy) return no;
    const c = M[0x02AD] >> 1;
    return (!M[0x02B2] ? c === (sy === 4 ? 6 : 7) : c === 0) ? yes : no;
  };

  // redraw_if_moved ($87E5): the screen copied from the buffer when the view has moved by a
  // character; otherwise the creatures' slots and the dissolving block's picture updated.
  P.redraw_if_moved = function () {
    if (!M[0x02E1]) { P.scroll_and_update(); return; }
    P.copy_buffer_to_screen();
  };
  // scroll_and_update ($8233)
  P.scroll_and_update = function () { P.spawn_creatures(); P.dissolve_block(); };

  // copy_buffer_to_screen ($87EE): the 20 rows of 40 characters at view_buffer_pointer, each 52
  // on from the last, into the screen at $4400; the rows' addresses written into the copy's own
  // instructions first.
  const ROW_OPERANDS = [0x88E6, 0x88EC, 0x88F2, 0x88F8, 0x88FE, 0x8904, 0x890A, 0x8910, 0x8916, 0x891C,
    0x8927, 0x892D, 0x8933, 0x8939, 0x893F, 0x8945, 0x894B, 0x8951, 0x8957, 0x895D];
  P.copy_buffer_to_screen = function () {
    M[0x02E1] = 0;
    let src = P.w(0x02A7);
    for (const op of ROW_OPERANDS) { P.sw(op, src); src = (src + 0x34) & 0xFFFF; }
    for (let row = 0; row < 20; row++) {
      const from = P.w(ROW_OPERANDS[row]), to = 0x4400 + row * 40;
      for (let x = 0; x < 40; x++) M[to + x] = M[(from + x) & 0xFFFF];
    }
    return { x: 0xFF };
  };

  // decode_if_asked ($8966): the buffer decoded again when the view has crossed a tile.
  P.decode_if_asked = function* () {
    if (!P.irqByte(0x02B9)) return;
    yield* P.decode_map_to_buffer();
  };
  // decode_map_to_buffer ($896C): the 13 by 8 tiles at map_pointer, 208 to a map row, each 16
  // bytes of the tile set at $0F00 (four rows of four characters), into the character buffer at
  // $0880, 52 characters to a row; buffer_busy is set while it works. It runs in the main
  // program, for most of a frame: { cycles: 0 } after each row of tiles lets a page's clock take
  // the interrupt there, as the C64 does.
  P.decode_map_to_buffer = function* () {
    M[0x02B9] = 0;
    M[0x02AE] = 1;
    M[0x02AB] = 7;
    M[0x02] = 0x80; M[0x03] = 0x08;
    M[0x8996] = P.irqByte(0x02A9); M[0x8997] = P.irqByte(0x02AA);
    for (;;) {
      P.count('rows');
      for (let x = 0; x < 13; x++) {
        const t = M[(P.w(0x8996) + x) & 0xFFFF];
        const ta = 0x0F00 + t * 16;
        M[0x04] = ta & 255; M[0x05] = ta >> 8;
        const d = P.w(0x02);
        for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) M[(d + r * 0x34 + c) & 0xFFFF] = M[ta + r * 4 + c];
        P.sw(0x02, d + 4);
      }
      P.sw(0x02, P.w(0x02) + 0x9C);
      P.sw(0x8996, P.w(0x8996) + 0xD0);
      M[0x02AB] = (M[0x02AB] - 1) & 255;
      yield { cycles: 0 };
      if (M[0x02AB] & 0x80) break;
    }
    M[0x02AE] = 0;
  };

  // shift_buffer_window ($8A61): view_buffer_pointer moved by the tile the view crossed, now the
  // buffer has been decoded from the new map_pointer.
  P.shift_buffer_window = function () {
    if (M[0x02BA] === 1) { M[0x02BA] = 0; add16(0x02A7, 4); }
    else if (M[0x02BA] === 2) { M[0x02BA] = 0; sub16(0x02A7, 4); }
    if (M[0x02BB] === 1) { M[0x02BB] = 0; add16(0x02A7, 0xD0); }
    else if (M[0x02BB] === 2) { M[0x02BB] = 0; sub16(0x02A7, 0xD0); }
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
