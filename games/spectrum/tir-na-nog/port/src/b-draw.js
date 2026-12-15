// Drawing the view (the group whose jump table is at $6CFC): the creature lists, the play buffer's
// columns of scenery, objects, paths, buildings and creatures, the shapes and the controls.
(function (root) {
'use strict';
const G = root.TNGroups = root.TNGroups || {};

G.draw = P => {
  const M = P.M;
  const V = root.TNV;
  const s16 = v => (v & 0x8000) ? v - 0x10000 : v;
  // RLA three times on a after AND $7F (the carry clear): a byte count x 8, as the Z80 rotates it
  const rla3 = a => {
    let c = 0;
    for (let i = 0; i < 3; i++) { const n = ((a << 1) | c) & 255; c = a >> 7; a = n; }
    return a;
  };
  P.rla3 = rla3;

  // abs_diff ($6D30): |HL - DE|, the difference taken as a signed number
  const absDiff = (hl, de) => { const d = (hl - de) & 0xFFFF; return (d & 0x8000) ? (-d) & 0xFFFF : d; };
  P.absDiff = absDiff;
  P.def(0x6D30, 'abs_diff', r => ({ hl: absDiff(r.hl, r.de) }));
  // print_inline ($6D3C) is P.printInline (core.js): the port has no return address to read.

  // cell_address ($6D49)
  P.def(0x6D49, 'cell_address', r => {
    const y = M[r.ix], x = M[r.ix + 1];
    const l = ((y << 2) & 0xE0) | ((x >> 3) & 0x1F);
    const d = ((y >> 6) << 3) | (y & 7);
    return { hl: 0x4000 + (d << 8) + l, de: 0x5800 + ((y >> 6) << 8) + l, a: d };
  });

  // new_creature ($6D76)
  P.def(0x6D76, 'new_creature', () => {
    const hi = M[0xDFBC];
    if (!hi) return { a: 0, zf: true };
    const ix = P.w(0xDFBB);
    P.setw(0xDFBB, P.w(ix));
    for (let i = 0; i < 20; i++) P.wr(ix + i, M[V.ZEROS + i]);
    P.setw(ix, P.w(0xDFC1));
    P.setw(0xDFC1, ix);
    return { ix, a: hi | 0xDF, zf: false, de: (ix + 20) & 0xFFFF, hl: V.ZEROS + 20, bc: 0 };
  });
  // free_creature ($6DA3): r.prev, the record before it in the list (on the game's stack)
  P.def(0x6DA3, 'free_creature', r => {
    const ix = r.ix, next = P.w(ix);
    P.setw(ix, P.w(0xDFBB));
    P.setw(0xDFBB, ix);
    P.setw(r.prev, next);
    return { ix: r.prev, de: next };
  });

  // swap_shape ($6DC0)
  P.def(0x6DC0, 'swap_shape', r => {
    const a = r.a;
    if (M[0x6F1B]) return { a };
    const t = P.w(0xDFF5);
    if (!t) return { a };
    for (let i = 0; i < 12; i++) if (M[(t + i) & 0xFFFF] === a) return { a: M[(P.w(0xDFF7) + i) & 0xFFFF] };
    return { a };
  });

  // One byte-wide column of a shape XORed into the play buffer: from the shape's bitmap (the
  // word at $9034 + 4 x shape, from $9436), column col of it, its rows (the shape's height in
  // cells, x 8) one under the other from the buffer address in $6F16; the bitmap's rows are the
  // shape's width in bytes apart. $6E8C, inside draw_object_col.
  function shapeColumn(shape, col) {
    const e = (0x9034 + 4 * shape) & 0xFFFF;
    let src = (col + P.w(e) + 0x9436) & 0xFFFF;
    let dst = P.w(0x6F16);
    let rows = rla3(M[e + 2] & 0x7F);
    const stride = M[e + 3] & 0x7F;
    P.count('rows', rows || 256);
    do {
      P.wr(dst, M[src] ^ M[dst]);
      dst = (dst + 0x22) & 0xFFFF;
      src = (src + stride) & 0xFFFF;
      rows = (rows - 1) & 255;
    } while (rows);
  }
  P.shapeColumn = shapeColumn;

  // draw_object_col ($6DE8): the column of the object at IX that falls in the buffer column being
  // drawn ($6F14), placed by its distance from the hero in depth (nearer, lower down); hl is the
  // distance used for a thing closer than its own depth plus six.
  P.def(0x6DE8, 'draw_object_col', r => {
    const ix = r.ix;
    P.setw(0x6DE6, r.hl);
    const shape = M[ix + 2];
    const fl = (0x9037 + 4 * shape) & 0xFFFF;
    const half = M[fl] & 1;
    // the object's place, in units: twice its record's, and a half unit for a shape so marked
    const ox = (2 * M[ix] + half) & 0xFFFF, oy = (2 * M[ix + 1] + half) & 0xFFFF;
    const odd = M[V.CAMERA] & 1;
    const depth = odd ? absDiff(P.w(V.Y), oy) : absDiff(P.w(V.X), ox);
    const h = M[fl] & 0x7F;
    let hl = (depth - h) & 0xFFFF;
    if (depth < h || (hl & 255) < 6) hl = P.w(0x6DE6);
    else hl = ((hl - 2) * 4) & 0xFFFF;
    hl = (hl + rla3(M[fl - 1] & 0x7F)) & 0xFFFF;
    if (hl > 0x40) return {};
    const v = (0x40 - hl) & 0xFFFF;
    P.setw(0x6F16, (v * 34 + P.w(0x6F14)) & 0xFFFF);
    const across = odd ? absDiff(P.w(V.X), ox) : absDiff(P.w(V.Y), oy);
    hl = columnIn(across, h);
    shapeColumn(shape, hl);
    return {};
  });
  // which byte-column of a thing h bytes wide falls in the buffer column being drawn, from its
  // distance across: (h + across - 34) / 2 walking left, (32 - (across - h)) / 2 walking right
  function columnIn(across, h) {
    let hl;
    if (M[V.FACING] === 2) hl = (h + across - 0x22) & 0xFFFF;
    else {
      const t = (across - h) & 0xFFFF, c = across < h ? 1 : 0;
      hl = (0x20 - t - c) & 0xFFFF;
    }
    return hl >> 1;
  }
  P.columnIn = columnIn;

  // in_view ($6EC5): carry clear when a thing of size a at the place in IX lies inside the window
  // of the column being drawn ($6F0C-$6F12)
  P.def(0x6EC5, 'in_view', r => {
    const ix = r.ix, a = r.a, half = a & 1;
    for (const [k, lo0, hi0] of [[0, 0x6F0C, 0x6F10], [1, 0x6F0E, 0x6F12]]) {
      const lo = (2 * M[ix + k] + half - a) & 0xFFFF;
      // the far edge, lo + a + a, and the carry of the second addition, which the game's
      // SBC takes in with it
      const m = (lo + a) & 0xFFFF, hi = (m + a) & 0xFFFF, c2 = m + a > 0xFFFF ? 1 : 0;
      if (P.w(lo0) >= hi + c2) return { cf: true };
      if (P.w(hi0) <= lo) return { cf: true };
    }
    return { cf: false };
  });

  // flip_shape ($751F): shape hl's bitmap mirrored in place, every row's bytes in reverse order
  // and each byte's bits reversed, and the mirrored mark (bit 7 of its width) turned over
  const REV = new Uint8Array(256);
  for (let i = 0; i < 256; i++) { let r = 0; for (let b = 0; b < 8; b++) if (i & (1 << b)) r |= 0x80 >> b; REV[i] = r; }
  P.def(0x751F, 'flip_shape', r => {
    const e = (0x9034 + 4 * (r.hl & 0x3FFF)) & 0xFFFF;
    const cells = M[e + 2] & 0x7F;
    P.wr(e + 3, M[e + 3] ^ 0x80);
    const w = M[e + 3] & 0x7F;
    if (!w || !cells) throw new Error('flip_shape: a shape of width or height 0');
    let row = (P.w(e) + 0x9436) & 0xFFFF;
    P.wr(0x751C, w); P.wr(0x751D, 0); P.wr(0x751E, (w >> 1) + (w & 1));
    for (let n = 0; n < cells * 8; n++, row = (row + w) & 0xFFFF) {
      const bytes = [];
      for (let i = 0; i < w; i++) bytes.push(M[(row + i) & 0xFFFF]);
      for (let i = 0; i < w; i++) P.wr(row + i, REV[bytes[w - 1 - i]]);
      P.count('flip');
    }
    return {};
  });

  // The rest of draw_column, from $6F32: the window of places this column of the buffer shows,
  // then everything in it drawn from the farthest kind to the nearest: scenery, the paths that
  // cross the hero's, the ends of the hero's own path, buildings, and the loose objects.
  // Returns A as the game leaves it.
  function columnRest(ix0) {
    const cam = M[V.CAMERA];
    const ix = (ix0 + cam * 8) & 0xFFFF;
    let t = (P.w(V.X) + P.w(ix)) & 0xFFFF;
    P.setw(0x6F0C, (t & 0x8000) ? 0 : t);
    t = (P.w(V.X) + P.w(ix + 4)) & 0xFFFF;
    if ((t & 0x8000) || !t) return cam * 8;
    P.setw(0x6F10, t);
    t = (P.w(V.Y) + P.w(ix + 2)) & 0xFFFF;
    P.setw(0x6F0E, (t & 0x8000) ? 0 : t);
    t = (P.w(V.Y) + P.w(ix + 6)) & 0xFFFF;
    if ((t & 0x8000) || !t) return cam * 8;
    P.setw(0x6F12, t);
    columnScenery();
    columnPaths();
    columnHeroPath();
    columnBuildings();
    columnLoose();
    return 0;
  }
  const flags3 = s => M[(0x9037 + 4 * s) & 0xFFFF];
  // tagged to an area: drawn only there (bits 0-5 of the flags; 0 means every area it is listed in)
  const here = tag => !tag || tag === M[V.AREA];

  function columnScenery() {
    for (let ix = P.w(V.AREA_REC); M[ix] | M[ix + 1]; ix = (ix + 4) & 0xFFFF) {
      const tag = M[ix + 3] & 0x3F;
      if (!here(tag)) continue;
      P.wr(0x6F1B, tag);
      if (P.in_view({ ix, a: flags3(M[ix + 2]) & 0x7F }).cf) continue;
      const s = M[ix + 2];
      P.wr(ix + 2, P.swap_shape({ a: s }).a);
      // mirrored as its flags say (bit 5): the shape turned over when it is the other way round
      if (!((((M[ix + 3] & 0x20) - 1) ^ flags3(M[ix + 2])) & 0x80)) P.flip_shape({ hl: M[ix + 2] });
      if (M[ix + 3] & 0x40) P.special_object({ ix });
      else P.draw_object_col({ ix, hl: 5 });
      P.wr(ix + 2, s);
      P.count('object');
    }
  }

  // The paths that cross the hero's, in two passes: the edge nearer the hero (shape $CA) and the
  // far edge (shape $CC). A pass draws at most one, the first in the list that crosses the line
  // four units ahead of (or behind) the hero and lies across this column.
  function columnPaths() {
    P.wr(0x6F1A, 0);
    P.wr(0x6F1E, 0xCA);
    for (const [off, tol, dist] of [[4, 2, 0x10], [0xFFFC, 4, 0]]) {
      P.setw(0x6FFB, off); P.setw(0x6FFD, tol); P.setw(0x6FFF, dist);
      P.wr(0x6F19, M[0x6F1A]);
      P.wr(0x6F1A, 0);
      const cam = M[V.CAMERA];
      let ix, bc, de;
      if (cam & 1) { ix = P.w(V.PATHS_EVEN); bc = P.w(0x6F0C); de = P.w(V.Y); }
      else { ix = P.w(V.PATHS_ODD); bc = P.w(0x6F0E); de = P.w(V.X); }
      bc = (bc + 2) & 0xFFFF;
      const target = (cam === 1 || cam === 2) ? (off + de) & 0xFFFF : (de - off) & 0xFFFF;
      for (let n = 0; ; ix = (ix + 4) & 0xFFFF, n++) {
        if (n > 0x4000) throw new Error('columnPaths: no end to the list');
        const a0 = M[ix];
        if (a0 && a0 !== M[V.AREA]) continue;
        const at = 2 * M[ix + 1];
        if (at < bc) { if (((at - bc + tol) & 0xFFFF) & 0x8000) continue; }
        else if (at - bc >= tol) break;
        if (!(2 * M[ix + 2] < target && 2 * M[ix + 3] > target)) continue;
        let h = at, d = target;
        if (!(cam & 1)) { h = target; d = at; }
        P.wr(0x6F1C, (h >> 1) & 255); P.wr(0x6F1D, (d >> 1) & 255);
        P.wr(0x6F1A, 1);
        P.draw_object_col({ ix: 0x6F1C, hl: dist });
        break;
      }
      P.wr(0x6F1E, 0xCC);
    }
  }

  // XOR of 8 rows of one byte-column of a shape's bitmap (every second byte: the shapes are two
  // bytes wide) into the column being drawn, from line `line` of the buffer down
  function pathMark(entry, c, line) {
    let src = (P.w(entry) + 0x9436 + c) & 0xFFFF, dst = (P.w(0x6F14) + line) & 0xFFFF;
    for (let i = 0; i < 8; i++, dst = (dst + 0x22) & 0xFFFF, src = (src + 2) & 0xFFFF) P.wr(dst, M[src] ^ M[dst]);
  }

  // The hero's own path where this column shows it: the path under the hero's feet (shape $CE)
  // unless a crossing path was drawn, its far edge (shape $CD), and the marker at its end ($CB).
  function columnHeroPath() {
    const cam = M[V.CAMERA];
    let de, ix;
    if (cam & 1) { de = P.w(V.Y); ix = P.w(V.PATHS_ODD); } else { de = P.w(V.X); ix = P.w(V.PATHS_EVEN); }
    let found = false;
    for (let n = 0; ; ix = (ix + 4) & 0xFFFF, n++) {
      if (n > 0x4000) throw new Error('columnHeroPath: no end to the list');
      const a0 = M[ix];
      if (a0 && a0 !== M[V.AREA]) continue;
      const at = 2 * M[ix + 1];
      if (at > de) break;
      if (at < de) continue;
      const bc = (((cam & 1) ? P.w(0x6F0C) : P.w(0x6F0E)) + 1) & 0xFFFF;
      const lo = 2 * M[ix + 2], hi = 2 * M[ix + 3];
      if (lo >= bc) continue;
      P.setw(0x9030, bc - lo);
      if (hi < bc) continue;
      P.setw(0x9032, hi - bc);
      found = true;
      const c = (bc >> 1) & 1;
      if (!M[0x6F1A]) pathMark(0x936C, c, 0x770);
      if (!M[0x6F19] && P.w(0x9032) >= 2 && P.w(0x9030) >= 2) pathMark(0x9368, c, 0x550);
      break;
    }
    if (!found) {
      if (M[0x6F1A] || M[0x6F19]) endMarker();
      return;
    }
    let hl;
    const w32 = P.w(0x9032), w30 = P.w(0x9030);
    if (w32 < 4) hl = (w32 - 4) & 0xFFFF;
    else if (w30 > 4) return;
    else hl = (4 - w30) & 0xFFFF;
    let de2, bc2;
    if (cam & 1) { de2 = P.w(0x6F0C); bc2 = P.w(V.Y); } else { de2 = P.w(0x6F0E); bc2 = P.w(V.X); }
    hl = (hl + de2 + 1) & 0xFFFF;
    const across = (hl >> 1) & 255, depth = (bc2 >> 1) & 255;
    if (cam & 1) { P.wr(0x6F1C, across); P.wr(0x6F1D, depth); }
    else { P.wr(0x6F1C, depth); P.wr(0x6F1D, across); }
    endMarker();
  }
  function endMarker() {
    P.wr(0x6F1E, 0xCB);
    P.draw_object_col({ ix: 0x6F1C, hl: 8 });
  }

  function columnBuildings() {
    for (let ix = P.w(V.AREA_REC + 2); M[ix] | M[ix + 1]; ) {
      const tag = M[ix + 3] & 0x3F;
      if (here(tag)) {
        P.wr(0x6F1B, tag);
        if (!P.in_view({ ix, a: M[ix + 2] }).cf) building(ix);
      }
      const p = (ix + M[ix + 4]) & 0xFFFF;
      ix = (p + 12 * M[p + 5] + 6) & 0xFFFF;
    }
  }

  // One building's piece in this column: the building is a row of shapes (its pieces, from +5) with
  // door records after them; a door the hero stands by shows its open shape, a door with a sign
  // has the sign's letter printed on it first.
  function building(ix) {
    const cam = M[V.CAMERA];
    const sz = M[ix + 2], half = sz & 1;
    const ypos = (2 * M[ix + 1] + half) & 0xFFFF, xpos = (2 * M[ix] + half) & 0xFFFF;
    let depth, hero, at;
    if (cam & 1) { depth = absDiff(P.w(V.Y), ypos); hero = P.w(V.X); at = xpos; }
    else { depth = absDiff(P.w(V.X), xpos); hero = P.w(V.Y); at = ypos; }
    let hl;
    if (depth < sz) hl = 5;
    else {
      const d = (depth - sz) & 0xFFFF, l = d & 255;
      if (l >= 8) return;
      hl = l >= 6 ? (((d - 2) & 0xFFFF) * 4) & 0xFFFF : 5;
    }
    P.setw(0x6F16, (((0x40 - hl) & 0xFFFF) * 34 + P.w(0x6F14)) & 0xFFFF);
    const swap = ((cam & 2) ? 1 : 0) ^ (M[V.FACING] === 1 ? 1 : 0);
    let h = swap ? (at - hero) & 0xFFFF : (hero - at) & 0xFFFF;
    if (M[V.FACING] === 2) h = (h + sz - 0x22) & 0xFFFF;
    else h = (0x20 - ((h - sz) & 0xFFFF)) & 0xFFFF;
    // which piece the column falls in, and which byte-column of it
    let col = h >> 1, k = 0, p = ix;
    for (let n = 0; ; n++) {
      if (n > 0x11000) throw new Error('building: no piece for the column');
      const w = flags3(M[(p + 5) & 0xFFFF] & 0x7F) & 0x7F;
      if (col < w) break;
      col = (col - w) & 0xFFFF; p = (p + 1) & 0xFFFF; k = (k + 1) & 255;
    }
    P.wr(0x9030, M[(p + 5) & 0xFFFF]);
    const cnt = M[ix + 4];
    let d = (ix + cnt + 6) & 0xFFFF;
    const doors = M[(d - 1) & 0xFFFF];
    let plain = true;
    if (doors) {
      if (k === 0 || k === ((cnt - 1) & 255)) plain = !endDoor(d, doors, k === 0 ? cam + 1 : cam - 1);
      else plain = !middleDoor(d, doors, ((cam << 4) | k) & 255);
    }
    if (plain) P.wr(0x9030, (M[0x9030] & 0x80) | P.swap_shape({ a: M[0x9030] & 0x7F }).a);
    const sh = M[0x9030] & 0x7F;
    const e = (0x9037 + 4 * sh) & 0xFFFF;
    if ((M[0x9030] ^ M[e]) & 0x80) P.flip_shape({ hl: sh });
    // the piece stands on the ground: its top that many cells up
    let a = M[e - 1] & 0x7F, top = P.w(0x6F16);
    do { top = (top - 0x110) & 0xFFFF; a = (a - 1) & 255; } while (a);
    P.setw(0x6F16, top);
    shapeColumn(sh, col);
  }
  // A door in a building's first or last piece: one facing dir that the hero stands within four
  // units of. It goes on the list of the two doors last stood by ($DFF9, $DFFB), and shows its
  // open shape (the next one) unless it is locked (bit 7 of +4) and $DFCE bit 7 is clear.
  function endDoor(d, doors, dir) {
    const c = (dir & 3) << 4;
    for (let b = doors; b; b--, d = (d + 12) & 0xFFFF) {
      const a6 = M[d + 6];
      if (a6 && M[V.AREA] !== a6) continue;
      if ((M[d + 3] & 0xF0) !== c) continue;
      const dd = (c & 0x10) ? absDiff(2 * M[d], P.w(V.X)) : absDiff(2 * M[d + 1], P.w(V.Y));
      if (dd >= 4) continue;
      if (P.w(0xDFF9) !== d && P.w(0xDFFB) !== d) {
        P.setw(0xDFFB, P.w(0xDFF9));
        P.setw(0xDFF9, d);
      }
      if ((M[d + 4] & 0x80) && !(M[0xDFCE] & 0x80)) return false;
      P.wr(0x9030, (M[0x9030] & 0x80) | (((M[d + 2] & 0x7F) + 1) & 255));
      return true;
    }
    return false;
  }
  // A door in a middle piece (key: camera x 16 + the piece's number), here or in every area: its
  // shape in place of the piece's; shapes $40 and $38 are doors with a sign over them, and the
  // sign's letter (+5, from $8C on) is printed on the shape's bitmap first.
  function middleDoor(d, doors, key) {
    for (let b = doors; b; b--, d = (d + 12) & 0xFFFF) {
      if (key !== M[d + 3]) continue;
      if (M[V.AREA] !== M[d + 6] && M[d + 6]) continue;
      if ((M[d + 4] & 0x80) && !(M[0xDFCE] & 0x80)) return false;
      const s = M[d + 2];
      P.wr(0x9030, s);
      let r = null;
      if (s === 0x40) r = { hl: P.w(0x9134), de: 0x9477, bc: 4 };
      else if (s === 0x38) r = { hl: P.w(0x9114), de: 0x9456, bc: 2 };
      if (r) {
        const l = M[d + 5];
        r.a = (l < 0x8C || l - 0x8C >= 0x1F) ? 0x20 : l - 0x8C + 0x60;
        P.letter_on_shape(r);
      }
      return true;
    }
    return false;
  }

  // the area's loose objects (the list from the cell at $DFE7, linked through +4): drawn when
  // within four units in depth, turned to face the way the camera's direction says
  function columnLoose() {
    const cam = M[V.CAMERA];
    let p = (P.w(V.AREA_REC + 8) - 4) & 0xFFFF;
    for (let n = 0; ; n++) {
      if (n > 0x4000) throw new Error('columnLoose: no end to the list');
      const nx = P.w(p + 4);
      if (!nx) return;
      p = nx;
      const f = flags3(M[p + 2]);
      P.wr(0x6F18, f);
      if (P.in_view({ ix: p, a: f & 0x7F }).cf) continue;
      const half = f & 1;
      const dd = (cam & 1) ? absDiff((2 * M[p + 1] + half) & 0xFFFF, P.w(V.Y))
        : absDiff((2 * M[p] + half) & 0xFFFF, P.w(V.X));
      if (dd >= 4) continue;
      if (((cam << 6) ^ f) & 0x80) P.flip_shape({ hl: M[p + 2] });
      P.draw_object_col({ ix: p, hl: 5 });
    }
  }

  // draw_column ($6F22): the column of the play buffer at hl cleared and drawn, ix the table of
  // the window's edges for each camera direction. Returns A as the game leaves it (scroll_step
  // shifts it into the buffer).
  P.def(0x6F22, 'draw_column', r => {
    P.setw(0x6F14, r.hl);
    for (let i = 0, a = r.hl; i < 64; i++, a = (a + 0x22) & 0xFFFF) P.wr(a, 0);
    P.count('column');
    return { a: edgeNeighbour(() => columnRest(r.ix)) };
  });

  // edge_neighbour ($7582): near either end of an area the column shows the neighbouring area,
  // so the hero is put for a moment at the matching place in it, the column drawn (rest), and the
  // hero's place and area put back. With no neighbour that way the column stays empty.
  function edgeNeighbour(rest) {
    let along = P.w(V.X), depth = P.w(V.Y);
    const cam = M[V.CAMERA];
    if (!(cam & 1)) { along = P.w(V.Y); depth = P.w(V.X); }
    const lowEnd = c => (c & 2) ? M[V.FACING] !== 2 : M[V.FACING] === 2;
    let over;
    if (lowEnd(cam)) {
      const t = (along - 0x27) & 0xFFFF;
      if (!(t & 0x8000)) return rest();
      over = (along - 6) & 0xFFFF;
    } else {
      const t = (along - 0x1DA) & 0xFFFF;
      if (t & 0x8000) return rest();
      over = (0x1FA - along) & 0xFFFF;
    }
    for (let i = 0; i < 4; i++) P.wr(0x757C + i, M[V.X + i]);
    P.wr(0x7581, M[V.AREA]);
    const dir = ((M[V.FACING] | 1) + cam) & 3;
    P.wr(0x7580, dir);
    const n = M[V.NEIGHBOURS + dir];
    if (!n) return 0;
    P.select_area({ a: n });
    const cam2 = M[V.CAMERA];
    const along2 = lowEnd(cam2) ? (0x1FA + over) & 0xFFFF : (6 - over) & 0xFFFF;
    const k = ((((M[V.FACING] | 1) + cam2) & 3) ^ 2) ^ M[0x7580];
    const depth2 = (k === 2 || k === 3) ? depth : (0x1FC - depth) & 0xFFFF;
    if (cam2 & 1) { P.setw(V.X, along2); P.setw(V.Y, depth2); }
    else { P.setw(V.X, depth2); P.setw(V.Y, along2); }
    rest();
    for (let i = 0; i < 4; i++) P.wr(V.X + i, M[0x757C + i]);
    return P.select_area({ a: M[0x7581] }).a;
  }

  // special_object ($768A): an object drawn by a creature of its own (flags bit 6), made when it
  // first comes into view: unless a creature with its shape is about already, a new one at its
  // place, with the handler the table at $7663 gives its shape. With no record free, new_creature
  // leaves IX as it was, and the fields are written over the object list itself.
  P.def(0x768A, 'special_object', r => {
    const ix = r.ix, s = M[ix + 2];
    for (let hl = P.w(0xDFC1), n = 0; hl; hl = P.w(hl), n++) {
      if (n > 0x4000) throw new Error('special_object: no end to the list');
      if (M[(hl + 2) & 0xFFFF] === s) return {};
    }
    const half = flags3(s) & 1;
    const y = (2 * M[ix + 1] + half) & 0xFFFF, x = (2 * M[ix] + half) & 0xFFFF;
    const nc = P.new_creature({});
    const c = nc.zf ? ix : nc.ix;
    P.setw(c + 5, x); P.setw(c + 7, y);
    P.wr(c + 2, s); P.wr(c + 0x0B, s);
    let t = 0x7663;
    for (let n = 0; ; n++) {
      if (n > 0x6000) throw new Error('special_object: shape not in the handler table');
      const k = M[t]; t = (t + 1) & 0xFFFF;
      if (k === M[c + 2]) break;
      t = (t + 2) & 0xFFFF;
    }
    P.wr(c + 3, M[t]); P.wr(c + 4, M[(t + 1) & 0xFFFF]);
    return {};
  });

  // letter_on_shape ($7A35): a character of the font (the ROM's below 'Q', the game's from 'Q')
  // printed half a byte in from hl + de, eight rows bc bytes apart: a door's sign
  P.def(0x7A35, 'letter_on_shape', r => {
    let hl = (r.hl + r.de) & 0xFFFF;
    let de = ((r.a < 0x51 ? 0x3C00 : 0xFC00) + r.a * 8) & 0xFFFF;
    const step = r.bc & 0xFFFF;
    for (let i = 0; i < 8; i++, de = (de + 1) & 0xFFFF, hl = (hl + step) & 0xFFFF) {
      const g = M[de];
      P.wr(hl, (M[hl] & 0xF0) | (g >> 4));
      P.wr(hl + 1, ((g & 15) << 4) | (M[(hl + 1) & 0xFFFF] & 15));
    }
    return {};
  });

  // read_rows ($76F8): the eight half-rows of the keyboard, $7FFE first, into $DFB9 down to $DFB2
  P.def(0x76F8, 'read_rows', () => {
    for (let i = 0; i < 8; i++) P.wr(V.ROWS + 7 - i, P.inp(((0xFF7F >> i) << 8 | 0xFE) & 0xFFFF));
    return {};
  });
  // read_controls ($770D): the keys made into the control byte $DFBA (bit 0 walk right, 1 walk
  // left, 2 and 3 turn, 4 thrust, 5 take, 6 drop, 7 choose); while the walk-on switch ($DFB1) is on,
  // the switch's value instead
  P.def(0x770D, 'read_controls', () => {
    let b = M[V.AUTO];
    if (!b) {
      P.read_rows({});
      const R = i => M[V.ROWS + i];
      const any = (x, y, all) => ((x | y) ^ all) & 255;
      b = 0;
      if (any(R(1) & 0x15, R(6) & 0x0A, 0x1F)) b |= 4;
      if (any(R(1) & 0x0A, R(6) & 0x15, 0x1F)) b |= 8;
      if (any(R(0) & 0x0A, R(7) & 0x14, 0x1E)) b |= 2;
      if (any(R(0) & 0x14, R(7) & 0x0A, 0x1E)) b |= 1;
      if (any(R(2) & 0x0A, R(5) & 0x15, 0x1F)) b |= 0x40;
      if (any(R(2) & 0x15, R(5) & 0x0A, 0x1F)) b |= 0x20;
      if ((R(3) ^ R(4)) & 0x1E) b |= 0x80;
      if (!(R(0) & R(7) & R(3) & R(4) & 1)) b |= 0x10;
    }
    P.wr(V.CTRL, b);
    return { a: b };
  });

  // draw_shape_at ($77AC): shape a XORed into the play buffer at line b, pixel column c (to the
  // half byte: bit 2 of c shifts it four pixels right)
  P.def(0x77AC, 'draw_shape_at', r => {
    const e = (0x9034 + 4 * r.a) & 0xFFFF;
    const w = M[e + 3] & 0x7F;
    const rows = (M[e + 2] << 3) & 0xF8;
    P.wr(0x9033, w); P.wr(0x9032, rows);
    let src = (P.w(e) + 0x9436) & 0xFFFF;
    P.setw(0x9030, src);
    let dst = (r.b * 34 + (r.c >> 3) + 0xF609) & 0xFFFF;
    const half = r.c & 4;
    let n = rows;
    do {
      let low = 0;
      for (let i = 0; i < (w || 256); i++, src = (src + 1) & 0xFFFF) {
        const s = M[src], d = (dst + i) & 0xFFFF;
        if (half) { P.wr(d, M[d] ^ ((low << 4) | (s >> 4))); low = s & 15; }
        else P.wr(d, M[d] ^ s);
      }
      if (half) { const d = (dst + (w || 256)) & 0xFFFF; P.wr(d, M[d] ^ ((low << 4) & 0xF0)); }
      dst = (dst + 0x22) & 0xFFFF;
      n = (n - 1) & 255;
    } while (n);
    return {};
  });

  // serpent ($7834): the creature (shape $19) that wakes when the hero comes within $21 units in
  // depth, calls "nathair!" and puts out its head and two coils, then blinks
  P.def(0x7834, 'serpent', r => {
    const ix = r.ix;
    let go = true;
    if (!M[ix + 0x0D]) {
      P.wr(ix + 0x0B, 0x1E);
      go = false;
      if (absDiff(P.w(V.Y), P.w(ix + 7)) < 0x21 && ((M[0xDFCE] & 8) || M[0xDFCB] !== 0x6E)) {
        P.wr(0x7833, 1);
        P.wr(ix + 0x0D, 1);
        P.message({ text: 0x786E });
        const at = P.w(ix + 7);
        let cur = ix;
        const make = (handler, y, frame) => {
          const n = P.new_creature({});
          if (!n.zf) cur = n.ix;
          P.setw(cur + 3, handler);
          P.setw(cur + 7, y);
          P.wr(cur + 0x0A, 1);
          P.wr(cur + 0x0B, frame);
        };
        make(0x792F, at, 0x1C);
        make(0x798F, (at - 3) & 0xFFFF, 0xBF);
        make(0x798F, (at + 3) & 0xFFFF, 0xBF);
        blinkShut(ix);
      }
    } else {
      P.wr(ix + 0x0A, M[ix + 0x0A] - 1);
      if (!M[ix + 0x0A]) {
        if (M[ix + 0x0B] === 0x1E) blinkShut(ix);
        else { P.wr(ix + 0x0B, M[ix + 0x0B] + 1); P.wr(ix + 0x0A, 2); }
      }
    }
    return nearSerpent(ix, 0x27, 8, () => {
      P.wr(ix + 0x0B, 0); P.wr(0x7833, 0);
    });
  });
  function blinkShut(ix) { P.wr(ix + 0x0B, M[ix + 0x0B] - 1); P.wr(ix + 0x0A, 0x30); }
  // within range units in depth and seen from the side (camera 2): drawn at height h;
  // farther: away() (the serpent sleeps again); exactly range: nothing
  function nearSerpent(ix, range, h, away) {
    const d = absDiff(P.w(V.Y), P.w(ix + 7));
    if (d === range) return { ix };
    if (d > range) { away(); return { ix }; }
    if (M[V.CAMERA] !== 2) return { ix };
    P.wr(ix + 9, h);
    P.wr(ix + 0x0C, 1);
    const o = P.draw_creature({ ix });
    return { ix: o && o.ix !== undefined ? o.ix : ix };
  }

  // serpent_head ($792F): while the serpent is awake ($7833), its head's frames from the table at
  // $7928, a new one each frame for seven, then a rest of $18
  P.def(0x792F, 'serpent_head', r => {
    const ix = r.ix;
    if (!M[0x7833]) { P.wr(ix + 0x0B, 0); return { ix }; }
    P.wr(ix + 0x0A, M[ix + 0x0A] - 1);
    if (!M[ix + 0x0A]) {
      if (M[ix + 0x0D] === 7) { P.wr(ix + 0x0D, 0); P.wr(ix + 0x0A, 0x18); }
      else {
        P.wr(ix + 0x0B, M[(0x7928 + M[ix + 0x0D]) & 0xFFFF]);
        P.wr(ix + 0x0D, M[ix + 0x0D] + 1);
        P.wr(ix + 0x0A, M[ix + 0x0A] + 1);
      }
    }
    const d = absDiff(P.w(V.Y), P.w(ix + 7));
    if (d >= 0x21 || M[V.CAMERA] !== 2) return { ix };
    P.wr(ix + 9, 0x28);
    P.wr(ix + 0x0C, 1);
    const o = P.draw_creature({ ix });
    return { ix: o && o.ix !== undefined ? o.ix : ix };
  });

  // serpent_coil ($798F): a coil's frames from the table at $7985, nine of them then a rest of
  // $40; a coil within three units of the hero hurts him ($E003 = 1), the first one by its own
  // flag $798E between two frames
  P.def(0x798F, 'serpent_coil', r => {
    const ix = r.ix;
    if (!M[0x7833]) { P.wr(ix + 0x0B, 0); return { ix }; }
    P.wr(ix + 0x0A, M[ix + 0x0A] - 1);
    let frame = !M[ix + 0x0A];
    if (!frame) {
      if (M[0x798E]) { P.wr(0x798E, 0); frame = true; }
      else {
        if (M[V.REFORM]) return { ix };
        if (absDiff(P.w(V.Y), P.w(ix + 7)) >= 3) return { ix };
        P.wr(V.REFORM, 1); P.wr(0x798E, 1);
        frame = true;
      }
    }
    if (M[ix + 0x0D] === 9) { P.wr(ix + 0x0D, 0); P.wr(ix + 0x0A, 0x40); return { ix }; }
    P.wr(ix + 0x0B, M[(0x7985 + M[ix + 0x0D]) & 0xFFFF]);
    P.wr(ix + 0x0D, M[ix + 0x0D] + 1);
    P.wr(ix + 0x0A, 1);
    const d = absDiff(P.w(V.Y), P.w(ix + 7));
    if (d < 3 && !M[V.REFORM]) P.wr(V.REFORM, 1);
    if (d >= 0x22 || (M[V.CAMERA] & 1)) return { ix };
    const f = M[ix + 0x0D];
    P.wr(ix + 9, f < 7 ? 0x1F : f < 8 ? 0x27 : 0x2F);
    P.wr(ix + 0x0C, 1);
    const o = P.draw_creature({ ix });
    return { ix: o && o.ix !== undefined ? o.ix : ix };
  });

  // shifter ($7A64): the creature whose shape is $5F by day and turns, a step a frame, into $64
  // for the first $2004 frames of every $4000 (about two minutes and fifty seconds of each five
  // and a half); a hero standing five units from it while it is turned is hurt ($E003 = $14)
  P.def(0x7A64, 'shifter', r => {
    const ix = r.ix;
    if (M[V.CAMERA] & 1) { P.wr(ix + 0x0B, 0); return { ix }; }
    const d = absDiff(P.w(V.Y), P.w(ix + 7));
    if (d === 0x22) return { ix };
    if (d > 0x22) { P.wr(ix + 0x0B, 0); return { ix }; }
    const frames = (P.irqByte(0x5C78) | P.irqByte(0x5C79) << 8) & 0x3FFF;
    const want = frames >= 0x2004 ? 0x5F : 0x64;
    if (!(M[ix + 0x0B] === 0x5F && d < 8)) {
      if (!(M[ix + 0x0D] & 1)) P.wr(ix + 0x0B, want);
      else if (want !== M[ix + 0x0B]) P.wr(ix + 0x0B, M[ix + 0x0B] + (want < M[ix + 0x0B] ? -1 : 1));
    }
    if (!M[V.REFORM] && M[ix + 0x0B] !== 0x5F && d === 5) P.wr(V.REFORM, 0x14);
    const s = M[ix + 0x0B];
    P.wr(ix + 9, s < 0x61 ? 0x10 : s < 0x63 ? 0x18 : 0x20);
    P.wr(ix + 0x0D, 1);
    P.wr(ix + 0x0C, 1);
    const o = P.draw_creature({ ix });
    return { ix: o && o.ix !== undefined ? o.ix : ix };
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
