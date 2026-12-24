// The Qix: two points that wander and the line between them, with a trail of eight lines. A level
// with two Qix moves them by turns. Everything random in the game comes from random_range.
(function (root) {
'use strict';
root.QixGroups.qix = function (P) {
  const M = P.M, io = P.io;

  // ---- random numbers: two bytes stirred with CIA 1's timer and the raster line. The sum of CIA 2's
  // timer, the noise, CIA 1's timer and the line that the game makes first is thrown away
  P.random = () => P.random_range(0xFF);
  P.random_range = n => {
    M[0x1574] = n;
    io.sidRead(0x1B);
    let c = 1;
    const rol = v => { const w = v << 1 | c; c = v >> 7; return w & 255; };
    let a = rol(0xA5 ^ M[0x1571]) ^ io.ciaRead(4);
    M[0x1571] = a;
    a = rol(rol(rol(a))) ^ M[0x1572];
    a = a - (io.beam ? io.beam() : io.vicRead(0x12)) - (1 - c);
    c = a >= 0 ? 1 : 0;
    a = rol(a & 255) ^ io.ciaRead(4);
    M[0x1572] = a;
    M[0x1573] = M[0x1571] >> 5 & 2;
    c = (a & 2) !== M[0x1573] ? 1 : 0;
    M[0x1572] = rol(M[0x1572]); M[0x1571] = rol(M[0x1571]);
    return M[0x1572] % (n || 256);
  };
  // A new speed the other way from one whose sign is down (1 for negative): at least 2 more than $156C
  P.random_speed_pos = () => P.random_range(M[0x156C]) + M[0x156C] + 2 & 255;
  const down = (r, n) => r - M[0x156C] - n - (r < M[0x156C] ? 1 : 0) & 255;
  P.random_speed_neg = () => down(P.random_range(M[0x156C]), 2);
  P.negate_speed = neg => (neg ? P.random_speed_pos() : P.random_speed_neg());
  P.random_speed1 = neg => { const r = P.random_range(M[0x156C]); return neg ? r + M[0x156C] + 1 & 255 : down(r, 1); };
  const turned = r => (r >= 0x20 && r < 0x3F ? r : r & 3);
  P.new_turn_time = () => { M[0x0273] = turned(P.random()); P.qix_colour(); };
  P.qix_colour = () => { M[0xB1] = P.random() & 3; };
  P.qix_pattern = () => { M[0x4F] = M[0x98D7 + (M[0xB1] || 1)]; M[0x50] = 0xAA; };

  // ---- setting up
  P.qix_limits = () => { M[0xC2] = M[0x1575] + 2; M[0xC1] = M[0x1576] - 2; M[0xC0] = M[0x1577] + 2; M[0xBF] = M[0x1578] - 2; };
  P.qix_reset = () => {
    P.qix_limits();
    const n = M[0x156B];
    for (const a of [0xB5, 0xB6, 0xAF, 0xB0]) M[a] = n;
    M[0x9469] = 0;
    for (const a of [0x021E, 0x0228, 0x0232, 0x023C, 0x0246, 0x0250, 0x025A, 0x0264]) M.fill(0, a, a + n + 1);
    M[0x027A] = 0;
    const y = M[0xBF] >> 1, x = M[0xC1] >> 1;
    for (const a of [0x0228 + n, 0x0250 + n, 0x0289, 0x028D, 0x0210, 0x020C]) M[a] = y - 5;
    for (const a of [0x021E + n, 0x0246 + n, 0x0287, 0x028B, 0x0212, 0x020E]) M[a] = x - 5;
    for (const a of [0x023C + n, 0x0264 + n, 0x028A, 0x028E, 0x0211, 0x020D]) M[a] = y + 5;
    for (const a of [0x0232 + n, 0x025A + n, 0x0288, 0x028C, 0x0213, 0x020F]) M[a] = x + 5;
    M[0xC3] = M[0xC4] = P.random_speed_pos();
    M[0xC7] = M[0xC8] = P.random_speed_pos();
    M[0xCB] = M[0xCC] = P.random_speed_neg();
    M[0xCF] = M[0xD0] = P.random_speed_neg();
  };

  // ---- the moves. An endpoint goes by its speed; at the limits, or turned back by a claimed edge
  // (turn), the speed is reversed and pulled towards the marker, and the point stays
  const go = (pos, speed, lo, hi, reverse, pull, turn) => {
    if (!turn) { const v = M[pos] + M[speed] & 255; if (v >= M[lo] && v < M[hi]) return v; }
    M[speed] = reverse(M[speed] >> 7) + M[pull];
    P.new_turn_time();
    return M[pos];
  };
  // the second endpoint follows the first: brought nearer in fives while they are 30 apart or more
  const near = (v, to) => {
    for (;;) {
      const gap = v >= to ? v - to : to - v;
      if (gap < M[0x156F] || gap < M[0x1570]) return v;
      v = (v >= to ? v - M[0x156E] : v + M[0x156E]) & 255;
    }
  };
  const up = s => P.negate_speed(s), across = s => P.random_speed1(s);
  P.qix1_move_y1 = turn => { M[0xD4] = go(0x0289, 0xC7, 0xC0, 0xBF, up, 0x0274, turn); };
  P.qix1_move_x1 = turn => { M[0xD3] = go(0x0287, 0xC3, 0xC2, 0xC1, across, 0x0275, turn); };
  P.qix1_move_y2 = turn => { M[0xD6] = near(go(0x028A, 0xCF, 0xC0, 0xBF, up, 0x0274, turn), M[0xD4]); };
  P.qix1_move_x2 = turn => { M[0xD5] = near(go(0x0288, 0xCB, 0xC2, 0xC1, across, 0x0275, turn), M[0xD3]); };
  P.qix2_move_y1 = turn => { M[0xD4] = go(0x028D, 0xC7, 0xC0, 0xBF, up, 0x0276, turn); };
  P.qix2_move_x1 = turn => { M[0xD3] = go(0x028B, 0xC3, 0xC2, 0xC1, across, 0x0277, turn); };
  P.qix2_move_y2 = turn => { M[0xD6] = near(go(0x028E, 0xCF, 0xC0, 0xBF, up, 0x0276, turn), M[0xD4]); };
  P.qix2_move_x2 = turn => { M[0xD5] = near(go(0x028C, 0xCB, 0xC2, 0xC1, across, 0x0277, turn), M[0xD3]); };

  // ---- the lines
  const segment = () => { P.line_begin(M[0xD3], M[0xD4]); P.line_to(M[0xD5], M[0xD6]); };
  P.draw_qix_line = () => { M[0xB3] = 0x80; segment(); };
  P.erase_segment = () => { M[0xB3] = 0; segment(); };
  // the line at one end of a trail, into $D3-$D6 as far as its bytes are not 0; true when none is
  P.trail_line = (x, y1, y2, x1, x2) => (M[0xD4] = M[y1 + x]) && (M[0xD6] = M[y2 + x]) && (M[0xD3] = M[x1 + x]) && (M[0xD5] = M[x2 + x]);
  const TRAIL1 = [0x0228, 0x023C, 0x021E, 0x0232], TRAIL2 = [0x0250, 0x0264, 0x0246, 0x025A];
  P.erase_trail1 = () => { if (P.trail_line(M[0xB5], ...TRAIL1)) P.erase_segment(); };
  P.erase_trail2 = () => { if (P.trail_line(M[0xB6], ...TRAIL2)) P.erase_segment(); };

  // ---- one step of a Qix. Q lists where each keeps its own
  const Q1 = { line: 0x0287, speeds: 0x027B, turn: 0x0271, index: 0xB5, last: 0xAF, trail: TRAIL1, at: [0x0210, 0x0212, 0x0211, 0x0213], pullX: 0x0275, pullY: 0x0274, erase: 'erase_trail1',
    y1: 'qix1_move_y1', y2: 'qix1_move_y2', x1: 'qix1_move_x1', x2: 'qix1_move_x2', check: 'qix1_check_line', store: 'qix1_store_line' };
  const Q2 = { line: 0x028B, speeds: 0x027F, turn: 0x0272, index: 0xB6, last: 0xB0, trail: TRAIL2, at: [0x020C, 0x020E, 0x020D, 0x020F], pullX: 0x0277, pullY: 0x0276, erase: 'erase_trail2',
    y1: 'qix2_move_y1', y2: 'qix2_move_y2', x1: 'qix2_move_x1', x2: 'qix2_move_x2', check: 'qix2_check_line', store: 'qix2_store_line' };
  const SPEEDS = [0xC3, 0xCB, 0xC7, 0xCF];         // $027B-$027E: across and down, by endpoint
  const stepOf = q => {
    P[q.erase]();
    M[0xD3] = M[q.line]; M[0xD5] = M[q.line + 1]; M[0xD4] = M[q.line + 2]; M[0xD6] = M[q.line + 3];
    SPEEDS.forEach((a, i) => { M[a] = M[q.speeds + i]; });
    M[q.turn]--;
    if (M[q.turn] & 0x80) {
      M[q.turn] = turned(P.random()) & M[0x6F];
      if (q === Q1) {                               // the hum: one sound for a short time, one for a long
        const s = M[q.turn] < 4 ? 3 : 4, same = s === M[0x8812];
        M[0x8812] = s;
        if (!same) P.play_sfx(s);
      }
      for (const a of [0xC7, 0xCF]) if (P.random() >= 0x40) M[a] = P.negate_speed(M[a] >> 7);
      for (const a of [0xC3, 0xCB]) if (P.random() >= 0x40) M[a] = P.random_speed1(M[a] >> 7);
    }
    P[q.y1](); P[q.y2](); P[q.x1](); P[q.x2]();
    P.qix_colour(); P.qix_pattern();
    P[q.check]();
    const i = M[q.index], [y1, y2, x1, x2] = q.trail;
    M[q.line] = M[x1 + i] = M[q.at[0]] = M[0xD3];
    M[q.pullX] = M[0xD3] < M[0x31] ? M[0x6E] : M[0x6D];
    M[q.line + 1] = M[x2 + i] = M[q.at[1]] = M[0xD5];
    M[q.line + 2] = M[y1 + i] = M[q.at[2]] = M[0xD4];
    M[q.pullY] = M[0xD4] < M[0x32] ? M[0x6E] : M[0x6D];
    M[q.line + 3] = M[y2 + i] = M[q.at[3]] = M[0xD6];
    M[q.last] = i;
    SPEEDS.forEach((a, k) => { M[q.speeds + k] = M[a]; });
    M[q.index]--;
    if (M[q.index] & 0x80) M[q.index] = M[0x156B];
    M[0x0270] = 0;
  };
  P.qix_step = () => {
    if (M[0xBB] & 0x80 && !(M[0x027A] & 0x80)) return P.qix2_step();
    M[0x027A] = 0;
    stepOf(Q1);
  };
  P.qix2_step = () => { M[0x027A] = 0x80; stepOf(Q2); };

  // The new line against the claimed edges: the path of each endpoint, all of its move first, then
  // the part across and the part down, each turned back alone when it meets an edge. The line itself
  // last: one that still crosses an edge is given up for the oldest line of the trail
  const crosses = (x0, y0, x1, y1) => { P.line_begin(x0, y0); P.line_to(x1, y1); return M[0x0285] & 0x80; };
  const checkOf = (q, slip) => {
    const [ox1, ox2, oy1, oy2] = [0, 1, 2, 3].map(i => () => M[q.line + i]);
    M[0x0286] = 0x80;
    if (crosses(ox2(), oy2(), M[0xD3], M[0xD4])) {
      if (crosses(ox2(), oy2(), M[0xD3], oy1())) { P[q.x1](true); P[q.x1](); }
      if (crosses(ox2(), oy2(), ox1(), M[0xD4])) { P[q.y1](true); P[q.y1](); }
    }
    if (crosses(ox1(), oy1(), M[0xD5], M[0xD6])) {
      // Qix 2's test reads Qix 1's y here, the game's slip
      if (crosses(ox1(), oy1(), M[0xD5], slip ? M[0x028A] : oy2())) { P[q.x2](true); P[q.x2](); }
      if (crosses(ox1(), oy1(), ox2(), M[0xD6])) { P[q.y2](true); P[q.y2](); }
    }
    P[q.store]();
    if (M[0x0285] & 0x80) {
      P.new_turn_time();
      const i = M[q.index], [y1, y2, x1, x2] = q.trail;
      M[0xD3] = M[x1 + i]; M[0xD5] = M[x2 + i]; M[0xD4] = M[y1 + i]; M[0xD6] = M[y2 + i];
      M[q.turn] = 0;
    }
    M[0x0286] = 0;
    P[q.store]();
  };
  P.qix1_check_line = () => checkOf(Q1, false);
  P.qix2_check_line = () => checkOf(Q2, true);
  const store = q => { M[q.line] = M[0xD3]; M[q.line + 2] = M[0xD4]; M[q.line + 1] = M[0xD5]; M[q.line + 3] = M[0xD6]; P.draw_qix_line(); };
  P.qix1_store_line = () => store(Q1);
  P.qix2_store_line = () => store(Q2);

  // The middle of a Qix's line, where the Spritz appear: with two Qix, of each by turns
  P.qix_midpoint = () => {
    M[0x9C58] ^= 0x80;
    const a = !(M[0x9C58] & 0x80) && M[0xBB] & 0x80 ? 0x020C : 0x0210;
    const mid = (p, q) => (p >= q ? (p - q >> 1) + q : (q - p >> 1) + (q - p & 1) + p) & 255;
    return { x: mid(M[a], M[a + 2]), y: mid(M[a + 1], M[a + 3]) };
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
