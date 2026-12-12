// Movement ($C785-$CD32): Sabreman's turn (the controls, turning, jumping, walking, the doorways
// and the exits), and every object's move cut short by the room's walls and floor and by whatever
// solid object is in the way, with harm passed between those that touch.
(function (root) {
'use strict';
const G = root.KLGroups = root.KLGroups || {};

G.move = function (P) {
  const M = P.M;
  const add = (a, b) => (a + b) & 255, sub = (a, b) => (a - b) & 255, neg = a => (-a) & 255;
  const abs8 = v => (v & 0x80 ? neg(v) : v);
  const def = (a, name, f) => P.def(a, name, r => f(r.ix & 0xFFFF, r));
  // toward_zero ($CA89): A a step nearer 0; Z when it gets there (or was there)
  const tz = a => (a === 0 ? 0 : a & 0x80 ? add(a, 1) : sub(a, 1));
  P.def(0xCA89, 'toward_zero', r => { const a = tz(r.a & 255); return { a, zf: a === 0 }; });

  // overlap_x ($CC9D), overlap_y ($CCB2), overlap_z ($CCC7): carry when IX, moved by C (X), L (Y) or
  // H (Z), overlaps IY along that axis: their distance under the sum of their half-sizes (+4, +5),
  // or, for height, IX's bottom under IY's top or IY's bottom under IX's top (+6)
  P.def(0xCC9D, 'overlap_x', r => {
    const ix = r.ix & 0xFFFF, iy = r.iy & 0xFFFF, d = add(M[ix + 4], M[iy + 4]);
    return { cf: abs8(sub(add(M[ix + 1], r.c & 255), M[iy + 1])) < d, d };
  });
  P.def(0xCCB2, 'overlap_y', r => {
    const ix = r.ix & 0xFFFF, iy = r.iy & 0xFFFF, d = add(M[ix + 5], M[iy + 5]);
    return { cf: abs8(sub(add(M[ix + 2], r.l & 255), M[iy + 2])) < d, d };
  });
  P.def(0xCCC7, 'overlap_z', r => {
    const ix = r.ix & 0xFFFF, iy = r.iy & 0xFFFF, a = sub(add(M[ix + 3], r.h & 255), M[iy + 3]);
    if (a & 0x80) return { cf: neg(a) < M[ix + 6], d: M[ix + 6] };
    return { cf: a < M[iy + 6], d: M[iy + 6] };
  });
  const ovx = (ix, iy, c) => abs8(sub(add(M[ix + 1], c), M[iy + 1])) < add(M[ix + 4], M[iy + 4]);
  const ovy = (ix, iy, l) => abs8(sub(add(M[ix + 2], l), M[iy + 2])) < add(M[ix + 5], M[iy + 5]);
  const ovz = (ix, iy, h) => { const a = sub(add(M[ix + 3], h), M[iy + 3]); return a & 0x80 ? neg(a) < M[ix + 6] : a < M[iy + 6]; };
  const solid = iy => M[iy] && !(M[iy + 7] & 2);
  // Harm passed between two objects that touch: IX's +$0D bit 7 (it harms) kills IY (bit 6), and
  // IY's bit 5 (it harms what touches it) kills IX
  const harm = (ix, iy) => {
    M[iy + 0x0D] |= (M[ix + 0x0D] >> 1) & 0x40;
    M[ix + 0x0D] |= (M[iy + 0x0D] << 1) & 0x40;
  };

  // clip_to_floor ($CA5A): a fall of H cut short at the floor, a landing noted (+$0C bit 2)
  const clipFloor = (ix, h) => {
    while (add(M[ix + 3], h) < M[0x5BAE]) {
      M[ix + 0x0C] |= 4;
      h = tz(h);
      if (!h) break;
    }
    return h;
  };
  def(0xCA5A, 'clip_to_floor', (ix, r) => ({ h: clipFloor(ix, r.h & 255) }));
  // wall_x ($CCDD), wall_y ($CD08): a move of C across X (L across Y) cut short at the room's walls,
  // a bump noted (+$0C bit 0 or 1), except while leaving or standing in a doorway (+7 bit 0)
  const wall = (ix, v, pos, size, half, bit) => {
    if ((M[ix + 0x0C] & 0xF0) || (M[ix + 7] & 1)) return v;
    for (;;) {
      let a = sub(add(M[ix + pos], v), 0x80);
      if (add(M[ix + pos], v) < 0x80) a = neg(a);
      if (add(a, M[ix + size]) < M[half]) return v;
      M[ix + 0x0C] |= bit;
      v = tz(v);
      if (!v) return v;
    }
  };
  def(0xCCDD, 'wall_x', (ix, r) => ({ c: wall(ix, r.c & 255, 1, 4, 0x5BAB, 1) }));
  def(0xCD08, 'wall_y', (ix, r) => ({ l: wall(ix, r.l & 255, 2, 5, 0x5BAC, 2) }));
  // collide_x ($CB9A), collide_y ($CBE9), collide_z ($CC38): the move cut short, a step at a time,
  // by each solid object in the way; a bump noted, harm passed, and a pushable thing (+7 bit 2)
  // pushed at the same speed; landing on something notes it on that (+$0D bit 3), and a pushable
  // thing landing takes on the speed of what it lands on
  const collideX = (ix, c, l, h) => {
    for (let k = 0, iy = 0x5C08; k < 0x28; k++, iy += 0x20) {
      P.count('collide');
      if (!solid(iy) || !ovy(ix, iy, l) || !ovz(ix, iy, h)) continue;
      while (ovx(ix, iy, c)) {
        M[ix + 0x0C] |= 1; harm(ix, iy);
        if (M[iy + 7] & 4) M[iy + 9] = M[ix + 9];
        c = tz(c);
        if (!c) return 0;
      }
    }
    return c;
  };
  const collideY = (ix, c, l, h) => {
    for (let k = 0, iy = 0x5C08; k < 0x28; k++, iy += 0x20) {
      P.count('collide');
      if (!solid(iy) || !ovx(ix, iy, c) || !ovz(ix, iy, h)) continue;
      while (ovy(ix, iy, l)) {
        M[ix + 0x0C] |= 2; harm(ix, iy);
        if (M[iy + 7] & 4) M[iy + 0x0A] = M[ix + 0x0A];
        l = tz(l);
        if (!l) return 0;
      }
    }
    return l;
  };
  const collideZ = (ix, c, l, h) => {
    for (let k = 0, iy = 0x5C08; k < 0x28; k++, iy += 0x20) {
      P.count('collide');
      if (!solid(iy) || !ovx(ix, iy, c) || !ovy(ix, iy, l)) continue;
      while (ovz(ix, iy, h)) {
        M[ix + 0x0C] |= 4; harm(ix, iy);
        M[iy + 0x0D] |= 8;
        if (M[ix + 7] & 4) {
          if (!M[ix + 9]) M[ix + 9] = M[iy + 9];
          if (!M[ix + 0x0A]) M[ix + 0x0A] = M[iy + 0x0A];
        }
        h = tz(h);
        if (!h) return 0;
      }
    }
    return h;
  };
  def(0xCB9A, 'collide_x', (ix, r) => ({ c: collideX(ix, r.c & 255, r.l & 255, r.h & 255) }));
  def(0xCBE9, 'collide_y', (ix, r) => ({ l: collideY(ix, r.c & 255, r.l & 255, r.h & 255) }));
  def(0xCC38, 'collide_z', (ix, r) => ({ h: collideZ(ix, r.c & 255, r.l & 255, r.h & 255) }));
  // collide_move ($CB45): the object's speeds cut short: Z by the floor and what is below or above,
  // then X by the walls and what is in the way, then Y the same; its bumps (+$0C bits 0-2) noted
  // afresh. An object already being moved (+7 bit 1) is not moved again.
  def(0xCB45, 'collide_move', ix => {
    if (M[ix + 7] & 2) return {};
    M[ix + 7] |= 2;
    M[ix + 0x0C] &= 0xF8;
    let c = 0, l = 0, h = M[ix + 0x0B];
    if (h) { h = clipFloor(ix, h); if (h) h = collideZ(ix, c, l, h); }
    c = M[ix + 9];
    if (c) { c = wall(ix, c, 1, 4, 0x5BAB, 1); if (c) c = collideX(ix, c, l, h); }
    l = M[ix + 0x0A];
    if (l) { l = wall(ix, l, 2, 5, 0x5BAC, 2); if (l) l = collideY(ix, c, l, h); }
    M[ix + 9] = c; M[ix + 0x0A] = l; M[ix + 0x0B] = h;
    M[ix + 7] &= 0xFD;
    return { c, l, h };
  });

  // near_doorway ($C7FE): carry when IY is within L across X and H across Y of the doorway at IX's
  // speed bytes (+9, +$0A, +$0B), and within 4 of its height
  const near = (ix, iy, l, h) => {
    const d = (a, b) => (a >= b ? a - b : neg(sub(a, b)));
    if (d(M[ix + 9], M[iy + 1]) >= l) return false;
    if (d(M[ix + 0x0A], M[iy + 2]) >= h) return false;
    return d(M[ix + 0x0B], M[iy + 3]) < 4;
  };
  def(0xC7FE, 'near_doorway', (ix, r) => ({ cf: near(ix, r.iy & 0xFFFF, r.l & 255, r.h & 255) }));
  // mark_in_doorway ($C7DB): of the first four records, those that may pass doorways (+7 bit 3)
  // standing in this one marked (+7 bit 0)
  def(0xC7DB, 'mark_in_doorway', (ix, r) => {
    for (let b = 4, iy = 0x5C08; b; b--, iy += 0x20) {
      if (!M[iy] || !(M[iy + 7] & 8)) continue;
      if (near(ix, iy, r.l & 255, r.h & 255)) M[iy + 7] |= 1;
    }
    return {};
  });
  // facing ($CA1E): 0 to 3, from the type's bit 3 and the mirroring (+7 bit 6)
  const facing = ix => (((M[ix + 7] >> 6) & 1) << 1) | ((M[ix] >> 3) & 1);
  P.def(0xCA1E, 'facing', r => ({ a: facing(r.ix & 0xFFFF) }));
  // door_guide ($C785): those near the doorway (15 either way) pushed a step a pass towards its
  // middle across the way they face (+$0E or +$0F, which walk_step adds)
  def(0xC785, 'door_guide', ix => {
    for (let b = 4, iy = 0x5C08; b; b--, iy += 0x20) {
      if (!M[iy] || !(M[iy + 7] & 8) || !near(ix, iy, 0x0F, 0x0F)) continue;
      if (facing(ix) < 2) {
        if (M[ix + 0x0A] !== M[iy + 2]) M[iy + 0x0F] = M[ix + 0x0A] > M[iy + 2] ? 1 : neg(1);
      } else if (M[ix + 9] !== M[iy + 1]) M[iy + 0x0E] = M[ix + 9] > M[iy + 1] ? 1 : neg(1);
    }
    return {};
  });

  // stop_xy ($C9F3): no speed across
  def(0xC9F3, 'stop_xy', ix => { M[ix + 9] = 0; M[ix + 0x0A] = 0; return { a: 0 }; });
  // walk_step ($C9FB): the doorway's push added to the speeds, then 3 along the way he faces
  def(0xC9FB, 'walk_step', ix => {
    M[ix + 9] = add(M[ix + 9], M[ix + 0x0E]);
    M[ix + 0x0A] = add(M[ix + 0x0A], M[ix + 0x0F]);
    M[ix + 0x0E] = 0; M[ix + 0x0F] = 0;
    const f = facing(ix);
    if (f === 0) M[ix + 9] = add(M[ix + 9], 0xFD);
    else if (f === 1) M[ix + 9] = add(M[ix + 9], 3);
    else if (f === 2) M[ix + 0x0A] = add(M[ix + 0x0A], 3);
    else M[ix + 0x0A] = add(M[ix + 0x0A], 0xFD);
    return {};
  });
  // next_walk_frame ($C97F): the next of the walk's six frames (type bits 0-2)
  def(0xC97F, 'next_walk_frame', ix => {
    let a = (M[ix] + 1) & 7;
    if (a === 6) a = 0;
    M[ix] = (M[ix] & 0xF8) | a;
    return { a: M[ix] };
  });
  // animate_walk ($C969): walking, leaving or jumping, a footstep and the next frame; standing, the
  // walk run on to a standing frame (2 or 4)
  def(0xC969, 'animate_walk', (ix, r) => {
    const c = r.c & 255;
    if ((M[ix + 0x0C] & 0xF0) || (M[ix + 0x0C] & 8) || (c & 4)) {
      P.snd_step({ ix });
      return P.next_walk_frame({ ix });
    }
    const f = M[ix] & 7;
    if (f === 2 || f === 4) return {};
    return P.next_walk_frame({ ix });
  });
  // start_jump ($C948): the jump key, on the ground and not leaving or already jumping or falling
  // fast: +$0C bit 3, an upward speed of 8 and the jump's sound
  def(0xC948, 'start_jump', (ix, r) => {
    if (!(r.c & 8) || (M[ix + 0x0C] & 0xF0) || (M[ix + 0x0C] & 8)) return {};
    if (add(M[ix + 0x0B], 1) & 0x80) return {};
    M[ix + 0x0C] |= 8;
    M[ix + 0x0B] = 8;
    P.snd_jump({});
    return {};
  });
  // turn_quarter ($C91F): a quarter turn, left or right (NZ), the frame and mirroring changed and
  // his head (the next record) turned with him
  const turnQuarter = (ix, right) => {
    const m = M[ix + 7] & 0x40;
    if (right ? m : !m) M[ix] ^= 8;
    M[ix + 7] ^= 0x40;
    M[ix + 0x20] = add(M[ix], 0x10);
  };
  // player_turn ($C89F): turning, by the keys: rotational (left and right turn him) unless the
  // controls are a joystick with directional control on, when the stick's direction is the way to
  // face, a quarter turn at a time, and pushing the way he faces walks (C bit 2)
  def(0xC89F, 'player_turn', (ix, r) => {
    let c = r.c & 255;
    const mode = M[0x5BA4];
    if (!(mode & 6) || !(mode & 8)) return turnRot(ix, c);
    if ((M[ix + 0x0C] & 0xF0) || !(M[ix + 0x0C] & 4)) return { c };
    // targets 2 and 1 come in at $C8D4 (CPL), 3 and 0 at $C8D5, past it
    const want = (target, cpl) => {
      const f = facing(ix);
      if (f === target) return { c: c | 4 };
      turnQuarter(ix, cpl ? ((~f) & 1) : (f & 1));
      return { c };
    };
    if (!(c & 1) && (c & 4)) return want(2, true);
    if (c & 2) return want(1, true);
    if (c & 0x10) return want(3, false);
    if (c & 1) return want(0, false);
    return { c: c & 0xFB };
  });
  // turn_rotational ($C8F2): left or right turns him a quarter, then waits two passes; a footstep
  // when he turns standing
  const turnRot = (ix, c) => {
    if (M[ix + 0x0D] & 7) { M[ix + 0x0D] = sub(M[ix + 0x0D], 1); return { c }; }
    if (!(c & 3) || (M[ix + 0x0C] & 0xF0) || (M[ix + 0x0C] & 8)) return { c };
    if (!(c & 4)) P.snd_step_any({ ix });
    M[ix + 0x0D] |= 2;
    turnQuarter(ix, c & 2);
    return { c };
  };
  def(0xC8F2, 'turn_rotational', (ix, r) => turnRot(ix, r.c & 255));
  // inside_room ($C87A): carry when he stands inside the room's walls, his size allowed for
  def(0xC87A, 'inside_room', ix => {
    const l = sub(M[0x5BAB], M[ix + 4]), h = sub(M[0x5BAC], M[ix + 5]);
    if (abs8(sub(M[ix + 1], 0x80)) >= l) return { cf: false };
    return { cf: abs8(sub(M[ix + 2], 0x80)) < h };
  });

  // The exits ($CA9A, $CAF3, $CB0E, $CB29): a move that would take him past the doorway's edge
  // takes him to the room beyond, across X (the room number's low four bits) or Y (its high four)
  const exitRoom = (ix, room) => {
    M[ix + 8] = room;
    M[ix + 0x0C] |= 0x30;
    if (sub(M[ix], 0x10) >= 0x40) return {};
    // Sabreman: his two records kept as player_start, the copies made the materialising sparkle
    // ($78) with his real types in +$10, and on into the room loop
    for (let k = 0; k < 0x40; k++) M[0xD161 + k] = M[ix + k];
    M[0xD171] = M[0xD161]; M[0xD191] = M[0xD181];
    M[0xD161] = 0x78; M[0xD181] = 0x78;
    throw P.ROOM;
  };
  P.def(0xCABA, 'exit_room', r => exitRoom(r.ix & 0xFFFF, r.a & 255));
  const tryExit = (ix, f, hx, hy) => {
    const room = M[ix + 8];
    if (f === 0) {
      if (add(add(M[ix + 1], M[ix + 9]), M[ix + 4]) >= sub(0x80, hx)) return {};
      M[ix + 1] = 0;
      return exitRoom(ix, (room & 0xF0) | (sub(room, 1) & 0x0F));
    }
    if (f === 1) {
      if (sub(add(M[ix + 1], M[ix + 9]), M[ix + 4]) < add(hx, 0x80)) return {};
      M[ix + 1] = 0xFF;
      return exitRoom(ix, (room & 0xF0) | (add(room, 1) & 0x0F));
    }
    if (f === 2) {
      if (sub(add(M[ix + 2], M[ix + 0x0A]), M[ix + 5]) < add(hy, 0x80)) return {};
      M[ix + 2] = 0xFF;
      return exitRoom(ix, add(room, 0x10));
    }
    if (add(add(M[ix + 2], M[ix + 0x0A]), M[ix + 5]) >= sub(0x80, hy)) return {};
    M[ix + 2] = 0;
    return exitRoom(ix, sub(room, 0x10));
  };
  // try_exits ($CA70): standing in a doorway (+7 bit 0, which it clears), not leaving already: the
  // exit the way he faces
  def(0xCA70, 'try_exits', ix => {
    if ((M[ix + 0x0C] & 0xF0) || !(M[ix + 7] & 1)) return {};
    M[ix + 7] &= 0xFE;
    return tryExit(ix, facing(ix), M[0x5BAB], M[0x5BAC]);
  });

  // player_move ($C9A1): standing on the cauldron lifts him; walking (C bit 2) steps, as does
  // jumping or leaving; gravity, gentler while the jump key is held on the way up; the move cut
  // short, the exits tried, the move made; landing from a fall ends the jump
  def(0xC9A1, 'player_move', (ix, r) => {
    const c = r.c & 255;
    if (M[0x5BC4]) M[ix + 0x0B] = 2;
    if ((M[ix + 0x0C] & 8) || (M[ix + 0x0C] & 0xF0) || (c & 4)) P.walk_step({ ix });
    let a = M[ix + 0x0B];
    a = sub(a, (a & 0x80) || !(c & 8) ? 2 : 1);
    M[ix + 0x0B] = a;
    M[0x5BC1] = a;
    if (add(a, 2) & 0x80) P.snd_by_height({ ix });
    P.collide_move({ ix });
    P.try_exits({ ix });
    P.add_velocity({ ix });
    if ((M[ix + 0x0C] & 4) && (M[0x5BC1] & 0x80)) M[ix + 0x0C] &= 0xF7;
    return P.stop_xy({ ix });
  });
  // player_legs ($C82B): Sabreman, every pass. Killed (+$0D bit 6) with the quest not won, he
  // vanishes, his head too. Otherwise a change of man and wolf may start (start_transform, which
  // ends his turn), then the controls are read, something picked up or dropped, he turns, jumps,
  // walks; inside the room he keeps falling or stands, his head (the next record) left out of the
  // collisions while he moves; his leaving count (+$0C bits 4-7) counts down
  const legs = ix => {
    if ((M[ix + 0x0D] & 0x40) && !M[0x5BC3]) {
      M[ix + 0x2D] |= 0x40;
      return P.start_vanish({ ix });
    }
    P.start_transform({ ix });
    let c = P.read_controls({ ix }).c & 255;
    const pass = o => { if (o && o.c !== undefined) c = o.c & 255; };
    pass(P.pick_up_drop({ ix, c }));
    pass(P.player_turn({ ix, c }));
    pass(P.start_jump({ ix, c }));
    pass(P.animate_walk({ ix, c }));
    if (!P.inside_room({ ix }).cf && !(M[ix + 0x0B] & 0x80)) M[ix + 0x0B] = 0;
    M[ix + 0x27] |= 2;
    P.player_move({ ix, c });
    M[ix + 0x27] &= 0xFD;
    if (M[ix + 0x0C] >= 0x10) M[ix + 0x0C] = sub(M[ix + 0x0C], 0x10);
    return P.show_object({ ix });
  };
  def(0xC82B, 'player_legs', ix => legs(ix));
  def(0xC823, 'player_man', ix => { P.offset_figure({ ix }); return legs(ix); });
  def(0xC828, 'player_wolf', ix => { P.offset_wolf({ ix }); return legs(ix); });
};
})(typeof window !== 'undefined' ? window : globalThis);
