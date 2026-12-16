// The creatures' arrival (spawn_creatures, $9C06, and creature_screen_position, $9E64): the map
// marks where each creature lives with a tile from $E0 to $FF, which the character buffer draws as
// nothing. Each frame the view has not moved by a character, the rows of the map in view are
// searched for those tiles, and a creature not yet in a slot is put in the free ones it needs (two
// or four for a creature drawn in several sprites), but only while its place is off the screen.
(function (root) {
'use strict';
const G = root.JackGroups = root.JackGroups || {};
G.spawn = function (P) {
  const M = P.M, io = P.io;
  const vr = r => io.vicRead(r), vw = (r, v) => io.vicWrite(r, v & 255);

  // spawn_creatures ($9C06)
  P.spawn_creatures = function () {
    if (M[0x02AE]) return;
    P.count('scans');                                      // the search, counted for a page's pacing
    P.sw(0x9C22, P.w(0x02A9) + 0xD0);
    for (let y = 1; y < 7; y++) {
      if (y > 1) P.sw(0x9C22, P.w(0x9C22) + 0xD0);
      for (let x = 0; x < 13; x++) {
        const tile = M[(P.w(0x9C22) + x) & 0xFFFF];
        M[0x02DD] = tile;
        if ((tile & 0xE0) !== 0xE0) continue;
        spawnAt(x, y, tile);
      }
    }
  };
  const spawnAt = function (col, row, tile) {
    P.count('found');
    const type = (((tile & 0x1F) ^ 0x1F) + 1) & 255;
    M[0x02DD] = type;
    M[0x9C67] = col;
    P.sw(0x02DA, P.w(0x9C22) + col);
    const need = M[0x9F33 + type];
    M[0x02E0] = need;
    // enough free slots?
    // (each slot looked at counted for a page's pacing, here and below)
    let y = need, x = 0, ok = false;
    for (; x < 6; x++) { P.count('free_looks'); if (!M[0x0340 + x]) { y = (y - 1) & 255; if (!y) { ok = true; break; } } }
    if (!ok) return;
    // already in a slot?
    for (x = 0; x < 6; x++) { P.count('held_looks'); if (M[0x0340 + x] === type && M[0x034C + x] === M[0x02DA] && M[0x0352 + x] === M[0x02DB]) return; }
    P.creature_screen_position({ x: col, y: row });
    if (type !== 7) {
      if ((M[0x04B0] && type === 0x10) || (M[0x04B1] && type === 0x11) || (M[0x04B5] && type === 0x13) ||
        (M[0x04A2] === 2 && type === 0x14)) return;
      const offX = M[0x02D0] ? M[0x02CF] >= 0x40 : M[0x02CF] < 0x08;
      if (!offX && M[0x02D1] >= 0x3C && M[0x02D1] < 0xBC) return;
    }
    // a slot for each of its sprites, the first free one on
    M[0x02DC] = 1;
    x = 0;
    for (;;) {
      for (;;) { P.count('slot_looks'); if (!M[0x0340 + x]) break; x++; }
      fill(x, type);
      if (M[0x02DC] === M[0x02E0]) return;
      M[0x02DC]++;
      x++;
    }
  };
  const fill = function (x, type) {
    P.count('filled');
    const bit = M[0x9F2D + x], r = 4 + 2 * x;
    M[0x0340 + x] = type;
    M[0x0346 + x] = M[0x02DC];
    M[0x034C + x] = M[0x02DA];
    M[0x0352 + x] = M[0x02DB];
    for (const a of [0x035E, 0x0364, 0x036A, 0x0370, 0x0376, 0x037C, 0x0382]) M[a + x] = 0;
    M[0x06] = M[0x9F4E + type * 2]; M[0x07] = M[0x9F4F + type * 2];
    const d = (P.w(0x06) + (((M[0x02DC] - 1) * 4) & 255)) & 0xFFFF;
    M[0x02BE + x] = M[d];
    M[0x02DE] = M[d + 1];
    M[0x02DF] = M[d + 2];
    vw(0x1D, vr(0x1D) | bit); vw(0x17, vr(0x17) | bit); vw(0x1C, vr(0x1C) | bit);
    const at = M[d + 3];
    if (!(at & 0x80)) vw(0x1D, vr(0x1D) ^ bit);
    if (!(at & 0x40)) vw(0x17, vr(0x17) ^ bit);
    if (!(at & 0x10)) vw(0x1C, vr(0x1C) ^ bit);
    vw(0x29 + x, at & 0x0F);
    vw(0x10, vr(0x10) | bit);
    if (!M[0x02D0]) vw(0x10, vr(0x10) ^ bit);
    const sx = M[0x02CF] + M[0x02DE];
    vw(r, sx);
    if (sx > 255) vw(0x10, vr(0x10) ^ bit);
    vw(r + 1, M[0x02D1] + M[0x02DF]);
    if (type === 2) {
      // an object's picture and colour from its record in the objects' table
      let y = 0;
      for (;;) { P.count('object_looks'); if (M[0x0500 + y] === M[0x034C + x] && M[0x0501 + y] === M[0x0352 + x]) break; y = (y + 6) & 255; }
      M[0x02BE + x] = M[0x0504 + y];
      vw(0x29 + x, M[0x0505 + y]);
    }
  };

  // creature_screen_position ($9E64): where the map tile in column X and row Y of the view's
  // tiles is on the screen, as sprite co-ordinates: $02CF (low eight bits) and $02D0 (the ninth)
  // across, $02D1 down. The map's row is counted from $1F00, 208 tiles a row.
  P.creature_screen_position = function (r) {
    let v = (P.w(0x02A9) - 0x1F00) & 0xFFFF, n = 0;
    while (v >= 0xD0) { v -= 0xD0; n++; P.count('map_rows'); }
    P.sw(0x02D2, v);
    n = (n - 1) & 255;
    M[0x9EA2] = r.y;
    M[0x02D6] = (((n + r.y) & 255) << 5) & 255;
    M[0x9EBC] = r.x;
    const c = (M[0x02D2] - 1 + r.x) & 255;
    M[0x02D4] = (c << 5) & 255;
    M[0x02D5] = c >> 3;
    const vx = P.w(0x02B5) >> 1;
    M[0x02D7] = vx & 255; M[0x02D8] = vx >> 8;
    M[0x02D9] = (P.w(0x02B7) >> 1) & 255;
    const sx = (P.w(0x02D4) - vx) & 0xFFFF;
    M[0x02CF] = sx & 255;
    M[0x02D0] = (sx >> 8) & 1;
    M[0x02D1] = (M[0x02D6] - M[0x02D9]) & 255;
    const sx2 = M[0x02CF] + 0x18;
    M[0x02CF] = sx2 & 255;
    M[0x02D0] = (M[0x02D0] + (sx2 >> 8)) & 1;
    M[0x02D1] = (M[0x02D1] + 0x2F) & 255;
    return { a: M[0x02D1], x: n, y: r.y };
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
