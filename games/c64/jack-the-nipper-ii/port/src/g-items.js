// What Jack carries and rides ($C0F7-$C247, $C7AE-$CEC3): the two pockets (0, the naughty
// pocket, used ducking; 4, the weapon pocket), throwing and shooting, the shield, picking things
// up, and the two mine carts that carry him along a fixed path.
(function (root) {
'use strict';
const G = root.JackGroups = root.JackGroups || {};
G.items = function (P) {
  const M = P.M, io = P.io;
  const vr = r => io.vicRead(r), vw = (r, v) => io.vicWrite(r, v & 255);
  const inc = a => (M[a] = (M[a] + 1) & 255);
  const solid = a => P.is_solid({ a }).a;
  const ptr = () => P.w(0x09);
  const setPtr = v => P.sw(0x09, v & 0xFFFF);
  // sprite 1's x moved by d, its ninth bit turned over when the low byte wraps
  const moveX1 = d => {
    const v = vr(0x02) + d;
    vw(0x02, v);
    if (v > 255 || v < 0) vw(0x10, vr(0x10) ^ 2);
  };
  const atView = (y, x, lo, hi) => M[0x02B7] === (y & 255) && M[0x02B8] === y >> 8 && M[0x02B6] === x &&
    M[0x02B5] >= lo && M[0x02B5] < hi;

  // ride_path ($C0F7): a mine cart ride (1 or 2, from pick_up) starts its path (3 or 4); each
  // step of the path from $F72E or $F7D7 gives the view's speeds across and down, the way down
  // and the frames it lasts. The stick turns Jack; at $FF he gets out.
  P.ride_path = function () {
    const s = M[0x046F];
    if (!s) return;
    if (s === 1) { M[0x046F] = 3; M[0x02B1] = 0; M[0x02C5] = 0; return pathStep(0xF72E); }
    if (s === 2) { M[0x046F] = 4; M[0x02B1] = 1; M[0x02C5] = 0; return pathStep(0xF7D7); }
    const j = io.ciaRead(0x00) & 0x0C;
    if (j !== 0x0C) M[0x02C6] = (j ^ 0x0C) >> 3;
    P.ride_picture();
    if (inc(0x0472) !== M[0x0471]) return;
    M[0x0472] = 0;
    return pathStep(M[0x046F] === 4 ? 0xF7D7 : 0xF72E);
  };
  const pathStep = t => {
    const x = (M[0x0470] * 4) & 255;
    inc(0x0470);
    const v = M[t + x];
    if (v === 0xFF) {
      M[0x046F] = 0; M[0x02AF] = 0; M[0x02B0] = 0; M[0x02C4] = 0; M[0x02C8] = 0; M[0x02CA] = 0; M[0x02F7] = 0;
      M[0x02BC] = M[0xFC20 + M[0x02C6]];
      return;
    }
    M[0x02AF] = v; M[0x02B0] = M[t + 1 + x]; M[0x02B2] = M[t + 2 + x]; M[0x0471] = M[t + 3 + x];
  };
  // ride_picture ($C1C7): Jack in the cart, by his facing and whether the track climbs or dips.
  P.ride_picture = function () {
    const f = M[0x02C6], still = !M[0x02B0], down = M[0x02B2];
    const [level, up, dn] = f ? [0xA1, 0xA2, 0xA0] : [0xB9, 0xBA, 0xB8];
    M[0x02BC] = still ? level : M[0x046F] === 4 ? (down ? up : dn) : (down ? dn : up);
  };

  // use_item ($C7CE): fire uses the weapon pocket, or the naughty pocket while he ducks; the item's
  // handler from $C7AE, its address set into the call's own operand. Riding, only items 8 and 10.
  P.use_item = function () {
    if (M[0x045D] !== 8 && !M[0x0461]) {
      if (io.ciaRead(0x00) & 0x10) return;
      M[0x0464] = M[0x02C5] === 5 ? 0 : 4;
    }
    const it = M[0x0459 + M[0x0464]];
    if (!it) return;
    if (M[0x046F] && it !== 8 && it !== 0x0A) return;
    const i = (it * 2) & 255;
    M[0xC822] = M[0xC7AE + i]; M[0xC823] = M[0xC7AF + i];
    P.ITEMS[it]();
  };
  const throwHere = (y, x, lo, hi) => () => { if (atView(y, x, lo, hi)) P.throw_item(); };
  const throwIt = () => P.throw_item();
  // 4 ($CC5E): thrown only at one place. 6 ($CC86): used at one place once $04B5 is 2. 14
  // ($CD1F): used at one place. 13 ($CD0A): with item 12 in the weapon pocket, that goes.
  const item6 = () => {
    if (M[0x04B5] !== 2 || !atView(0x0250, 0x22, 0xA8, 0xD8)) return;
    M[0x04A2] = 1; P.clear_pocket();
  };
  const item13 = () => {
    if (!M[0x0461]) {
      if (M[0x045D] !== 0x0C) return;
      P.clear_pocket_x({ x: 4 });
    }
    P.throw_item();
  };
  const item14 = () => {
    if (!atView(0x0320, 0x18, 0x90, 0xB0)) return;
    M[0x04A3] = 1; P.clear_pocket();
  };
  P.ITEMS = [null, null, null, null, throwHere(0x0270, 0x11, 0xD0, 0xF0), throwIt, item6, () => P.shoot(),
    () => P.shield(), throwIt, throwIt, throwIt, throwIt, item13, item14, throwIt];

  // throw_item ($C829): standing, walking or ducking, the item leaves from his hand as sprite 1
  // (its height and picture from $C8BB), with a screen pointer at $09 to find walls.
  P.throw_item = function () {
    if (M[0x03C7]) return;
    if (M[0x0461]) return P.thrown_flight();
    if (M[0x03CD] || M[0x03DE]) return;
    const st = M[0x02C5];
    if (st !== 0 && st !== 1 && st !== 5) return;
    M[0x0461] = 1;
    if (!M[0x046F]) { M[0x02C5] = 7; M[0x02C4] = 0; }
    M[0x0462] = 0;
    const x = (M[0x0459 + M[0x0464]] * 2) & 255;
    vw(0x02, vr(0x00) + 8);
    vw(0x03, vr(0x01) - M[0xC8BB + x]);
    vw(0x10, vr(0x10) & 0xFD);
    M[0x02BD] = M[0xC8BC + x];
    vw(0x28, 0x0C);
    M[0x0463] = M[0x02C6];
    setPtr(M[0x0463] ? 0x45F2 : 0x45F3);
    return P.thrown_flight();
  };
  // thrown_flight ($C8DB): the arc from $F69E (four bytes a step: across, down's size and way, and
  // the pointer's moves), bouncing off a wall; after 36 steps it drops four lines a frame. On
  // ground, or below the playfield, it lands. Item $61 landing on the block $F9 is a trick.
  P.thrown_flight = function () {
    const s = M[0x0461];
    if (s === 0x80) return land();
    if (s === 0xFF) {
      M[0x02BD] = M[0xAF1B + M[0x0462]];
      if (inc(0x0462) === 0x15) { M[0x0461] = 0; P.clear_pocket(); }
      return;
    }
    if ((vr(0x02) & 7) === 4 && solid(M[ptr() + (M[0x0463] ? 2 : 0)])) M[0x0463] ^= 1;
    const c = M[ptr() + 0x29];
    if (!M[0x02FE] && M[0x02BD] === 0x61 && c === 0xF9) {
      M[0x04AF] = 1; M[0x046D] = 1; inc(0x046E);
      return land();
    }
    if (solid(c) || vr(0x03) >= 0xCC) return land();
    if (M[0x0461] === 2) {
      vw(0x03, vr(0x03) + 4);
      if (inc(0x0462) === 2) { M[0x0462] = 0; setPtr(ptr() + 0x28); }
      return;
    }
    const x = (M[0x0462] * 4) & 255;
    if (!M[0x0463]) { moveX1(-M[0xF69E + x]); setPtr(ptr() - M[0xF6A0 + x]); }
    else { moveX1(M[0xF69E + x]); setPtr(ptr() + M[0xF6A0 + x]); }
    const f = M[0xF69F + x];
    if (!(f & 0x10)) { M[0xCA51] = f & 0x0F; vw(0x03, vr(0x03) - (f & 0x0F)); }
    else { M[0xCA65] = f & 0x0F; vw(0x03, vr(0x03) + (f & 0x0F)); setPtr(ptr() + M[0xF6A1 + x]); }
    if (inc(0x0462) === 0x24) { M[0x0461] = 2; M[0x0462] = 0; }
  };
  // land ($C963): item 12 bursts into a puff; items 7, 8 and 10 lose one of their sixteen uses;
  // the others are gone from the pocket.
  const land = () => {
    M[0x0461] = 0; M[0x02BD] = 0x70;
    const it = M[0x0459 + M[0x0464]];
    if (it === 0x0C) { M[0x0461] = 0xFF; M[0x0462] = 0; M[0x04BB] = 1; M[0x04BC] = 9; return; }
    if (it === 7 || it === 8 || it === 0x0A) { if (useUp()) P.clear_pocket(); return; }
    P.clear_pocket();
  };
  // A use of the weapon: two bytes of its picture in the panel cleared (sixteen uses empty it);
  // true at the sixteenth.
  const useUp = () => {
    const n = M[0x0486], x = n >= 8 ? (n + 8) & 255 : n;
    M[0x5270 + x] = 0; M[0x5278 + x] = 0;
    return inc(0x0486) === 0x10;
  };
  // clear_pocket ($C9B6, $C9B9 with X): the pocket's record emptied and its picture in the panel
  // ($5250 or $5270) cleared.
  P.clear_pocket = () => P.clear_pocket_x({ x: M[0x0464] });
  P.clear_pocket_x = function (r) {
    const x = r.x;
    M[0x0459 + x] = 0; M[0x045A + x] = 0; M[0x045C + x] = 0; M[0x045B + x] = 0x70;
    const at = x ? 0x5270 : 0x5250;
    for (let i = 0x1F; i >= 0; i--) M[at + i] = 0;
  };

  // shoot ($CAB2), item 7: standing or walking, a pea from beside him, straight across; it flies
  // after fourteen frames, two pixels a frame, until a wall or the screen's right.
  P.shoot = function () {
    if (M[0x03C7]) return;
    if (M[0x0461]) return pea();
    if (M[0x03CD] || M[0x03DE]) return;
    const st = M[0x02C5];
    if (st !== 0 && st !== 1) return;
    M[0x0461] = 1; M[0x02C5] = 9; M[0x02C4] = 0; M[0x0462] = 0;
    vw(0x03, vr(0x01)); vw(0x28, 0x0A);
    M[0x04BB] = 1; M[0x04BC] = 8;
    M[0x0463] = M[0x02C6];
    if (!M[0x0463]) { vw(0x02, vr(0x00) - 0x18); vw(0x10, vr(0x10) & 0xFD); M[0x02BD] = 0xB6; setPtr(0x4617); }
    else { vw(0x02, vr(0x00) + 0x18); vw(0x10, vr(0x10) & 0xFD); M[0x02BD] = 0xB3; setPtr(0x461E); }
  };
  const pea = () => {
    if (M[0x0461] === 0x80) return peaEnd();
    const s = M[0x0462];
    if (s === 0x0A) { inc(0x0462); M[0x02BD] = M[0xFC30 + M[0x02C6]]; return; }
    if (s === 0x0D) {
      inc(0x0462); vw(0x28, 0x0C); M[0x02BD] = 0xB7; M[0x47F9] = 0xB7;
      if (M[0x02C6]) vw(0x02, vr(0x02) + 0x10);
      return;
    }
    if (s !== 0x0E && s !== 0x0F) { inc(0x0462); return; }
    if ((vr(0x02) & 7) === 4 && solid(M[ptr() + (M[0x0463] ? 2 : 0)])) return peaEnd();
    if ((vr(0x10) & 2) && vr(0x02) >= 0x70) return peaEnd();
    M[0x0462] ^= 1;
    if (!M[0x0463]) { moveX1(-4); if (!M[0x0462]) setPtr(ptr() - 1); }
    else { moveX1(4); if (!M[0x0462]) setPtr(ptr() + 1); }
  };
  const peaEnd = () => {
    M[0x0461] = 0; M[0x02BD] = 0x70;
    if (useUp()) { M[0x045D] = 0; M[0x045E] = 0; M[0x0460] = 0; M[0x045F] = 0x70; }
  };

  // shield ($CCB6), item 8 in the weapon pocket: Jack flashes, and every 150 frames one of its
  // sixteen uses goes.
  P.shield = function () {
    { const v = vr(0x27); vw(0x27, v); vw(0x27, v + 1); }   // INC: the old value written first
    if (inc(0x0462) !== 0x96) return;
    M[0x0462] = 0;
    if (!useUp()) return;
    M[0x045D] = 0; M[0x045E] = 0; M[0x0460] = 0; M[0x0461] = 0; M[0x045F] = 0x70;
    vw(0x27, 0x0A);
  };

  // pick_up ($CD4C): ducking (the frame he reaches down), Jack takes the thing (type 2) he
  // touches: its record in the table at $0500 found by its map address; a ride or a life is used
  // at once; anything else swaps places with what is in its pocket (the weapon he had is lost).
  P.pick_up = function () {
    if (M[0x02C5] !== 5 || M[0x02C4] !== 1) return;
    let x = 0;
    for (; x < 6; x++) if (M[0x0340 + x] === 2 && (M[0x0358 + x] & 1)) break;
    if (x === 6) return;
    let y = 0, n = 0;
    while (!(M[0x034C + x] === M[0x0500 + y] && M[0x0352 + x] === M[0x0501 + y])) {
      y = (y + 6) & 255;
      if (++n > 128) return;            // the game would look for ever
    }
    if (M[0x0503 + y] === 2) return special(x, y);
    M[0x04BB] = 1; M[0x04BC] = (M[0x0502 + y] + 7) & 255;
    const p = (M[0x0503 + y] * 4) & 255;
    for (let k = 0; k < 4; k++) { const t = M[0x0459 + k + p]; M[0x0459 + k + p] = M[0x0502 + k + y]; M[0x0502 + k + y] = t; }
    M[0x0485] = (p >> 2) + 1;
    if (!p) {
      M[0x02BE + x] = M[0x0504 + y];
      vw(0x29 + x, M[0x0505 + y]);
      P.save_checkpoint();
      return;
    }
    M[0x0504 + y] = 0x70; M[0x02BE + x] = 0x70; M[0x0486] = 0;
    vw(0x27, 0x0A);
    if (M[0x045D] === 8) { M[0x0464] = 4; M[0x0462] = 0; }
    P.save_checkpoint();
  };
  // A record of kind 2 ($CE2C): 1 and 2 the mine carts, 3 a life; the handler's address from $CE4C
  // set into the jump's own operand.
  const special = (x, y) => {
    M[0x0504 + y] = 0x70; M[0x02BE + x] = 0x70;
    const k = M[0x0502 + y], i = (k * 2) & 255;
    M[0xCE4A] = M[0xCE4C + i]; M[0xCE4B] = M[0xCE4D + i];
    if (k === 1 || k === 2) {
      M[0x046F] = k; M[0x02BC] = k === 1 ? 0xB9 : 0xA1;
      P.line_up_ride({ x });
      P.save_checkpoint();
      return;
    }
    if (k === 3) { inc(0x0499); M[0x04BB] = 1; M[0x04BC] = 0x15; P.save_checkpoint(); }
  };
  // line_up_ride ($CE76): the view warped across so that Jack stands where the cart's sprite is.
  P.line_up_ride = function (r) {
    const d = (vr(0x04 + r.x * 2) - vr(0x00)) & 255;
    if (d & 0x80) { M[0x02F3] = (256 - d) & 255; M[0x02F4] = 0; } else { M[0x02F3] = d; M[0x02F4] = 1; }
    M[0x02F5] = 0; M[0x02F2] = 1; M[0x02CB] = 1; M[0x02F7] = 1; M[0x0470] = 0; M[0x0484] = 0;
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
