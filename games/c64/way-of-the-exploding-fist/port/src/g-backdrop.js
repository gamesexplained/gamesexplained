// The four backdrops, unpacked over the bitmap and its colours ($17BB-$18E7, $1F1E-$1F5C).
(function (root) {
'use strict';
const N = root.FistNames;
root.FistGroups.backdrop = function (P) {
  const M = P.M, io = P.io;
  P.select_backdrop = () => {
    io.vicWrite(0x15, 0x3F);
    const b = M[N.stage] & 3;
    if (b === M[N.backdrop_shown]) return;
    M[N.backdrop_shown] = b;
    M[0x2FEC] = 3;                                 // the background colour irq_line90_bitmap sets
    P.clear_backdrop_bitmap();
    P.unpack_backdrop_colours();
    P.bitmap_unpack();
    M[0x2FEC] = 1;
  };
  P.clear_backdrop_bitmap = () => {
    for (let a = 0xE640; a < 0xF540; a += 256) { P.count('clear_page'); P.pace(); M.fill(0, a, a + 256); }
    P.setWord(0x1F2E, 0xF540);
  };
  // Backwards from the end of the stream, whose length is its first word: a count below $80 and as
  // many bytes, or $80 + a count and one byte for all of them; 0 ends it
  P.bitmap_unpack = () => {
    const head = P.word(N.backdrop_bitmap_ptrs + 2 * (M[N.stage] & 3));
    P.setWord(N.unpack_src, head + P.word(head));
    P.setWord(N.unpack_dst, 0xF53F);
    for (;;) {
      const c = M[P.word(N.unpack_src)];
      if (!c) return;
      if (c & 0x80) { P.unpack_bitmap_run(c & 0x7F); continue; }
      M[N.unpack_count] = c;
      P.unpack_dest_back(); P.unpack_src_back();
      const s = P.word(N.unpack_src), d = P.word(N.unpack_dst);
      P.count('unpack_literal'); P.count('unpack_byte', c);
      for (let y = c; y; y--) M[d + y] = M[s + y];
    }
  };
  P.unpack_bitmap_run = n => {
    M[N.unpack_count] = 1; P.unpack_src_back();
    M[N.unpack_count] = n; P.unpack_dest_back();
    const v = M[P.word(N.unpack_src) + 1], d = P.word(N.unpack_dst);
    P.count('unpack_run'); P.count('run_byte', n);
    for (let y = n; y; y--) M[d + y] = v;
  };
  P.unpack_dest_back = () => P.setWord(N.unpack_dst, P.word(N.unpack_dst) - M[N.unpack_count]);
  P.unpack_src_back = () => P.setWord(N.unpack_src, P.word(N.unpack_src) - M[N.unpack_count] - 1);

  // The colours, as nybbles, in three passes: colour RAM, the screen's high nybbles, its low ones
  P.unpack_backdrop_colours = () => {
    P.setWord(N.colour_src, P.word(N.backdrop_colour_ptrs + 2 * (M[N.stage] & 3)));
    M[N.colour_read_mask] = 0x0F;
    for (const [mask, to] of [[0xF0, 0xD8C8], [0x0F, 0xCCC8], [0xF0, 0xCCC8]]) {
      M[N.colour_write_mask] = mask;
      P.setWord(N.unpack_dst, to);
      P.unpack_nibble_pass();
    }
  };
  P.unpack_nibble_pass = () => {
    for (;;) {
      const c = P.read_packed_nibble();
      let n = c & 7;
      if (!n) return;
      if (n === c) while (n--) { P.read_packed_nibble(); P.write_packed_nibble(); }
      else { P.read_packed_nibble(); while (n--) P.write_packed_nibble(); }
    }
  };
  P.read_packed_nibble = () => {
    const s = P.word(N.colour_src);
    let v = M[s] & M[N.colour_read_mask], mask = 0xF0;
    if (M[N.colour_read_mask] & 0x80) { v >>= 4; mask = 0x0F; P.setWord(N.colour_src, s + 1); }
    M[N.colour_read_mask] = mask;
    return M[N.colour_nybble] = v;
  };
  // the mask is the nybble of the destination kept
  P.write_packed_nibble = () => {
    const d = P.word(N.unpack_dst), mask = M[N.colour_write_mask];
    M[N.colour_scratch] = P.rd(d) & mask;
    P.wr(d, M[N.colour_scratch] | (mask & 0x80 ? M[N.colour_nybble] : (M[N.colour_nybble] << 4) & 255));
    P.setWord(N.unpack_dst, d + 1);
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
