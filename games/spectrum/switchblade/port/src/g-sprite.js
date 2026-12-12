// The objects drawn into the column buffer: which overlap the window being redrawn, where each
// is clipped, and its frames unpacked through their outline masks, turned left to right when
// the object faces left ($8A73-$8BC4, $8C68, $8E95, $8EDD, $9A27).
(function (root) {
'use strict';
(root.SBGroups = root.SBGroups || {}).sprite = P => {
  const M = P.M;
  const neg = v => (-v) & 255;

  // draw_objects ($8A73): every object slot with bit 7 of its status ($02) and none of bit 5 or
  // bit 1 drawn (draw_object); draw_objects_de ($8A76) with the bits in D (none of) and E (any of)
  // given, draw_objects_bc ($8A79) with B slots from $5D and C given. C comes back as all the
  // slots' status bits together.
  P.def(0x8A73, 'draw_objects', r => P.draw_objects_de({ d: 0x20, e: 0x80, iy: r.iy }));
  P.def(0x8A76, 'draw_objects_de', r => P.draw_objects_bc({ b: 0x0A, c: 0, d: r.d, e: r.e, iy: r.iy }), false);
  P.def(0x8A79, 'draw_objects_bc', r => {
    let c = r.c, iy = r.iy;
    for (let h = 0x5D, b = r.b; b; b--, h = (h + 1) & 255) {
      const s = M[h << 8 | 2];
      c |= s;
      if (!(s & r.e)) continue;
      const o = P.draw_object({ h, d: r.d });
      if (o && o.iy !== undefined) iy = o.iy;
    }
    return { c, b: 0, iy, hl: 0x6702 };
  }, false);
  // draw_object ($8A90): object page H, if its status has none of D's bits and it overlaps the
  // window (overlaps_window) and is not the big picture (type $25): one being removed (bit 1 of
  // $20) goes (its status cleared and its byte at $68DB + $29 too, in page $68; then the creatures
  // of the lit areas are woken, spawn_seen, so another can take its slot) unless
  // it is alive (alive_bits); one dead and not between $A0 and $C7 in its $00 is not drawn.
  // Otherwise it is clipped to the window and drawn.
  P.def(0x8A90, 'draw_object', r => {
    const h = r.h, o = h << 8;
    if (M[o + 2] & r.d) return {};
    if (!P.overlaps_window({ h, d: 0x73 }).cf) return {};
    if (M[o + 0x1C] === 0x25) return {};
    if (M[o + 0x20] & 2) {
      M[o + 0x20] &= ~2;
      if (P.alive_bits({ h }).zf) {
        M[o + 2] = 0;
        const a = M[o + 0x29];
        if (!a) return {};
        M[0x6800 | ((0xDB + a) & 255)] = 0;
        return P.spawn_seen({ h: 0x68 });
      }
    } else {
      if (P.alive_bits({ h }).zf) return {};
      const t = M[o];
      if (t >= 0xA0 && t < 0xC8) return {};
    }
    return P.clip_and_draw({ h });
  }, false);
  // clip_and_draw ($8ACC): the object's part inside the window ($732A-$732D): the buffer column
  // it starts in ($8B86, page $5D on), the columns cut on its left (C), the columns to draw
  // ($8B88), its first buffer row ($8B85, row $4A plus its height above the operand at $8B15),
  // its frame's address ($18, on by $17 x $23), then its columns unpacked into the buffer one page
  // each, by unpack_masked, or by unpack_mirror from its last column back when it faces left (bit
  // 7 of $1B).
  P.def(0x8ACC, 'clip_and_draw', r => {
    const o = r.h << 8;
    let c = M[0x732A];
    const b = M[0x732B];
    let a = neg((c - M[o + 0x2A]) & 255);
    if (a & 0x80) a = 0;
    const e = a;
    M[0x8B86] = (a + 0x5D) & 255;
    if (M[o + 0x20] & 0x80) {
      const l = neg(M[o + 1]) >> 1;
      a = c ? (c + l) & 255 : l;
    } else {
      a = (c - M[o + 0x2A]) & 255;
      if (a & 0x80) a = 0;
    }
    c = a;
    a = neg((b - M[o + 0x2B]) & 255);
    if (!(a & 0x80)) a = 0;
    M[0x8B88] = (M[0x8C76] + a - e) & 255;
    M[0x8B85] = (neg((M[0x8B15] - M[o]) & 255) + 0x4A) & 255;
    let ix = P.w(o + 0x18);
    ix = (ix + P.mul8({ h: M[o + 0x17], e: M[o + 0x23] }).hl) & 0xFFFF;
    const mirror = !!(M[o + 0x1B] & 0x80);
    if (mirror) { c = (c + 1) & 255; a = ((M[o + 0x15] >> 1) - c) & 255; } else a = c;
    const s = P.clip_rows({ a, zf: !a, h: r.h, ix, mirror });
    if (s.iy !== undefined) return { iy: s.iy };
    let hl = s.hl, d = s.d, n = s.c;
    do {
      if (mirror) {
        P.unpack_mirror({ hl, de: d << 8 | s.e, b: s.b });
        hl = (hl + (0xFF00 | M[0x8B61])) & 0xFFFF;
      } else hl = P.unpack_masked({ hl, de: d << 8 | s.e, b: s.b }).hl;
      d = (d + 1) & 255;
      n = (n - 1) & 255;
    } while (n);
    return {};
  }, false);
  // clip_rows ($8B6A): the frame's column size (its $16 rotated right twice: half-groups of three
  // bytes) and step back ($8B61, minus a column's bytes), the start moved on A columns (unless Z),
  // then the rows cut at the buffer's top (row $4A) and bottom ($8D27 rows on) by clip_bottom. An
  // object wholly above the window is not drawn: the return to clip_and_draw is popped into IY
  // and it returns from draw_object.
  P.def(0x8B6A, 'clip_rows', r => {
    const o = r.h << 8;
    let a = M[o + 0x16];
    a = ((a >> 2) | (a << 6)) & 255;
    const b0 = a;
    const e1 = ((((a >> 1) | (a << 7)) & 255) + a) & 255;
    M[0x8B61] = neg(e1);
    let ix = r.ix;
    if (!r.zf) ix = (ix + P.mul8({ h: r.a, e: e1 }).hl) & 0xFFFF;
    let e = M[0x8B85];
    const d = M[0x8B86], c = M[0x8B88];
    a = (0x4A - e - 1) & 255;
    if (a & 0x80) {
      const res = P.clip_bottom({ a: 0x50, b: b0, e, l: 0 });
      return { hl: ix, ix, d, e, c, b: res.b, a: res.a };
    }
    a = (a + 1) & 255;
    e = 0x4A;
    const res = P.clip_bottom({ a: (a + 0x50) & 255, b: b0, e, l: a });
    if (((res.a - 1) & 0x80)) return { iy: r.mirror ? 0x8B58 : 0x8B41 };
    return { hl: ix, ix, d, e, c, b: res.b, a: (res.a - 1) & 255 };
  }, false);
  // clip_bottom ($8B94): the first value to blend ($8C1E = A, from $5B50) and how many to blend
  // ($8C13: the frame's rows less two and less L cut at the top, cut again where the buffer's
  // $8D27 rows end); B halved to groups of three bytes; A the rows less two and less L.
  P.def(0x8B94, 'clip_bottom', r => {
    M[0x8C1E] = r.a;
    let b = r.b;
    const a2 = (b * 2) & 255, a4 = a2 * 2;
    b = (b >> 1) | (a4 > 255 ? 0x80 : 0);
    const keep = ((a4 & 255) - 2 - r.l) & 255;
    let l = keep;
    const h = (keep + r.e) & 255;
    const t = (M[0x8D27] + 0x4A - h) & 255;
    if (t & 0x80) l = (t + l) & 255;
    M[0x8C13] = l;
    return { a: keep, b };
  }, false);
  // draw_at_732a ($8C68): the window's own place on the screen (screen_row_8828 from $732A and
  // $732C), then copy_cell.
  P.def(0x8C68, 'draw_at_732a', () => {
    const de = P.screen_row_8828({ a: M[0x732A], e: M[0x732C] }).de;
    return P.copy_cell({ de });
  });
  // alive_bits ($8E95): Z when bits 7 and 6 of the object's $20 are both set, or else bits 5
  // and 4; alive_bits_a ($8E98) tests A.
  P.def(0x8E95, 'alive_bits', r => P.alive_bits_a({ a: M[r.h << 8 | 0x20] }));
  P.def(0x8E98, 'alive_bits_a', r => {
    const a = r.a;
    if ((a & 0xC0) === 0xC0) return { zf: true, a: 0xC0, l: a };
    return { zf: (a & 0x30) === 0x30, a: a & 0x30, l: a };
  }, false);
  // mul8 ($8EDD): HL = H x E.
  P.def(0x8EDD, 'mul8', r => ({ hl: (r.h * r.e) & 0xFFFF, d: 0 }));
  // overlaps_window ($9A27): carry when the box at $2A-$2D of page D (the window at $732A, or
  // another object) overlaps the object at page H: column from and to, row from and to; a from
  // of 0 or from $81 sets no limit.
  P.def(0x9A27, 'overlaps_window', r => {
    const o = r.h << 8, w = r.d << 8;
    let t = (M[w + 0x2A] - 1) & 255;
    if (!(t & 0x80) && t >= M[o + 0x2B]) return { cf: false };
    if (M[w + 0x2B] < M[o + 0x2A]) return { cf: false };
    t = (M[w + 0x2C] - 1) & 255;
    if (!(t & 0x80) && t >= M[o + 0x2D]) return { cf: false };
    return { cf: M[w + 0x2D] >= M[o + 0x2C] };
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
