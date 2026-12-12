// The objects' handlers, part one ($B4FD-$B99B, $C4AA-$C784): what each kind of object does on its
// turn of the object loop. Each is entered with the object's record in IX (32 bytes: +0 type, +1
// to +3 X, Y and Z, +4 to +6 its size, +7 flags, +8 room, +9 to +$0B its speeds, +$0C what it
// bumped into, +$0D its own state, +$10 and +$11 a type or pointer kept, +$12 and +$13 its drawing
// offset, +$18 to +$1F its rectangle drawn and the last one). The speeds are signed bytes.
(function (root) {
'use strict';
const G = root.KLGroups = root.KLGroups || {};

G.objects = function (P) {
  const M = P.M;
  const add = (a, b) => (a + b) & 255, sub = (a, b) => (a - b) & 255, neg = a => (-a) & 255;
  const abs8 = v => (v & 0x80 ? neg(v) : v);
  const def = (a, name, f) => P.def(a, name, r => f(r.ix & 0xFFFF, r));
  const show = ix => P.show_object({ ix });

  // is_solid ($B538): whether the record at IY can be bumped into: Z when it is empty or not solid
  // (+7 bit 1, set while it moves)
  P.def(0xB538, 'is_solid', r => {
    const iy = r.iy & 0xFFFF;
    if (!M[iy]) return { zf: true, a: 0 };
    const a = (~M[iy + 7]) & 2;
    return { zf: !a, a };
  });
  // blocked_by_any ($B4FD): carry when the object at IX, as it stands, overlaps any solid object;
  // its own +7 bit 1 is left clear after
  def(0xB4FD, 'blocked_by_any', ix => {
    M[ix + 7] |= 2;
    let hit = false;
    for (let k = 0, iy = 0x5C08; k < 0x28; k++, iy += 0x20) {
      P.count('solidScan');
      if (P.is_solid({ iy }).zf) continue;
      if (!P.overlap_x({ ix, iy, l: 0, h: 0, c: 0 }).cf) continue;
      if (!P.overlap_y({ ix, iy, l: 0, h: 0, c: 0 }).cf) continue;
      if (!P.overlap_z({ ix, iy, l: 0, h: 0, c: 0 }).cf) continue;
      hit = true; break;
    }
    M[ix + 7] &= 0xFD;
    return { cf: hit };
  });

  // The drawing offsets: set_offset ($C72B) and the entries that give it HL
  P.def(0xC72B, 'set_offset', r => { const ix = r.ix & 0xFFFF; M[ix + 0x12] = r.l & 255; M[ix + 0x13] = r.h & 255; return {}; });
  const OFFSETS = { 0xC4D3: ['offset_tree', 0xFEF8], 0xC4D8: ['offset_small', 0xFCF4], 0xC4DD: ['offset_figure', 0xFAF4],
    0xC4E3: ['offset_block', 0xF8F0], 0xC4E8: ['offset_wall_a', 0xFFEC], 0xC4ED: ['offset_wall_b', 0xFEF4],
    0xC4F2: ['offset_wall_c', 0xFCF8], 0xC4F7: ['offset_head', 0xF8F4], 0xC4FC: ['offset_wolf', 0xF9F4],
    0xC501: ['offset_wolf_head', 0xF4F4], 0xC506: ['offset_large', 0xF4F0], 0xC50B: ['offset_low', 0x07F4],
    0xC510: ['offset_wanderer', 0x03F4] };
  for (const [a, [name, hl]] of Object.entries(OFFSETS)) {
    def(+a, name, ix => { M[ix + 0x12] = hl & 255; M[ix + 0x13] = hl >> 8; return { hl }; });
  }
  const offset = (ix, hl) => { M[ix + 0x12] = hl & 255; M[ix + 0x13] = hl >> 8; };

  // show_object ($C692): the object to be drawn and its old place cleared (+7 bits 4 and 5), and
  // whatever overlaps it marked to be drawn again
  def(0xC692, 'show_object', ix => { M[ix + 7] |= 0x30; return P.mark_overlapping({ ix }); });
  // show_object_iy ($C69D): the same for the record at IY
  P.def(0xC69D, 'show_object_iy', r => { P.show_object({ ix: r.iy & 0xFFFF }); return {}; });
  // make_deadly ($B85C): the object harms what it bumps into and what bumps into it (+$0D bits 7, 5)
  def(0xB85C, 'make_deadly', ix => { M[ix + 0x0D] |= 0xA0; return { a: M[ix + 0x0D] }; });
  def(0xB856, 'deadly_show', ix => { P.make_deadly({ ix }); return show(ix); });
  // move_object ($C700): a step of gravity (Z speed down by one), the move cut short by whatever is
  // in the way (collide_move), then made (add_velocity)
  def(0xC700, 'move_object', ix => {
    M[ix + 0x0B] = sub(M[ix + 0x0B], 1);
    P.collide_move({ ix });
    return P.add_velocity({ ix });
  });
  def(0xC706, 'add_velocity', ix => {
    M[ix + 1] = add(M[ix + 1], M[ix + 9]);
    M[ix + 2] = add(M[ix + 2], M[ix + 0x0A]);
    M[ix + 3] = add(M[ix + 3], M[ix + 0x0B]);
    return { a: M[ix + 3] };
  });
  def(0xB5AF, 'move_and_show', ix => { P.move_object({ ix }); return show(ix); });
  // next_frame_pair ($B985) and next_frame_4 ($B98C): the next of two or of four frames
  def(0xB985, 'next_frame_pair', ix => { M[ix] ^= 1; return { a: M[ix] }; });
  def(0xB98C, 'next_frame_4', ix => { M[ix] = (M[ix] & 0xFC) | ((M[ix] + 1) & 3); return { a: M[ix] }; });
  // head_for_player ($B965): X speed C and Y speed B, each signed towards Sabreman
  def(0xB965, 'head_for_player', (ix, r) => {
    M[ix + 9] = (sub(M[ix + 1], M[0x5C09]) & 0x80) ? r.c & 255 : neg(r.c);
    M[ix + 0x0A] = (sub(M[ix + 2], M[0x5C0A]) & 0x80) ? r.b & 255 : neg(r.b);
    return { hl: 0x5C0B };
  });
  // face_direction ($B76C): the frame (type bit 0) and mirroring (+7 bit 6) for the way it moves
  def(0xB76C, 'face_direction', ix => {
    const x = M[ix + 9], y = M[ix + 0x0A];
    if (!(x | y)) return {};
    if (x >= y) {
      if (x & 0x80) M[ix] &= 0xFE; else M[ix] |= 1;
      M[ix + 7] &= 0xBF;
    } else {
      if (y & 0x80) M[ix] |= 1; else M[ix] &= 0xFE;
      M[ix + 7] |= 0x40;
    }
    return {};
  });

  // end_spiral ($B566): the sparkles that spiral up from the cauldron when the quest is won, each
  // circling out by the quarter of the room it is in, until high enough (end_spiral_home), when they
  // home in on Sabreman: close enough, and the game is over
  def(0xB566, 'end_spiral', ix => {
    offset(ix, 0xFCF4);
    if (M[ix + 3] >= 0xA4) return P.end_spiral_home({ ix });
    M[ix + 0x0B] = 3;
    const q = ((M[ix + 1] >> 7) << 1) | (M[ix + 2] >> 7);
    const hl = [0x04FC, 0x0404, 0xFCFC, 0xFC04][q];
    M[ix + 9] = hl & 255; M[ix + 0x0A] = hl >> 8;
    let a = M[0x5BA5] & 3; if (!a) a = 1;
    M[ix] = a + 0x82;
    return spiralSound(ix);
  });
  const spiralSound = ix => { M[0x5BC5] = M[ix + 3]; return P.move_and_show({ ix }); };
  def(0xB5C4, 'end_spiral_home', ix => {
    if (abs8(sub(M[0x5C09], M[ix + 1])) < 6 && abs8(sub(M[0x5C0A], M[ix + 2])) < 6) throw P.OVER;
    M[ix + 0x0D] |= 0x80; M[ix + 7] |= 2; M[ix + 0x0B] = 1;
    P.head_for_player({ ix, bc: 0x0404 });
    return spiralSound(ix);
  });

  // chasing_ball ($B5FF): a ball that bounces after Sabreman, or away from the wolf: the jumps at
  // $B65D and $B676 rewritten to JR NC (towards) or JR C (away) by what he is; a higher bounce in
  // odd rooms; on each landing it turns along X or Y at random (the refresh register)
  def(0xB5FF, 'chasing_ball', ix => {
    offset(ix, 0xFCF8);
    const sx = M[ix + 9], sy = M[ix + 0x0A];
    M[0x5BC2] = M[ix + 0x0B];
    P.move_object({ ix });
    M[ix + 9] = sx; M[ix + 0x0A] = sy;
    const op = sub(M[0x5C08], 0x10) < 0x20 ? 0x38 : 0x30;
    M[0xB65D] = op; M[0xB676] = op;
    const a = (M[0x5C10] & 1) ? (M[0x5BA5] & 3) + 4 : 4;
    if (M[ix + 0x0C] & 4) {
      M[ix + 0x0B] = a;
      if (M[0x5BC2] & 0x80) P.snd_rom_noise({});
      if (P.readR() & 1) {
        const cy = M[0x5C0A] < M[ix + 2], taken = M[0xB65D] === 0x30 ? !cy : cy;
        M[ix + 0x0A] = taken ? 2 : neg(2);
        M[ix + 9] = 0;
      } else {
        const cy = M[0x5C09] < M[ix + 1], taken = M[0xB676] === 0x30 ? !cy : cy;
        M[ix + 9] = taken ? 2 : neg(2);
        M[ix + 0x0A] = 0;
      }
    }
    P.next_frame_pair({ ix });
    return P.deadly_show({ ix });
  });

  // collapsing_block ($B683): once something has landed on it (+$0D bit 3), falls a step
  def(0xB683, 'collapsing_block', ix => {
    offset(ix, 0xF8F0);
    if (!(M[ix + 0x0D] & 8)) return {};
    M[ix + 0x0D] &= 0xF7;
    M[ix + 0x0B] = 0;
    P.move_object({ ix });
    if (!(M[ix + 0x0C] & 4)) P.snd_by_height({ ix });
    return show(ix);
  });
  // vanishing_block ($B6A2): once something has landed on it, it starts to vanish (type $B8)
  def(0xB6A2, 'vanishing_block', ix => {
    offset(ix, 0xF8F0);
    if (!(M[ix + 0x0D] & 8)) return {};
    M[ix] = 0xB8;
    return P.vanish_step({ ix });
  });
  // block_patrol ($B6BF) for the gliding blocks: along X (block_patrol_x, H=1, L=9) or Y
  // (block_patrol_y, H=2, L=$0A), the (IX+d) operands at $B6E0 and $B6F1 rewritten to that axis; the
  // block steps one at a time towards a target the pass count moves to and fro over 16 places, half
  // a cycle apart for records in odd and even pairs
  const patrol = (ix, h, l) => {
    M[0xB6E0] = h; M[0xB6F1] = l;
    offset(ix, 0xF8F0);
    let a = add(M[0x5BA2], ((ix & 255) >> 1) & 0x10);
    if (a & 0x10) a = (~a) & 255;
    const c = a & 0x0F;
    const d = a => (ix + ((M[a] ^ 0x80) - 0x80)) & 0xFFFF;   // (IX+d): d signed
    const p = add(M[d(0xB6E0)], 8) & 0x0F;
    if (p === c) return show(ix);
    M[d(0xB6F1)] = p < c ? 1 : neg(1);
    M[ix + 0x0B] = 1;
    return P.move_and_show({ ix });
  };
  def(0xB6BF, 'block_patrol', (ix, r) => patrol(ix, r.h & 255, r.l & 255));
  def(0xB6B1, 'block_patrol_y', ix => { P.snd_by_y({ ix }); return patrol(ix, 2, 0x0A); });
  def(0xB6B9, 'block_patrol_x', ix => { P.snd_by_x({ ix }); return patrol(ix, 1, 9); });

  // legs_walk ($B6F9): a guard's or the wizard's legs, which their head moves: while they move, a
  // footstep, the frame for the way they face (type bit 3, +7 bit 6), the next step of the walk
  def(0xB6F9, 'legs_walk', ix => {
    offset(ix, 0xFAF4);
    const x = M[ix + 9], y = M[ix + 0x0A];
    if (!(x | y)) return {};
    P.snd_roll({ ix });
    if (x >= y) {
      if (x & 0x80) M[ix] &= 0xF7; else M[ix] |= 8;
      M[ix + 7] &= 0xBF;
    } else {
      if (M[ix + 0x0A] & 0x80) M[ix] |= 8; else M[ix] &= 0xF7;
      M[ix + 7] |= 0x40;
    }
    P.next_walk_frame({ ix });
    return show(ix);
  });
  // guard_head ($B73C): a guard walking to and fro along X, 2 a pass the way +$0D bit 0 says, its
  // legs (the next record) given the same speed and kept under it; turns at a bump; harmful
  def(0xB73C, 'guard_head', ix => {
    offset(ix, 0x07F4);
    const a = (M[ix + 0x0D] & 1) ? 2 : neg(2);
    M[ix + 9] = a; M[ix + 0x29] = a;
    P.face_direction({ ix });
    P.move_object({ ix });
    if (M[ix + 0x0C] & 1) M[ix + 0x0D] ^= 1;
    M[ix + 0x21] = M[ix + 1];
    return P.deadly_show({ ix });
  });
  def(0xB7A3, 'gargoyle', ix => { P.make_deadly({ ix }); offset(ix, 0xF9F4); return {}; });
  def(0xB7E7, 'spikes', ix => { P.make_deadly({ ix }); offset(ix, 0xF8F0); return {}; });
  // spiked_ball ($B7A9): a ball that drops from the ceiling, at random, one at a time, unless the
  // room's balls are held (odd rooms); harmful
  def(0xB7A9, 'spiked_ball', ix => {
    P.make_deadly({ ix });
    offset(ix, 0xF8F0);
    if (M[0x5BC0]) return {};
    if (!(M[ix + 0x0D] & 4)) {
      if (M[0x5BBF]) return {};
      if (M[0x5BA5] >= 0x10) return {};
      M[ix + 0x0D] |= 4; M[0x5BBF] = 1;
      return {};
    }
    P.move_object({ ix });
    if (M[ix + 0x0C] & 4) { M[ix + 0x0D] &= 0xFB; M[0x5BBF] = 0; } else P.snd_by_height({ ix });
    return show(ix);
  });
  // fire_patrol_x ($B7ED) and fire_patrol_y ($B80F): a fire moving to and fro along an axis, 2 a
  // pass the way +$0D bit 0 (or 1) says, turning with a buzz at a bump; harmful
  const firePatrol = (ix, bit, sp, snd) => {
    offset(ix, 0xFCF8);
    M[ix + 0x0B] = 1;
    M[ix + sp] = (M[ix + 0x0D] & bit) ? 2 : neg(2);
    snd({ ix });
    P.move_object({ ix });
    if (M[ix + 0x0C] & bit) { M[ix + 0x0D] ^= bit; P.snd_rom_noise({}); }
    P.next_frame_pair({ ix });
    return P.deadly_show({ ix });
  };
  def(0xB7ED, 'fire_patrol_x', ix => firePatrol(ix, 1, 9, P.snd_by_x));
  def(0xB80F, 'fire_patrol_y', ix => firePatrol(ix, 2, 0x0A, P.snd_by_y));
  // fire_flicker ($B83F): a fire that stays put, flickering (mirrored at random) every other turn
  def(0xB83F, 'fire_flicker', ix => {
    offset(ix, 0xFCF8);
    if (!(M[0x5BBC] & 1)) return {};
    M[ix + 7] ^= M[0x5BA5] & 0x40;
    P.next_frame_pair({ ix });
    return P.deadly_show({ ix });
  });
  // bouncing_ball ($B865): a ball bouncing up to 32 above where it started, with a buzz at each
  // landing; harmful
  def(0xB865, 'bouncing_ball', ix => {
    offset(ix, 0xFCF8);
    if (!M[0x5BBD]) M[0x5BBD] = add(M[ix + 3], 0x20);
    P.next_frame_pair({ ix });
    P.snd_by_height({ ix });
    if (!(M[ix + 0x0D] & 4)) {
      P.move_object({ ix });
      if (M[ix + 0x0C] & 4) { M[ix + 0x0D] |= 4; P.snd_rom_noise({}); }
    } else {
      M[ix + 0x0B] = 3;
      P.move_object({ ix });
      if (M[0x5BBD] < M[ix + 3]) M[ix + 0x0D] &= 0xFB;
    }
    return P.deadly_show({ ix });
  });

  // spawn_cauldron_magic ($B8A9): in the cauldron room ($88), while the second movable record is free
  // and the quest is not won, the cauldron's sparkle (cauldron_magic_record) put there
  P.def(0xB8A9, 'spawn_cauldron_magic', () => {
    if (M[0x5C10] !== 0x88 || M[0x5C68] || M[0x5BC3]) return {};
    for (let k = 0; k < 0x12; k++) M[0x5C68 + k] = M[0xB8C8 + k];
    offset(0x5C68, 0xFCF4);
    return { ix: 0x5C68 };
  });
  // cauldron_magic ($B8DA): the sparkle over the cauldron, gone while something is carried in; it
  // rises to $A0 and hovers, showing the next charm wanted, or, while Sabreman is the wolf, turns
  // into the hunter that kills him (type bit 2)
  def(0xB8DA, 'cauldron_magic', ix => {
    offset(ix, 0xFCF4);
    if (M[0x5C48]) return P.remove_object({ ix });
    M[ix + 7] |= 2;
    P.move_object({ ix });
    P.next_frame_4({ ix });
    const low = M[ix + 3] < 0xA0;
    M[ix + 0x0B] = 2;
    if (low) return show(ix);
    M[ix + 0x0B] = 1;
    if (sub(M[0x5C08], 0x30) < 0x10) { M[ix] |= 4; M[ix + 7] &= 0xFD; return show(ix); }
    if (M[ix] & 3) return show(ix);
    const hl = P.next_charm({}).hl;
    M[ix] = M[hl] | 0xA8;
    return show(ix);
  });
  def(0xB923, 'charm_vision', ix => { offset(ix, 0xFCF4); M[ix] = 0xA0; return show(ix); });
  // wolf_hunter ($B92C): the hunter heads for Sabreman, slowly outside the cauldron room while he
  // is the man; in the cauldron room it goes once he is not the wolf
  def(0xB92C, 'wolf_hunter', ix => {
    offset(ix, 0xFCF4);
    const bc = M[ix + 8] !== 0x88 && (M[0x5C0F] & 1) ? 0x0101 : 0x0404;
    P.head_for_player({ ix, bc });
    P.move_object({ ix });
    P.next_frame_4({ ix });
    if (M[ix + 8] === 0x88 && sub(M[0x5C08], 0x10) >= 0x40) M[ix] = 1;
    return P.charm_sound_show({ ix });
  });
  def(0xB95E, 'remove_object', ix => { M[ix] = 1; return P.charm_sound_show({ ix }); });
  def(0xB962, 'sound_and_show', ix => P.charm_sound_show({ ix }));

  // ticking_block ($C4AA): a block that ticks and does not move across
  def(0xC4AA, 'ticking_block', ix => { offset(ix, 0xF8F0); P.stop_xy({ ix }); P.snd_tick({}); return P.move_and_show({ ix }); });
  // chest ($C4B6), table ($C4C3), pushable ($C4C6): things that fall and can be pushed; shown with a
  // sound when they move, a table stopped again
  def(0xC4B6, 'chest', ix => {
    offset(ix, 0xF8F0);
    P.move_object({ ix });
    if (P.is_moving({ ix }).zf) return {};
    return P.charm_sound_show({ ix });
  });
  const pushable = ix => {
    P.move_object({ ix });
    if (P.is_moving({ ix }).zf) return {};
    P.stop_xy({ ix });
    return P.charm_sound_show({ ix });
  };
  def(0xC4C3, 'table', ix => { offset(ix, 0xF8F0); return pushable(ix); });
  def(0xC4C6, 'pushable', ix => pushable(ix));

  // ghost ($C5C8): a ghost that wanders, choosing new speeds (ghost_speeds) when it stops or bumps
  // into something across; harmful
  P.def(0xC645, 'ghost_speed', r => ({ a: M[0xC64E + (r.a & 255)], hl: 0xC64E + (r.a & 255), bc: 0xC64E }));
  def(0xC5C8, 'ghost', ix => {
    offset(ix, 0xFAF4);
    P.move_object({ ix });
    if (!(M[ix + 9] | M[ix + 0x0A]) || (M[ix + 0x0C] & 3)) {
      M[ix + 9] = M[0xC64E + (M[0x5BA5] & 3) + 4];
      M[ix + 0x0A] = M[0xC64E + (M[0x5BA2] & 3) + 4];
      P.ghost_face({ ix });
      P.snd_by_xyz({ ix });
    }
    P.next_frame_pair({ ix });
    return P.deadly_show({ ix });
  });
  def(0xC603, 'ghost_face', ix => {
    const c = abs8(M[ix + 9]), a = abs8(M[ix + 0x0A]);
    if (a < c) {
      if (M[ix + 9] & 0x80) M[ix] |= 2; else M[ix] &= 0xFD;
      M[ix + 7] |= 0x40;
    } else {
      if (M[ix + 0x0A] & 0x80) M[ix] &= 0xFD; else M[ix] |= 2;
      M[ix + 7] &= 0xBF;
    }
    return {};
  });

  // portcullis ($C65E): a portcullis that, one at a time (portcullis_moving), at random starts down
  // from the top or up from the floor; four drops, then only now and then (portcullis_count)
  def(0xC65E, 'portcullis', ix => {
    offset(ix, 0xFAF4);
    if (M[0x5BAF]) return {};
    const busy = () => { M[0x5BAF] = add(M[0x5BAF], 1); return show(ix); };
    const rest = () => {
      if (M[0x5BA5] & 0x1F) return {};
      M[ix] |= 1; M[ix + 0x0B] = 1;
      return busy();
    };
    if (M[0x5BAE] === M[ix + 3]) return rest();
    if (add(M[0x5BAE], 0x1F) >= M[ix + 3]) return rest();
    let a = M[0x5BB0];
    if (a >= 4) {
      if (M[0x5BA5] & 0x1F) return {};
      a = 0x80;
    }
    M[0x5BB0] = add(a, 1);
    M[ix] |= 1; M[ix + 0x0B] = 0xFF;
    return busy();
  });
  // portcullis_drop ($C6BD): a portcullis on the move, harmless to touch from below (+$0D bit 7):
  // still while Sabreman is leaving the room; falling until it lands with a crash, or rising until
  // 31 above the floor
  def(0xC6BD, 'portcullis_drop', ix => {
    offset(ix, 0xFAF4);
    M[ix + 0x0D] |= 0x80;
    if (M[0x5C14] & 0xF0) return {};
    const stop = () => { M[0x5BAF] = 0; M[ix] &= 0xFE; return show(ix); };
    if (M[ix + 0x0B] & 0x80) {
      M[ix + 0x0B] = sub(M[ix + 0x0B], 1);
      P.move_object({ ix });
      if (!(M[ix + 0x0C] & 4)) return show(ix);
      P.snd_noise({});
      return stop();
    }
    M[ix + 0x0B] = 2;
    P.snd_by_xyz({ ix });
    P.move_object({ ix });
    if (add(M[0x5BAE], 0x1F) >= M[ix + 3]) return show(ix);
    return stop();
  });

  // The arches: arch_right ($C722) only offsets the far post; arch_left ($C73C), the near post,
  // also marks what stands in its doorway and guides Sabreman through it (door_guide), the doorway
  // 13 in front of it along Y (or behind along X, mirrored), 6 by 15 (or 15 by 6)
  def(0xC722, 'arch_right', ix => { offset(ix, (M[ix + 7] & 0x40) ? 0xFEF9 : 0xFDF7); return {}; });
  const doorway = (ix, hl) => {
    M[ix + 0x0B] = M[ix + 3];
    P.mark_in_doorway({ ix, hl });
    return P.door_guide({ ix, hl });
  };
  const archY = (ix, off) => {
    offset(ix, off);
    M[ix + 0x0A] = add(M[ix + 2], 0x0D);
    M[ix + 9] = M[ix + 1];
    return doorway(ix, 0x060F);
  };
  def(0xC737, 'arch_left_tree', ix => archY(ix, 0xFD01));
  def(0xC73C, 'arch_left', ix => {
    if (M[ix + 7] & 0x40) {
      offset(ix, 0xFEEF);
      M[ix + 9] = sub(M[ix + 1], 0x0D);
      M[ix + 0x0A] = M[ix + 2];
      return doorway(ix, 0x0F06);
    }
    if (M[ix] === 4) return archY(ix, 0xFD01);
    return archY(ix, 0xFDF9);
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
