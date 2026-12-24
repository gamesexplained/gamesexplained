// The marker: moving on the edges, drawing a line, and the Fuse and other walkers that follow the line.
(function (root) {
'use strict';
root.QixGroups.marker = function (P) {
  const M = P.M, io = P.io;
  const C3 = 0x150B, C1 = 0x150F, C2 = 0x1513, CLEAR = 0x1517;

  // the pixel at x,y in the $E000 plane, its address in $55/$56
  P.pixel_addr = (x, y) => { M[0x42] = x; M[0x43] = y; return M[P.edge_addr(x, y)] & M[C3 + (x & 3)]; };
  P.test_pixel2 = (x, y) => P.pixel_addr(x, y) === M[C1 + (x & 3)];

  // ---- the sprite, which also makes the candidate ($0206,$0207) the marker's place
  P.marker_sprite = () => {
    const x = M[0x0206], y = M[0x0207];
    io.vicWrite(0, (x + 7) * 2);
    io.vicWrite(0x10, io.vicRead(0x10) & 0xFE | (x + 7 & 0x80 ? 1 : 0));
    io.vicWrite(1, y + 0x28);
    io.vicWrite(0x15, 1 | io.vicRead(0x15));
    io.vicWrite(0x1C, io.vicRead(0x1C) & 0xFE);
    M[0x07F8] = 0x21;
    M[0x31] = x; M[0x32] = y;
  };
  P.marker_move = () => { M[0x11] = 0x80; P.marker_sprite(); };
  P.marker_place = () => {
    const x = M[0x31], y = M[0x32];
    for (const [a, b] of [[0x0206, 0x0207], [0x29, 0x2A], [0x0C, 0x0E], [0x0D, 0x0F], [0xADEA, 0xADEB]]) { M[a] = x; M[b] = y; }
    P.marker_sprite();
    P.walker_pair_a();
    for (const a of [0x9A, 0x9B, 0x6A, 0x6B]) M[a] = 0;
    M[0x5F] = 0x10; M[0x1558] = 0x80;
    M[0x8B08] = 0; P.store(0x5D, 0); M[0x027A] = 0; M[0x1E] = 0;
    M[0xAB] = 0; M[0x15C8] = 0; M[0x2B] = 0; P.store(0x2E, 0); M[0x52] = 0; M[0x9C] = 0; M[0x8B0B] = 0;
  };
  P.marker_reset = () => {
    const x = M[0x29], y = M[0x2A];
    M[0x0206] = M[0x31] = x; M[0x0207] = M[0x32] = y;
    M[0x0A] = 0; M[0x91D8] = 0; M[0x1E] = 0;
    P.draw_status();
  };

  // ---- a step along the edges
  P.marker_step = () => {
    if (!(M[0x2B] & 0x80)) return P.marker_step_slow();
    M[0x52] = M[0x9C] = (M[0x9B] & 0x80 && M[0x9C]) || P.irq(0x2E);
    if (!(M[0x52] & 0x0F)) { if (M[0x31] !== M[0x29] || M[0x32] !== M[0x2A]) M[0x5E] = 0x80; return; }
    P.draw_step();
  };
  const WAYS = [[8, 'marker_try_right'], [4, 'marker_try_left'], [1, 'marker_try_up'], [2, 'marker_try_down']];
  P.marker_step_slow = () => {
    M[0x2B] = 0;
    M[0x52] = M[0x9C] = (M[0x9A] & 0x80 && M[0x9C]) || P.irq(0x2E);
    if (!(M[0x52] & 0x0F)) return;
    if (!(M[0x9A] & 0x80)) { M[0x29] = M[0xADEA] = M[0x31]; M[0x2A] = M[0xADEB] = M[0x32]; }
    M[0x0206] = M[0x31]; M[0x0207] = M[0x32];
    M[0x27] = (M[0x52] & 0x10) << 3;
    M[0x11] = 0;
    for (const [bit, go] of WAYS) {
      M[0x8CC5] = bit;
      if (!(M[0x52] & bit)) continue;
      P[go]();
      if (M[0x11] & 0x80) { M[0x9A] ^= 0x80; break; }
    }
    M[0x9D] ^= 0x80;                                // the last two places, by turns
    const i = M[0x9D] & 0x80 ? 1 : 0;
    M[0x0C + i] = M[0x31]; M[0x0E + i] = M[0x32];
  };
  // One pixel that way: not taken between two pixels of colour 1, a line or filled ground on both sides
  const tryWay = (dx, dy, dir) => () => {
    if (dx) M[0x0206] += dx; else M[0x0207] += dy;
    P.line_walkers_reset(M[0x0206], M[0x0207], dir);
    if (dx) { M[0x15]--; M[0x16]++; M[0x14] += dx; } else { M[0x12]--; M[0x13]++; M[0x17] += dy; }
    if (P.test_pixel2(M[0x12], M[0x15]) && P.test_pixel2(M[0x13], M[0x16])) return;
    P.marker_check_edge();
  };
  P.marker_try_right = tryWay(1, 0, 8);
  P.marker_try_left = tryWay(-1, 0, 4);
  P.marker_try_up = tryWay(0, -1, 1);
  P.marker_try_down = tryWay(0, 1, 2);
  // On the edge the marker goes there. On open ground with nothing round it, fire begins a line
  P.marker_check_edge = () => {
    const x = M[0x0206], v = P.pixel_addr(x, M[0x0207]);
    if (v) { if (v === M[C3 + (x & 3)]) P.marker_move(); return; }
    if (M[0x9A] & 0x80) return;
    if (P.pixel_addr(M[0x12], M[0x15]) || P.pixel_addr(M[0x13], M[0x16])) return;
    const w = P.pixel_addr(M[0x14], M[0x17]);
    if (w && w !== M[C3 + (M[0x14] & 3)]) return;
    if (M[0x27] & 0x80) { M[0x2B] = 0x80; M[0x33] = 0x80; M[0x8B08] = 2; }
  };

  // ---- a step of a line: two pixels, or with fire held one call in two
  P.draw_step = () => {
    M[0x33] ^= 0x80;
    if (M[0x33] & 0x80 && !(M[0x154D] & 0x80) && !M[0x8B08] && M[0x52] & 0x10) return;
    if (!(M[0x9B] & 0x80)) {
      M[0x0206] = M[0x31]; M[0x0207] = M[0x32];
      P.draw_advance();
      M[0x0C] = M[0x0206]; M[0x0E] = M[0x0207];
      if (M[0x28] & 0x80) return P.draw_end(0);
      if (!(M[0x11] & 0x80)) return stuck();
      P.draw_advance();
      M[0x0D] = M[0x0206]; M[0x0F] = M[0x0207];
      if (!(M[0x28] & 0x80) && !(M[0x11] & 0x80)) return stuck();
      M[0x0206] = M[0x0C]; M[0x0207] = M[0x0E];
      P.draw_end(0x80);
      if (M[0x155B] & 0x80) M[0x5F] = 8;
      if (!(M[0x28] & 0x80)) return;
    }
    M[0x0206] = M[0x0D]; M[0x0207] = M[0x0F];
    if (!(M[0x27] & 0x80) && !(M[0x154D] & 0x80)) M[0x23] = 0x80;
    P.draw_end(0);
  };
  const stuck = () => { M[0x5E] = 0x80; M[0x9A] = 0; };
  P.draw_end = a => { M[0x9B] = a; P.plot_line_pixel(); M[0x5E] = 0; M[0x9A] = 0; };
  P.draw_advance = () => {
    M[0x11] = 0;
    const held = M[0x52], x = M[0x0206], y = M[0x0207];
    M[0x27] = (held & 0x10) << 3;
    const way = [8, 4, 1, 2].find(b => held & b);
    if (!way) return stuck();
    M[0x9E] = way;
    const dx = way === 8 ? 1 : way === 4 ? -1 : 0, dy = way === 2 ? 1 : way === 1 ? -1 : 0;
    const nx = x + dx & 255, ny = y + dy & 255;
    M[0x0206] = nx; M[0x0207] = ny;
    M[0x14] = x + 2 * dx; M[0x17] = y + 2 * dy;
    if (dx) { M[0x12] = M[0x13] = nx; M[0x15] = ny + 1; M[0x16] = ny - 1; } else { M[0x15] = M[0x16] = ny; M[0x12] = nx - 1; M[0x13] = nx + 1; }
    P.draw_check();
  };
  // The Qix on the new pixel or beside it is death; the marker's own line stops the step; the edge
  // completes the line
  P.draw_check = () => {
    const x = M[0x0206], v = P.pixel_addr(x, M[0x0207]), k = x & 3;
    const dead = () => { M[0x1E] = 0x80; M[0x28] = 0; M[0x5E] = 0; M[0x11] = 0; };
    if (v) {
      if (v === M[C3 + k]) { M[0x5E] = 0; M[0x28] = 0x80; } else { if (v === M[C2 + k]) dead(); return; }
    }
    for (const [a, b] of [[0x13, 0x16], [0x12, 0x15], [0x14, 0x17]]) {
      const w = P.pixel_addr(M[a], M[b]), i = M[a] & 3;
      if (w === M[C2 + i]) return dead();
      if (w === M[C1 + i]) return;
    }
    M[0x11] = 0x80;
  };
  P.plot_line_pixel = () => {
    const x = M[0x0206], y = M[0x0207], v = P.pixel_addr(x, y), k = x & 3;
    if (v === M[C1 + k]) { M[0x0206] = M[0x31]; M[0x0207] = M[0x32]; return P.marker_sprite(); }
    if (v !== M[C3 + k]) {
      if (v === M[C2 + k]) { M[0x1E] = 0x80; M[0x28] = 0; M[0x5E] = 0; M[0x8B0B] = 0; return; }
      const lo = M[0x55], hi = M[0x56];
      for (const h of [hi, hi & 0x7F, hi & 0x3F]) { const p = h << 8 | lo; M[p] = M[p] & M[CLEAR + k] | M[C1 + k]; }
    }
    P.marker_sprite();
  };

  // ---- the walkers along the line, from the corner where it left the edge
  const WALKERS = [0xADE8, 0xADEC, 0xADEE, 0xADF0, 0xADF2, 0xADF4, 0xADF6];
  P.line_walkers_reset = (x, y, dir) => {
    for (const a of WALKERS) { M[a] = x; M[a + 1] = y; }
    M[0x12] = M[0x13] = M[0x14] = x; M[0x15] = M[0x16] = M[0x17] = y;
    for (let a = 0xADFC; a <= 0xAE02; a++) M[a] = dir;
  };
  // Each returns true at the end of the line, where it leaves its place to what the last pixel tried
  // left in the registers, as the game does
  const walker = (at, dir) => () => {
    const w = P.line_walk_step(M[at], M[at + 1], M[dir]);
    M[dir] = w.a; M[at] = w.x; M[at + 1] = w.y;
    return w.end;
  };
  P.fuse_walk = walker(0xADE8, 0xADFC);
  P.chaser_b1_walk = walker(0xADEC, 0xADFD);
  P.chaser_b2_walk = walker(0xADEE, 0xADFE);
  P.tracer1_walk = walker(0xADF0, 0xADFF);
  P.tracer2_walk = walker(0xADF2, 0xAE00);
  P.tracer3_walk = walker(0xADF4, 0xAE01);
  P.tracer4_walk = walker(0xADF6, 0xAE02);
  const TRY = { 1: [0xADFB, -1], 2: [0xADFB, 1], 4: [0xADFA, -1], 8: [0xADFA, 1] };
  P.walk_try = dir => {
    const [a, d] = TRY[dir];
    M[a] += d;
    const r = P.on_line_test(dir);
    if (r.end) M[a] -= d;
    return r;
  };
  P.on_line_test = dir => {
    const x = M[0xADFA], y = M[0xADFB], v = M[P.edge_addr(x, y, 0x60)];
    if ((v & M[C3 + (x & 3)]) !== M[C1 + (x & 3)]) return { a: dir, x: x & 3, y: 0, end: true };
    M[0xAE03] = dir;
    return { a: dir, x, y, end: false };
  };
  const ONWARD = { 1: [1, 4, 8], 2: [2, 4, 8], 4: [4, 1, 2], 8: [8, 1, 2] };
  P.line_walk_step = (x, y, dir) => {
    M[0xADFA] = x; M[0xADFB] = y; M[0xAE03] = 0;
    let r;
    for (const d of ONWARD[dir] || [1, 2, 4, 8]) { r = P.walk_try(d); if (!r.end) break; }
    if (!ONWARD[dir]) {
      if (r.end) throw P.jump('fatal_error', { code: 0x11, at: 0xAED1 });
      M[0xADFC] = M[0xAE03];
    }
    return r;
  };

  // ---- the Fuse: it burns along the line while the marker stands still
  P.fuse_tick = () => {
    M[0x155B] = 0;
    if (!(M[0x8B0B] & 0x80)) {
      if (!(M[0x5E] & 0x80)) return P.fuse_off();
      P.fuse_sprite();
      P.play_sfx(10);
      M[0x5F]--;
      if (!(M[0x5F] & 0x80)) return;
    }
    M[0x5F] = 0;
    P.fuse_step();
    M[0x155B] = 0x80;
    if (M[0xB7] >= 0x0B) M[0x8B0B] = 0x80;          // from level 11 it does not go out again
  };
  P.fuse_off = () => { M[0x8B0B] = 0; io.vicWrite(0x15, io.vicRead(0x15) & 0xFD); P.play_sfx(11); };
  P.fuse_step = () => { if (P.fuse_advance()) M[0x1E] = 0x80; else P.fuse_advance(); };
  P.fuse_advance = () => {
    if (P.fuse_walk()) { M[0x1E] = 0x80; return true; }
    const x = M[0xADEA] = M[0xADE8], y = M[0xADEB] = M[0xADE9], p = P.edge_addr(x, y, 0);
    M[p] = M[p] & M[CLEAR + (x & 3)] | M[C2 + (x & 3)];
    P.fuse_sprite();
    return false;
  };
  P.fuse_sprite = () => {
    const x = M[0xADEA], y = M[0xADEB];
    io.vicWrite(2, (x + 7) * 2);
    io.vicWrite(0x10, io.vicRead(0x10) & 0xFD | (x + 7 & 0x80 ? 2 : 0));
    io.vicWrite(3, y + 0x28);
    io.vicWrite(0x15, 2 | io.vicRead(0x15));
  };

  // ---- a death: the line and the last lines of the Qix taken off the screen
  P.unwind_trail = () => {
    while (M[0xADF6] !== M[0x29] || M[0xADF7] !== M[0x2A]) { P.unwind_pixel(); if (P.tracer4_walk()) return; }
  };
  P.unwind_pixel = () => {
    const x = M[0xADF6], y = M[0xADF7], k = x & 3, p = P.edge_addr(x, y, 0x20), lo = M[0x55];
    M[0x57] = M[0x59] = lo; M[0x58] = M[0x56] | 0x60; M[0x5A] = M[0x58] | 0xE0;
    const q = P.word(0x57), r = P.word(0x59), m = M[C3 + k];
    if ((M[p] & m) === m || (M[q] & m) !== M[C1 + k]) return;
    M[p] &= M[CLEAR + k]; M[r] &= M[CLEAR + k];
  };
  P.unwind_line = () => {
    const n = M[0x156B], keep = M[0x2000];
    for (let i = n; i >= 0; i--) {
      P.erase_trail1(); P.erase_trail2();
      for (const a of [0xB5, 0xB6]) { M[a]--; if (M[a] & 0x80) M[a] = n; }
    }
    M[0x8F23] = 0xFF;
    M[0x2000] = keep;
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
