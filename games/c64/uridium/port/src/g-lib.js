// The library at $B000: the stick and the keys, the sprites' work copy, text, copies and waits.
(function (root) {
'use strict';
const N = root.UridiumNames;
root.UridiumGroups.lib = function (P) {
  const M = P.M, io = P.io, vr = r => io.vicRead(r), vw = (r, v) => io.vicWrite(r, v);

  P.init_vars = () => {
    M[N.init_bc] = 1; M[N.init_bb] = 0x80; P.setWord(N.init_b7, 0x0010);
    M[N.cassette_flag] = 0; M[N.music_volume] = 5;
  };
  // both ports, or the one next_turn has put in both operands
  P.read_stick = () => {
    M[N.stick_v] = M[N.stick_h] = 0;
    io.ciaWrite(0, 0xFF);
    const v = io.read(P.word(0xB025)) & io.read(P.word(0xB028));
    if (!(v & 4)) M[N.stick_h] = 0xFF; else if (!(v & 8)) M[N.stick_h] = 1;
    if (!(v & 1)) M[N.stick_v] = 0xFF; else if (!(v & 2)) M[N.stick_v] = 1;
    M[N.fire] = v & 0x10;
  };
  P.read_keys = () => {
    const row = r => { io.ciaWrite(0, r); return io.ciaRead(1); };
    io.ciaWrite(2, 0xFF); io.ciaWrite(3, 0);
    let k = row(0xFE) & 0x78;
    k |= row(0xFD) & 0x80;
    if (!(row(0xBF) & 0x10)) k &= 0x7F;
    M[N.keys] = k | ((row(0xFF) | 0xE0) ^ 0xFF);
  };
  P.read_pause_keys = () => {
    M[N.pause_keys] = 0xFF;
    io.ciaWrite(0, 0xFF);
    if (!(io.ciaRead(1) & 8)) return;
    io.ciaWrite(0, 0x7F); const stop = io.ciaRead(1) | 0x7F;
    io.ciaWrite(0, 0xBF); M[N.pause_keys] = (io.ciaRead(1) | 0xF7) & stop;
  };

  // --- the sprites: one at a time, through the work copy at $02-$0E
  const masks = () => { const b = 1 << M[N.spr_num]; M[N.spr_mask] = b; M[N.spr_unmask] = ~b; return b; };
  const bit = (r, b, on) => vw(r, on ? vr(r) | b : vr(r) & ~b);
  P.sprite_get = () => {
    const n = M[N.spr_num], b = masks();
    M[N.spr_col] = vr(0x27 + n); M[N.spr_shape] = M[0x4BF8 + n];
    M[N.spr_x] = vr(2 * n); M[N.spr_y] = vr(2 * n + 1);
    M[N.spr_xhi] = vr(0x10) & b ? 0xFF : 0;
    M[N.spr_on] = vr(0x15) & b;
  };
  P.sprite_get_all = () => {
    P.sprite_get();
    const b = M[N.spr_mask];
    M[N.spr_expy] = vr(0x17) & b; M[N.spr_prio] = vr(0x1B) & b;
    M[N.spr_mc] = vr(0x1C) & b; M[N.spr_expx] = vr(0x1D) & b;
  };
  P.sprite_put_all = () => {
    const b = masks();
    vw(0x27 + M[N.spr_num], M[N.spr_col]);
    bit(0x1C, b, M[N.spr_mc]); bit(0x17, b, M[N.spr_expy]);
    bit(0x1D, b, M[N.spr_expx]); bit(0x1B, b, M[N.spr_prio]);
    P.sprite_put();
  };
  P.sprite_put = () => {
    const n = M[N.spr_num], b = masks();
    M[0x4BF8 + n] = M[N.spr_shape];
    vw(2 * n, M[N.spr_x]); vw(2 * n + 1, M[N.spr_y]);
    M[N.spr_xhi] &= 1;
    bit(0x10, b, M[N.spr_xhi]); bit(0x15, b, M[N.spr_on]);
  };
  P.sprite_from_record = at => {
    P.setWord(N.ptr_c, at);
    for (let y = 10; y >= 0; y--) M[N.spr_num + y] = M[at + y];
    P.sprite_put_all();
  };

  // --- rows of the screen or of its colours, from ptr_d
  P.fill_rows = (rows, v) => {
    M[N.spr_col] = v;
    let p = P.word(N.ptr_d);
    P.count('fill_row', rows);
    for (let n = rows * 40; n > 0; n--) P.wr(p++, v);
    P.setWord(N.ptr_d, p);
  };
  P.clear_playfield = v => { P.setWord(N.ptr_d, 0x48A0); P.fill_rows(21, v); };
  // n + 1 rows from ptr_d, each in the colour the table gives it, last first
  P.colour_rows = (at, table, n) => {
    P.setWord(N.ptr_d, at); P.setWord(N.ptr_c, table);
    for (let y = n; y >= 0; y--) P.fill_rows(1, M[table + y]);
    M[N.count] = 0xFF;
  };

  // --- text
  P.put_char = () => {
    const row = M[N.print_row], c = M[N.print_char];
    const p = ((M[N.row_hi + row] << 8 | M[N.row_lo + row]) + M[N.print_col]) & 0xFFFF;
    P.setWord(N.copy_dst, p);
    M[p] = c; M[p + 40] = c | 0x80; M[N.print_col]++;
    const wide = c & 0x7F;
    if (wide < 0x3A || wide >= 0x5A) return;
    M[p + 1] = wide + 0x20; M[p + 41] = wide + 0x20 | 0x80; M[N.print_col]++;
  };
  P.print_string = at => {
    P.setWord(N.string_ptr, at);
    M[N.print_row] = M[at];
    if (M[at] >= 0x18) return;
    M[N.print_col] = M[at + 1];
    let y = 2, c = M[at + 2] & 0x7F;
    for (;;) {
      M[N.print_index] = ++y;
      if ((y | c) & 0x80) return;
      M[N.print_char] = c; P.put_char();
      c = M[at + y];
    }
  };
  // four BCD bytes, the zeros in front as spaces
  P.print_score = () => {
    M[N.print_row] = 2; M[N.print_col] = M[0xB1B9];
    let lead = 0x30;
    const digit = (d, last) => { if (d || last) lead = 0; M[N.print_char] = d || lead; P.put_char(); };
    for (let i = 0; i < 4; i++) { digit(M[N.score + i] >> 4, false); digit(M[N.score + i] & 15, i === 3); }
    M[N.tmp0] = lead; M[N.tmp1] = 4;
  };
  P.volume_keys = () => {
    const k = M[N.keys];
    if ((M[N.frame] & 3) || (k & 0x40)) return;
    let v = M[N.music_volume];
    if (k & 0x80) { if (v < 15) v++; } else if (v) v--;
    M[N.music_volume] = v;
    M[0xB3C1] = v < 10 ? 0x30 : 1; M[0xB3C2] = v % 10;
    P.store(N.volume, v);
    P.print_string(N.str_volume);
  };

  // --- copies
  // y + 1 bytes, but 256 for y = 0
  P.copy_bytes = y => {
    const s = P.word(N.copy_src), d = P.word(N.copy_dst);
    M.copyWithin(d, s, s + (y ? y + 1 : 256));
  };
  P.copy_pages = x => {
    for (; x > 0; x--) { P.copy_bytes(0); M[N.copy_src_hi]++; M[N.copy_dst_hi]++; }
  };

  // --- waits
  P.delay = function* (y) { yield { cp: 0xB24A, own: 1284 * (y || 256) }; };
  P.wait_fire_release = function* () {
    M[N.count] = 8;
    do {
      P.read_stick();
      yield* P.delay(8);
      if (!M[N.fire]) M[N.count] = 8; else M[N.count]--;
    } while (M[N.count]);
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
