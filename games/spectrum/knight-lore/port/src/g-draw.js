// The picture ($CD33-$CD4C, $CE49-$D019, $D3B5, $D59F-$D652, $D653-$D67B, $D6C9-$D8DD): where each
// object stands on the screen, the rectangles of the picture that changed, cleared and later
// copied, the depth sort that draws each object after those behind it, and the masked sprites,
// flipped in place to the way the object faces, drawn into the buffer at any pixel.
(function (root) {
'use strict';
const G = root.KLGroups = root.KLGroups || {};

G.draw = function (P) {
  const M = P.M;
  const DRAW_LIST = 0xCE8B, CHAIN = 0xD01A;
  const sub = (a, b) => (a - b) & 255, add = (a, b) => (a + b) & 255;

  // record_address ($D3B5): record A (bit 7 left out) of the object table
  P.def(0xD3B5, 'record_address', r => ({ hl: (0x5C08 + 32 * (r.a & 0x7F)) & 0xFFFF }));
  // screen_position ($D6C9): where the object at IX is drawn: across, X + Y - $80 + its offset
  // (+$12); up, (Y - X + $80) / 2 + Z - $68 + its offset (+$13); kept in +$1A and +$1B. Carry
  // when the row is on the screen (under $C0).
  P.def(0xD6C9, 'screen_position', r => {
    const ix = r.ix & 0xFFFF;
    M[ix + 0x1A] = add(sub(add(M[ix + 1], M[ix + 2]), 0x80), M[ix + 0x12]);
    const y = add(sub(add((add(sub(M[ix + 2], M[ix + 1]), 0x80)) >> 1, M[ix + 3]), 0x68), M[ix + 0x13]);
    M[ix + 0x1B] = y;
    return { a: y, cf: y < 0xC0 };
  });

  // The sprite for the record at IX's type (sprite_address, $D6EF), turned the way the record's
  // flags (+7 bits 7 and 6) ask (flip_sprite, $D865): its header's address, or -1 for a type with
  // no sprite, from which the game returns from its caller as well.
  const spriteAddress = ix => {
    const de = P.w(0x7112 + 2 * M[ix]);
    if (!M[de]) return -1;
    let hd = M[de];
    if ((hd ^ M[ix + 7]) & 0x80) {
      // upside down: the rows swapped end for end
      hd ^= 0x80; M[de] = hd;
      const len = (hd & 0x0F) * 2, rows = M[de + 1];
      const start = (de + 2) & 0xFFFF;
      for (let i = 0, j = rows - 1; i < (rows >> 1); i++, j--) {
        for (let k = 0; k < len; k++) {
          const a = (start + i * len + k) & 0xFFFF, b = (start + j * len + k) & 0xFFFF, t = M[a];
          P.wr(a, M[b]); P.wr(b, t);
        }
      }
      P.count('flip', rows * len);
    }
    hd = M[de];
    if ((hd ^ M[ix + 7]) & 0x40) {
      // mirrored: each row's bytes in the reverse order, each byte's bits reversed ($F100)
      hd ^= 0x40; M[de] = hd;
      const w = hd & 0x0F, rows = M[de + 1] || 256;
      let hl = (de + 2) & 0xFFFF;
      const row = [];
      for (let y = 0; y < rows; y++) {
        row.length = 0;
        for (let k = 0; k < w; k++) row.push(M[0xF100 | M[(hl + 2 * k) & 0xFFFF]], M[0xF100 | M[(hl + 2 * k + 1) & 0xFFFF]]);
        for (let k = 0; k < w; k++) { const s = w - 1 - k; P.wr(hl + 2 * k, row[2 * s]); P.wr(hl + 2 * k + 1, row[2 * s + 1]); }
        hl = (hl + 2 * w) & 0xFFFF;
      }
      P.count('flip', rows * w * 2);
    }
    return de;
  };
  P.spriteAddress = spriteAddress;

  // draw_sprite ($D718): the sprite for IX at its screen position (+$1A, +$1B) into the buffer,
  // each byte as (buffer AND NOT mask) OR data, or, shifted to a pixel that is not a byte's first,
  // (buffer AND NOT (mask shifted)) XOR (data shifted) over one byte more, through the shift tables.
  // Its width in bytes drawn goes in +$18 and its height (cut at the top of the picture) in +$19.
  // The rows are drawn from the bottom up. Sets the two operands of the row loop the game rewrites
  // (the entry at $D7AD and the step at $D801).
  P.def(0xD718, 'draw_sprite', r => {
    const ix = r.ix & 0xFFFF;
    let de = spriteAddress(ix);
    if (de < 0) return {};
    const s = M[ix + 0x1A] & 7, hd = M[de];
    de = (de + 1) & 0xFFFF;
    let w;
    if (s) {
      w = (hd & 7) + 1;
      M[ix + 0x18] = w;
      M[0xD7AD] = add(-(((w - 1) & 7) * 16) & 255, 0x50);
    } else {
      w = hd & 0x0F;
      M[ix + 0x18] = w;
      M[0xD7AD] = sub((-(w * 8)) & 255, 6);
    }
    M[0xD801] = ((~w) + 0x22) & 255;
    let h = M[de]; de = (de + 1) & 0xFFFF;
    M[ix + 0x19] = h;
    // the rows above the picture left off
    const t8 = sub(add(h, M[ix + 0x1B]), 0xC0), cy = (add(h, M[ix + 0x1B])) < 0xC0;
    if (!cy) M[ix + 0x19] = add((-t8) & 255, M[ix + 0x19]);
    let bc = P.buffer_address({ bc: M[ix + 0x1B] << 8 | M[ix + 0x1A] }).bc;
    const rows = M[ix + 0x19] || 256, step = M[0xD801];
    let sp = de;
    if (s) {
      const ph = 0xF0 + 2 * s;
      for (let y = 0; y < rows; y++) {
        let a = M[bc];
        for (let k = 0; k < w - 1; k++) {
          const e = M[sp], d = M[(sp + 1) & 0xFFFF]; sp = (sp + 2) & 0xFFFF;
          a = (~((a & M[ph << 8 | e]) ^ M[ph << 8 | d])) & 255;
          P.wr(bc, a);
          bc = (bc + 1) & 0xFFFF;
          a = (~((M[bc] & M[(ph + 1) << 8 | e]) ^ M[(ph + 1) << 8 | d])) & 255;
        }
        P.wr(bc, a);
        bc = (bc + step) & 0xFFFF;
      }
    } else {
      for (let y = 0; y < rows; y++) {
        for (let k = 0; k < w; k++) {
          const e = M[sp], d = M[(sp + 1) & 0xFFFF]; sp = (sp + 2) & 0xFFFF;
          P.wr(bc, (M[bc] & ~e) | d);
          if (k < w - 1) bc = (bc + 1) & 0xFFFF;
        }
        bc = (bc + step) & 0xFFFF;
      }
    }
    P.count('rows', rows); P.count('bytes', rows * w); P.count('sprites');
    return {};
  });
  // draw_object ($D704): the object at IX into the picture: a record of type 1 (removed) is emptied
  // instead; its mark to be drawn (+7 bit 4) cleared; drawn when its row is on the screen
  P.def(0xD704, 'draw_object', r => {
    const ix = r.ix & 0xFFFF;
    if (M[ix] === 1) { M[ix] = 0; return {}; }
    M[ix + 7] &= 0xEF;
    if (!P.screen_position({ ix }).cf) return {};
    return P.draw_sprite({ ix });
  });
  // measure_sprite ($CD33): the object at IX's screen position, and the width in bytes (one more
  // when shifted) and height of its sprite in +$18 and +$19; nothing more for a type with none
  P.def(0xCD33, 'measure_sprite', r => {
    const ix = r.ix & 0xFFFF;
    P.screen_position({ ix });
    const de = spriteAddress(ix);
    if (de < 0) return {};
    let a = M[de];
    if (M[ix + 0x1A] & 7) a++;
    M[ix + 0x18] = a & 0x0F;
    M[ix + 0x19] = M[(de + 1) & 0xFFFF];
    return {};
  });
  // mark_overlapping ($CD4D): the object at IX measured, and every object whose old rectangle
  // meets the union of IX's old and new rectangles marked to be drawn again (+7 bit 4)
  P.def(0xCD4D, 'mark_overlapping', r => {
    const ix = r.ix & 0xFFFF;
    P.measure_sprite({ ix });
    let l = M[ix + 0x1A] >> 3, h = M[ix + 0x1E] >> 3;
    const e = h < l ? h : l;
    l = add(l, M[ix + 0x18]);
    let a = add(h, M[ix + 0x1C]);
    if (a < l) a = l;
    const d = sub(a, e);
    a = M[ix + 0x1B] < M[ix + 0x1F] ? M[ix + 0x1B] : M[ix + 0x1F];
    const ll = a;
    const hh = add(M[ix + 0x1B], M[ix + 0x19]);
    a = add(M[ix + 0x1F], M[ix + 0x1D]);
    if (a < hh) a = hh;
    const hgt = sub(a, ll);
    for (let k = 0, iy = 0x5C08; k < 0x28; k++, iy += 0x20) {
      if (!M[iy] || (M[iy + 7] & 0x10)) continue;
      let x = sub(M[iy + 0x1A] >> 3, e);
      if ((M[iy + 0x1A] >> 3) < e) { if (((-x) & 255) >= M[iy + 0x18]) continue; } else if (x >= d) continue;
      let y = sub(M[iy + 0x1B], ll);
      if (M[iy + 0x1B] < ll) { if (((-y) & 255) >= M[iy + 0x19]) continue; } else if (y >= hgt) continue;
      M[iy + 7] |= 0x10;
    }
    P.count('marks');
    return { iy: 0x5C08 + 0x28 * 0x20 };
  });
  // save_old_rect ($CE49): the object's rectangle as drawn (+$18 to +$1B) kept as its old one
  // (+$1C to +$1F)
  P.def(0xCE49, 'save_old_rect', r => {
    const ix = r.ix & 0xFFFF;
    for (let k = 0; k < 4; k++) M[ix + 0x1C + k] = M[ix + 0x18 + k];
    return { a: M[ix + 0x1F] };
  });
  // build_draw_list ($CE62): the numbers of the records marked to be drawn (+7 bit 4), ended by $FF
  P.def(0xCE62, 'build_draw_list', () => {
    let hl = DRAW_LIST;
    for (let c = 0; c < 0x28; c++) {
      const ix = 0x5C08 + 32 * c;
      if (M[ix] && (M[ix + 7] & 0x10)) M[hl++] = c;
    }
    M[hl] = 0xFF;
    return {};
  });

  // depth_sort_draw ($CEBB): the objects of the draw list drawn so that each comes after those behind
  // it. For the first not yet drawn (A), each other not drawn (B) is compared along each axis: A
  // wholly beyond B, overlapping it, or B wholly beyond A; sort_table ($CF69) says what follows from
  // the 27 cases: go on to the next B, or B must be drawn first (it becomes A, and the list is gone
  // through again; a B already in the chain of those tried means a loop, and it is drawn at once),
  // or, for two objects inside each other, a charm among them is destroyed (type $BB). With no B
  // left to come first, A is drawn (draw_count counts it) and marked drawn (bit 7 of its entry).
  P.def(0xCEBB, 'depth_sort_draw', () => {
    M[0x5BBE] = 0;
    outer: for (;;) {
      let de = DRAW_LIST, a;
      do { a = M[de++]; if (a === 0xFF) return {}; } while (a & 0x80);
      let ix = 0x5C08 + 32 * (a & 0x7F);
      let sortPtr = de;
      P.setw(0x5BCD, sortPtr);
      for (;;) {
        a = M[de++];
        if (a === 0xFF) {
          // sort_draw ($D000)
          M[sortPtr - 1] |= 0x80;
          M[CHAIN] = 0xFF;
          M[0x5BBE] = add(M[0x5BBE], 1);
          P.draw_object({ ix });
          continue outer;
        }
        if (a & 0x80) continue;
        const iy = 0x5C08 + 32 * (a & 0x7F), sortPtr2 = de;
        P.setw(0x5BCF, sortPtr2);
        if (iy === ix) continue;
        P.count('compares');
        let c = 0;
        if (M[ix + 3] < add(M[iy + 3], M[iy + 6])) c = M[iy + 3] < add(M[ix + 3], M[ix + 6]) ? 1 : 2;
        if (sub(M[ix + 2], M[ix + 5]) < add(M[iy + 2], M[iy + 5])) c += sub(M[iy + 2], M[iy + 5]) < add(M[ix + 2], M[ix + 5]) ? 3 : 6;
        if (sub(M[ix + 1], M[ix + 4]) < add(M[iy + 1], M[iy + 4])) c += sub(M[iy + 1], M[iy + 4]) < add(M[ix + 1], M[ix + 4]) ? 9 : 18;
        const to = P.w(0xCF69 + 2 * c);
        if (to === 0xCFA5) {
          // sort_behind: B must come first
          const ci = M[sortPtr2 - 1];
          let ch = CHAIN;
          while (M[ch] !== 0xFF && M[ch] !== ci) ch++;
          if (M[ch] === 0xFF) {
            M[ch] = ci; M[ch + 1] = 0xFF;
            ix = iy; sortPtr = sortPtr2;
            P.setw(0x5BCD, sortPtr);
            de = DRAW_LIST;
            continue;
          }
          // a loop: B drawn now
          let hl = DRAW_LIST;
          for (;;) {
            const v = M[hl++];
            if (v === 0xFF) continue outer;
            if (v === ci) break;
          }
          M[hl - 1] |= 0x80;
          M[CHAIN] = 0xFF;
          M[0x5BBE] = add(M[0x5BBE], 1);
          P.draw_object({ ix: iy });
          continue outer;
        }
        if (to === 0xCFE1) {
          // sort_inside: a charm inside another object is destroyed
          if (sub(M[ix], 0x60) < 7) M[ix] = 0xBB;
          else if (sub(M[iy], 0x60) < 7) M[iy] = 0xBB;
        }
      }
    }
  });

  // draw_picture ($D59F): each object of the draw list moved or changed since it was drawn (+7 bit
  // 5) has the rectangle covering where it was and where it is cleared in the buffer, and kept;
  // then (draw_and_copy, $D653) the objects drawn, the sun or moon moved, the inventory redrawn
  // if it changed, draw_count raised by the rectangles cleared, and each rectangle copied from the
  // buffer to the screen, the last cleared first. In a new room nothing is cleared or copied here.
  P.def(0xD59F, 'draw_picture', () => {
    M[0x5BA8] = 0;
    const rects = [];
    if (!M[0x5BB7]) {
      P.setw(0x5BCB, DRAW_LIST);
      for (;;) {
        const hl = P.w(0x5BCB), a = M[hl];
        P.setw(0x5BCB, hl + 1);
        if (a === 0xFF) break;
        const ix = 0x5C08 + 32 * (a & 0x7F);
        if (!(M[ix + 7] & 0x20)) continue;
        M[ix + 7] &= 0xDF;
        let c = M[ix + 0x1A] < M[ix + 0x1E] ? M[ix + 0x1A] : M[ix + 0x1E];
        let e = add(M[ix + 0x1E] >> 3, M[ix + 0x1C]);
        const ne = add(M[ix + 0x1A] >> 3, M[ix + 0x18]);
        if (ne >= e) e = ne;
        const h = sub(e, c >> 3);
        const b = M[ix + 0x1B] < M[ix + 0x1F] ? M[ix + 0x1B] : M[ix + 0x1F];
        e = add(M[ix + 0x1F], M[ix + 0x1D]);
        let t = add(M[ix + 0x1B], M[ix + 0x19]);
        if (t < e) t = e;
        let l = sub(t, b);
        if (b >= 0xC0) continue;
        const s = add(b, l);
        if (s >= 0xC0) l = add((-sub(s, 0xC0)) & 255, l);
        const pos = b << 8 | c;
        const de = P.screen_address({ bc: pos }).de;
        const buf = P.buffer_address({ bc: pos }).bc;
        M[0x5BA8] = add(M[0x5BA8], 1);
        rects.push([buf, de, h, l]);
        P.fill_rect({ hl: buf, b: h, c: l, a: 0 });
      }
    }
    P.depth_sort_draw({});
    P.sun_moon_tick({});
    P.update_inventory({});
    M[0x5BBE] = add(M[0x5BBE], M[0x5BA8]);
    while (M[0x5BA8]) {
      M[0x5BA8]--;
      const [buf, de, h, l] = rects.pop();
      P.copy_rect({ hl: buf, de, b: l, c: h });
    }
    return {};
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
