// The hero and the things about him (the group whose jump table is at $7B0C): shapes drawn
// straight to the screen, the sky's motion, the panel of carried objects, taking, dropping and
// choosing them, the hero drawn over the scene with his mask, the Sidhe's hunt along the paths,
// and the creatures drawn into the play buffer.
(function (root) {
'use strict';
const G = root.TNGroups = root.TNGroups || {};

G.hero = P => {
  const M = P.M;
  const V = root.TNV;
  const absDiff = P.absDiff;
  const s16 = v => (v & 0x8000) ? v - 0x10000 : v;
  const rla3 = P.rla3;
  // RST $10 (the ROM's print) for control codes and positions; print_char for the text itself
  const rst10 = a => P.rom_print({ a });
  const pr = a => P.print_char({ a });

  // draw_block ($7B47): shape l drawn straight to the screen at pixel row b, column c, a cell row
  // at a time: the colours (a, or the shape's own when a is 0, unless its height has bit 7 set,
  // when it has none), then the eight lines of pixels
  P.def(0x7B47, 'draw_block', r => {
    P.wr(0x7B43, r.a); P.wr(0x9030, r.b); P.wr(0x9031, r.c);
    const e = (0x9034 + 4 * r.l) & 0xFFFF;
    P.wr(0x7B46, M[e + 2]);
    P.wr(0x9032, M[e + 2] & 0x7F);
    const w = M[e + 3] & 0x7F;
    P.setw(0x7B44, w); P.wr(0x9033, w);
    let src = (0x9436 + P.w(e)) & 0xFFFF;
    let cells = M[0x9032];
    do {
      const ca = P.cell_address({ ix: 0x9030 });
      let scr = ca.hl;
      const attr = ca.de;
      if (M[0x7B43]) {
        for (let i = 0, n = M[0x9033] || 256; i < n; i++) P.wr(attr + i, M[0x7B43]);
        if (!(M[0x7B46] & 0x80)) src = (src + w) & 0xFFFF;
      } else if (!(M[0x7B46] & 0x80)) {
        for (let i = 0, n = M[0x9033] || 0x10000; i < n; i++) P.wr(attr + i, M[(src + i) & 0xFFFF]);
        src = (src + w) & 0xFFFF;
      }
      for (let line = 0; line < 8; line++) {
        for (let i = 0, n = M[0x9033] || 0x10000; i < n; i++) P.wr(scr + i, M[(src + i) & 0xFFFF]);
        src = (src + w) & 0xFFFF;
        scr = (scr + 0x100) & 0xFFFF;
      }
      P.wr(0x9030, M[0x9030] + 8);
      cells = (cells - 1) & 255;
    } while (cells);
    return { a: M[0x9030] };
  });

  // sky_motion ($7BDF): where the area has no horizon picture, the sky moves: facing one way
  // (absolute direction 2) a shape at the top cycles through four frames, facing the opposite way
  // two frames alternate every second pass, and side on the clouds drift a pixel
  P.def(0x7BDF, 'sky_motion', () => {
    P.wr(0x7BDC, M[0x7BDC] ^ 1);
    if (M[V.HORIZON]) return {};
    const dir = (M[V.CAMERA] + M[V.ROTATION]) & 3;
    if (dir === 2) {
      const l = M[0x7BDD];
      let a = (l + 1) & 255;
      if (a >= 0xDB) a = 0xD7;
      P.wr(0x7BDD, a);
      return P.draw_block({ a: 0, b: 0, c: 0x80, l });
    }
    P.wr(0x7BDD, 0xD7);
    if (dir === 0) {
      if (!(M[0x7BDC] & 1)) return {};
      let a = (M[0x7BDE] + 1) & 255;
      if (a === 0xE0) a = 0xDE;
      P.wr(0x7BDE, a);
      return P.draw_block({ a: 0, b: 0x10, c: 0x60, l: a });
    }
    if (dir === 1) return P.horizon_left_1({ hl: 0x4020 });
    return P.horizon_right_1({ hl: 0x403F });
  });

  // clear_lower ($7C44): the border black, the screen's lower third cleared and its colours set
  // to white ink on black
  P.def(0x7C44, 'clear_lower', () => {
    P.outp(0x00FE, 0);
    for (let a = 0x5000; a < 0x5800; a++) P.wr(a, 0);
    for (let a = 0x5A00; a < 0x5B00; a++) P.wr(a, 7);
    return {};
  });

  // show_carried ($7C63; $7C64 with a): the panel of carried objects, one a line with a * at the
  // one chosen, each object's flags gathered into $DFCE (ORed) and $DFCF (bits 0-1 added); the
  // description after the + of the first object without flag bit 6 printed at the left, unless
  // a is 1. When bit 7 of the gathered flags changes, the scene is drawn again.
  function showCarried(a) {
    P.wr(0x7C62, a);
    for (let k = 0; k < 4; k++) for (let i = 0; i < 16; i++) P.wr(0x5A30 + k * 0x20 + i, M[0xDF91 + i]);
    for (let i = 0; i < 17; i++) P.wr(0x5AC0 + i, M[0xDF91 + i]);
    for (let i = 0; i < 17; i++) P.wr(0x5AE0 + i, M[0xDF91 + i]);
    const old = M[0xDFCE];
    P.setw(0xDFCE, 0);
    P.wr(0xDFCB, 0);
    let d = M[0xDFCA];
    if (d >= M[0xDFC9]) { d = 0; P.wr(0xDFCA, 0); }
    P.printInline(0x7CAE);
    let e = 0;
    d = (d + 1) & 255;
    for (let ix = 0xDFC3, n = 0; ; n++) {
      if (n > 0x4000) throw new Error('show_carried: no end to the list');
      const next = P.w(ix + 4);
      if (!next) break;
      ix = next;
      P.wr(0xDFCE, M[0xDFCE] | M[ix + 3]);
      P.wr(0xDFCF, M[0xDFCF] + (M[ix + 3] & 3));
      e = (e + 1) & 255;
      rst10(0x16); rst10(e); rst10(0x10);
      d = (d - 1) & 255;
      if (!d) { P.wr(0xDFCB, M[ix + 2]); P.setw(0xDFCC, ix); pr(0x2A); } else pr(0x20);
      let hl = (ix + 6) & 0xFFFF, c;
      for (;;) { c = M[hl]; hl = (hl + 1) & 0xFFFF; if (c === 0x5E || c === 0x2B) break; pr(c); }
      if (c === 0x5E) continue;
      if (M[ix + 3] & 0x40) continue;
      const t = M[0x7C62] ^ 1;
      if (!t) continue;
      P.wr(0x7C62, t);
      for (let row = 6; ; row = (row + 1) & 255) {
        rst10(0x16); rst10(row); rst10(0);
        for (;;) { c = M[hl]; hl = (hl + 1) & 0xFFFF; if (c === 0x5E || c === 0x2B) break; pr(c); }
        if (c === 0x5E) break;
      }
    }
    if ((M[0xDFCE] ^ old) & 0x80) { if (!M[V.REFORM]) P.draw_scene_cols({}); }
    return {};
  }
  P.def(0x7C63, 'show_carried', () => showCarried(0));

  // xor_object ($7D49): the object at IX drawn into the play buffer with XOR at its place in the
  // view (so a second time takes it away), then the panel of carried objects
  P.def(0x7D49, 'xor_object', r => {
    const ix = r.ix;
    const e = (0x9037 + 4 * M[ix + 2]) & 0xFFFF;
    const cam = M[V.CAMERA];
    let de, l;
    if (!(cam & 1)) { de = P.w(V.Y); l = M[ix + 1]; } else { de = P.w(V.X); l = M[ix]; }
    let hl = (2 * l + (M[e] & 1)) & 0xFFFF;
    if (cam & 2) { const t = hl; hl = de; de = t; }
    hl = (((hl - de + 0x20) & 0xFFFF) * 4) & 0xFFFF;
    let c = hl & 255;
    if (((cam << 6) ^ M[e]) & 0x80) P.flip_shape({ hl: M[ix + 2] });
    c = (c - (((M[e] & 0x7F) << 2) & 255)) & 255;
    let row = 0x3B;
    for (let i = 0, n = (M[e - 1] & 0x7F) || 256; i < n; i++) row = (row - 8) & 255;
    P.draw_shape_at({ a: M[ix + 2], b: row, c });
    return showCarried(0);
  });

  // take_object ($7DC5): the first loose object within four units in depth and three across is
  // taken (four at most carried): off the area's list, onto the head of the carried list, chosen.
  // Taking one half of the torc ($6F) while carrying the other makes the torc ($7DBA) instead.
  P.def(0x7DC5, 'take_object', () => {
    if (M[0xDFC9] >= 4) return {};
    let prev = (P.w(V.AREA_REC + 8) - 4) & 0xFFFF;
    for (let n = 0; ; n++) {
      if (n > 0x4000) throw new Error('take_object: no end to the list');
      const ix = P.w(prev + 4);
      if (!ix) return {};
      P.setw(0x9030, prev);
      const cam = M[V.CAMERA];
      const dY = absDiff((2 * M[ix + 1]) & 0xFFFF, P.w(V.Y)), dX = absDiff((2 * M[ix]) & 0xFFFF, P.w(V.X));
      const [d1, d2] = (cam & 1) ? [dY, dX] : [dX, dY];
      if (d1 >= 4 || d2 >= 3) { prev = ix; continue; }
      const next = P.w(ix + 4);
      let ins = ix;
      if (M[ix + 2] === 0x6F) {
        for (let p = 0xDFC3, k = 0; ; k++) {
          if (k > 0x4000) throw new Error('take_object: no end to the carried list');
          const h = P.w(p + 4);
          if (!h) break;
          if (M[h + 2] === 0x6F) {
            P.setw(p + 4, P.w(h + 4));
            P.wr(0xDFC9, M[0xDFC9] - 1);
            ins = 0x7DBA;
            break;
          }
          p = h;
        }
      }
      P.setw(ins + 4, P.w(0xDFC7));
      P.setw(0xDFC7, ins);
      P.setw(P.w(0x9030) + 4, next);
      P.wr(0xDFC9, M[0xDFC9] + 1);
      P.wr(0xDFCA, 0);
      P.rom_beeper({ de: 5, hl: 0x320 });
      return P.xor_object({ ix });
    }
  });

  // drop_object ($7E90): the chosen object put down where the hero stands. Dropped where a face
  // has asked for it ($E007), it is the face's gift ($E009) that is put down; anything else there
  // makes the face say it has no place. At Cnoc Suil (area 13) an object with flag bit 6 is not
  // put down at all, and its description is shown.
  P.def(0x7E90, 'drop_object', () => {
    if (!M[0xDFC9]) return {};
    P.rom_beeper({ de: 5, hl: 0x190 });
    let ix = 0xDFC3, hl = 0;
    let b = (M[0xDFCA] + 1) & 255;
    do { hl = P.w(ix + 4); P.setw(0x9030, ix); ix = hl; b = (b - 1) & 255; } while (b);
    let obj = hl;
    P.setw(0xE00B, hl);
    const next = P.w(ix + 4);
    if (!(M[V.AREA] === 0x0D && (M[ix + 3] & 0x40))) {
      const asked = M[0xE007];
      if (asked) {
        if (asked === M[ix + 2]) {
          P.wr(0xE007, 0);
          P.wr(0xE008, M[0xE008] | 0x40);
          const gift = P.w(0xE009);
          if (gift) { obj = gift; ix = gift; }
        } else P.wr(0xE008, M[0xE008] | 0x80);
      }
      const cell = P.w(V.AREA_REC + 8);
      P.wr(ix + 4, M[cell]); P.wr(ix + 5, M[(cell + 1) & 0xFFFF]);
      P.wr(cell + 1, obj >> 8); P.wr(cell, obj & 255);
    }
    P.setw(P.w(0x9030) + 4, next);
    ix = obj;
    P.wr(ix, P.w(V.X) >> 1); P.wr(ix + 1, P.w(V.Y) >> 1);
    P.wr(0xDFC9, M[0xDFC9] - 1);
    if (!(M[V.AREA] === 0x0D && (M[ix + 3] & 0x40))) return P.xor_object({ ix });
    showCarried(1);
    hl = (ix + 6) & 0xFFFF;
    for (let k = 0; M[hl] !== 0x2B; k++) { if (k > 0x20000) throw new Error('drop_object: no +'); hl = (hl + 1) & 0xFFFF; }
    hl = (hl + 1) & 0xFFFF;
    for (let row = 6; ; row = (row + 1) & 255) {
      rst10(0x16); rst10(row); rst10(0);
      for (;;) {
        const c = M[hl]; hl = (hl + 1) & 0xFFFF;
        if (c === 0x5E) return {};
        if (c === 0x2B) break;
        pr(c);
      }
    }
  });

  // select_object ($7F5D): the next carried object chosen, round to the first
  P.def(0x7F5D, 'select_object', () => {
    const n = M[0xDFC9];
    if (!n) return {};
    let a = (M[0xDFCA] + 1) & 255;
    if (a >= n) a = 0;
    P.wr(0xDFCA, a);
    showCarried(0);
    return {};
  });

  // hero_still ($7FA7) and draw_hero ($7FAA): the pass's creatures run, the Sidhe moved, then the
  // hero in pose a drawn into the play buffer: what lies under him kept at $5B00 first, then his
  // mask cut out and his picture ORed in. Each pose's picture and mask are turned to face the way
  // he walks first. While the torc is chosen ($DFCB $6E) and no carried object has flag bit 3, the
  // OR is taken out of the code ($80BC): only the mask is cut, and the hero is a shadow.
  P.def(0x7FA7, 'hero_still', () => P.draw_hero({ a: M[0xDFBF] }));
  P.def(0x7FAA, 'draw_hero', r => {
    P.wr(0xDFBF, r.a);
    P.run_creatures({});
    P.sidhe_step({});
    const pose = M[0xDFBF];
    if (!pose) return {};
    let de = 0x5B00, hl;
    const copy = (n, rows, skip) => {
      for (let i = 0; i < rows; i++) {
        for (let k = 0; k < n; k++) P.wr(de + k, M[(hl + k) & 0xFFFF]);
        de = (de + n) & 0xFFFF; hl = (hl + n + skip) & 0xFFFF;
      }
    };
    if (pose === 0x14) {
      hl = 0xF78C;
      P.wr(0xDFC0, M[V.FACING]);
      if (M[V.FACING] !== 2) hl++;
      copy(5, 0x18, 0x1D);
      hl = M[V.FACING] === 2 ? (hl + 1) & 0xFFFF : (hl - 1) & 0xFFFF;
      copy(5, 0x18, 0x1D);
    } else {
      hl = 0xF67D;
      copy(4, 0x38, 0x1E);
    }
    const turn = (t, s) => { if (!(M[V.FACING] & M[t])) { P.wr(t, M[t] ^ 3); P.flip_shape({ hl: s }); } };
    turn(0x7F72 + pose, pose);
    const m = M[0x7F87 + pose];
    turn((0x7F7E + m) & 0xFFFF, m);
    P.setw(0x9030, (P.w(0x9034 + 4 * pose) + 0x9436) & 0xFFFF);
    const me = (0x9034 + 4 * m) & 0xFFFF;
    let mask = (P.w(me) + 0x9436) & 0xFFFF;
    P.wr(0x9032, rla3(M[me + 2] & 0x7F));
    P.wr(0x9033, M[me + 3] & 0x7F);
    let dst = 0xF78C;
    if (M[0xDFBF] !== 0x14) { dst = 0xF67D; if (M[0x9033] === 2) dst++; }
    const shadow = M[0xDFCB] === 0x6E && !(M[0xDFCE] & 8);
    P.setw(0x80BC, shadow ? 0 : 0xB6DD);
    let img = P.w(0x9030), rows = M[0x9032];
    const w = M[0x9033] || 256;
    do {
      for (let i = 0; i < w; i++) {
        let a = (~M[mask] & M[(dst + i) & 0xFFFF]) & 255;
        if (!shadow) a |= M[img];
        P.wr(dst + i, a);
        mask = (mask + 1) & 0xFFFF; img = (img + 1) & 0xFFFF;
      }
      dst = (dst + 0x22) & 0xFFFF;
      rows = (rows - 1) & 255;
    } while (rows);
    return {};
  });

  // erase_hero ($80D0): what lay under the hero put back from $5B00, the Sidhe's background put
  // back, and the creatures drawn again
  P.def(0x80D0, 'erase_hero', () => {
    let hl = 0x5B00, de;
    const copy = (n, rows, skip) => {
      for (let i = 0; i < rows; i++) {
        for (let k = 0; k < n; k++) P.wr(de + k, M[(hl + k) & 0xFFFF]);
        hl = (hl + n) & 0xFFFF; de = (de + n + skip) & 0xFFFF;
      }
    };
    const pose = M[0xDFBF];
    if (pose === 0x14) {
      de = 0xF78C;
      if (M[0xDFC0] !== 2) de++;
      copy(5, 0x18, 0x1D);
      de = M[0xDFC0] === 2 ? (de + 1) & 0xFFFF : (de - 1) & 0xFFFF;
      copy(5, 0x18, 0x1D);
    } else if (pose) {
      de = 0xF67D;
      copy(4, 0x38, 0x1E);
    }
    P.sidhe_restore({});
    return P.draw_creatures({});
  });

  // find_segment ($813C): the segment in the path list at IX that lies across at de (from four
  // units before it to five after; the list is sorted) and spans bc; carry set when there is none
  function findSegment(ix, de, bc) {
    for (let n = 0; ; ix = (ix + 4) & 0xFFFF, n++) {
      if (n > 0x4000) throw new Error('find_segment: no end to the list');
      const a = M[ix];
      if (a && a !== M[V.AREA]) continue;
      const hl = ((2 * M[ix + 1]) - de) & 0xFFFF;
      if (2 * M[ix + 1] < de) { if (((hl + 4) & 0xFFFF) & 0x8000) continue; }
      else if (hl >= 5) return { cf: true, ix };
      if (2 * M[ix + 2] > bc) continue;
      if (2 * M[ix + 3] < bc) continue;
      return { cf: false, ix };
    }
  }
  P.def(0x813C, 'find_segment', r => findSegment(r.ix, r.de, r.bc));

  // nearest_turn ($818E): along the segment at IX, from the Sidhe towards the hero (bit 7 of a:
  // away from him; bit 0: the axis), the nearest crossing path more than four units away and
  // short of the segment's end: its record in $818A (0 for none, carry set), its distance in
  // $818C (the end's when there is none)
  function nearestTurn(seg, a) {
    const sp = P.w(V.SPEAKER);
    let hl, bc, list;
    if (a & 1) { hl = P.w(V.X); bc = P.w(sp + 5); list = P.w(V.PATHS_EVEN); }
    else { hl = P.w(V.Y); bc = P.w(sp + 7); list = P.w(V.PATHS_ODD); }
    let cf = hl < bc;
    if (a & 0x80) cf = !cf;
    let l = cf ? Math.max(M[seg + 2], 0x17) : Math.min(M[seg + 3], 0xE9);
    const de = 2 * l;
    const across = (2 * M[seg + 1]) & 0xFFFF;
    P.setw(0x818A, 0);
    P.setw(0x818C, de >= bc ? de - bc : (bc - de) & 0xFFFF);
    for (let ix = list, n = 0; ; ix = (ix + 4) & 0xFFFF, n++) {
      if (n > 0x4000) throw new Error('nearest_turn: no end to the list');
      const a0 = M[ix];
      if (a0 && a0 !== M[V.AREA]) continue;
      const at = 2 * M[ix + 1];
      let dist;
      if (at < de) { if (at < bc) continue; dist = at - bc; }
      else { if (at >= bc) break; dist = bc - at; }
      if (dist < 5) continue;
      if (2 * M[ix + 2] > across) continue;
      if (2 * M[ix + 3] < across) continue;
      if (P.w(0x818C) < dist) continue;
      P.setw(0x818C, dist);
      P.setw(0x818A, ix);
    }
    return { cf: !P.w(0x818A) };
  }
  P.def(0x818E, 'nearest_turn', r => nearestTurn(r.ix, r.a));

  // sidhe_struck ($826E): the hero's thrust (pose $14) carrying weapons of strength 2 or more
  // ($DFCF), on the Sidhe's segment, eight units ahead of him and within three of the Sidhe,
  // stuns it for $1E moves
  function sidheStruck(ix) {
    if (M[V.POSE] !== 0x14) return false;
    if (M[0xDFCF] < 2) return false;
    if (P.w(V.PATH) !== P.w(ix + 0x12)) return false;
    const cam = M[V.CAMERA];
    let hl, de;
    if (!(cam & 1)) { hl = P.w(V.Y); de = P.w(ix + 7); } else { hl = P.w(V.X); de = P.w(ix + 5); }
    const bc = (cam & 2) ? 0xFFF8 : 8;
    hl = M[V.FACING] === 2 ? (hl - bc) & 0xFFFF : (hl + bc) & 0xFFFF;
    if (absDiff(hl, de) >= 3) return false;
    P.wr(ix + 0x0F, 0x1E);
    return true;
  }

  // segment_lists ($82CB): for axis bit 0 of a, the Sidhe's place across (de) and along (bc),
  // and the list of segments that run that way (IX)
  function segmentLists(sp, a) {
    if (a & 1) return { de: P.w(sp + 7), bc: P.w(sp + 5), ix: P.w(V.PATHS_ODD) };
    return { de: P.w(sp + 5), bc: P.w(sp + 7), ix: P.w(V.PATHS_EVEN) };
  }

  // set_course ($8493): the Sidhe set on segment seg: put across onto it, facing b (axis bit 0
  // of a set) or c, turned round when the hero is ahead, with $818C units to go ($FF for 0)
  function setCourse(seg, a, b, c) {
    const hl0 = (2 * M[seg + 1]) & 0xFFFF;
    const ix = P.w(V.SPEAKER);
    P.setw(ix + 0x12, seg);
    let hl, de, d;
    if (a & 1) { P.setw(ix + 7, hl0); de = P.w(ix + 5); hl = P.w(V.X); d = b; }
    else { P.setw(ix + 5, hl0); de = P.w(ix + 7); hl = P.w(V.Y); d = c; }
    if (hl >= de) d ^= 2;
    P.wr(ix + 2, d);
    let n = P.w(0x818C);
    if (n & 0x8000) n = (-n) & 0xFFFF;
    P.wr(ix + 0x0A, (n & 255) || 0xFF);
  }

  // choose_course ($8456): the Sidhe's next run along the paths towards the hero's last segment
  // ($DFDA, axis $DFDC): along it when the Sidhe is on it, else along the crossing segment it
  // stands on to the nearest turn, else back along either
  function chooseCourse() {
    let sp = P.w(V.SPEAKER);
    const dir = M[V.LAST_PATH_DIR];
    let L = segmentLists(sp, dir);
    P.setw(0x82F2, 0);
    let f = findSegment(L.ix, L.de, L.bc);
    if (!f.cf) {
      P.setw(0x82F2, f.ix);
      if (P.w(V.LAST_PATH) === f.ix) {
        nearestTurn(f.ix, dir);
        if (P.w(0x818C) >= 3) return setCourse(P.w(0x82F2), dir, 0, 3);
      }
    }
    sp = P.w(V.SPEAKER);
    L = segmentLists(sp, dir ^ 1);
    P.setw(0x82F4, 0);
    f = findSegment(L.ix, L.de, L.bc);
    if (!f.cf) {
      P.setw(0x82F4, f.ix);
      if (!nearestTurn(f.ix, dir ^ 1).cf) return setCourse(P.w(0x82F4), dir ^ 1, 0, 3);
    }
    let at = P.w(0x82F2) ? 0x852A : 0x857A;
    for (let n = 0; ; n++) {
      if (n > 1000) throw new Error('choose_course: the Sidhe finds no way (the game would hang)');
      if (at === 0x852A) {
        if (!nearestTurn(P.w(0x82F2), dir).cf) return setCourse(P.w(0x82F2), dir, 0, 3);
        const on = P.w(P.w(V.SPEAKER) + 0x12);
        if (P.w(0x82F2) !== on) at = 0x8549;
        else if (!P.w(0x82F4) || P.w(0x82F4) === on) at = 0x8549;
        else at = 0x857A;
      } else if (at === 0x8549) {
        if (nearestTurn(P.w(0x82F2), dir | 0x80).cf) { at = 0x857A; continue; }
        return setCourse(P.w(0x82F2), dir, 2, 1);
      } else {
        if (nearestTurn(P.w(0x82F4), (dir ^ 1) | 0x80).cf) { at = 0x8549; continue; }
        return setCourse(P.w(0x82F4), dir ^ 1, 2, 1);
      }
    }
  }

  // sidhe_move ($82F6): every second pass, the Sidhe (the area's speaker, $DFEA) moves a unit
  // along its course, or chooses the next; stunned, it waits. It calls "sidhe!" when the hero
  // comes within $14 units both ways and kills him within six, unless he is going through a door.
  // In the Forest of Cern (area 3) carrying an object with flag bit 5, the hero is not killed:
  // the Sidhe is sent home instead, to $B4, $180 and then $B6, $B8.
  P.def(0x82F6, 'sidhe_move', () => {
    const t = M[0x82F1] ^ 1;
    P.wr(0x82F1, t);
    if (!t) return {};
    const ix = P.w(V.SPEAKER);
    if (M[ix + 0x0F]) { P.wr(ix + 0x0F, M[ix + 0x0F] - 1); return {}; }
    if (!M[ix + 0x0A]) {
      if (!M[ix + 0x0E]) { chooseCourse(); return {}; }
      const save = [P.w(V.X), P.w(V.Y), P.w(V.LAST_PATH), M[V.LAST_PATH_DIR]];
      P.setw(V.X, 0xB4); P.setw(V.Y, 0x180);
      P.setw(V.LAST_PATH, P.w(0xE00D)); P.wr(V.LAST_PATH_DIR, M[0xE00F]);
      chooseCourse();
      P.wr(V.LAST_PATH_DIR, save[3]); P.setw(V.LAST_PATH, save[2]);
      P.setw(V.Y, save[1]); P.setw(V.X, save[0]);
      return {};
    }
    P.wr(ix + 0x0A, M[ix + 0x0A] - 1);
    P.wr(ix + 0x0C, M[ix + 0x0C] + 1);
    let f = (M[ix + 0x0B] + 1) & 255;
    if (f >= 0xBB) f = 0xB4;
    P.wr(ix + 0x0B, f);
    const dir = M[ix + 2];
    const k = (dir & 1) ? ix + 7 : ix + 5;
    P.setw(k, (dir === 0 || dir === 3) ? P.w(k) - 1 : P.w(k) + 1);
    if (M[V.REFORM]) return {};
    if (M[ix + 0x0E]) {
      if (P.w(ix + 5) !== 0xB4 || P.w(ix + 7) !== 0x180) return {};
      P.wr(ix + 0x0E, 0); P.wr(ix + 0x0A, 0);
      P.setw(ix + 5, 0xB6); P.setw(ix + 7, 0xB8);
      return {};
    }
    const dx = absDiff(P.w(V.X), P.w(ix + 5));
    if (dx >= 0x14) { P.wr(ix + 0x0D, 0); return {}; }
    const dy = absDiff(P.w(V.Y), P.w(ix + 7));
    if (dy >= 0x14) { P.wr(ix + 0x0D, 0); return {}; }
    if (!M[ix + 0x0D]) { P.wr(ix + 0x0D, 1); P.message({ text: 0x83D1 }); }
    if (sidheStruck(ix)) return {};
    if (dy >= 6 || dx >= 6) return {};
    if (M[V.AREA] === 3 && (M[0xDFCE] & 0x20)) {
      P.wr(ix + 0x0E, 1);
      P.message({ text: 0x83FE });
      return {};
    }
    if (M[V.DOOR]) return {};
    P.wr(V.REFORM, 1);
    P.wr(V.WAIT, 0);
    return {};
  });

  // sidhe_step ($859A): the Sidhe moved, then drawn when it is on the hero's line of sight and
  // within $24 units
  P.def(0x859A, 'sidhe_step', () => {
    const ix = P.w(V.SPEAKER);
    if (!ix) return {};
    P.sidhe_move({});
    if (M[ix + 0x0F]) return {};
    if (!((M[V.CAMERA] ^ M[ix + 2]) & 1)) return {};
    if (M[ix + 2] & 1) {
      if (P.w(V.X) !== P.w(ix + 5)) return {};
      if (absDiff(P.w(V.Y), P.w(ix + 7)) >= 0x24) return {};
    } else {
      if (P.w(V.Y) !== P.w(ix + 7)) return {};
      if (absDiff(P.w(V.X), P.w(ix + 5)) >= 0x24) return {};
    }
    P.draw_creature({ ix });
    return {};
  });

  // draw_creature ($85E4): the creature at IX (frame +$0B, at line +9 of the buffer) drawn at
  // its place across the view, cut at the buffer's edges. A creature with a routine of its own
  // (+4 not 0) is XORed in; the Sidhe, which has none, is ORed in over a copy of what lies under
  // it ($F536-$F53A), turned to face the way it moves. Both ways write their operation into the
  // drawing loops' code ($872D, $876A, $8784).
  P.def(0x85E4, 'draw_creature', r => {
    const ix = r.ix;
    const e = (0x9037 + 4 * M[ix + 0x0B]) & 0xFFFF;
    const xor = !!M[ix + 4];
    if (xor) { P.wr(0x872D, 0xAE); P.wr(0x876A, 0xAE); P.wr(0x8784, 0xA9); }
    else {
      P.wr(0x872D, 0xB6); P.wr(0x876A, 0xB6); P.wr(0x8784, 0xB1);
      const t = ((((M[V.CAMERA] - M[ix + 2]) & 3) - 2) & 255);
      if ((t ^ M[e]) & 0x80) P.flip_shape({ hl: M[ix + 0x0B] });
    }
    const op = xor ? (x, y) => x ^ y : (x, y) => x | y;
    const w = M[e] & 0x7F;
    P.wr(0x9033, w);
    P.setw(0x85E1, w);
    P.wr(0x9032, M[e - 1] & 0x7F);
    let src = (P.w(e - 3) + 0x9436) & 0xFFFF;
    const cam = M[V.CAMERA];
    let hl, de;
    if (cam & 1) { hl = P.w(V.X); de = P.w(ix + 5); } else { hl = P.w(V.Y); de = P.w(ix + 7); }
    if (!(cam & 2)) { const t = hl; hl = de; de = t; }
    hl = (((hl - de) & 0xFFFF) + 0x20 - w) & 0xFFFF;
    let a, mode;
    const pos = hl;
    if (hl & 0x8000) {
      mode = 1;
      const bc = (s16(((~hl & 0xFFFF) + 2) & 0xFFFF) >> 1) & 0xFFFF;
      src = (src + bc) & 0xFFFF;
      P.wr(0x9033, M[0x9033] - (bc & 255));
      a = 0;
    } else {
      mode = 0;
      let t = (s16(hl) >> 1) & 0xFFFF;
      t = (t - 0x20 + w) & 0xFFFF;
      if (!(t & 0x8000)) { P.wr(0x9033, M[0x9033] - (t & 255)); mode = 2; }
      a = (pos & 0xFE) >> 1;
    }
    P.wr(0x85E3, mode);
    let dst = (M[ix + 9] * 34 + a + 0xF609) & 0xFFFF;
    const rows = (M[0x9032] << 3) & 0xF8;
    if (!xor) {
      P.setw(0xF536, dst);
      let c = M[0x9033];
      if ((pos & 1) && !(mode & 2)) c = (c + 1) & 255;
      P.wr(0xF538, c); P.wr(0xF539, rows);
      let save = 0xF53A, h = dst, n = rows;
      do {
        for (let i = 0, k = c || 0x10000; i < k; i++) P.wr(save++, M[(h + i) & 0xFFFF]);
        h = (h + 0x22) & 0xFFFF;
        n = (n - 1) & 255;
      } while (n);
    }
    const width = M[0x9033];
    let n = rows;
    if (!(pos & 1)) {
      do {
        for (let i = 0, k = width || 256; i < k; i++) P.wr(dst + i, op(M[(src + i) & 0xFFFF], M[(dst + i) & 0xFFFF]));
        src = (src + w) & 0xFFFF; dst = (dst + 0x22) & 0xFFFF;
        n = (n - 1) & 255;
      } while (n);
      return { ix };
    }
    do {
      let low = 0, d = dst, s = src, k = width;
      let trailing = true;
      if (mode & 1) {
        low = M[(s - 1) & 0xFFFF] & 15;
        if (!k) k = -1;
      } else if (!k) k = 256;
      if (k > 0) {
        for (let i = 0; i < k; i++, s = (s + 1) & 0xFFFF, d = (d + 1) & 0xFFFF) {
          const v = M[s];
          P.wr(d, op(M[d], ((low << 4) | (v >> 4)) & 255));
          low = v & 15;
        }
        if (mode & 2) trailing = false;
      }
      if (trailing) P.wr(d, op(M[d], (low << 4) & 0xF0));
      dst = (dst + 0x22) & 0xFFFF; src = (src + w) & 0xFFFF;
      n = (n - 1) & 255;
    } while (n);
    return { ix };
  });

  // sidhe_restore ($8798): what lay under the Sidhe put back into the buffer, once
  P.def(0x8798, 'sidhe_restore', () => {
    let de = P.w(0xF536);
    if (!de) return {};
    const c = M[0xF538];
    let rows = M[0xF539], hl = 0xF53A;
    do {
      for (let i = 0, k = c || 0x10000; i < k; i++) P.wr(de + i, M[hl++]);
      de = (de + 0x22) & 0xFFFF;
      rows = (rows - 1) & 255;
    } while (rows);
    P.setw(0xF536, 0);
    return {};
  });

  // guardian ($87BF): the creature that rises when the hero reaches Y $B7: frames $BF-$C3 as it
  // rises, then $BC and $BD in turn; when the hero is killed ($E003 2 or $11) it sinks again from
  // $C3 to $BE and goes. At Y $B6 it kills him ($E003 $14), or ($E003 $0A) when he carries the
  // object whose shape is $28 plus the colour of the ground's paper; and it puts out a creature
  // with routine $8928 at $64, $A9.
  P.def(0x87BF, 'guardian', r => {
    const ix = r.ix;
    const st = M[ix + 0x0D];
    if (!st) {
      if (P.w(V.Y) !== 0xB7) return { ix };
      P.wr(ix + 0x0D, 1); P.wr(ix + 0x0B, 0xBF);
    } else if (st === 1) {
      P.wr(ix + 0x0B, M[ix + 0x0B] + 1);
      if (M[ix + 0x0B] >= 0xC4) {
        P.wr(ix + 0x0D, 2); P.wr(ix + 0x0B, 0xBC); P.wr(ix + 0x0A, 0x12);
        killed(ix);
      }
    } else if (st === 2) {
      P.wr(ix + 0x0A, M[ix + 0x0A] - 1);
      if (!M[ix + 0x0A]) {
        if (M[ix + 0x0B] !== 0xBC) { P.wr(ix + 0x0B, 0xBC); P.wr(ix + 0x0A, 0x12); }
        else { P.wr(ix + 0x0B, M[ix + 0x0B] + 1); P.wr(ix + 0x0A, 1); }
      }
      killed(ix);
    } else {
      P.wr(ix + 0x0B, M[ix + 0x0B] - 1);
      if (M[ix + 0x0B] === 0xBE) { P.wr(ix + 0x0B, 0); return { ix }; }
    }
    if (M[V.CAMERA] & 1) return { ix };
    const f = M[ix + 0x0B];
    P.wr(ix + 9, f >= 0xC2 ? 0x10 : f >= 0xC1 ? 0x18 : f >= 0xBF ? 0x20 : 0);
    P.wr(ix + 0x0C, 1);
    P.draw_creature({ ix });
    if (M[V.REFORM]) return { ix };
    if (P.w(V.Y) !== 0xB6) return { ix };
    P.wr(V.REFORM, 0x14);
    const c = (((M[V.GROUND] >> 3) & 7) + 0x28) & 255;
    for (let hl = P.w(0xDFC7), n = 0; hl; n++) {
      if (n > 0x4000) throw new Error('guardian: no end to the carried list');
      const next = P.w(hl + 4);
      if (M[hl + 2] === c) { P.wr(V.REFORM, 0x0A); break; }
      hl = next;
    }
    const nc = P.new_creature({});
    const cx = nc.zf ? ix : nc.ix;
    P.wr(cx + 0x0B, 0x30);
    P.setw(cx + 3, 0x8928);
    P.wr(cx + 5, 0x64); P.wr(cx + 7, 0xA9);
    P.wr(cx + 0x0D, 1);
    if (M[V.REFORM] !== 0x14) P.wr(cx + 0x0D, 3);
    return { ix };
  });
  function killed(ix) {
    if (M[V.REFORM] === 2 || M[V.REFORM] === 0x11) { P.wr(ix + 0x0D, 3); P.wr(ix + 0x0B, 0xC3); }
  }

  // wraith ($88C7): a creature seen only in the first $33 frames of every 512, side on; within
  // five units it kills the hero ($E003 $14) unless a carried object has flag bit 2
  P.def(0x88C7, 'wraith', r => {
    const ix = r.ix;
    if (M[V.CAMERA] & 1) { P.wr(ix + 0x0B, 0); return { ix }; }
    const d = absDiff(P.w(V.Y), P.w(ix + 7));
    if (d === 0x22) return { ix };
    if (d > 0x22) { P.wr(ix + 0x0B, 0); return { ix }; }
    if (P.irqByte(0x5C79) & 1) return { ix };
    if (P.irqByte(0x5C78) >= 0x33) return { ix };
    P.wr(ix + 0x0C, 1);
    P.wr(ix + 9, 0);
    if (d < 5 && !(M[0xDFCE] & 4) && !M[V.REFORM]) P.wr(V.REFORM, 0x14);
    return P.draw_creature({ ix });
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
