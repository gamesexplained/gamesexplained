// The areas as the game builds them, a column at a time, for the Maps tab: the port's own
// area_start and column_build (port/src/g-areas.js) run on the game's memory, each column caught as
// column_write puts it on the screen. SWMaps.area(M, n) returns area n whole:
//   { n, cols: [{ chars, colours, ground, event }], d022, d023, charset, tileset, stage, next,
//     start, end, spawns: [{ col, type, off, limit }] }
// cols holds the area's columns from its first, left to right: the 40 that area_start builds for
// the first screen, then one for each step the scroll takes until area_end_test says the area's
// last column is on the screen. chars and colours are rows 2 to 22 of the playfield (21 rows of
// characters: the screen code and the colour RAM nibble). charset is the character set at $3000 with
// the area's tile set in place (tileset_load). spawns: each figure the area's spawn list starts
// (figures_spawn calls fig_spawn), at the column the scroll has reached, with its offset from the
// camera in columns of eight pixels and its limit; every figure slot is freed after each, so that
// the map shows every entry, even one the game passes over when all four figures are on screen.
// M is a copy of the game's 64 KB; it is changed (the tile sets swapped, the area's variables set).
(function (root) {
'use strict';
function area(M, n) {
  const N = root.SWNames;
  const vic = {};
  const io = { write: (a, v) => { vic[a] = v; }, read: a => vic[a] || 0 };
  const P = root.SWPort.makePort(M, io, { only: ['areas'] });
  M[1] = 0x35;
  const cols = [], spawns = [];
  const cw = P.column_write;
  P.column_write = function () {
    const chars = [], colours = [];
    for (let y = 2; y < 0x17; y++) { chars.push(M[N.column_chars + y]); colours.push(M[N.column_colours + y] & 15); }
    cols.push({ chars, colours, ground: M[0xA6], event: M[0xA7] });
    return cw.apply(this, arguments);
  };
  const fs = P.fig_spawn;
  P.fig_spawn = function (r) {
    for (let x = 0; x < 4; x++) M[0x62 + x] = 0;
    const out = fs.apply(this, arguments);
    const y = (M[0x9F] - 5) & 255;
    spawns.push({ col: cols.length - 1, type: r.a & 255, off: r.x & 255, limit: M[P.ind(0x95, y + 3)] });
    for (let x = 0; x < 4; x++) M[0x62 + x] = 0;
    return out;
  };
  for (let x = 0; x < 4; x++) M[0x62 + x] = 0;
  const rec = k => M[(M[N.area_low + n] | M[N.area_high + n] << 8) + k];
  P.area_start({ a: n });
  while (P.area_end_test().c) P.column_build();
  return { n, cols, d022: vic[0xD022] & 15, d023: vic[0xD023] & 15, charset: M.slice(0x3000, 0x3800),
    tileset: rec(18) & 15, stage: rec(19), next: [rec(26), rec(27)], start: rec(20) | rec(21) << 8,
    end: rec(22) | rec(23) << 8, spawns };
}
root.SWMaps = { area };
})(typeof window !== 'undefined' ? window : globalThis);
