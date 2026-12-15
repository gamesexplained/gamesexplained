// The creatures ($A034-$B353): six slots, one for each of sprites 2-7 (spawn_creatures fills
// them). Each frame the carriers (types 1, 3 and 4, which Jack can stand on or be carried by) all
// move, and two of the others in turn; each type has its handler (creature_handlers, $A1DF). X is
// the slot, Y twice it (the sprite's registers at $D004,Y). A creature hit by what Jack throws or
// shoots, or tricked with the right object, goes into the dying list ($0388), which
// explode_creatures plays out.
(function (root) {
'use strict';
const G = root.JackGroups = root.JackGroups || {};
G.creatures = function (P) {
  const M = P.M, io = P.io;
  const vr = r => io.vicRead(r), vw = (r, v) => io.vicWrite(r, v & 255);
  const bit = x => M[0x9F2D + x];
  const solid = a => P.is_solid({ a }).a;
  // a sprite's X moved by d, the ninth bit turned over when it carries or borrows
  const moveX = (x, y, d) => {
    const v = vr(4 + y) + d;
    vw(4 + y, v);
    if (v > 255 || v < 0) vw(0x10, vr(0x10) ^ bit(x));
  };
  const moveY = (y, d) => vw(5 + y, vr(5 + y) + d);
  const sameCreature = (a, b) => M[0x034C + a] === M[0x034C + b] && M[0x0352 + a] === M[0x0352 + b];
  // A creature put in the dying list, with the sprite number from which it is drawn as an
  // explosion (n), at the explosion's first frame
  const die = (x, n) => { M[0x0388 + x] = M[0x0340 + x]; M[0x038E + x] = n; M[0x0394 + x] = 0; };
  // a trick done: the Naughtyometer one up
  const trick = () => { M[0x046D] = 1; M[0x046E] = (M[0x046E] + 1) & 255; };
  const hitByThrown = x => M[0x0358 + x] & 2;

  // despawn_far_creatures ($A034), from the main loop: a creature whose first sprite is far off
  // the screen (across from $188 to $1D7, or down from $E0 to $EF) leaves its slots.
  P.despawn_far_creatures = function () {
    for (let x = 0, y = 0; x < 6; x++, y += 2) {
      if (!M[0x0340 + x]) continue;
      P.count('typed');
      if (M[0x0346 + x] !== 1) continue;
      P.count('slot_checks');
      const sx = vr(4 + y);
      if (vr(0x10) & bit(x)) { P.count('hi_checks'); if (sx >= 0x88 && sx < 0xD8) { P.free_creature({ x, y }); continue; } }
      const sy = vr(5 + y);
      if (sy >= 0xE0 && sy < 0xF0) P.free_creature({ x, y });
    }
  };
  // free_creature ($A073): every slot holding the creature from slot X's map address emptied.
  P.free_creature = function (r) {
    M[0xA087] = M[0x034C + r.x]; M[0xA08E] = M[0x0352 + r.x];
    for (let y = 0; y < 6; y++) {
      if (M[0x034C + y] === M[0xA087] && M[0x0352 + y] === M[0xA08E]) { M[0x0340 + y] = 0; M[0x02BE + y] = 0x70; }
    }
    return { y: r.y };
  };

  const handler = x => {
    const t = M[0x0340 + x];
    return { lo: M[0xA1DF + t * 2], hi: M[0xA1E0 + t * 2], name: P.CREATURE_HANDLERS[t] };
  };
  // move_carriers ($A0A3): every carrier's handler (types 1, 3, 4), by its first sprite.
  P.move_carriers = function () {
    for (let x = 0, y = 0; x < 6; x++, y += 2) {
      if (M[0x0388 + x]) continue;
      const t = M[0x0340 + x];
      if (!t || (t !== 1 && t !== 3 && t !== 4) || M[0x0346 + x] !== 1) continue;
      const h = handler(x);
      M[0xA0DA] = h.lo; M[0xA0DB] = h.hi;
      if (h.name) P[h.name]({ x, y });
    }
  };
  // move_creatures ($A0E4): the next two slots in turn (creature_turn); a creature's handler, by
  // its first sprite, unless it is a carrier or dying.
  P.move_creatures = function () {
    for (let n = 0; n < 2; n++) {
      const x = M[0x04AE], y = (x * 2) & 255, t = M[0x0340 + x];
      if (t !== 1 && t !== 3 && t !== 4 && !M[0x0388 + x] && t && M[0x0346 + x] === 1) {
        const h = handler(x);
        M[0xA123] = h.lo; M[0xA124] = h.hi;
        if (h.name) P[h.name]({ x, y });
      }
      if (++M[0x04AE] === 6) M[0x04AE] = 0;
    }
  };

  // screen_cell_under ($A13D): the screen address under slot X's sprite in $0B, carry clear; carry
  // set while the screen waits to be copied, and with off_screen set when the sprite is outside
  // the playfield. Types 8 and 9 stand three lines lower.
  P.screen_cell_under = function ({ x, y }) {
    M[0x04C1] = 0;
    if (M[0x02E1]) return { c: 1 };
    // each register read where the game reads it, as often (a raster band that comes in between
    // sees the same reads)
    const off = () => { M[0x04C1] = 1; return { c: 1 }; };
    if (!(vr(0x10) & bit(x)) ? vr(4 + y) < 0x18 : vr(4 + y) >= 0x30) return off();
    const sy = vr(5 + y);
    if (sy < 0x30 || sy >= 0xC8) return off();
    const sx = vr(4 + y) - 0x18;
    const hi = (sx < 0 ? vr(0x10) ^ bit(x) : vr(0x10)) & bit(x);
    const col = ((hi ? 256 : 0) + (sx & 255)) >> 3;
    M[0x0473] = col;
    const t = M[0x0340 + x];
    const row8 = ((vr(5 + y) - (t === 8 || t === 9 ? 0x35 : 0x32)) & 0xF8);
    const a = 0x4400 + row8 * 5 + col;
    M[0x0B] = a & 255; M[0x0C] = a >> 8;
    return { c: 0 };
  };
  const cellOk = (x, y) => !P.screen_cell_under({ x, y }).c;
  const at = i => M[(P.w(0x0B) + i) & 0xFFFF];

  // type 1 ($A215), a swinging rope of two sprites, by the table at $A363: every eight frames the
  // next of sixteen steps, each a picture and a move for each sprite; still while rope_catch is set.
  const type1 = function (x, y) {
    if (M[0x02F0]) return;
    if (++M[0x035E + x] !== 8) return;
    M[0x035E + x] = 0;
    if (++M[0x036A + x] === 0x10) M[0x036A + x] = 0;
    const i = (M[0x036A + x] * 8) & 255;
    M[0x02E5] = i;
    const step = (s, sy, j) => {
      M[0x02BE + s] = M[0xA363 + j];
      M[0x02E2] = M[0xA364 + j]; M[0x02E3] = M[0xA365 + j]; M[0x02E4] = M[0xA366 + j];
      moveX(s, sy, M[0x02E2] & 1 ? M[0x02E3] : -M[0x02E3]);
      moveY(sy, M[0x02E2] & 2 ? M[0x02E4] : -M[0x02E4]);
    };
    step(x, y, i);
    M[0xA2DA] = M[0x034C + x]; M[0xA2E1] = M[0x0352 + x];
    let s = 0;
    while (!(M[0x0340 + s] === 1 && M[0x0346 + s] === 2 && M[0x034C + s] === M[0xA2DA] && M[0x0352 + s] === M[0xA2E1])) s = (s + 1) & 255;
    step(s, (s * 2) & 255, i + 4);
  };

  // type 2 ($A3E3), an object to pick up: its record in the objects' table ($0500, six bytes) names
  // its handler (object_handlers, $A415): object_idle, or cart_waiting for the two mine carts,
  // shown empty ($BE) while Jack is not riding one.
  const type2 = function (x, y) {
    let r = 0;
    while (!(M[0x0500 + r] === M[0x034C + x] && M[0x0501 + r] === M[0x0352 + x])) r = (r + 6) & 255;
    const k = M[0x0502 + r] * 2;
    M[0xA413] = M[0xA415 + k]; M[0xA414] = M[0xA416 + k];
    if ((M[0xA413] | M[0xA414] << 8) === 0xA436) M[0x02BE + x] = M[0x046F] ? 0x70 : 0xBE;
  };

  // type 3 ($A447), a platform that carries Jack: a pixel a frame across, turning at the ground's
  // edge and pausing $30 frames there, and at the edges of where it may go.
  const type3 = function (x, y) {
    let turn = false;
    if (M[0x036A + x]) M[0x036A + x]--;
    else {
      const hi = vr(0x10) & bit(x), sx = vr(4 + y);
      if (!hi) { if (sx < 0x18) M[0x0364 + x] = 1; else turn = true; }
      else if (sx >= 0xB0) M[0x0364 + x] = 1;
      else if (sx >= 0x30) M[0x0364 + x] = 0;
      else turn = true;
    }
    if (turn && cellOk(x, y)) {
      const ground = P.is_ground_char({ a: at(M[0x0364 + x] ? 5 : 0) }).a;
      if (ground) { M[0x0364 + x] ^= 1; M[0x036A + x] = 0x30; }
    }
    if (x + 1 === M[0x0474]) M[0x0475] = M[0x0364 + x];
    moveX(x, y, M[0x0364 + x] ? 1 : -1);
  };

  // type 4 ($A53E), a native in a mine cart: idle unless Jack rides a cart (cart_ride, $046F, 3 or
  // 4); its record in $A4EA (seven bytes) says on which ride and how it moves; it throws its spear
  // (its second sprite, spear_flight) at random when Jack is on its side; and it moves by the steps
  // of $F72E or $F7D7, the ride's own path.
  const type4 = function (x, y) {
    const st = M[0x046F];
    if (st !== 3 && st !== 4) { M[0x0364 + x] = 0; return; }
    const s = M[0x0364 + x];
    if (!s) {
      let r = 0;
      while (!(M[0xA4EA + r] === M[0x034C + x] && M[0xA4EB + r] === M[0x0352 + x])) r = (r + 7) & 255;
      M[0x0376 + x] = r;
      if (((M[0xA4EC + r] + 3) & 255) === st) { M[0x0364 + x] = 2; M[0x036A + x] = M[0xA4EE + r]; }
      else M[0x0364 + x] = 1;
      return;
    }
    if (s === 1) return;
    if (s === 2) {
      if (--M[0x036A + x] & 255) return;
      const r = M[0x0376 + x];
      M[0x0364 + x] = (M[0xA4ED + r] + 3) & 255;
      M[0x036A + x] = M[0xA4F0 + r];
      M[0x047E] = M[0xA4EF + r];
      M[0x02BE + x] = 0xBC;
      M[0x0370 + x] = 1;
      if (M[0x0364 + x] === 4) {
        const v = vr(4 + y) + M[0x047E];
        vw(4 + y, v);
        if (v > 255) vw(0x10, vr(0x10) & bit(x));
      } else moveX(x, y, -M[0x047E]);
      return;
    }
    // moving: its spear
    let p = 0;
    while (!(M[0x0340 + p] === 4 && M[0x0346 + p] === 2 && sameCreature(p, x))) p = (p + 1) & 255;
    if (!M[0x0364 + p]) {
      if (M[0x0364 + x] !== 5 && !(M[0x02FD] & 0x0F)) {
        const yy = x * 2;
        M[0x0481] = vr(4 + yy); M[0x0482] = vr(5 + yy);
        M[0x0483] = vr(0x10) & bit(x);
        const dir = !(vr(0x10) & bit(x)) && !((vr(0x00) - vr(4 + yy)) & 0x80) ? 2 : 1;
        M[0x0364 + p] = dir;
        vw(0x10, vr(0x10) | bit(p));
        if (!M[0x0483]) vw(0x10, vr(0x10) ^ bit(p));
        vw(4 + p * 2, M[0x0481]); vw(5 + p * 2, M[0x0482]);
      }
    } else P.spear_flight(p, (p * 2) & 255);
    if (M[0x0358 + x] & 2) {
      M[0x0461] = 0x80;
      die(x, 1);
      return;
    }
    if (--M[0x0370 + x] & 255) return type4move(x, y);
    if (M[0x0382 + x]) {
      M[0x0370 + x] = 1; M[0x0382 + x] = 0; M[0x0376 + x] >>= 1;
      return type4move(x, y);
    }
    const i = (M[0x036A + x] * 4) & 255;
    M[0x036A + x]++;
    const left = M[0x0364 + x] === 3, t = left ? 0xF72E : 0xF7D7;
    M[0x0376 + x] = M[t + i];
    M[0x037C + x] = M[t + i + 1];
    if (!M[t + i + 2]) M[0x037C + x] = (-M[0x037C + x]) & 255;
    M[0x0370 + x] = M[t + i + 3] >> 1;
    M[0x0382 + x] = M[t + i + 3] & 1;
    const dy = M[0x037C + x];
    M[0x02BE + x] = !dy ? 0xBC : (dy & 0x80) ? (left ? 0xBD : 0xBB) : (left ? 0xBB : 0xBD);
    type4move(x, y);
  };
  const type4move = function (x, y) {
    moveX(x, y, M[0x0364 + x] === 3 ? -M[0x0376 + x] : M[0x0376 + x]);
    moveY(y, M[0x037C + x]);
    let p = 0;
    while (!(M[0x0340 + p] === 4 && M[0x0346 + p] === 2 && sameCreature(p, x))) p = (p + 1) & 255;
  };
  // spear_flight ($AE26): the spear six pixels a frame the way it was thrown, until it hits Jack's
  // shot or leaves the screen on the right.
  P.spear_flight = function (x, y) {
    if (!(M[0x0358 + x] & 2) && !((vr(0x10) & bit(x)) && (vr(4 + y) & 0x80))) {
      if (M[0x0364 + x] === 2) { M[0x02BE + x] = 0xBF; moveX(x, y, 6); }
      else { M[0x02BE + x] = 0xC0; moveX(x, y, -6); }
      return;
    }
    if (M[0x0358 + x] & 2) M[0x0461] = 0x80;
    M[0x0364 + x] = 0; M[0x02BE + x] = 0x70;
  };

  // walk_creature ($AF45): a creature that walks the ground, with its pictures at ($0F): the next
  // of four pictures every walk_speed frames; it turns at walls and at the ground's edge, and
  // falls where there is no ground; then every slot of the creature moves two pixels and takes
  // its picture.
  P.walk_creature = function (x, y) {
    if (++M[0x035E + x] === M[0x049A]) {
      M[0x035E + x] = 0;
      if (++M[0x036A + x] === 4) M[0x036A + x] = 0;
    }
    const t = M[0x0340 + x];
    if (cellOk(x, y)) {
      if (t === 0x11) {
        if (!solid(at(0x7B))) { M[0x04B1]++; M[0x036A + x] = 6; return; }
        M[0x0364 + x] = P.towards_jack_x({ x, y }).a;
      } else {
        let k;
        const ss = (t === 8 || t === 9);
        if (!M[0x0364 + x]) {
          k = ss ? 0xA0 : 0x28;
          if (solid(at(k))) M[0x0364 + x] |= 1;
          k += 0x50;
          if (!P.cell_outside_playfield(k).a) {
            k++;
            if (!solid(at(k))) M[0x0364 + x] |= 2;
            else {
              M[0x0364 + x] &= 0xFD;
              k--;
              if (t !== 0x14 && !solid(at(k))) M[0x0364 + x] |= 1;
            }
          }
        } else {
          k = ss ? 0xA2 : 0x2A;
          if (t === 0x0A || t === 0x0B) k += 3;
          if (solid(at(k))) M[0x0364 + x] &= 0xFE;
          k += 0x50;
          if (!P.cell_outside_playfield(k).a) {
            k--;
            if (!solid(at(k))) M[0x0364 + x] |= 2;
            else {
              M[0x0364 + x] &= 0xFD;
              k++;
              if (t !== 0x14 && !solid(at(k))) M[0x0364 + x] &= 0xFE;
            }
          }
        }
        if (t === 0x14) { M[0x0364 + x] &= 0xFE; return walkAll(x, y); }
        if (!M[0x02FD]) M[0x0364 + x] ^= 1;
      }
    }
    const e = P.edge_of_screen({ x, y }).a;
    if (e) {
      M[0x0364 + x] |= 1;
      if (e !== 1) M[0x0364 + x] ^= 1;
    }
    walkAll(x, y);
  };
  const walkAll = function (x0, y0) {
    M[0x049B] = M[0x0340 + x0]; M[0x049C] = M[0x034C + x0]; M[0x049D] = M[0x0352 + x0];
    M[0x049E] = M[0x0364 + x0]; M[0x049F] = M[0x036A + x0]; M[0x04A0] = M[0x035E + x0];
    for (let x = 0, y = 0; x < 6; x++, y += 2) {
      if (M[0x0340 + x] !== M[0x049B] || M[0x034C + x] !== M[0x049C] || M[0x0352 + x] !== M[0x049D]) continue;
      if (M[0x049E] & 2) moveY(y, 8);
      else if (!M[0x04C1] && !(M[0x0340 + x] === 0x0D && (M[0x04A0] & 1))) moveX(x, y, M[0x049E] & 1 ? 2 : -2);
      if (!M[0x04A0]) {
        M[0xB164] = M[0x049E] & 1;
        const i = ((((M[0x0346 + x] - 1) * 2 + M[0xB164]) * 4) + M[0x049F]) & 255;
        M[0x02BE + x] = M[(P.w(0x0F) + i) & 0xFFFF];
      }
    }
  };
  // towards_jack_x ($B182): 1 when the sprite is left of Jack, 0 otherwise.
  P.towards_jack_x = ({ x, y }) => ({ a: !(vr(0x10) & bit(x)) && vr(4 + y) < vr(0x00) ? 1 : 0 });
  // above_jack ($B198): 1 when the sprite is above Jack.
  P.above_jack = ({ y }) => ({ a: vr(5 + y) < vr(0x01) ? 1 : 0 });
  const thrown = () => { const p = M[0x02BD]; return p === 0x9F || p === 0xB7 || (p >= 0xD6 && p < 0xDB); };
  // hit_check ($B1A6): what Jack threw or shot (a stone $9F, a pea $B7, an explosion $D6-$DA)
  // touching this sprite kills the creature.
  P.hit_check = function (x) {
    if (!thrown() || !(M[0x0358 + x] & 2)) return;
    M[0x0461] = 0x80;
    die(x, 1);
  };
  // hit_check_any ($B1D7): the same, touching any of the creature's sprites.
  P.hit_check_any = function (x) {
    if (!thrown()) return;
    for (let s = 0; s < 6; s++) {
      if (M[0x0340 + s] === M[0x0340 + x] && sameCreature(s, x) && (M[0x0358 + s] & 2)) {
        M[0x0461] = 0x80;
        die(x, 2);
        return;
      }
    }
  };
  // fly_creature ($B22E): a creature that flies, with its pictures at ($11): two pixels a frame
  // across, turning at walls; up or down a pixel or not (fly_dy), changing at walls above and
  // below and at random.
  P.fly_creature = function (x, y) {
    if (++M[0x035E + x] === M[0x049A]) {
      M[0x035E + x] = 0;
      if (++M[0x036A + x] === 4) M[0x036A + x] = 0;
    }
    if (cellOk(x, y)) {
      if (solid(at((M[0x0364 + x] * 2 + 0x28) & 255))) M[0x0364 + x] ^= 1;
      const dy = M[0x0376 + x];
      let random = true;
      if (dy === 1) { if (solid(at(0x79))) { M[0x0376 + x] = 0xFF; random = false; } }
      else if (dy) { if (solid(at(0x01))) { M[0x0376 + x] = 1; random = false; } }
      if (random && M[0x02FD] < 0x10) {
        const v = ((M[0x02FD] & 3) - 1) & 255;
        M[0x0376 + x] = v === 2 ? 0 : v;
      }
    }
    if (!M[0x04C1]) {
      moveX(x, y, M[0x0364 + x] ? 2 : -2);
      moveY(y, M[0x0376 + x]);
    }
    if (!M[0x035E + x]) M[0x02BE + x] = M[(P.w(0x11) + ((M[0x0364 + x] * 4 + M[0x036A + x]) & 255)) & 0xFFFF];
  };
  // edge_of_screen ($B308): 1 near the screen's left edge, 2 past its right, 0 between.
  P.edge_of_screen = ({ x, y }) => ({ a: !(vr(0x10) & bit(x)) ? (vr(4 + y) < 0x20 ? 1 : 0) : (vr(4 + y) >= 0x28 ? 2 : 0) });
  // cell_outside_playfield ($B32A): 1 when ($0B)+Y is outside the playfield's screen rows.
  P.cell_outside_playfield = function (k) {
    M[0xB335] = k;
    const a = (P.w(0x0B) + k) & 0xFFFF, hi = a >> 8, lo = a & 255;
    const out = hi < 0x44 || hi > 0x47 || (hi === 0x47 && lo >= 0x20);
    return { a: out ? 1 : 0 };
  };

  // Types 5-26
  const walkWith = (x, y, speed, table) => { M[0x049A] = speed; P.sw(0x0F, table); P.walk_creature(x, y); };
  const flyWith = (x, y, speed, table) => { M[0x049A] = speed; P.sw(0x11, table); P.fly_creature(x, y); };
  // type 5 ($A7E5), a native who stops at random to throw, standing ten frames
  const type5 = function (x, y) {
    P.hit_check(x);
    if (M[0x0364 + x] & 4) {
      if (--M[0x0370 + x] & 255) return;
      M[0x0364 + x] &= 0xFB;
    }
    if (!(M[0x0364 + x] & 2) && M[0x02FD] === 0x0F) {
      M[0x02BE + x] = M[0xA83C + (M[0x0364 + x] & 1)];
      M[0x0364 + x] |= 4;
      M[0x0370 + x] = 0x0A;
      return;
    }
    walkWith(x, y, 3, 0xA83E);
  };
  P.walk_native = (x, y) => walkWith(x, y, 3, 0xA83E);
  // type 6 ($A846), a flier that turns towards Jack at random
  const type6 = function (x, y) {
    P.hit_check(x);
    if (!(M[0x02FD] & 0x3F)) {
      M[0x0364 + x] = P.towards_jack_x({ x, y }).a;
      M[0x0376 + x] = P.above_jack({ x, y }).a ? 1 : 0xFF;
    }
    flyWith(x, y, 3, 0xA871);
  };
  // type 7 ($A879), a falling coconut: four pixels a frame until it lands, then it bursts
  const type7 = function (x, y) {
    if (cellOk(x, y) && solid(at(0x51))) { die(x, 1); return; }
    moveY(y, 4);
    if (++M[0x035E + x] !== 3) return;
    M[0x035E + x] = 0;
    if (++M[0x036A + x] === 3) M[0x036A + x] = 0;
    M[0x02BE + x] = M[0xA8D3 + M[0x036A + x]];
  };
  const type8 = function (x, y) {
    P.hit_check_any(x);
    if (!(M[0x02FD] & 0x0F)) M[0x0364 + x] = P.towards_jack_x({ x, y }).a;
    walkWith(x, y, 2, 0xA8F7);
  };
  const type9 = (x, y) => { P.hit_check_any(x); walkWith(x, y, 2, 0xA91B); };
  const type10 = (x, y) => { P.hit_check_any(x); walkWith(x, y, 3, 0xA93F); };
  const type11 = (x, y) => { P.hit_check_any(x); walkWith(x, y, 3, 0xA963); };
  // type 12 ($A973), a flier that heads for Jack at random, two steps a frame
  const type12 = function (x, y) {
    P.hit_check(x);
    if (M[0x0340 + x] === 0x13 || !(M[0x02FD] & 0x3F)) {
      M[0x0364 + x] = P.towards_jack_x({ x, y }).a;
      M[0x0376 + x] = P.above_jack({ x, y }).a ? 1 : 0xFF;
    }
    M[0x049A] = 1; P.sw(0x11, 0xA9A8);
    P.fly_creature(x, y);
    P.fly_creature(x, y);
  };
  // type 13 ($A9B0), tricked by object $66
  const type13 = function (x, y) {
    if (!M[0x04A5] && hitByThrown(x) && M[0x02BD] === 0x66) { M[0x04A5] = 1; M[0x0461] = 0x80; trick(); }
    P.hit_check(x);
    walkWith(x, y, 2, M[0x04A5] ? 0xAA01 : 0xA9F9);
  };
  // type 14 ($AA09), tricked by object $6C
  const type14 = function (x, y) {
    if (!M[0x04A8] && hitByThrown(x) && M[0x02BD] === 0x6C) {
      M[0x04A8] = 1; M[0x04A9] = M[0x034C + x]; M[0x04AA] = M[0x0352 + x];
      M[0x0461] = 0x80; trick();
    }
    P.hit_check_any(x);
    if (++M[0x035E + x] !== 2) return;
    M[0x035E + x] = 0;
    M[0x036A + x] ^= 1;
    const done = M[0x034C + x] === M[0x04A9] && M[0x0352 + x] === M[0x04AA] && M[0x04A8];
    M[0x02BE + x] = M[(done ? 0xAA7F : 0xAA7D) + M[0x036A + x]];
  };
  // type 15 ($AA81), tricked by object $6A; stops at random for $28 frames
  const type15 = function (x, y) {
    if (M[0x034C + x] === M[0x04AC] && M[0x0352 + x] === M[0x04AD] && M[0x04AB]) { M[0x02BE + x] = 0x70; return; }
    if (!M[0x04AB] && hitByThrown(x) && M[0x02BD] === 0x6A) {
      M[0x0461] = 0x80; M[0x04AB] = 1;
      M[0x04AC] = M[0x034C + x]; M[0x04AD] = M[0x0352 + x];
      die(x, 1);
      trick();
    }
    if (M[0x0364 + x] & 4) {
      P.hit_check(x);
      if (--M[0x0370 + x] & 255) {
        if (!(M[0x0370 + x] & 1)) { M[0x036A + x] ^= 1; M[0x02BE + x] = M[0xAB44 + M[0x036A + x]]; }
        return;
      }
      M[0x0364 + x] &= 0xFB; M[0x035E + x] = 0; M[0x036A + x] = 0;
    }
    if (!(M[0x02FD] & 0x3F)) { M[0x0364 + x] |= 4; M[0x0370 + x] = 0x28; M[0x036A + x] = 0; return; }
    walkWith(x, y, 2, 0xAB46);
  };
  // type 16 ($AB4E), tricked by object $60, then sinks with its second sprite
  const type16 = function (x, y) {
    if (!M[0x04B0]) {
      if (hitByThrown(x)) {
        M[0x0461] = 0x80;
        if (M[0x02BD] === 0x60) { M[0x04B0] = 1; trick(); }
      }
      return;
    }
    moveY(y, 4);
    for (let s = 0; s < 6; s++) {
      if (M[0x0340 + s] === M[0x0340 + x] && M[0x0346 + s] === 2) {
        M[0x02BE + s] = 0x6D;
        moveY(s * 2, 4);
        break;
      }
    }
  };
  // type 17 ($ABAC), hit by a stone or a pea: walks off, sinks, and goes in nine frames
  const type17 = function (x, y) {
    const s = M[0x04B1];
    if (!s) {
      if (hitByThrown(x) && (M[0x02BD] === 0x9F || M[0x02BD] === 0xB7)) { M[0x04B1] = 1; M[0x0461] = 0x80; }
      return;
    }
    if (s === 1) return P.walk_native(x, y);
    if (s === 2) {
      moveY(y, 4);
      if (--M[0x036A + x] & 255) return;
      moveY(y, 2);
      M[0x04B1]++;
      vw(0x29 + x, 3);
      return;
    }
    if (s === 3) {
      M[0x02BE + x] = M[0xAC26 + M[0x036A + x]];
      if (++M[0x036A + x] === 9) { M[0x0340 + x] = 0; trick(); M[0x04B1]++; }
      return { y: 3 };
    }
  };
  // type 18 ($AC2F), a native whose place across is kept (native_x)
  const type18 = function (x, y) {
    if (M[0x04B3]) { M[0x02BE + x] = 0x70; return; }
    type5(x, y);
    M[0x04B4] = vr(4 + y);
  };
  // type 19 ($AC44), tricked by a pea ($B7): sinks 11 frames, changes colour, then flies at Jack
  const type19 = function (x, y) {
    const s = M[0x04B5];
    if (!s) {
      if (hitByThrown(x) && M[0x02BD] === 0xB7) { M[0x0461] = 0x80; M[0x04B5] = 1; M[0x036A + x] = 0x0B; trick(); }
      return;
    }
    if (s === 1) {
      if (--M[0x036A + x] & 255) { moveY(y, 4); return; }
      M[0x04B5]++;
      vw(0x1C, vr(0x1C) ^ bit(x));
      vw(0x29 + x, 0x0F);
      return;
    }
    if (M[0x04A2] === 2) { M[0x02BE + x] = 0x70; return; }
    type12(x, y);
    M[0x04B6] = vr(4 + y);
  };
  // type 20 ($ACAB), caught by type 19 when it is within four pixels across
  const type20 = function (x, y) {
    const s = M[0x04A2];
    if (!s) return;
    if (s !== 1) return P.walk_native(x, y);
    M[0x02BE + x] = 0x62;
    if (M[0x04B5] !== 2) return;
    let d = (M[0x04B6] - vr(4 + y)) & 255;
    if (d & 0x80) d ^= 0xFF;
    if (d >= 4) return;
    M[0x04A2]++;
    M[0x02BE + x] = 0x70;
    vw(0x29 + x, 5);
    trick();
  };
  // type 21 ($ACEA): shown once $04A3 is set; done when type 18 stands where it does
  const type21 = function (x, y) {
    if (!M[0x04B3]) {
      if (!M[0x04A3]) return;
      M[0x02BE + x] = 1;
      if (M[0x04B4] === vr(4 + y)) { M[0x04B3] = 1; trick(); }
      return;
    }
    M[0x02BE + x] = 1;
    vw(0x17, (vr(0x17) | bit(x)) ^ bit(x));
    for (let s = 0; s < 6; s++) if (M[0x0340 + s] === 0x15 && M[0x0346 + s] === 2) { M[0x02BE + s] = 0xCA; break; }
  };
  // type 22 ($AD43), tricked by object $68: its sprites rise $30, then bob
  const type22 = function (x, y) {
    for (let s = 0; s < 6; s++) {
      if (M[0x0340 + s] === 0x16 && (M[0x0358 + s] & 2)) {
        if (M[0x02BD] === 0x68) { M[0x04A4] = 1; M[0x0461] = 0x80; M[0x036A + x] = 0x0F; trick(); }
        else M[0x0461] = 0x80;
        break;
      }
    }
    const s = M[0x04A4];
    if (s === 2) {
      if (!M[0x0364 + x]) { M[0x0364 + x]++; raise(x, 0x30); }
      return;
    }
    if (s !== 1) return;
    if (!(--M[0x036A + x] & 255)) { M[0x04A4]++; M[0x0364 + x]++; return; }
    raise(x, M[0x036A + x] === 1 ? 0xFC : 0x04);
  };
  // raise_creature ($ADBD): every sprite of slot X's type moved up by A.
  const raise = function (x, a) {
    M[0xADD4] = a;
    for (let s = 0; s < 6; s++) if (M[0x0340 + s] === M[0x0340 + x]) moveY(s * 2, -a);
  };
  // type 23 ($ADE3): anything thrown at it is used up
  const type23 = function () {
    for (let s = 0; s < 6; s++) if (M[0x0358 + s] & 2) { M[0x0461] = 0x80; break; }
  };
  // type 24 ($ADFE), the way out: touched by Jack with ten tricks done, the game is won
  const type24 = function (x) {
    if ((M[0x0358 + x] & 1) && M[0x046E] === 0x0A) { M[0x04B9] = 1; M[0x02CB] = 1; M[0x02F7] = 1; }
    if (M[0x0358 + x] & 2) M[0x0461] = 0x80;
  };
  // Each type's handler, as P.<its label>(r) with the slot in X and twice it in Y; the names by
  // type, so that a call goes through P (a page charges each). Types 25 and 26 have none: the
  // table's entries point at an RTS.
  const HANDLERS = [null, ['swinging_rope', type1], ['object_creature', type2], ['platform_creature', type3],
    ['cart_native', type4], ['native_creature', type5], ['flying_creature', type6], ['coconut_creature', type7],
    ['creature_type_8', type8], ['creature_type_9', type9], ['creature_type_10', type10], ['creature_type_11', type11],
    ['swarm_creature', type12], ['creature_type_13', type13], ['creature_type_14', type14], ['creature_type_15', type15],
    ['creature_type_16', type16], ['creature_type_17', type17], ['creature_type_18', type18], ['creature_type_19', type19],
    ['creature_type_20', type20], ['creature_type_21', type21], ['creature_type_22', type22], ['creature_type_23', type23],
    ['way_out_creature', type24], null, null];
  for (const h of HANDLERS) if (h) { const f = h[1]; P[h[0]] = ({ x, y }) => { f(x, y); }; }
  P.CREATURE_HANDLERS = HANDLERS.map(h => (h ? h[0] : null));

  // explode_creatures ($AE88): each creature in the dying list ($0388, by its slot) shown as an
  // explosion ($AF1B, from its sprite numbered dying_from on; the sprites before it vanish) for
  // 20 frames, the explosion's sound at the first; its slots then emptied, its points
  // (creature_points) given, and the list's entry cleared a frame later.
  P.explode_creatures = function () {
    for (let x = 0; x < 6; x++) {
      if (!M[0x0388 + x]) continue;
      if (!M[0x0394 + x]) { M[0x04BB] = 1; M[0x04BC] = 0x0A; }
      for (let s = 0; s < 6; s++) {
        if (M[0x0340 + s] !== M[0x0388 + x] || !sameCreature(s, x)) continue;
        if (M[0x038E + x] < M[0x0346 + s]) M[0x02BE + s] = 0x70;
        else {
          M[0xAED4] = M[0x0394 + x];
          M[0x02BE + s] = M[0xAF1B + M[0xAED4]];
        }
        if (M[0x0394 + x] === 0x14) M[0x0340 + s] = 0;
      }
      M[0x0394 + x]++;
      if (M[0x0394 + x] === 0x14) { M[0x0465] = M[0xAF30 + M[0x0340 + x]]; M[0x04BA] = 5; }
      else if (M[0x0394 + x] === 0x15) M[0x0388 + x] = 0;
    }
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
