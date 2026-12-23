// The drawing: the spies, shifted to the pixel and masked over a copy of the room, the objects, the
// string, the monitors going off, and the tables they all use.
(function (root) {
'use strict';
(root.SpyGroups = root.SpyGroups || {}).draw = P => {
const { M, T, V } = P, neg = v => (v & 0x80) !== 0;
const LO = V.lines_lo, HI = V.lines_hi, BACK = V.back_hi, MASK = V.mask;
const CLEAN_WHITE = 0xEE60, CLEAN_BLACK = 0xEDA0;  // the clean copy of a shared room, by monitor
// the column a place in the room is drawn at: the middle, 57, and the perspective's offset
const perspective = (zp, ax, z) => {
  P.point(zp, T.perspective_lo, T.perspective_hi, neg(ax) ? -ax & 0xFF : ax);
  const d = M[P.ptr(zp) + z];
  return 0x39 + (neg(ax) ? -d : d) & 0xFF;
};
P.room_to_column = (ax, z) => { M[V.at_z] = z; M[V.at_x] = ax; return perspective(0xE5, ax, z); };

// In a shared room the back spy goes into the backdrop first, and the front one over it
P.draw_spies = x => {
  const f = M[V.front];
  if (neg(f)) return P.draw_lone_spy(x);
  if (f !== M[V.front_was]) {                      // they have changed places: the backdrop under the new front spy is cleaned
    M[V.front_was] = f;
    M[0xCB] = M[V.box_left + f]; M[0xCC] = M[V.box_right + f]; M[0xCD] = M[V.box_top + f]; M[0xCE] = M[V.box_bottom + f];
    M[0x0D] = 7;
    M[0x0E] = M[V.floor + f] >= 0x64 ? 0xFF : M[V.floor + f];
    P.restore_box(f, f);
  }
  if (x === f) return;
  P.setPtr(T.draw_src_lo, BACK);
  M[T.draw_mask_operand] = 7;
  P.setPtr(T.backdrop_tab_lo, M[V.floor + x] >= 0x64 ? CLEAN_BLACK : CLEAN_WHITE);
  M[0xCB] = M[V.box_left + x]; M[0xCC] = M[V.box_right + x]; M[0xCD] = M[V.box_top + x]; M[0xCE] = M[V.box_bottom + x];
  P.spy_screen_box(x);
  P.draw_spy_shape(x);
  M[0xCB] = Math.min(M[0xCB], M[V.box_left + x]);
  M[0xCC] = Math.max(M[0xCC], M[V.box_right + x]);
  P.spy_screen_box(f);
  if (M[V.box_right + f] >= M[0xCB] && M[0xCC] >= M[V.box_left + f]) {   // the front spy's box widened over the back one's
    const l = M[V.box_left + f] - M[0xCB], r = M[0xCC] - M[V.box_right + f];
    if (l > 0) { M[0x0D] = l << 3; M[0xD2] += l; M[0xD0] -= l << 3; }
    if (r > 0) M[0xD3] += r;
  }
  if (!M[0x242]) P.set_draw_backdrop(f);
  M[0x0D] = 0xFF;
  P.restore_box(f ^ 1, f);
};
P.draw_lone_spy = x => { P.spy_screen_box(x); P.set_draw_backdrop(x); };
P.set_draw_backdrop = x => {
  P.setPtr(T.draw_src_lo, HI);
  M[T.draw_mask_operand] = 0xFF;
  P.setPtr(T.backdrop_tab_lo, BACK);
  P.draw_spy_shape(x);
};
// A spy's box on the screen, in bytes across: $D0 its left as an offset into the line, $D2 and $D3
// the bytes his old box had beyond it on either side, $D8 its width
P.spy_screen_box = x => {
  M[V.row] = M[V.screen_y + x] = M[V.depth + x] + M[V.floor + x] + M[V.height + x];
  const c = perspective(0x1F, M[V.across + x], M[V.depth + x]);
  M[0xDD] = M[V.screen_x + x] = c;
  P.point(0x1F, T.frame_hdr_lo, T.frame_hdr_hi, M[V.frame + x]);
  const wide = M[P.ptr(0x1F)];
  M[0xD4] = c - (wide >> 1);
  const l = M[0xD4] >> 2;
  M[0xD2] = l > M[V.box_left + x] ? l - M[V.box_left + x] : 0;
  M[V.box_left + x] = l;
  M[0xD0] = l - M[0xD2] << 3;
  M[0xD5] = M[0xD4] + wide;
  const r = M[0xD5] >> 2;
  M[0x0D] = r;
  M[0xD3] = r < M[V.box_right + x] ? M[V.box_right + x] - r : 0;
  M[V.box_right + x] = r;
  M[0xD8] = r - l + 1;
};
P.draw_spy_shape = x => {
  M[0x0F] = M[T.clip_skip] = M[0xD6] = M[0xD7] = 0;
  M[0xEC] = M[V.clip_bottom + x] || 0xBF;
  P.clip_at_door(x);
  const hdr = P.ptr(0x1F), top = M[V.row] - 0x0C + M[hdr + 2] & 0xFF;
  M[0xDC] = top;
  if (top > M[V.box_top + x]) { M[0x0F] = top - M[V.box_top + x] - 1; M[0xDC] = M[V.box_top + x]; P.restore_rows(); }
  M[V.box_top + x] = M[0xDC];
  M[0xBC] = M[hdr + 3];
  const strips = M[hdr + 1];
  for (let i = 0; i < strips; i++) {
    M[0x0F] = M[hdr + 4 + 2 * i];
    M[0x0D] = M[0xD4] & 3;
    M[0xBD] = M[hdr + 5 + 2 * i];
    P.draw_strip(M[0xBD]);
  }
  M[0xDE] = 0;
  const end = M[0xDC];
  if (end < M[V.box_bottom + x]) { M[0x0F] = M[V.box_bottom + x] - end - 1; P.restore_rows(); }
  M[V.box_bottom + x] = end;
};
// While he walks through a side door, what lies beyond its frame is left out
P.clip_at_door = x => {
  const l = M[V.clip_left + x], r = M[V.clip_right + x];
  if (l) {
    const d = l - M[0xD4];
    if (d < 0) return;
    M[0x0D] = d;
    M[0xD6] = M[T.door_clip_mask_left + (l & 3)];
    let y = d + 1;
    if (M[0xD6]) { y = d - M[T.door_clip_skip_left + (l & 3)]; if (y <= 0) return; }
    const n = M[T.door_clip_steps + y];
    M[T.clip_skip] = n; M[0xD2] += n; M[0xD8] -= n;
  } else if (r) {
    const d = M[0xD5] - r;
    if (d < 0) return;
    M[0x0D] = d;
    M[0xD7] = M[T.door_clip_mask_right + (r & 3)];
    let y = d + 1;
    if (M[0xD7]) { M[0xD8]--; y = d - M[T.door_clip_skip_right + (r & 3)]; if (y <= 0) return; }
    const n = M[T.door_clip_steps + y];
    M[0xD3] += n; M[0xD8] -= n;
  }
};
P.restore_rows = () => { M[0xBD] = 0; M[0x0D] = 0; M[0xDA] = 4; P.strip_lines(0); };
P.draw_strip = n => {
  const size = M[T.spy_shape_size + 2 * n];
  M[0xDA] = size >> 2;
  if (M[0xBC] === 2) { M[0x10] = (size & 3) ^ 3; M[0x0D] = M[0x0D] - M[0x10] & 3; }
  P.strip_lines(n);
};
// The lines of a strip: each the backdrop's bytes, masked, with the shape's, shifted by 0 to 3 pixels
P.strip_lines = n => {
  const sh = M[0x0D];
  P.point(0xE1, T.shift_tab_lo1, T.shift_tab_hi1, sh);
  P.point(0xE3, T.shift_tab_lo2, T.shift_tab_hi2, sh);
  P.face_shape(n);
  P.point(T.shape_data_lo, T.spy_shape_lo, T.spy_shape_hi, n);
  const near = P.ptr(0xE1), over = P.ptr(0xE3), shape = P.ptr(T.shape_data_lo), src = P.ptr(T.draw_src_lo), back = P.ptr(T.backdrop_tab_lo),
    and = M[T.draw_mask_operand], left = M[0xD2], right = M[0xD3], wide = M[0xD8], maskL = M[0xD6], maskR = M[0xD7], size = M[0xDA], skip = M[T.clip_skip];
  let rows = M[0x0F] + 1, at = 0, line = M[0xDC], drawn = 0;
  for (; rows > 0; rows--, line = line + 1 & 0xFF) {
    if (line >= M[0xEC]) continue;
    drawn++;
    const lo = M[LO + line] & and, to = lo | M[src + line] << 8, from = lo & 7 | M[back + line] << 8;
    let y = M[0xD0], c = 0;
    const next = () => { y += 8 + c; c = y >> 8; y &= 0xFF; };
    for (let i = 0; i < left; i++) { M[to + y] = M[from + y]; next(); }
    for (let i = 0; i <= size; i++) M[0xED + i] = M[shape + (at++ & 0xFF)];
    M[0xEE + size] = 0;
    c = 0;
    let carry = skip ? M[over + M[0xEC + skip]] : 0, mask = maskL, x = skip, v = 0;
    for (let left8 = wide << 24 >> 24; ;) {      // a width clipped below nothing draws one byte
      const b = M[0xED + x];
      v = M[near + b] | carry;
      if (mask) v &= mask;
      carry = M[over + b];
      M[to + y] = M[from + y] & M[MASK + v] | v;
      next(); x++;
      mask = 0;
      if (--left8 < 0) break;
      if (left8 === 0) { if (!maskR) break; mask = maskR; }
    }
    for (let i = 0; i < right; i++) { M[to + y] = M[from + y]; next(); }
  }
  M[0xDC] = line; M[0x0F] = 0xFF;
  P.count('line', drawn); P.count('shape_byte', drawn * (size + 1)); P.count('spy_byte', drawn * Math.max(1, (wide << 24 >> 24) + (maskR ? 1 : 0))); P.count('side_byte', drawn * (left + right));
};
P.face_shape = n => {
  if (n < 1 || M[0xBC] === M[V.facing_now + n]) return;
  M[V.facing_now + n] = M[0xBC];
  P.mirror_shape(M[0xBD]);
};
P.mirror_shape = n => {
  P.point(0xE5, T.spy_shape_lo, T.spy_shape_hi, n);
  const a = P.ptr(0xE5), w = (M[T.spy_shape_size + 2 * n] >> 2) + 1, rows = M[T.spy_shape_rows + 2 * n] + 1;
  P.count('mirror_pair', (w + 1 >> 1) * rows);
  for (let r = 0; r < rows; r++) {
    for (let i = r * w, j = i + w - 1; i <= j; i++, j--) { const b = M[a + j]; M[a + j] = M[V.mirrored + M[a + i]]; M[a + i] = M[V.mirrored + b]; }
  }
  M[V.drawn] = 1;
};

// ---- erasing: boxes copied from the backdrop
P.restore_box = (x, y) => {
  M[0xD0] = M[0xCB] << 3;
  M[0xD2] = M[0xCC] - M[0xCB];
  M[0xCD] = Math.min(M[0xCD], M[V.box_top + x]);
  M[0xCE] = Math.max(M[0xCE], M[V.box_bottom + x]);
  if (neg(M[0x0D]) && M[V.box_right + y] >= M[0xCB] && M[0xCC] >= M[V.box_left + y] && M[0xCE] >= M[V.box_top + y]) {
    const above = M[V.box_top + y] - M[0xCD];      // all but the front spy's lines
    if (above > 0) P.restore_lines(M[0xCD], above);
    if (M[0xCE] >= M[V.box_bottom + y]) P.restore_lines(M[V.box_bottom + y], M[0xCE] - M[V.box_bottom + y] + 1);
    return;
  }
  P.restore_lines(M[0xCD], M[0xCE] - M[0xCD] + 1);
};
P.restore_lines = (line, rows) => {
  const and = M[0x0D], screen = neg(and), n = M[0xD2] + 1, clean = neg(M[0x0E]) ? CLEAN_BLACK : CLEAN_WHITE;
  let c = 0;
  for (; rows > 0; rows--, line = line + 1 & 0xFF) {
    const lo = M[LO + line] & and, to = lo | M[(screen ? HI : BACK) + line] << 8, from = lo & 7 | M[(screen ? BACK : clean) + line] << 8;
    let y = M[0xD0];
    for (let i = 0; i < n; i++) { M[to + y] = M[from + y]; y += 8 + c; c = y >> 8; y &= 0xFF; }
    P.count('box_line'); P.count('box_byte', n);
  }
  M[0xDC] = line; M[0x0F] = 0xFF;
};
P.bake_spy = x => {                                // his figure made part of the picture behind
  M[0xD0] = M[V.box_left + x] << 3;
  M[0xD2] = M[V.box_right + x] - M[V.box_left + x];
  let c = 0;
  const n = M[0xD2] + 1;
  for (let line = M[V.box_top + x]; ; line++) {
    const lo = M[LO + line], from = lo | M[HI + line] << 8, to = lo & 7 | M[BACK + line] << 8;
    let y = M[0xD0];
    for (let i = 0; i < n; i++) { M[to + y] = M[from + y]; y += 8 + c; c = y >> 8; y &= 0xFF; }
    P.count('baked_byte', n);
    if (line >= M[V.box_bottom + x]) { M[0xDC] = line + 1; break; }
  }
  M[0x0F] = 0xFF;
};
P.restore_room = x => {                            // the whole picture: nine rows of 200 bytes
  const from = x < 1 ? 0x2E10 : 0x3710, to = x < 1 ? 0x4290 : 0x5190;
  for (let r = 0; r < 9; r++) M.copyWithin(to + 0x140 * r, from + 0x100 * r, from + 0x100 * r + 200);
};
const rows = (line, src, dst) => {
  for (let r = 0; r < 9; r++, line += 8) {
    const from = M[LO + line] & (src === HI ? 0xFF : 7) | M[src + line] << 8, to = M[LO + line] & 7 | M[dst + line] << 8;
    M.copyWithin(to, from, from + 256);
  }
  M[0x0D] = 0;
};
P.copy_shared_backdrop = () => (M[V.host] === 0 ? rows(0x10, BACK, CLEAN_WHITE) : rows(0x70, BACK, CLEAN_BLACK));
P.save_backdrop = line => rows(line, HI, BACK);
P.save_both_backdrops = () => { P.save_backdrop(0x10); P.save_backdrop(0x70); };

// ---- the gun's string
P.redraw_string = x => {
  const old = [0xA0, 0xA4, 0xA8, 0xAC], now = [0x9E, 0xA2, 0xA6, 0xAA], tied = [0x204, 0x206, 0x208, 0x20A];
  const copy = (from, to) => from.forEach((a, i) => { M[to[i] + x] = M[a + x]; });
  if (M[0xA0 + x] !== 0xFF) {
    P.draw_line(x + 2, 0);
    if (M[0x9E + x] === 0xFF) { copy(tied, old); P.draw_line(x + 2, 0); }
  }
  if (M[0x9E + x] !== 0xFF) {
    const handX = M[0xA6 + x], handY = M[0xAA + x];
    copy(tied, now);
    P.draw_line(x, 8);
    M[0x9E + x] = M[0x208 + x]; M[0xA2 + x] = M[0x20A + x]; M[0xA6 + x] = handX; M[0xAA + x] = handY;
    P.draw_line(x, 8);
  }
  copy(now, old);
  M[V.drawn] = 1;
};
P.draw_line = (x, how) => {
  M[0xB5] = how; M[0xB3] = M[0x9E + x]; M[0xB4] = M[0xA2 + x];
  let dx = M[0xA6 + x] - M[0x9E + x], dy = M[0xAA + x] - M[0xA2 + x];
  if (dx < 0) { dx = -dx; M[0xB5] |= 1; }
  if (dy < 0) { dy = -dy; M[0xB5] |= 2; }
  M[0xAE] = dx + 1; M[0xAF] = dy + 1;
  if (M[0xAE] < M[0xAF]) { [M[0xAE], M[0xAF]] = [M[0xAF], M[0xAE]]; M[0xB5] |= 4; }
  M[0xB0] = M[0xB1] = M[0xB2] = 0;
  while (M[0xB0] < M[0xAE] && M[0xB1] < M[0xAF]) {
    P.plot_line_point();
    P.count('point');
    M[0xB2] += M[0xAF];
    if (M[0xB2] >= M[0xAE]) { M[0xB2] -= M[0xAE]; M[0xB1]++; }
    M[0xB0]++;
  }
};
P.plot_line_point = () => {
  const how = M[0xB5];
  let px = M[0xB0], py = M[0xB1];
  if (how & 4) [px, py] = [py, px];
  px = M[0xB3] + (how & 1 ? -px : px) & 0xFF;
  py = M[0xB4] + (how & 2 ? -py : py) & 0xFF;
  P.setPtr(0xE5, M[LO + py] | M[HI + py] << 8);
  P.setPtr(0xE7, M[LO + py] & 7 | M[BACK + py] << 8);
  const y = (px & 0xFC) << 1 & 0xFF;
  if (how & 8) M[P.ptr(0xE5) + y] |= M[T.line_pixel + (px & 3)]; else M[P.ptr(0xE5) + y] = M[P.ptr(0xE7) + y];
};

// ---- the furniture, the doors and the traps' pictures
P.draw_object_shape = (x, n) => { M[0x11] = M[0x12] = 0; P.draw_shape(x, n); };
P.draw_shape = (x, n) => {
  M[0x0D] = n;
  const inRoom = M[0xEB] !== 0;                    // into the backdrop, not the screen
  let line = M[V.at_z] + M[V.floor + x] + M[T.object_shape_dy + n] + M[0x12] & 0xFF;
  M[0xD0] = ((perspective(0x21, M[V.at_x], M[V.at_z]) + M[T.object_shape_dx + n] & 0xFC) << 1) + M[0x11];
  const wide = M[0xD8] = M[T.object_shape_width + n], high = M[T.object_shape_height + n] + 1;
  P.point(inRoom ? T.object_bdata_lo : T.object_data_lo, T.object_shape_lo, T.object_shape_hi, n);
  const shape = P.ptr(inRoom ? T.object_bdata_lo : T.object_data_lo);
  let c = 0;
  for (let r = 0, at = 0; r < high; r++, line = line + 1 & 0xFF) {
    const lo = M[LO + line], from = lo & 7 | M[BACK + line] << 8, to = inRoom ? from : lo | M[HI + line] << 8;
    let y = M[0xD0];
    for (let i = 0; i < wide; i++) { const v = M[shape + (at++ & 0xFF)]; M[to + y] = M[from + y] & M[MASK + v] | v; y += 8 + c; c = y >> 8; y &= 0xFF; }
  }
  P.count('object_line', high); P.count('object_byte', wide * high);
  M[0xDC] = line; M[0x0F] = 0xFF; M[0xD9] = 0;
};

// ---- a monitor going off, in eight passes of a widening pattern
P.monitor_off = function* () {
  const gone = M[V.host] ^ 1;
  M[V.colour + gone] = 2;
  M[0x0D] = 0x0F; M[0x0C] = 1; M[0x0F] = 0x10;
  do {
    P.wipe_monitor();
    yield* P.delay(0x1C);
    M[0x0F]++; M[0x0C] += 2; M[0x0D] -= 2;
  } while (!neg(M[0x0D]));
  P.monitor_edges();
  M[0x0E] = 0;
  P.blank_trail(gone);
};
P.wipe_monitor = () => {
  for (let r = 0, line = M[V.host] ? 0x10 : 0x70; r < 9; r++, line += 8) {
    const at = M[LO + line] | M[HI + line] << 8;
    for (let y = M[0x0F], odd = false; y < 0xD8; odd = !odd) { M[at + y] = 0; P.count('wiped'); y = y + M[odd ? 0x0C : 0x0D] & 0xFF; }
  }
};
P.monitor_edges = () => {
  const line = M[V.host] ? 0x24 : 0x84;
  for (let i = 0; i < 0x31; i++) {
    const at = M[LO + line + i] | M[HI + line + i] << 8;
    M[at + 8] = M[at + 8] & 0xFC | 1;
    M[at + 0xD8] = M[at + 0xD8] & 0x3F | 0x40;
  }
};

// ---- the tables, built at the start of every game
P.build_tables = () => {
  const pairs = v => [v & 3, v >> 2 & 3, v >> 4 & 3, v >> 6];
  for (let v = 0; v < 256; v++) {
    const p = pairs(v);
    M[MASK + v] = p.reduce((m, q, i) => m | (q ? 0 : 3 << 2 * i), 0);
    M[V.mirrored + v] = p[0] << 6 | p[1] << 4 | p[2] << 2 | p[3];
    // each byte shifted right by 0 to 3 pixels, and the bits pushed out
    [0x400, 0x500, 0xFC00, 0xFD00].forEach((a, s) => { M[a + v] = v >> 2 * s; });
    [0xF200, 0xF300, 0xF400, 0xF500].forEach((a, s) => { M[a + v] = v << 8 - 2 * s; });
  }
  for (let line = 0; line < 200; line++) {
    const a = 0x4000 + 0x140 * (line >> 3) + (line & 7);
    M[LO + line] = a; M[HI + line] = a >> 8;
    M[BACK + line] = 0x2E;
  }
  for (let i = 0; i < 0x48; i++) { M[0xEE10 + i] = 0x2E + (i >> 3); M[0xEE70 + i] = 0x37 + (i >> 3); }
  M[0x0D] = 0x37;
  P.setPtr(0xE5, 0x4000 + 25 * 0x140);
};
};
})(typeof window !== 'undefined' ? window : globalThis);
