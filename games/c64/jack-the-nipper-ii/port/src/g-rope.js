// Touches and the ropes ($B354-$B721): which creatures Jack and what he threw touch this frame
// (find_touches), and the swinging ropes (type 1): Jack catches a rope as he jumps or falls into
// it, the view is warped to line him up with it, he swings with it, and up lets go into a jump.
// A liana caught in the same way starts a climb.
(function (root) {
'use strict';
const G = root.JackGroups = root.JackGroups || {};
G.rope = function (P) {
  const M = P.M, io = P.io;
  const vr = r => io.vicRead(r);
  const bit = x => M[0x9F2D + x];
  const fx = () => (M[0x02B5] & 0x0F) >> 1;
  const fy = () => (M[0x02B7] & 0x0F) >> 1;
  const fold = v => (v & 0x80 ? v ^ 0xFF : v) & 255;

  // find_touches ($B354): slot_hits for each slot from the frame's sprite collisions: bit 0 when
  // it touches Jack (unless it is exploding), bit 1 when it touches what he threw. With the shield
  // in the weapon pocket (item 8), only ropes, objects and platforms touch Jack.
  P.find_touches = function () {
    for (let x = 0; x < 6; x++) M[0x0358 + x] = 0;
    const c = M[0x02EB];
    if (c & 1) {
      for (let x = 0; x < 6; x++) {
        if (!(c & bit(x))) continue;
        const p = M[0x02BE + x];
        if (p >= 0xD6 && p < 0xDB) continue;
        M[0x0358 + x] = P.touches_jack({ x }).a;
      }
      if (M[0x045D] === 8) {
        for (let x = 0; x < 6; x++) { const t = M[0x0340 + x]; if (t !== 1 && t !== 2 && t !== 3) M[0x0358 + x] = 0; }
      }
    }
    if (c & 2) {
      for (let x = 0; x < 6; x++) if (c & bit(x)) M[0x0358 + x] = (M[0x0358 + x] + P.touches_thrown({ x }).a) & 255;
    }
  };
  // touches_jack ($B3D6) and touches_thrown ($B453): 1 (or 2) when slot X's sprite is within a box
  // of sprite 0 (or 1): the distances across and down folded to their size (a byte's bits turned
  // over when negative), the ninth bits' difference taking the borrow of the low bytes', against
  // limits that double for an expanded sprite.
  const near = (x, s, wide, tall, yes) => {
    const y = x * 2;
    M[0x02E9] = s ? (vr(0x10) & 2) >> 1 : vr(0x10) & 1;
    M[0x02EA] = vr(0x10) & bit(x) ? 1 : 0;
    const d = vr(2 * s) - vr(4 + y);
    M[0x02E6] = fold(d);
    M[0x02E7] = fold(M[0x02E9] - M[0x02EA] - (d < 0 ? 1 : 0));
    M[0x02E8] = fold(vr(2 * s + 1) - vr(5 + y));
    if (M[0x02E7]) return { a: 0 };
    if (M[0x02E6] >= (vr(0x1D) & bit(x) ? wide[1] : wide[0])) return { a: 0 };
    if (M[0x02E8] >= (vr(0x17) & bit(x) ? tall[1] : tall[0])) return { a: 0 };
    return { a: yes };
  };
  P.touches_jack = ({ x }) => near(x, 0, [0x14, 0x28], [0x18, 0x2C], 1);
  P.touches_thrown = ({ x }) => near(x, 1, [0x14, 0x2C], [0x12, 0x26], 2);

  // ropes_and_lianas ($B4D1): on a rope, the swing (swing_on_rope); otherwise, jumping or
  // falling down at a character's top edge, a liana in front of him catches him (catch_liana), and a
  // rope's sprite he touches catches him when he is $23 to $33 lines below its top.
  P.ropes_and_lianas = function () {
    if (M[0x02EC]) return P.swing_on_rope();
    const s = M[0x02C5];
    if (s !== 3 && s !== 4) return;
    if (!M[0x02B2] || fy()) return;
    P.catch_liana();
    for (let x = 0; x < 6; x++) {
      if (M[0x0340 + x] !== 1 || !(M[0x0358 + x] & 1)) continue;
      let r = x;
      if (M[0x0346 + x] !== 1) {
        M[0xB52B] = M[0x034C + x]; M[0xB532] = M[0x0352 + x];
        r = 0;
        while (!(M[0x0346 + r] === 1 && M[0x034C + r] === M[0xB52B] && M[0x0352 + r] === M[0xB532])) r = (r + 1) & 255;
      }
      return grab(r);
    }
  };
  const grab = function (x) {
    const d = (vr(0x01) - vr(5 + x * 2)) & 255;
    if (d < 0x23 || d >= 0x34) return;
    M[0x02EE] = d >> 3;
    M[0x02EF] = x;
    M[0x02EC] = 1; M[0x02F7] = 1;
    M[0x02BD] = 0x70;
    M[0x035E + x] = 7;
    M[0x02AF] = 0; M[0x02B0] = 0;
    const c = fx();
    if (c) { M[0x02B1] = 0; M[0x02AF] = c === 4 ? 8 : 4; }
    M[0x02F0] = 1;
  };

  // swing_on_rope ($B5A2): the frame after the catch, the view is warped to put Jack where the
  // rope's swing has him ($F44E by his height on it, $F4BE down); then each frame the view moves
  // with the rope's step ($F4CE, $F4DE across, $F54E, $F55E down). Up lets go: the view is warped
  // to the character's edge, then he jumps.
  P.swing_on_rope = function () {
    M[0x02BC] = M[0xFC26 + M[0x02C6]];
    if (M[0x02F0] === 1) {
      M[0x02F0]++;
      M[0x02CB] = 1; M[0x02F2] = 1;
      const x = M[0x02EF], y = x * 2;
      let col = (((vr(0x10) & bit(x) ? 256 : 0) + vr(4 + y)) >> 3) & 255;
      const f = M[0x036A + x];
      col = (col - (f >= 2 && f < 5 ? 5 : 4)) & 255;
      M[0x02ED] = col;
      M[0x02ED] = ((((vr(0x10) & 1 ? 256 : 0) + vr(0x00)) >> 3) - M[0x02ED]) & 255;
      const d = (M[0xF44E + ((M[0x02EE] * 16 + f) & 255)] - M[0x02ED]) & 255;
      if (d & 0x80) { M[0x02F3] = ((((d ^ 0xFF) + 1) & 255) * 8) & 255; M[0x02F4] = 0; }
      else { M[0x02F3] = (d * 8) & 255; M[0x02F4] = 1; }
      M[0x02F5] = M[0xF4BE + f];
      M[0x02F6] = 1;
      return;
    }
    if (M[0x02F1]) {
      M[0x02F1] = 0; M[0x02EC] = 0; M[0x02F7] = 0;
      P.start_jump();
      return;
    }
    M[0x02F0] = 0;
    if (!(io.ciaRead(0x00) & 1) && !fx()) {
      M[0x02F1] = 1; M[0x02CB] = 1; M[0x02F2] = 1;
      M[0x02F5] = fy(); M[0x02F6] = 0;
      return;
    }
    const x = M[0x02EF];
    if (M[0x035E + x] & 3) { M[0x02B0] = 0; return; }
    const f = M[0x036A + x];
    M[0x02B2] = M[0xF54E + f];
    M[0x02B0] = M[0xF55E + f];
    if (M[0x035E + x]) return;
    M[0x02B1] = M[0xF4CE + f];
    M[0x02AF] = M[0xF4DE + ((M[0x02EE] * 16 + f) & 255)];
  };

  // catch_liana ($B6D6): a liana's left edge in front of Jack (row 14) stops him and starts a
  // climb, the view first warped two half pixels to the left when it is a quarter way across a
  // tile.
  P.catch_liana = function () {
    const c = M[fx() ? 0x4642 : 0x4643];
    if (!P.is_liana_left({ a: c }).a) return;
    M[0x02AF] = 0; M[0x02B0] = 0;
    if (fx() === 2) { M[0x02CB] = 1; M[0x02F2] = 1; M[0x02F4] = 0; M[0x02F5] = 0; M[0x02F3] = 2; }
    M[0x02C5] = 2; M[0x02C4] = 0; M[0x02C8] = 0;
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
