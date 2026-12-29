// A closed line: turned into edge, and the side without the Qix filled.
(function (root) {
'use strict';
root.QixGroups.fill = function (P) {
  const M = P.M, REST = P.REST;
  const C3 = 0x150B, C1 = 0x150F, C2 = 0x1513, CLEAR = 0x1517;
  const more = (a, n) => P.addWord(a, n);

  // ---- the candidate ($0206,$0207)
  P.marker_pixel_addr = () => P.edge_addr(M[0x0206], M[0x0207]);
  const here = () => M[P.marker_pixel_addr()] & M[C3 + (M[0x0206] & 3)];
  const isEdge = v => v === M[C3 + (M[0x0206] & 3)];
  P.fill_edge_test = () => isEdge(here());
  P.fill_edge_test_empty = () => here() === 0;
  P.fill_at_start = () => M[0x0206] === M[0x0208] && M[0x0207] === M[0x0209];

  P.fill_vars_reset = () => {
    M[0x38] = 0; M[0x39] = 0x60; M[0x3A] = 0; M[0x3B] = 0x70; M[0x3C] = 0;
    for (const a of [0x2B, 0x28, 0x6000, 0x27, 0x23, 0x1E, 0x5E]) M[a] = 0;
  };

  // The claimed area's two bytes, one up a pixel, and one more for every 256 fives counted at $0203
  P.count_area = () => {
    more(0x8EB7, 1);
    const n = M[0x0203] + 5;
    M[0x0203] = n;
    if (n > 255) more(0x8EB7, 1);
  };

  // ---- the line becomes edge
  P.e000_pixel = (x, y) => isWall(x, M[P.edge_addr(x, y)]);
  const isWall = (x, v) => (v & M[C3 + (x & 3)]) === M[C3 + (x & 3)];
  P.finish_line = () => {
    if (!P.e000_pixel(M[0x29], M[0x2A])) P.chased_down();
    const x = M[0x0206], y = M[0x0207];
    if (!(x & 1) || y & 1 || !P.e000_pixel(x, y)) P.chased_down();
    if (M[0xADF4] === x && M[0xADF5] === y) P.chased_down();
    do {
      if (M[0xADF4] === M[0x29] && M[0xADF5] === M[0x2A]) return;
      P.finish_pixel();
    } while (!P.tracer3_walk());
  };
  P.finish_pixel = () => {
    const x = M[0xADF4], k = x & 3;
    if (P.e000_pixel(x, M[0xADF5])) throw P.jump('fatal_error', { code: 0x19, at: 0xB287 });
    const q = P.word(0x55);
    if ((M[q] & M[C3 + k]) === M[C2 + k]) throw P.jump('life_lost');
    M[q] = M[q] & M[CLEAR + k] | M[C3 + k];
    M[0x56] &= 0x3F;
    const p = P.word(0x55);
    M[p] = M[p] & M[CLEAR + k] | M[C3 + k];
    P.count_area();
  };
  P.chased_down = () => { P.unwind_trail(); P.marker_reset(); throw P.jump('fill_done'); };

  // ---- the edge walks. Each follows the edge from the candidate, turning as it finds edge, until it
  // is back at $0208,$0209. The four headings: a turn to one side, or straight on, or the other way
  const HEAD = { up: [0, -1], right: [1, 0], down: [0, 1], left: [-1, 0] };
  const move = (h, s) => { if (HEAD[h][0]) M[0x0206] += s * HEAD[h][0]; else M[0x0207] += s * HEAD[h][1]; };

  // From Qix 1 right to the first edge, then along it with the fill's side at hand. Returns false at a
  // place to fill from, the candidate, or true once it is round with nothing left
  P.fill_find_side = function* () {
    M[0x0206] = M[0x0210]; M[0x0207] = M[0x0211];
    do { M[0x0206]++; } while (!P.fill_edge_test());
    M[0x0208] = M[0x0206]; M[0x0209] = M[0x0207];
    const side = { up: 'right', right: 'down', down: 'left', left: 'up' }, back = { up: 'left', right: 'up', down: 'right', left: 'down' };
    let h = 'up', check = false;
    for (let n = 1; ; n++) {
      if (check && P.fill_at_start()) return true;
      if (!(n & 31)) yield REST;
      const s = side[h], b = back[h];
      move(s, 1);
      if (P.fill_edge_test_empty()) return false;
      move(b, 1); move(b, 1);
      if (P.fill_edge_test()) h = b;
      else {
        move(s, 1); move(h, 1);
        if (!P.fill_edge_test()) { move(h, -1); move(s, 1); h = s; }
      }
      check = true;
    }
  };

  // Are the two Qix on one side? $AB bit 7 is left when Qix 2's edge is never met on the way round Qix 1's
  P.split_edge_test = () => {
    if (P.fill_edge_test()) return true;
    if (M[0x0206] === M[0xB1AD] && M[0x0207] === M[0xB1AE]) { M[0xAB] = 0; throw FOUND; }
    return false;
  };
  const FOUND = { found: true };
  const walkRound = function* (test, first, h) {      // the wall kept at one side: split_test, perimeter_walk
    const s = { up: 'left', right: 'up', down: 'right', left: 'down' }, b = { up: 'right', right: 'down', down: 'left', left: 'up' };
    let check = first;
    for (let n = 1; ; n++) {
      if (check && P.fill_at_start()) return;
      if (!(n & 31)) yield REST;
      check = true;
      move(s[h], 1);
      if (P[test]()) { h = s[h]; continue; }
      move(s[h], -1); move(h, 1);
      if (P[test]()) continue;
      move(h, -1); move(b[h], 1);
      h = b[h];
    }
  };
  P.split_test = function* () {
    M[0x0206] = M[0x020C]; M[0x0207] = M[0x020D];
    do { M[0x0206]++; } while (!P.fill_edge_test());
    M[0x0206]--;
    M[0xB1AD] = M[0x0206]; M[0xB1AE] = M[0x0207];
    M[0x0206] = M[0x0210]; M[0x0207] = M[0x0211];
    do { M[0x0206]++; } while (!P.fill_edge_test());
    M[0xA9] = M[0x0208] = M[0x0206]; M[0xAA] = M[0x0209] = M[0x0207];
    M[0xAB] = 0x80;
    try { yield* walkRound('split_edge_test', false, 'up'); } catch (e) { if (e !== FOUND) throw e; }
  };
  // A temporary wall of colour 2 round the new line, for split_test
  P.split_mark_pixel = () => { const x = M[0x9F], p = P.edge_addr(x, M[0xA0]), k = x & 3; if (!(M[p] & M[C3 + k])) M[p] |= M[C2 + k]; };
  P.split_unmark_pixel = () => { const x = M[0x9F], p = P.edge_addr(x, M[0xA0]), k = x & 3; if ((M[p] & M[C3 + k]) === M[C2 + k]) M[p] &= M[CLEAR + k]; };
  const along = (at, walk, f) => () => {
    do {
      M[0x9F] = M[at]; M[0xA0] = M[at + 1];
      M[0x9F]--; P[f](); M[0x9F] += 2; P[f]();
      M[0x9F]--; M[0xA0]--; P[f](); M[0xA0] += 2; P[f]();
      if (M[at] === M[0x29] && M[at + 1] === M[0x2A]) return;
    } while (!P[walk]());
  };
  P.split_mark = along(0xADF0, 'tracer1_walk', 'split_mark_pixel');
  P.split_unmark = along(0xADF2, 'tracer2_walk', 'split_unmark_pixel');

  // ---- where the Sparx start: half way round the edge from the marker
  P.from_marker = () => { M[0x0206] = M[0x0208] = M[0x31]; M[0x0207] = M[0x0209] = M[0x32]; };
  P.perimeter_dirs = bit => { const v = here(); if (!v || v === M[C2 + (M[0x0206] & 3)]) M[0xA7] |= bit; };
  P.edge_step_test = () => {
    if (P.fill_edge_test()) return true;
    more(0x3D, 1);
    if (M[0xB52F] & 0x80 && M[0x3E] === M[0x40] && M[0x3D] === M[0x3F]) throw FOUND;
    return false;
  };
  P.perimeter_walk = function* () {
    M[0x3D] = M[0x3E] = M[0xA8] = M[0xA7] = 0;
    for (const [x, y, bit] of [[1, -1, 1], [1, 1, 2], [-1, -1, 4], [-1, 1, 8], [-1, -1, 16], [1, -1, 32], [-1, 1, 64], [1, 1, 128]]) {
      if (bit !== 2 && bit !== 8 && bit !== 32 && bit !== 128) P.from_marker();
      M[0x0206] = M[0x31] + x; M[0x0207] = M[0x32] + y;
      P.perimeter_dirs(bit);
    }
    P.from_marker();
    // which ways are open says whether the marker is on a side or in a corner, and where to set off
    const START = { 0x21: [1, 0, 'right'], 0x14: [0, -1, 'up'], 0x82: [0, 1, 'down'], 0x48: [-1, 0, 'left'],
      0x5C: [0, 0, 'up'], 0xCA: [0, 0, 'left'], 0x35: [0, 0, 'right'], 0xA3: [0, 0, 'down'], 0xB7: [0, 0, 'down'], 0xEB: [0, 0, 'left'], 0x7D: [0, 0, 'right'], 0xDE: [0, 0, 'up'] };
    const s = START[M[0xA7]];
    if (!s) throw P.jump('fatal_error', { code: 0x10, at: 0xB450 });
    M[0x0206] += s[0]; M[0x0207] += s[1];
    try { yield* walkRound('edge_step_test', false, s[2]); } catch (e) { if (e !== FOUND) throw e; }
  };
  P.sparx_start_find = function* () {
    M[0xB52F] = 0;
    yield* P.perimeter_walk();
    P.setWord(0x3F, P.word(0x3D) >> 1);
    M[0xB52F] = 0x80;
    yield* P.perimeter_walk();
  };
  P.sparx_start_point = function* () { yield* P.sparx_start_find(); P.walkers_place(); };

  // ---- the fill: rows of a cell pattern, from a stack of places to go on from ($6000 x, $7000 y)
  P.fill_push = () => {
    let n = M[0x1F];
    while (M[0x6000 + n]) { n = n + 1 & 255; if (n === M[0x1F]) throw P.jump('fatal_error', { code: 0x16, at: 0xAA3E }); }
    M[0x6000 + n] = M[0x0206]; M[0x7000 + n] = M[0x0207];
    M[0x1F] = n + 1;
  };
  P.marker_bitmap_addr = () => {
    const x = M[0x0206], y = M[0x0207];
    P.setWord(0x55, 0x2000 + (x & 0xFC) * 2 + P.word(0x151B + (y >> 2 & 0xFE)));
    return { x: x & 3, y: y & 7 };
  };
  const taken = (p, s) => M[p + s.y & 0xFFFF] & M[C1 + s.x];
  // up from the candidate to the last free pixel, then left
  P.fill_column = () => {
    const s = P.marker_bitmap_addr();
    M[0x56] |= 0xE0;
    do { M[0x0207]--; if (--s.y < 0) { s.y = 7; more(0x55, -0x140); } P.fill_seek(); } while (!taken(P.word(0x55), s));
    M[0x0207]++; if (++s.y > 7) { s.y = 0; more(0x55, 0x140); }
    do { M[0x0206]--; if (--s.x < 0) { s.x = 3; more(0x55, -8); } P.fill_seek(); } while (!taken(P.word(0x55), s));
    M[0x0206]++; if (++s.x > 3) { s.x = 0; more(0x55, 8); }
    M[0x19] = s.y; M[0x21] = M[0x22] = 0;
    M[0x57] = M[0x59] = M[0x55]; M[0x58] = M[0x5A] = M[0x56];
    M[0x1A] = s.y + 1; if (M[0x1A] > 7) { M[0x1A] = 0; more(0x57, 0x140); }
    if (s.y) M[0x1B] = s.y - 1; else { M[0x1B] = 7; more(0x59, -0x140); }
    return s;
  };
  P.fill_seek = () => {};                           // a pixel's step of fill_column, for the page's clock
  // One pixel, and the rows below and above looked at: a free stretch there is pushed once. True at the end of the row
  P.fill_pixel = s => {
    const k = s.x, y = M[0x19], p = P.word(0x55) + y;
    M[0xAD63] = y;
    M[0xACA3] = M[P.word(0x1C) + (M[0x55] & 8 | y)] & M[C3 + k];
    M[0x53] = M[0x55]; M[0x54] = M[0x56] & 0x3F;
    const q = P.word(0x53) + y;
    M[q] = M[q] & M[CLEAR + k] | M[0xACA3];
    M[p] = M[p] & M[CLEAR + k] | M[C1 + k];
    more(0x70, 1);
    P.count_area();
    for (const [ptr, row, open, d] of [[0x57, 0x1A, 0x21, 1], [0x59, 0x1B, 0x22, -1]]) {
      if (M[P.word(ptr) + M[row] & 0xFFFF] & M[C1 + k]) M[open] = 0;
      else if (!M[open]) { M[0x0207] += d; P.fill_push(); M[0x0207] -= d; M[open] = 1; }
    }
    M[0x0206]++;
    if (++s.x > 3) { s.x = 0; more(0x55, 8); more(0x57, 8); more(0x59, 8); }
    return !!(M[P.word(0x55) + y] & M[C1 + s.x]);
  };
  P.fill_start = function* () {
    M.fill(0, 0x6000, 0x6100);
    M[0x1F] = M[0x20] = 0;
    M[0x1C] = M[0x154D] & 0x80 || !(M[0x23] & 0x80) ? 0xA2 : 0x92; M[0x1D] = 2;
    for (;;) {
      yield { cp: 0xABCE };
      const s = P.fill_column();
      for (let n = 1; !P.fill_pixel(s); n++) if (!(n & 31)) yield REST;
      let x = M[0x20];
      while (!M[0x6000 + x]) { x = x - 1 & 255; if (x === M[0x20]) return; }
      M[0x0206] = M[0x6000 + x]; M[0x0207] = M[0x7000 + x]; M[0x6000 + x] = 0;
      M[0x20] = x - 1;
    }
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
