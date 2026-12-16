// The scroll ($8696-$8A4C, $8CD8-$8CFC, $FEEB-$FF93): the level's map is a list of columns of five
// tiles, each tile 4 by 4 characters. Every pass the background on the screen moves a pixel left
// (update_screen rotates each run of background characters), every eighth pass the character map
// and the colours move a whole character, and the next column of characters is built a tile at a
// time into the buffer at $5E00 and put on the screen in the hidden column 31.
(function (root) {
'use strict';
const G = root.RTGroups = root.RTGroups || {};
G.scroll = function (P) {
  const M = P.M, w = P.w, setw = P.setw;

  // restart_point ($8696): the level starts again from its last checkpoint passed: the map and
  // attack pointers and the map column from the checkpoint's ($C4B4, $C4B1)
  P.def(0x8696, 'restart_point', () => {
    const hl = w(0xC4B4);
    setw(0xC4AF, hl); setw(0x7A90, hl);
    M[0xC4AE] = M[0xC4B1]; M[0x7A84] = M[0xC4B1];
  });
  // start_screen ($8721): the scroll running, the attack table and the map from the start point,
  // the first screen drawn, the stars on, the panel and the colours
  P.def(0x8721, 'start_screen', () => {
    M[0x7A8E] = 0; M[0x7A97] = 0;
    setw(0x7A90, w(0xC4AF));
    M[0x7A84] = M[0xC4AE];
    P.draw_start_screen();
    P.stars_on();
    P.draw_panel();
    P.hide_edges();
  });
  // hide_edges ($7680): columns 0 and 31 of the screen's colours black on black, all 24 rows, so
  // that the column coming in and the one going out are never seen
  P.def(0x7680, 'hide_edges', () => { for (let r = 0; r < 24; r++) { P.wr(0x5800 + r * 32, 0); P.wr(0x581F + r * 32, 0); } });

  // tile_address ($882D): tile a's data, 144 bytes (4 rows of 4 characters, each its colour and
  // eight bytes) stored downwards from the level's base ($C4BC); the multiply by 4 is a byte's
  // and wraps from tile 63
  P.def(0x882D, 'tile_address', a => (w(0xC4BC) - ((((a + 1) * 4) & 255) * 36)) & 0xFFFF);
  // The four column builders: one column of a tile's four characters (column $7A83 of the tile)
  // into the column buffer at ($7A80), each character as eight bytes then its colour. plain
  // ($8741), mirrored ($8778: the tile's columns right to left, each byte reversed through $5D00),
  // flipped ($87B8: the rows bottom up and each character's lines upside down) and rotated
  // ($87F2: both).
  const builder = (mirror, flip) => a => {
    let tile = P.tile_address(a);
    const col = mirror !== flip ? M[0x7A83] ^ 3 : M[0x7A83];
    let de = w(0x7A80);
    if (!flip) {
      let hl = (tile + col * 9) & 0xFFFF;
      for (let r = 0; r < 4; r++) {
        const at = M[hl]; hl = (hl + 1) & 0xFFFF;
        for (let k = 0; k < 8; k++) { M[de] = mirror ? M[0x5D00 | M[hl]] : M[hl]; hl = (hl + 1) & 0xFFFF; de = (de + 1) & 0xFFFF; }
        M[de] = at; de = (de & 0xFF00) | ((de + 1) & 255);
        hl = (hl + 0x1B) & 0xFFFF;
      }
    } else {
      let hl = (tile + 0x8F - col * 9) & 0xFFFF;
      for (let r = 0; r < 4; r++) {
        for (let k = 0; k < 8; k++) { M[de] = mirror ? M[0x5D00 | M[hl]] : M[hl]; hl = (hl - 1) & 0xFFFF; de = (de & 0xFF00) | ((de + 1) & 255); }
        M[de] = M[hl]; de = (de & 0xFF00) | ((de + 1) & 255);
        hl = (hl - 0x1C) & 0xFFFF;
      }
    }
    setw(0x7A80, de);
  };
  P.def(0x8741, 'tile_column', builder(false, false));
  P.def(0x8778, 'tile_column_mirrored', builder(true, false));
  P.def(0x87B8, 'tile_column_flipped', builder(false, true));
  P.def(0x87F2, 'tile_column_rotated', builder(true, true));
  const BUILDERS = [0x8741, 0x8778, 0x87B8, 0x87F2];

  // update_screen ($8842): for each of the 20 rows in the table at $8080 (four bytes a row: the
  // screen address of column 31, then its colour's), the colours of columns 1-30 from the buffer
  // at $7800 to the screen; then each character from column 31 to column 1 as the map at $7E00
  // says: a sprite's copied from the back screen ($6000) and noted as shown in the map at $8100,
  // an empty one cleared if it was shown, and a run of background rotated a pixel left on all
  // eight lines (with the character left of the run, which the background moves into), unless the
  // scroll is stopped ($7A8E). Sprite marks are then wiped from the map, except a $9C (an alien
  // flashing as it dies), which stays till the eighth pass.
  P.def(0x8842, 'update_screen', () => {
    for (let ix = 0x8080; ; ix += 4) {
      const ah = M[ix + 3];
      if (!ah) return;
      let e = M[ix + 2];
      P.lddr(((ah + 0x20) & 255) << 8 | ((e - 1) & 255), ah << 8 | ((e - 1) & 255), 0x1E);
      const d = (ah + 0x26) & 255, sh = M[ix + 1];
      e = M[ix + 2];
      let l = e;
      while (e & 0x1F) {
        const a = M[d << 8 | e];
        if (a >= 0xDC) {
          if (M[0x7A8E]) { e = (e - 1) & 255; l = (l - 1) & 255; continue; }
          let b = 1, ee = e;
          for (;;) {
            ee = (ee - 1) & 255;
            if (!(ee & 0x1F)) break;
            b++;
            if (M[d << 8 | ee] < 0xDC) break;
          }
          for (let line = 0; line < 8; line++) {
            let c = 0, ll = l;
            const h = ((sh + line) & 255) << 8;
            for (let k = 0; k < b; k++) {
              const v = M[h | ll];
              M[h | ll] = ((v << 1) | c) & 255; c = v >> 7;
              ll = (ll - 1) & 255;
            }
          }
          P.count('update_screen:scroll', b);
          e = ee; l = ee;
          continue;
        }
        const shown = ((d + 3) & 255) << 8 | e;
        if (a) {
          for (let k = 0; k < 8; k++) M[((sh + k) & 255) << 8 | l] = M[((sh + 0x20 + k) & 255) << 8 | l];
          M[shown] = 1;
          P.count('update_screen:char');
        } else if (M[shown]) {
          for (let k = 0; k < 8; k++) M[((sh + k) & 255) << 8 | l] = 0;
          M[shown] = 0;
          P.count('update_screen:clear');
        }
        if (M[d << 8 | e] !== 0x9C || (M[0x7A89] & 7) === 7) M[d << 8 | e] = 0;
        e = (e - 1) & 255; l = (l - 1) & 255;
      }
    }
  });

  // shift_map ($8CD8): unless the scroll is stopped, the colour buffer and the character map
  // move a character left (columns 2-31 to 1-30 on each of the 20 rows)
  P.def(0x8CD8, 'shift_map', () => {
    if (M[0x7A8E]) return;
    for (const base of [0x7800, 0x7E00]) for (let r = 0; r < 0x14; r++) P.copy(base + r * 32 + 2, base + r * 32 + 1, 0x1E);
  });

  // scroll_pass ($8979): the screen updated; on the eighth pixel the map moves a character; the
  // pass counter $7A89 counts on and its low three bits are the pixel ($7A82). On pixel 0 the next
  // column comes in (new_column); on pixels 2-6 one tile of it is built (build_tile).
  P.def(0x8979, 'scroll_pass', () => {
    P.update_screen();
    if (M[0x7A82] === 7) P.shift_map();
    M[0x7A89] = (M[0x7A89] + 1) & 255;
    const a = M[0x7A82] = M[0x7A89] & 7;
    if (!a) return P.new_column();
    if (a < 2 || a >= 7 || M[0x7A8E]) return;
    P.build_tile();
  });
  // new_column ($899F): the tile column ($7A83) moves on, and after four the map column ($7A84)
  // and its pointer ($7A87, five bytes a column); then, unless the scroll is stopped, the column
  // built in the buffer at $5E00 goes to the screen's column 31 (eight bytes and a colour a row),
  // its colours into the buffer at $7800 and, where a colour has its top bit set, $FF into the
  // character map (background)
  P.def(0x899F, 'new_column', () => {
    let hl = w(0x7A87);
    const t = M[0x7A83] = (M[0x7A83] + 1) & 3;
    if (!t) { M[0x7A84] = (M[0x7A84] + 1) & 255; hl = (hl + 5) & 0xFFFF; setw(0x7A87, hl); }
    setw(0x7A85, hl);
    if (M[0x7A8E]) return;
    setw(0x7A80, 0x5E00);
    let src = 0x5E00;
    for (let ix = 0x8080, b = 0x14; b; b--, ix += 4) {
      let e = M[ix], d = M[ix + 1];
      for (let k = 0; k < 8; k++) { M[d << 8 | e] = M[src]; src = (src & 0xFF00) | ((src + 1) & 255); d = (d + 1) & 255; }
      d = (M[ix + 3] + 0x20) & 255;
      P.wr(d << 8 | e, M[src] & 0x7F);
      d = (d + 6) & 255;
      M[d << 8 | e] = M[src] & 0x80 ? 0xFF : 0x00;
      src = (src & 0xFF00) | ((src + 1) & 255);
    }
  });
  // build_tile ($8A13): the next tile of the map column ($7A85): bits 0-5 its number, bits 6-7
  // which builder (plain, mirrored, flipped, rotated)
  P.def(0x8A13, 'build_tile', () => {
    const hl = w(0x7A85), v = M[hl];
    setw(0x7A85, (hl + 1) & 0xFFFF);
    P.callPlain(BUILDERS[v >> 6], v & 0x3F);
  });
  // set_sprite_clip ($8A3F): the column the sprite drawers stop at, b
  P.def(0x8A3F, 'set_sprite_clip', b => { M[0x8D19] = b; M[0x8D83] = b; M[0x8DEF] = b; M[0x8E49] = b; });

  // draw_start_screen ($FEEB): the first screen of eight map columns from the map column ($7A84,
  // which moves on eight) drawn straight onto the screen with the sprite drawers, tile by tile,
  // with sprite number 0; then the colours' top bits turned into background in the character map,
  // the clip column back to 31 and drawing back to the back screen
  P.def(0xFEEB, 'draw_start_screen', () => {
    P.draw_to_screen();
    P.fill_zero(0x5800, 0x0280);
    P.set_sprite_clip(0x20);
    const col = M[0x7A84];
    M[0x7A84] = (col + 8) & 255;
    setw(0x7A80, 0x5E00);
    M[0x7A82] = 0; M[0x7A83] = 0; M[0x7A9C] = 0; M[0x7A89] = 0;
    let hl = (col * 5 + w(0xC4BC)) & 0xFFFF;
    // each tile's drawer, by the top two bits, written into the CALL at $FF52
    const DRAW = [0x8CFD, 0x8D65, 0x8DD3, 0x8E29];
    for (let c = 0; c < 32; c += 4) for (let b = 0; b < 20; b += 4) {
      const v = M[hl];
      setw(0xFF53, DRAW[v >> 6]);
      P.callPlain(w(0xFF53), b, c, 0x0404, P.tile_address(v & 0x3F));
      hl = (hl + 1) & 0xFFFF;
    }
    setw(0x7A87, hl); setw(0x7A85, hl);
    for (let k = 0; k < 0x280; k++) {
      const a = P.rd(0x7800 + k);
      if (a & 0x80) M[0x7E00 + k] = 0xFF;
      P.wr(0x7800 + k, a & 0x7F);
    }
    P.set_sprite_clip(0x1F);
    P.draw_to_back();
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
