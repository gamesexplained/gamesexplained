// The edge walkers (the Sparx, in three pairs), the free roamers (the Spritz, two pairs) and the
// Sparx that chase the marker up its own line.
(function (root) {
'use strict';
root.QixGroups.enemies = function (P) {
  const M = P.M, io = P.io;
  const C3 = 0x150B, C1 = 0x150F, C2 = 0x1513;
  const U = 1, D = 2, L = 4, R = 8;                 // $1592-$1595
  // the address of the pixel at x,y in a plane (bank $E0, $60 or $20), left in $55/$56; returns it
  P.edge_addr = (x, y, bank = 0xE0) => {
    const p = P.word_at(0x123B + y, 0x1303 + y) + P.word_at(0x13CB + x, 0x146B + x);
    M[0x55] = p; M[0x56] = p >> 8 | bank;
    return P.word(0x55);
  };
  P.word_at = (lo, hi) => M[lo] | M[hi] << 8;
  const pixel = (x, y, bank) => M[P.edge_addr(x, y, bank)];
  const isEdge = (x, y) => { const m = M[C3 + (x & 3)]; return (pixel(x, y) & m) === m; };

  // ---- the loop's turn
  P.enemies_step = () => {
    if (!(M[0x1553] & 0x80)) { P.walker_pair_b(); P.check_death(); }
    if (!(M[0xBE] & 0x40)) { P.walker_pair_a(); P.check_death(); }
    if (!(M[0xBE] & 0x80)) { P.walker_pair_c(); P.check_death(); }
    if (M[0xBE] & 0x40) {
      io.vicWrite(0x1C, io.vicRead(0x1C) & 0x3F);
      if (M[0x9122]) { M[0x9122]--; return; }
      P.roam2_step();
    }
    if (M[0xBE] & 0x80) {
      io.vicWrite(0x1C, io.vicRead(0x1C) & 0xF3);
      if (M[0x9122]) M[0x9122]--; else P.spritz_step();
    }
  };

  // A sprite at the pixel $88,$89, which becomes its position ($8E,x): on the marker, the marker dies
  P.place_enemy_sprite = x => {
    const c = M[0x88] + 7 & 0x80, px = M[0x88], py = M[0x89];
    io.vicWrite(4 + x, (px + 7) * 2);
    io.vicWrite(5 + x, py + 0x28);
    io.vicWrite(0x10, io.vicRead(0x10) & M[0xA087 + x] | (c ? M[0xA093 + x] : 0));
    M[0x8E + x] = px; M[0x8F + x] = py;
    if ((px === M[0x0C] && py === M[0x0E]) || (px === M[0x0D] && py === M[0x0F])) M[0x1E] = 0xC0;
  };
  const show = (bits, multi) => { io.vicWrite(0x15, bits | io.vicRead(0x15)); if (multi) io.vicWrite(0x1C, bits | io.vicRead(0x1C)); };

  // ---- the pairs. Two walkers on one pixel going one way: the first turns round
  P.reverse_dir2 = a => ({ [U]: D, [D]: U, [L]: R, [R]: L }[a] || a);
  const sync = (p, q, dir) => () => {
    if (M[p] === M[q] && M[p + 1] === M[q + 1] && M[dir] === M[dir + 1]) M[dir] = P.reverse_dir2(M[dir + 1]);
  };
  P.walker_pair_a_sync = sync(0x98, 0x96, 0x85);
  P.walker_pair_b_sync = sync(0x94, 0x92, 0x83);
  P.walker_pair_c_sync = sync(0x90, 0x8E, 0x81);
  // a walker's turn: it waits out its delay, then steps
  const walk = (delay, pos, dir, step) => {
    let go = !M[delay];
    if (!go) go = --M[delay] === 0;
    M[0x88] = M[pos]; M[0x89] = M[pos + 1];
    if (go) M[dir] = P[step](M[dir]);
  };
  P.walker_pair_a = () => {
    if (M[0x0A] < M[0x91D5]) return;
    io.vicWrite(0x2D, 0); io.vicWrite(0x2E, 0);
    P.walker_pair_a_sync();
    walk(0x15C9, 0x98, 0x85, 'walker_step_cw'); P.place_enemy_sprite(10);
    walk(0x15CA, 0x96, 0x86, 'walker_step_ccw'); P.place_enemy_sprite(8);
    show(0xC0, true);
  };
  P.walker_pair_b = () => {
    if (M[0x0A] >= M[0x91D6]) {
      io.vicWrite(0x2B, 0); io.vicWrite(0x2C, 0);
      if (M[0x159B] & 0x80) {                       // they may take to the line
        const v = (io.vicRead(0x2B) & 15) === 7 ? 5 : 7;
        io.vicWrite(0x2B, v); io.vicWrite(0x2C, v);
        if (M[0x29] === M[0x94] && M[0x2A] === M[0x95]) M[0x6A] = 0x80;
        if (M[0x29] === M[0x92] && M[0x2A] === M[0x93]) M[0x6B] = 0x80;
      }
    }
    P.walker_b1_step();
    P.walker_b2_step();
    io.vicWrite(0x15, 0x30 | io.vicRead(0x15));
    const f = P.irq(0x159E) & 3;
    P.store(0x07FC, M[0x15A3 + f]); P.store(0x07FD, M[0x15AB + f]);
    io.vicWrite(0x1C, 0x30 | io.vicRead(0x1C));
  };
  P.walker_b1_step = () => {
    if (M[0x6A] & 0x80) return P.chaser_b1_step();
    P.walker_pair_b_sync();
    walk(0x15CB, 0x94, 0x83, 'walker_step_cw'); P.place_enemy_sprite(6);
  };
  P.walker_b2_step = () => {
    if (M[0x6B] & 0x80) return P.chaser_b2_step();
    walk(0x15CC, 0x92, 0x84, 'walker_step_ccw'); P.place_enemy_sprite(4);
  };
  P.walker_pair_c = () => {
    if (M[0x0A] < M[0x91D7]) return;
    io.vicWrite(0x29, 0); io.vicWrite(0x2A, 0);
    P.walker_pair_c_sync();
    if (M[0x15CD] < 2) M[0xBD] = 0;
    walk(0x15CD, 0x90, 0x81, 'walker_step_cw'); P.place_enemy_sprite(2);
    walk(0x15CE, 0x8E, 0x82, 'walker_step_ccw'); P.place_enemy_sprite(0);
    show(0x0C, true);
  };
  P.walkers_place = () => {
    const x = M[0x0206], y = M[0x0207];
    for (let a = 0x8E; a <= 0x98; a += 2) { M[a] = x; M[a + 1] = y; }
    M[0xB587] = x; M[0xB588] = y;
    M[0x81] = M[0x83] = M[0x85] = L; M[0x82] = M[0x84] = M[0x86] = R;
  };

  // ---- a step along the edge. The four pixels round a walker, by the way it faces: the one tried is
  // left at $8C/$8D
  const probe = (turn, keep, at, code) => () => {
    const t = turn[M[0x87]];
    if (!t) throw P.jump('fatal_error', { code, at });
    const x = M[0x88] + t[0] & 255, y = M[0x89] + t[1] & 255;
    M[0x8D] = y; M[0x8C] = x; M[keep] = x; M[keep + 1] = y;
    const v = pixel(x, y), i = x & 3;
    return { edge: (v & M[C3 + i]) === M[C3 + i], line: (v & M[C3 + i] & M[C1 + i]) !== 0 };
  };
  P.walk_left = probe({ [R]: [0, 1], [D]: [-1, 0], [L]: [0, -1], [U]: [1, 0] }, 0x9F15, 0xA3DD, 0x12);
  P.walk_right = probe({ [R]: [0, -1], [D]: [1, 0], [L]: [0, 1], [U]: [-1, 0] }, 0x9F11, 0xA410, 0x13);
  P.walk_ahead = probe({ [R]: [1, 0], [D]: [0, 1], [L]: [-1, 0], [U]: [0, -1] }, 0x9F13, 0xA443, 0x14);
  // one back from the pixel last tried: true when it has something on it
  P.walk_back = () => {
    const t = { [R]: [-1, 0], [D]: [0, -1], [L]: [1, 0], [U]: [0, 1] }[M[0x87]];
    let x = M[0x8C], y = M[0x8D];
    M[0x8A] = x; M[0x8B] = y;
    if (!t) throw P.jump('fatal_error', { code: 0x15, at: 0xA47A });
    x = x + t[0] & 255; y = y + t[1] & 255;
    M[0x8C] = x; M[0x8D] = y;
    return (pixel(x, y) & M[C1 + (x & 3)]) !== 0;
  };
  // the game turns down into down again, a slip; the way up, left and right turn round
  P.reverse_dir = () => ({ [U]: D, [D]: D, [L]: R, [R]: L }[M[0x87]] || M[0x87]);
  P.dir_towards = (x, y) => (x !== M[0x88] ? (x < M[0x88] ? L : R) : y < M[0x89] ? U : D);
  const arrive = (x, y) => { const d = P.dir_towards(x, y); M[0x87] = d; M[0x88] = x; M[0x89] = y; return d; };
  const stepper = (one, other) => dir => {
    M[0x87] = dir;
    if (P[one]().edge && !P.walk_back()) return arrive(M[0x8A], M[0x8B]);
    let turn = !P[other]().line;
    if (turn) M[0x87] = P.reverse_dir(); else turn = !P[one]().line;
    if (turn && P.walk_ahead().edge) return arrive(M[0x8C], M[0x8D]);
    if (P[other]().edge && !P.walk_back()) return arrive(M[0x8A], M[0x8B]);
    return P.walk_choose();
  };
  P.walker_step_ccw = stepper('walk_left', 'walk_right');
  P.walker_step_cw = stepper('walk_right', 'walk_left');
  // At a junction, the pixel nearest Qix 1. The third is compared by its x both times, a slip
  P.walk_distance = (x, y) => {
    const dx = Math.abs(x - M[0x0210]), h = ~Math.abs(y - M[0x0211]) & 255;
    M[0xA086] = dx;
    return { x: h - dx & 255, y: h >= dx ? 0x80 : 0 };
  };
  P.walk_choose = () => {
    for (let i = 0; i < 3; i++) { const d = P.walk_distance(M[0x9F11 + 2 * i], M[0x9F12 + 2 * i]); M[0x9F17 + 2 * i] = d.x; M[0x9F18 + 2 * i] = d.y; }
    let n = 0, x = M[0x9F17], y = M[0x9F18];
    if (y >= M[0x9F1A] && x >= M[0x9F19]) { n = 1; x = M[0x9F19]; y = M[0x9F1A]; }
    if (y >= M[0x9F1B] && x >= M[0x9F1B]) n = 2;
    const order = [['walk_left', 'walk_ahead', 'walk_right'], ['walk_ahead', 'walk_right', 'walk_left'], ['walk_right', 'walk_ahead', 'walk_left']][n];
    for (const w of order) if (P[w]().edge) break;
    return arrive(M[0x8C], M[0x8D]);
  };

  // ---- the Sparx on the line: two pixels a turn, and at the line's end the marker is theirs
  const chaser = (walker, at, sprite) => () => {
    if (P[walker]() || P[walker]()) M[0x1E] = 0x80;
    M[0x88] = M[at]; M[0x89] = M[at + 1];
    P.place_enemy_sprite(sprite);
  };
  P.chaser_b1_step = chaser('chaser_b1_walk', 0xADEC, 6);
  P.chaser_b2_step = chaser('chaser_b2_walk', 0xADEE, 4);

  // ---- the roamers: a pixel diagonally a turn, bouncing off what they touch. Twelve points round
  // each make a pattern of the walls it touches, and a table gives the new way from it
  const DIAG = { 1: [1, -1], 2: [1, 1], 4: [-1, 1], 8: [-1, -1] };
  const spawn = (pos, started, dir, way) => () => { const m = P.qix_midpoint(); M[pos] = m.x; M[pos + 1] = m.y; M[started] = 0x80; M[dir] = way; };
  P.spritz1_spawn = spawn(0x90, 0x1559, 0x81, 1);
  P.spritz2_spawn = spawn(0x8E, 0x1559, 0x82, 4);
  P.roam2a_spawn = spawn(0x98, 0x155A, 0x85, 1);
  P.roam2b_spawn = spawn(0x96, 0x155A, 0x86, 4);
  P.spritz1_wait = () => { M[0xBD] |= 0x80; M[0x1556] = M[0x9C56] = 3; };
  P.spritz2_wait = () => { M[0xBD] |= 0x40; M[0x1557] = M[0x9C57] = 4; };
  P.roam2a_wait = () => { M[0xBC] |= 0x80; M[0x1554] = 1; };
  P.roam2b_wait = () => { M[0xBC] |= 0x40; M[0x1555] = 2; };
  P.diag_offset = (x, y, a) => { const t = DIAG[a] || [0, 0]; return { x: x + t[0] & 255, y: y + t[1] & 255 }; };
  // r: the held-back flags and their bit, the two counters, which of the pair this is, its place
  const roam = r => {
    if (M[r.held] & r.bit) {
      if (--M[r.fine]) return;
      if (--M[r.slow]) return;
      M[r.held] &= ~r.bit;
      P[r.spawn]();
    }
    M[r.which] = r.second ? 0x80 : 0;
    const d = P.roam_next_dir(M[r.dir]);
    if (!d) { M[r.held] |= r.bit; M[r.slow] = 1; return; }
    M[r.dir] = d;
    const p = P.diag_offset(M[r.pos], M[r.pos + 1], d);
    M[0x88] = M[r.pos] = p.x; M[0x89] = M[r.pos + 1] = p.y;
    P.place_enemy_sprite(r.sprite);
    show(4 << r.sprite / 2);
  };
  P.spritz_step = () => {
    io.vicWrite(0x15, 0xF3 & io.vicRead(0x15));
    M[0x9E3C] = 0;
    if (!(M[0x1559] & 0x80)) { P.spritz1_spawn(); P.spritz1_wait(); P.spritz2_spawn(); P.spritz2_wait(); }
    roam({ held: 0xBD, bit: 0x80, fine: 0x9C56, slow: 0x1556, spawn: 'spritz1_spawn', which: 0x9E3F, dir: 0x81, pos: 0x90, sprite: 2 });
    roam({ held: 0xBD, bit: 0x40, fine: 0x9C57, slow: 0x1557, spawn: 'spritz2_spawn', which: 0x9E3F, second: true, dir: 0x82, pos: 0x8E, sprite: 0 });
  };
  P.roam2_step = () => {
    io.vicWrite(0x15, 0x3F & io.vicRead(0x15));
    M[0x9E3C] = 0x80;
    if (!(M[0x155A] & 0x80)) { P.roam2a_spawn(); P.roam2a_wait(); P.roam2b_spawn(); P.roam2b_wait(); }
    roam({ held: 0xBC, bit: 0x80, fine: 0xB682, slow: 0x1554, spawn: 'roam2a_spawn', which: 0x9E41, dir: 0x85, pos: 0x98, sprite: 10 });
    roam({ held: 0xBC, bit: 0x40, fine: 0xB683, slow: 0x1555, spawn: 'roam2b_spawn', which: 0x9E41, second: true, dir: 0x86, pos: 0x96, sprite: 8 });
  };
  const point = (i, first, which) => {
    const a = first - (M[which] & 0x80 ? 2 : 0);
    M[0x88] = M[a] + M[0x9E42 + i]; M[0x89] = M[a + 1] + M[0x9E4E + i];
    const x = M[0x88], y = M[0x89], k = x & 3;
    if ((pixel(x, y, 0x60) & M[C3 + k]) === M[C1 + k]) M[0x1E] = 0x80;
    M[0x56] = M[0x56] & 0x3F | 0xE0;
    const v = M[P.word(0x55)] & M[C3 + k];
    if (v && v !== M[C2 + k]) M[0x9E3E] |= M[0x9E5A + i];
  };
  P.roam_probe = i => { if (M[0x9E3C] & 0x80) P.roam_probe_alt(i); else point(i, 0x90, 0x9E3F); };
  P.roam_probe_alt = i => point(i, 0x98, 0x9E41);
  P.roam_next_dir = a => {
    M[0x9E3D] = a; M[0x9E3E] = 0;
    for (M[0x9D6A] = 0; M[0x9D6A] < 12; M[0x9D6A]++) P.roam_probe(M[0x9D6A]);
    return M[0x9E3E] ? P.roam_lookup() : M[0x9E3D];
  };
  P.roam_lookup = () => {
    const w = M[0x9E3E];
    for (let x = 0; x < 0x1C; x++) if (M[0x9E20 + x] === w) { const t = { 1: 0x9DB0, 2: 0x9DCC, 4: 0x9DE8, 8: 0x9E04 }[M[0x9E3D]]; return t ? M[t + x] : 0; }
    if (w === 0xFF) { M[0x154D] = 0x80; M[0x1E] = 0; }   // walls all round: a Spritz caught, for extra points
    return 0;
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
