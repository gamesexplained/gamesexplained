// Bank 6, the map ($C000-$C79B): the archipelago drawn at one of eight scales round the point the
// map is centred on, the islands as dots or blocks coloured by owner, the frame of the area the
// carrier's radar covers, and at the closest scales the island under the centre with its buildings
// and its name.
(function (root) {
'use strict';
const G = root.CCGroups = root.CCGroups || {};

G.bank6map = function (P) {
  const M = P.M, w = P.w, setw = P.setw;
  const def = (a, name, f) => P.def(a, name, f, 6);
  const sx = v => (v & 0x80 ? v - 256 : v);
  const s16 = v => (v & 0x8000 ? v - 0x10000 : v);

  // zoom_map ($C000): the map screen (screen $87D6): the scale and centre of the map for the
  // vehicle kind on show (5 bytes from $BB54, its address kept at $BB59) copied to $B944: the
  // scale ($B944, 0 to 7) sets the size of a map cell ($B941) and the centre ($B945, $B947) is
  // brought to it; then the islands, the frame, and at scale 5 up the island at the centre, its
  // buildings and its name; then bank 7's marks for the vehicles ($C69B), but not on the carrier's
  // and Walruses' maps while $BB5D is set.
  def(0xC000, 'zoom_map', () => {
    P.view_attrs({ a: 0x47 });
    M[0xB906] = 0xFF;
    const k = (M[0xB753] - 1) & 255;
    const hl = P.add_a({ hl: 0xBB54, a: (k * 5) & 255 }).hl;
    setw(0xBB59, hl);
    P.copy5({ hl, de: 0xB944 });
    let de = w(0xB945), bc = w(0xB947), h = 0x01, l = 0x40;
    for (let n = (~M[0xB944]) & 7; n; n--) {
      de = ((de & 0x8000) | (de >> 1)) & 0xFFFF;
      bc = ((bc & 0x8000) | (bc >> 1)) & 0xFFFF;
      l >>= 1; h = (h << 1) & 255;
    }
    setw(0xB941, h << 8 | l);
    setw(0xB945, de & 0xFFF8);
    setw(0xB947, bc & 0xFFF8);
    P.map_islands({ l });
    P.map_frame({});
    if (M[0xB944] >= 5) { P.island_detail({}); P.island_name({}); }
    if (M[0xB753] < 3 && M[0xBB5D]) return {};
    return P.far(7, 0xC69B, {});
  });
  // map_islands ($C07C): the 32 islands ($BC00, x and z in bytes 0 and 1, scaled up by the map's
  // scale and taken from its centre): each within the view (and C, half a cell, round it) is drawn
  // (island_mark); $B907 holds its number meanwhile.
  def(0xC07C, 'map_islands', r => {
    let c = (r.l >> 1) & 255;
    if (!c) c = 1;
    const zoom = M[0xB944];
    for (let k = 0; k < 0x20; k++) {
      const ix = 0xBC00 + k * 8;
      M[0xB907] = k;
      const y = s16(P.map_y({ ix, zoom }).hl);
      if (y < 0 ? s16((0xFFD0 - c - y) & 0xFFFF) >= 0 : s16((0x0030 + c - y) & 0xFFFF) < 0) continue;
      const x = s16(P.map_x({ ix, zoom }).hl);
      if (x < 0 ? s16((0xFFA0 - c - x) & 0xFFFF) >= 0 : s16((0x0060 + c - x) & 0xFFFF) < 0) continue;
      P.island_mark({ ix });
    }
    return {};
  });
  // map_y ($C298), map_x ($C2C6): the island's z or x byte, signed, doubled for each step of
  // scale, less the centre's: kept at $B75B or $B759.
  def(0xC298, 'map_y', r => {
    let hl = sx(M[(r.ix + 1) & 0xFFFF]) & 0xFFFF;
    for (let n = M[0xB944]; n; n--) hl = (hl << 1) & 0xFFFF;
    hl = (hl - w(0xB947)) & 0xFFFF;
    setw(0xB75B, hl);
    return { hl, sf: !!(hl & 0x8000) };
  });
  def(0xC2C6, 'map_x', r => {
    let hl = sx(M[r.ix]) & 0xFFFF;
    for (let n = M[0xB944]; n; n--) hl = (hl << 1) & 0xFFFF;
    hl = (hl - w(0xB945)) & 0xFFFF;
    setw(0xB759, hl);
    return { hl, sf: !!(hl & 0x8000) };
  });
  // map_y_in ($C284), map_x_in ($C2B2): the same moved to the view's corner (+$30, +$60): sign
  // when off its top or left, carry when inside it.
  def(0xC284, 'map_y_in', r => {
    const hl = (P.map_y(r).hl + 0x30) & 0xFFFF;
    if (hl & 0x8000) return { hl, sf: true, cf: false };
    return { hl, sf: false, cf: hl < 0x60 };
  });
  def(0xC2B2, 'map_x_in', r => {
    const hl = (P.map_x(r).hl + 0x60) & 0xFFFF;
    if (hl & 0x8000) return { hl, sf: true, cf: false };
    return { hl, sf: false, cf: hl < 0xC0 };
  });
  // island_mark ($C0E6): an island drawn by the scale: a dot (scales 0 and 1), a square of four
  // (2), four squares (3), four groups of those (4), or from scale 5 a block of cells (island_cells)
  // in the island's colour. A dot colours its cell: the owner's colour in byte 2, bright unless 4.
  def(0xC0E6, 'island_mark', r => {
    const z = M[0xB944];
    if (z < 2) return P.island_dot({ ix: r.ix, hl: w(0xB759), de: w(0xB75B) });
    if (z < 4) return z === 2 ? P.island_square(r) : P.island_squares(r);
    if (z > 4) return P.island_cells(r);
    const x0 = w(0xB759), y0 = w(0xB75B);
    setw(0xB759, x0 + 2);
    setw(0xC1C5, y0);
    setw(0xB75B, y0 + 2);
    P.island_squares(r);
    setw(0xB75B, y0 + 2);
    setw(0xB759, x0 - 2);
    P.island_squares(r);
    setw(0xB759, x0 - 2);
    setw(0xB75B, w(0xC1C5) - 2);
    P.island_squares(r);
    setw(0xB75B, w(0xC1C5) - 2);
    setw(0xB759, x0 + 2);
    return P.island_squares(r);
  });
  // island_dot ($C0F5): a point at x = HL, y = DE from the centre, when inside the view, and its
  // cell coloured.
  def(0xC0F5, 'island_dot', r => {
    let x = (r.hl + 0x60) & 0xFFFF;
    if (x & 0x8000 || x >= 0xC0) return {};
    let y = (r.de + 0x30) & 0xFFFF;
    if (y & 0x8000 || y >= 0x60) return {};
    P.plot_flip({ hl: y << 8 | x });
    const hl = 0x6900 + (((0x60 - y) & 0xF8) * 3) + ((x >> 3) & 0x1F);
    let a = M[(r.ix + 2) & 0xFFFF] & 7;
    if (a !== 4) a |= 0x40;
    M[hl] = a;
    return {};
  });
  // island_square ($C14A): four points, the island's place and those right of it and below.
  def(0xC14A, 'island_square', r => {
    const x = w(0xB759), y = w(0xB75B);
    P.island_dot({ ix: r.ix, hl: x, de: y });
    P.island_dot({ ix: r.ix, hl: (x + 1) & 0xFFFF, de: y });
    P.island_dot({ ix: r.ix, hl: (x + 1) & 0xFFFF, de: (y - 1) & 0xFFFF });
    return P.island_dot({ ix: r.ix, hl: x, de: (y - 1) & 0xFFFF });
  });
  // island_squares ($C176): four squares, two apart; the z at $B75B left two on.
  def(0xC176, 'island_squares', r => {
    P.island_square(r);
    const x = w(0xB759);
    setw(0xB759, x - 2);
    P.island_square(r);
    setw(0xB75B, w(0xB75B) + 2);
    P.island_square(r);
    setw(0xB759, x);
    return P.island_square(r);
  });
  // island_cells ($C1DF): from scale 5, the island as a block of whole cells (the size at $B941,
  // its cell at $B909, x and y) in its colour (paper, from byte 2) and, under green, white ink; the
  // island's number kept at $B906 for its buildings and name.
  def(0xC1DF, 'island_cells', r => {
    M[0xB906] = M[0xB907];
    const cell = v => {
      let hl = (v + 0x800) & 0xFFFF, cf = 0;
      for (let n = 0; n < 3; n++) { cf = hl & 1; hl = ((hl & 0x8000) | (hl >> 1)) & 0xFFFF; }
      return cf ? (hl + 1) & 0xFFFF : hl;
    };
    const c0 = (cell(w(0xB759)) - 0xF4) & 255;
    const d0 = (0x0106 - cell(w(0xB75B))) & 255;
    setw(0xB909, d0 << 8 | c0);
    const l = (M[0xB941] >> 3) & 0x0F;
    const c = ((l >> 1) | (l << 7)) & 255;
    let d = (d0 - c) & 255, e0 = (c0 - c) & 255;
    let a = ((M[(r.ix + 2) & 0xFFFF] & 7) * 8) | 0x40;
    if (a < 0x60) a |= 7;
    for (let n = l; n; n = (n - 1) & 255) {
      for (let b = 0, e = e0; b < l; b++, e = (e + 1) & 255) P.map_cell({ d, e, a });
      d = (d + 1) & 255;
    }
    return {};
  });
  // map_cell ($C25A): the cell at column E, row D of the view (24 by 12) coloured A, when inside.
  def(0xC25A, 'map_cell', r => {
    if (r.e & 0x80 || r.e >= 0x18 || r.d & 0x80 || r.d >= 0x0C) return {};
    M[0x6900 + r.d * 24 + r.e] = r.a;
    return {};
  });
  // map_frame ($C2E0): the frame of what the carrier's radar covers: the corners at $C3C2 and
  // $C3C4 (x, z) clipped to the view ($C3CC left, $C3CE top, $C3D0 right, $C3D2 bottom, 0 or $FFFF
  // when off one side), its four sides drawn (frame_down, frame_across), and the dividing lines
  // at the x values $C3C6-$C3C9 and z values $C3CA-$C3CB inside it.
  def(0xC2E0, 'map_frame', () => {
    let q = P.map_x_in({ ix: 0xC3C2 });
    setw(0xC3CC, q.sf ? 0 : q.cf ? q.hl : 0xFFFF);
    q = P.map_y_in({ ix: 0xC3C2 });
    setw(0xC3CE, q.sf ? 0 : q.cf ? q.hl : 0xFFFF);
    q = P.map_x_in({ ix: 0xC3C4 });
    setw(0xC3D0, q.sf ? 0xFFFF : q.cf ? q.hl : 0x00BF);
    q = P.map_y_in({ ix: 0xC3C4 });
    setw(0xC3D2, q.sf ? 0xFFFF : q.cf ? q.hl : 0x005F);
    P.frame_down({ hl: w(0xC3CC) });
    P.frame_down({ hl: w(0xC3D0) });
    P.frame_across({ hl: w(0xC3CE) });
    P.frame_across({ hl: w(0xC3D2) });
    for (let k = 0; k < 4; k++) {
      q = P.map_x_in({ ix: 0xC3C6 + k });
      if (q.cf) P.frame_down({ hl: q.hl });
    }
    for (let k = 0; k < 2; k++) {
      q = P.map_y_in({ ix: 0xC3C9 + k });
      if (q.cf) P.frame_across({ hl: q.hl });
    }
    return {};
  });
  // frame_down ($C383): a line down the frame at x = L, between its top and bottom, unless off
  // the view or at its edge.
  def(0xC383, 'frame_down', r => {
    const hl = r.hl;
    if (hl & 0x8000 || !hl || (hl & 255) === 0xBF) return {};
    const e = hl & 255;
    let t = w(0xC3CE);
    if (t & 0x8000) return {};
    const d = (0x5F - t) & 255;
    t = w(0xC3D2);
    if (t & 0x8000) return {};
    return P.line_swapped({ h: (0x5F - t) & 255, l: e, d, e });
  });
  // frame_across ($C3A6): a line across at y = L, between the frame's left and right.
  def(0xC3A6, 'frame_across', r => {
    const hl = r.hl;
    if (hl & 0x8000 || !hl) return {};
    const d = (0x5F - hl) & 255;
    if (!d) return {};
    let t = w(0xC3CC);
    if (t & 0x8000) return {};
    const e = t & 255;
    t = w(0xC3D0);
    if (t & 0x8000) return {};
    return P.line_swapped({ h: d, l: t & 255, d, e });
  });
  // island_detail ($C3D4): the buildings on the island at the centre ($B906), each a shape from
  // the scale's list drawn at its cell ($B909): a factory (byte 2 bit 3, $C49F), a defence
  // (byte 3 bit 5 with byte 5 bit 7, $C4F9), a stock (byte 3 bit 7, $C529) and a supply (byte 4
  // bit 7, $C54B); on the carrier's map while $BB5D is set, the island's kind instead ($C579).
  def(0xC3D4, 'island_detail', () => {
    const k = M[0xB906];
    if (k === 0xFF) return {};
    const iy = 0xBC00 | ((k * 8) & 255);
    const z = (M[0xB944] - 5) & 255;
    const at = () => { const de = w(0xB909); return P.scale8({ d: de >> 8, e: de & 255 }); };
    const draw = table => { const s = at(); return P.shape_from({ iy: P.table_get({ hl: table, a: z }).hl, bc: s.bc, bc_: s.bc_ }); };
    if (M[0xBB5D] && M[0xB753] === 1) {
      const v = M[iy + 2];
      if (!(v & 0x80)) return {};
      const c = (v >> 5) & 3;
      const t = P.table_get({ hl: 0xC579, a: ((z * 4) + c) & 255 }).hl;
      const s = at();
      return P.shape_from({ iy: t, bc: s.bc, bc_: s.bc_ });
    }
    if (M[iy + 2] & 8) draw(0xC49F);
    if ((M[iy + 3] & 0x20) && (M[iy + 5] & 0x80)) draw(0xC4F9);
    if (M[iy + 3] & 0x80) draw(0xC529);
    if (!(M[iy + 4] & 0x80)) return {};
    return draw(0xC54B);
  });
  // island_name ($C704): the name of the island at the centre, from the list the table at $7A00
  // points to (its last letter with bit 7 set), copied to $8709 with its length at $C79B, and
  // drawn above it in the font for the scale: the 4-pixel one (5), the 8-pixel (6) or the big one
  // (7), centred.
  def(0xC704, 'island_name', () => {
    const k = M[0xB906];
    if (k === 0xFF) return {};
    let hl = 0x7A00 | M[0x7A00 | k], de = 0x8709, c = 0, v;
    do { v = M[hl]; c++; M[de] = v & 0x7F; hl = (hl + 1) & 0xFFFF; de++; } while (!(v & 0x80));
    M[de] = 0;
    M[0xC79B] = c;
    return P.dispatch({ hl: 0xC72E, a: (M[0xB944] - 5) & 255 });
  });
  def(0xC734, 'name_small', () => {
    const hl = w(0xB909), a = ((hl >> 8) - 2) & 255;
    if (a & 0x80 || a >= 0x0C) return {};
    const n = M[0xC79B] >> 1, h = n + 1, half = h >> 1, odd = h & 1;
    const e = ((hl & 255) - half) & 255;
    return P.far(4, 0xD559, { a: odd ? 0xFF : 0, de: a << 8 | e, hl: 0x8709 });
  });
  def(0xC758, 'name_medium', () => {
    const hl = w(0xB909), a = ((hl >> 8) - 3) & 255;
    if (a & 0x80 || a >= 0x0C) return {};
    const e = ((hl & 255) - (M[0xC79B] >> 1)) & 255;
    return P.far(4, 0xD634, { a: e, de: a << 8 | e, hl: 0x8709 });
  });
  def(0xC776, 'name_big', () => {
    const hl = w(0xB909);
    let a = ((hl >> 8) - 5) & 255;
    if (a & 0x80) return {};
    a = (a - 1) & 255;
    if (!(a & 0x80) && a >= 0x0C) return {};
    let n = M[0xC79B];
    if (n & 1) n--;
    const e = ((hl & 255) - n) & 255;
    return P.far(4, 0xD673, { a: e, de: a << 8 | e, hl: 0x8709 });
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
