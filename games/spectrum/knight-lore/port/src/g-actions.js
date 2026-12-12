// Sabreman's actions and what answers them ($B99C-$BA22, $BEFE-$C3A3, $CDDA-$CE48, $D022-$D129):
// appearing and vanishing, picking up and dropping, the charms in the cauldron, the quest won, the
// change between man and wolf, the heads that follow the legs, the wanderers, and the controls.
(function (root) {
'use strict';
const G = root.KLGroups = root.KLGroups || {};

G.actions = function (P) {
  const M = P.M;
  const add = (a, b) => (a + b) & 255, sub = (a, b) => (a - b) & 255;
  const def = (a, name, f) => P.def(a, name, r => f(r.ix & 0xFFFF, r));
  const show = ix => P.show_object({ ix });
  const word = a => M[a] | (M[a + 1] << 8);
  const spend = t => { P.T += t; P.count('exact', t); };
  const keys = row => P.read_keys({ a: row });

  // appear_step ($BEFE): the materialising sparkle, a frame further every other pass, with its sound
  def(0xBEFE, 'appear_step', ix => {
    P.offset_small({ ix });
    if (!(M[0x5BA2] & 1)) return {};
    M[ix] = add(M[ix], 1);
    P.snd_appear({ ix });
    return show(ix);
  });
  // appear_done ($BF11): the sparkle done, the thing it hid takes its own type back (+$10) and runs
  // its own handler this pass
  def(0xBF11, 'appear_done', ix => {
    P.offset_small({ ix });
    M[ix + 0x0D] &= 0xBF;
    M[ix] = M[ix + 0x10];
    return P.dispatch_object({ ix });
  });
  // start_vanish ($BF21), vanish_step ($BF2B), vanish_sound ($BF31): the vanishing sparkle (type
  // $70 on), a frame a pass, out of the collisions, the fading sound with each
  const vanishSound = ix => { P.snd_sparkle_fade({ ix }); return show(ix); };
  def(0xBF21, 'start_vanish', ix => { M[ix] = 0x70; M[ix + 7] |= 2; return vanishSound(ix); });
  def(0xBF2B, 'vanish_step', ix => { P.offset_small({ ix }); M[ix] = add(M[ix], 1); return vanishSound(ix); });
  def(0xBF31, 'vanish_sound', ix => vanishSound(ix));
  // vanish_from_world ($BF37): gone for good, its entry in the world's lists ((+$10)) cleared;
  // vanish_last ($BF3F): the record emptied
  const vanishLast = ix => { P.offset_small({ ix }); return P.remove_object({ ix }); };
  def(0xBF37, 'vanish_from_world', ix => { P.wr(word(ix + 0x10), 0); return vanishLast(ix); });
  def(0xBF3F, 'vanish_last', ix => vanishLast(ix));

  // pick_pressed ($BFFB): NZ when the pick-up control is held: bit 4 of the controls, or, with a
  // joystick in directional control, bit 5 (any key)
  P.def(0xBFFB, 'pick_pressed', () => {
    const mode = M[0x5BA4];
    let a = M[0x5BB5];
    if ((mode & 6) && (mode & 8)) a = ((a >> 1) | (a << 7)) & 255;
    a &= 0x10;
    return { a, zf: !a, hl: 0x5BA4 };
  });
  const pressed = () => P.pick_pressed({}).a;
  // pick_release ($C0A9): nothing more until the control is let go
  P.def(0xC0A9, 'pick_release', () => { if (!pressed()) M[0x5BB3] = 0; return {}; });
  // charm_in_reach ($C172): carry when IY is a charm (types $60-$66) Sabreman can reach;
  // within_reach ($C17A): carry when IY overlaps IX across, and up to 4 below IX's feet
  const within = (ix, iy) => {
    if (!P.overlap_x({ ix, iy, c: 0 }).cf || !P.overlap_y({ ix, iy, l: 0 }).cf) return false;
    M[ix + 3] = sub(M[ix + 3], 4);
    const cf = P.overlap_z({ ix, iy, h: 0 }).cf;
    M[ix + 3] = add(M[ix + 3], 4);
    return cf;
  };
  def(0xC17A, 'within_reach', (ix, r) => ({ cf: within(ix, r.iy & 0xFFFF) }));
  def(0xC172, 'charm_in_reach', (ix, r) => {
    const iy = r.iy & 0xFFFF;
    if (sub(M[iy], 0x60) >= 7) return { cf: false };
    return { cf: within(ix, iy) };
  });
  // is_moving ($C1A1): NZ when IX has any speed
  def(0xC1A1, 'is_moving', ix => { const a = M[ix + 9] | M[ix + 0x0A] | M[ix + 0x0B]; return { a, zf: !a }; });

  // The pocket: four entries of four bytes from $5BD8 (type, +7, the world-list address), the
  // first a place to stand in, the other three carried. inventory_shift ($C12B): each moved on one
  // (the last falls off), the first emptied
  const shift = () => {
    for (let k = 11; k >= 0; k--) M[0x5BDC + k] = M[0x5BD8 + k];
    P.zero_bytes({ de: 0x5BD8, b: 4 });
  };
  // place_object ($C106): the record IY made the thing the pocket entry at HL - 1 holds, in this room
  const place = (ix, iy, hl) => {
    M[iy + 4] = 5; M[iy + 5] = 5; M[iy + 6] = 0x0C;
    M[iy + 7] = M[hl]; M[iy + 8] = M[ix + 8];
    M[iy + 0x10] = M[hl + 1]; M[iy + 0x11] = M[hl + 2];
    M[iy + 0x0D] |= 1;
  };
  // pick_object ($C141): the charm at IY into the pocket's first entry, out of the world's lists;
  // the last thing carried, if any, left where it lay
  const pickObject = (ix, iy) => {
    M[0x5BC0] = 0;
    M[0x5BD8] = M[iy]; M[0x5BD9] = M[iy + 7];
    const de = word(iy + 0x10);
    P.wr(de, 0);
    M[0x5BDA] = de & 255; M[0x5BDB] = de >> 8;
    P.show_object_iy({ iy });
    M[iy] = 1;
    if (M[0x5BE4]) { M[iy] = M[0x5BE4]; place(ix, iy, 0x5BE5); }
    shift();
  };
  // drop_object ($C0B2): the last thing carried put down at his feet in the empty record IY, and
  // Sabreman lifted onto it; on the cauldron (room $88, high enough) it goes in. With nothing
  // carried in the last place, the pocket turns round instead; with no headroom, nothing.
  const dropObject = (ix, iy) => {
    if (!M[0x5BE4]) return shift();
    if (M[0x5BD3]) return;
    M[iy] = M[0x5BE4];
    if (M[ix + 8] === 0x88 && M[ix + 3] >= 0x98) { M[iy] |= 8; M[0x5BC4] = 1; }
    M[iy + 1] = M[ix + 1]; M[iy + 2] = M[ix + 2]; M[iy + 3] = M[ix + 3];
    M[ix + 3] = add(M[ix + 3], 0x0C); M[ix + 0x23] = add(M[ix + 0x23], 0x0C);
    P.screen_position({ ix: iy });
    place(ix, iy, 0x5BE5);
    shift();
  };
  // pick_up_drop ($C00E): the pick-up control, pressed again: standing on the floor inside the
  // room, a charm within reach (his size grown by 4 each way meanwhile) taken, or else the last
  // thing carried dropped into a free record (one in the cauldron room); a blip either way. The
  // blip's loop leaves C 0, and the controls with it, for the rest of his turn.
  def(0xC00E, 'pick_up_drop', ix => {
    if (M[0x5BB3]) return P.pick_release({});
    if (!pressed() || !P.inside_room({ ix }).cf) return {};
    if ((M[ix + 0x0C] & 8) || !(M[ix + 0x0C] & 4)) return {};
    M[0x5BD3] = 0;
    const z = M[ix + 3];
    M[ix + 3] = add(z, 0x0C);
    const blocked = P.blocked_by_any({ ix }).cf;
    M[ix + 3] = z;
    if (blocked) M[0x5BD3] = 1;
    P.snd_blip({});
    M[0x5BB3] = 1; M[0x5BB4] = 1;
    const s4 = M[ix + 4], s5 = M[ix + 5], s6 = M[ix + 6];
    M[ix + 4] = add(s4, 4); M[ix + 5] = add(s5, 4); M[ix + 6] = add(s6, 4);
    const done = () => { M[ix + 6] = s6; M[ix + 4] = s4; M[ix + 5] = s5; return { c: 0 }; };
    for (let k = 0, iy = 0x5C48; k < 2; k++, iy += 0x20) {
      if (P.charm_in_reach({ ix, iy }).cf) { pickObject(ix, iy); return done(); }
    }
    if (!pressed()) return done();
    const n = M[ix + 8] === 0x88 ? 1 : 2;
    for (let k = 0, iy = 0x5C48; k < n; k++, iy += 0x20) if (!M[iy]) { dropObject(ix, iy); return done(); }
    return done();
  });

  // extra_life ($C1AB): the ball that gives a life, taken when Sabreman (a step bigger) reaches it:
  // out of the world, a life more, the panel's count redrawn; pushable either way
  def(0xC1AB, 'extra_life', ix => {
    P.offset_tree({ ix });
    const s = 0x5C08;
    M[s + 4] = add(M[s + 4], 1); M[s + 5] = add(M[s + 5], 1);
    const got = within(s, ix);
    M[s + 4] = sub(M[s + 4], 1); M[s + 5] = sub(M[s + 5], 1);
    if (got) {
      M[ix] |= 8;
      P.offset_small({ ix });
      P.wr(word(ix + 0x10), 0);
      M[0x5BBA] = add(M[0x5BBA], 1);
      M[0x5BC0] = 0;
      P.snd_blip({});
      P.draw_lives({});
      P.copy_panel_cells({ bc: 0x2020 });
    }
    return P.pushable({ ix });
  });

  // The charm dropped into the cauldron: it drifts to the middle, sinks to height $80 and is
  // judged against the charm the wizard wants next (charm_order, $C27D, by charms_delivered)
  const soundShow = ix => { P.snd_by_xyz({ ix }); return show(ix); };
  const moveShow = ix => { P.move_object({ ix }); return soundShow(ix); };
  def(0xC232, 'charm_sound_show', ix => soundShow(ix));
  def(0xC22F, 'charm_move_show', ix => moveShow(ix));
  P.def(0xC274, 'next_charm', () => P.add_a_hl({ a: M[0x5BBB], hl: 0xC27D }));
  // flash_screen ($C2A5): sixteen times, every attribute's ink one on, the fading sound, a pause
  // of 8,192 turns; its T-states counted to the cycle, as its sounds' are
  P.def(0xC2A5, 'flash_screen', r => {
    spend(17 + 7);
    for (let d = 16; d; d--) {
      spend(20);
      for (let a = 0x5800; a < 0x5B00; a++) M[a] = (M[a] & 0xF8) | ((M[a] + 1) & 7);
      spend(768 * 79 - 5);
      P.snd_sparkle_fade({ ix: r.ix });
      spend(10 + 0x2000 * 26 - 5 + 4 + (d > 1 ? 12 : 7));
    }
    spend(10);
    return { bc: 0, d: 0, a: 0 };
  });
  // quest_complete ($C2CC): the quest won: every record from the fourth on gone (all but Sabreman
  // and the two carried), and from the fourteenth on, type 7 (the wizard's) made $83
  P.def(0xC2CC, 'quest_complete', () => {
    M[0x5BC3] = 1;
    let ix = 0x5C68;
    for (let b = 0; b < 11; b++, ix += 0x20) { show(ix); M[ix] = 1; }
    for (; ix < 0x6108; ix += 0x20) if (M[ix] === 7) M[ix] = 0x83;
    return {};
  });
  const judged = ix => {
    M[ix + 3] = 0x80;
    const hl = P.next_charm({}).hl & 0xFFFF;
    if ((M[ix] & 7) === M[hl]) {
      M[0x5BBB] = add(M[0x5BBB], 1);
      P.flash_screen({ ix });
      if (M[0x5BBB] === 0x0E) P.quest_complete({});
    }
    M[0x5BC4] = 0;
    P.wr(word(ix + 0x10), 0);
    return P.remove_object({ ix });
  };
  def(0xC245, 'charm_judged', ix => judged(ix));
  const atCentre = ix => {
    if (M[ix + 3] <= 0x80) return judged(ix);
    M[ix + 7] |= 2;
    return moveShow(ix);
  };
  def(0xC238, 'charm_at_centre', ix => atCentre(ix));
  def(0xC1F1, 'charm_in_cauldron', ix => {
    P.offset_small({ ix });
    const toward = v => { const a = sub(v, 0x80); return a === 0 ? 0 : a & 0x80 ? 1 : 0xFF; };
    M[ix + 9] = toward(M[ix + 1]);
    M[ix + 0x0A] = toward(M[ix + 2]);
    if (M[ix + 1] === 0x80 && M[ix + 2] === 0x80) return atCentre(ix);
    M[ix + 0x0B] = M[ix + 3] >= 0x98 ? 1 : 2;
    return moveShow(ix);
  });
  // charm ($C28B): a charm lying in a room, falling and pushed; when it stops (or has just been
  // put down, +$0D bit 0) its speed is cleared and it sounds
  def(0xC28B, 'charm', ix => {
    P.offset_small({ ix });
    P.move_object({ ix });
    if (!(M[ix + 0x0D] & 1) && P.is_moving({ ix }).zf) return {};
    M[ix + 0x0D] &= 0xFE;
    P.stop_xy({ ix });
    return soundShow(ix);
  });

  // The change between man and wolf, at sunrise and sunset (transform_due): start_transform
  // ($C306), on the ground and still, ends his turn (its INC SPs drop player_legs' return), keeps
  // his type, hides his head and starts eight frames; transforming ($C337) shows one every fourth
  // pass; transform_frame ($C357) picks one of $5C-$5F by the refresh register, never the same
  // twice, mirrored each time; transform_end ($C377) gives him the other figure
  const frame = ix => {
    let a = (add(M[0x5BA5], P.readR()) & 3) | 0x5C;
    if (a === M[ix]) a ^= 1;
    M[ix] = a;
    M[ix + 7] ^= 0x40;
    return show(ix);
  };
  const transformEnd = ix => {
    const a = M[0x5BB1] ^ 0x20;
    M[ix] = a; M[ix + 0x20] = add(a, 0x10); M[0x5BB1] = 0;
    P.offset_figure({ ix });
    if (M[ix] & 0x20) M[ix + 0x13] = sub(M[ix + 0x13], 1);
    return show(ix);
  };
  def(0xC306, 'start_transform', ix => {
    if (!M[0x5BB1] || (M[ix + 0x0C] & 0xF0) || (M[ix + 0x0C] & 8)) return {};
    M[0x5BB1] = M[ix];
    M[ix + 0x10] = 8;
    M[ix + 0x20] = 1;
    show(ix + 0x20);
    P.offset_wall_b({ ix });
    frame(ix);
    throw P.NEXT;
  });
  def(0xC357, 'transform_frame', ix => frame(ix));
  def(0xC377, 'transform_end', ix => transformEnd(ix));
  def(0xC337, 'transforming', ix => {
    P.offset_wall_b({ ix });
    if ((M[ix + 0x0D] & 0x40) && !M[0x5BC3]) return P.start_vanish({ ix });
    if (M[0x5BA2] & 3) return {};
    P.snd_transform({ ix });
    M[ix + 0x10] = sub(M[ix + 0x10], 1);
    return M[ix + 0x10] ? frame(ix) : transformEnd(ix);
  });

  // head_man ($CDDA), head_wolf ($CDDF), head_follow ($CDE2): a head rides on the legs before it
  // (IX - $20), 12 higher, out of the collisions; now and then (rnd 0, 1, $FE or $FF) it blinks or
  // looks round for eight passes. Killed with the quest not won, it vanishes.
  const follow = ix => {
    if (!M[0x5BC3] && (M[ix + 0x0D] & 0x40)) return P.start_vanish({ ix });
    const iy = (ix - 0x20) & 0xFFFF;
    for (let k = 1; k <= 7; k++) M[ix + k] = M[iy + k];
    M[ix + 6] = 0;
    M[ix + 7] |= 2;
    if (M[ix + 0x0D] & 0x0F) M[ix + 0x0D] = sub(M[ix + 0x0D], 1);
    else {
      const r = M[0x5BA5];
      let a = M[iy];
      if (r < 2) { a = (a & 0xF8) | 6; M[ix + 0x0D] = 8; } else if (r >= 0xFE) { a = (a & 0xF8) | 7; M[ix + 0x0D] = 8; }
      M[ix] = add(a, 0x10);
    }
    M[ix + 3] = add(M[iy + 3], 0x0C);
    return P.mark_overlapping({ ix });
  };
  def(0xCDE2, 'head_follow', ix => follow(ix));
  def(0xCDDA, 'head_man', ix => { P.offset_head({ ix }); return follow(ix); });
  def(0xCDDF, 'head_wolf', ix => { P.offset_wolf_head({ ix }); return follow(ix); });

  // The wanderers ($B9A5): legs and head moving together, 2 a pass, turning a quarter (+$0D bits
  // 0-1) at each bump: west, then south, east, north; harmful
  const WANDER = [[0x00FE, 1, 0x0200], [0x0200, 2, 0x0002], [0x0002, 1, 0xFE00], [0xFE00, 2, 0x00FE]];
  def(0xB9CC, 'wander_direction', ix => {
    const [h0, bit, h1] = WANDER[M[ix + 0x0D] & 3];
    if (!(M[ix + 0x0C] & bit)) return { hl: h0 };
    M[ix + 0x0D] = (M[ix + 0x0D] & 0xFC) | ((M[ix + 0x0D] + 1) & 3);
    return { hl: h1 };
  });
  def(0xB9A5, 'wander_head', ix => {
    P.offset_wanderer({ ix });
    P.move_object({ ix });
    const hl = P.wander_direction({ ix }).hl;
    const l = hl & 255, h = hl >> 8;
    M[ix + 9] = l; M[ix + 0x29] = l; M[ix + 0x0A] = h; M[ix + 0x2A] = h;
    M[ix + 0x21] = M[ix + 1]; M[ix + 0x22] = M[ix + 2];
    P.face_direction({ ix });
    return P.deadly_show({ ix });
  });
  // cauldron ($B99C), cauldron_froth ($B99F): only drawn
  def(0xB99C, 'cauldron', ix => P.offset_large({ ix }));
  def(0xB99F, 'cauldron_froth', ix => P.set_offset({ ix, hl: 0x0CE8 }));

  // The controls (read_controls, $D022), as bits of C: 0 left, 1 right, 2 forward, 3 jump, 4 pick up
  // or drop, 5 any key; none while the quest is won or he stands on the cauldron. control_mode
  // bits 1-2 choose the keyboard, a Kempston joystick, a cursor joystick or the Interface 2's.
  // read_any_key ($D111): bit 5 from every half-row but the number keys', CAPS SHIFT and SPACE
  // left out; the controls kept in input_bits
  const anyKey = c => {
    const b = keys(0x7E).a & 0x1E;
    if (keys(0x99).a | b) c |= 0x20;
    M[0x5BB5] = c;
    return { c, a: c };
  };
  P.def(0xD111, 'read_any_key', r => anyKey(r.c & 255));
  // read_keyboard ($D0C8): Z or C left, X or V right, B or M left, N or SYMBOL SHIFT right, A to
  // ENTER (two half-rows) forward, Q to P jump, 1 to 0 pick up
  const keyboard = () => {
    let a = keys(0xFE).a;
    a = ((a >> 1) | (a << 7)) & 255;
    let c = ((a & 3) | (a >> 2)) & 3;
    a = keys(0x7F).a;
    if (a & 2) c |= 2;
    if (a & 4) c |= 1;
    if (a & 8) c |= 2;
    if (a & 16) c |= 1;
    if (!keys(0xBD).zf) c |= 4;
    if (!keys(0xDB).zf) c |= 8;
    if (!keys(0xE7).zf) c |= 16;
    return c;
  };
  P.def(0xD0C8, 'read_keyboard', () => anyKey(keyboard()));
  // read_kempston ($D077): port $1F, right, left, down (pick up), up (forward), fire (jump)
  const kempston = () => {
    const a = P.io.in(0x001F) & 255;
    let c = 0;
    if (a & 1) c |= 2;
    if (a & 2) c |= 1;
    if (a & 4) c |= 16;
    if (a & 8) c |= 4;
    if (a & 16) c |= 8;
    return c;
  };
  P.def(0xD077, 'read_kempston', () => anyKey(kempston()));
  // read_cursor ($D09C): 5 left, 8 right, 7 up (forward), 6 down (pick up), 0 jump
  const cursor = () => {
    let c = 0;
    if (keys(0xF7).a & 16) c |= 1;
    const a = keys(0xEF).a;
    if (a & 1) c |= 8;
    if (a & 8) c |= 4;
    if (a & 4) c |= 2;
    if (a & 16) c |= 16;
    return c;
  };
  P.def(0xD09C, 'read_cursor', () => anyKey(cursor()));
  // the Interface 2's two sticks ($D03E): 1 to 5 read backwards onto 6 to 0: 6 left, 7 right,
  // 8 down (pick up), 9 up (forward), 0 fire (jump)
  const if2 = () => {
    const a = keys(0xF7).a;
    let c = 0;
    for (let k = 0; k < 5; k++) c = (c << 1) | ((a >> k) & 1);
    const b = keys(0xEF).a | c;
    c = 0;
    if (b & 1) c |= 8;
    if (b & 2) c |= 4;
    if (b & 4) c |= 16;
    if (b & 8) c |= 2;
    if (b & 16) c |= 1;
    return c;
  };
  P.def(0xD022, 'read_controls', () => {
    if (M[0x5BC3] | M[0x5BC4]) return anyKey(0);
    const mode = (M[0x5BA4] >> 1) & 3;
    return anyKey(mode === 0 ? keyboard() : mode === 1 ? kempston() : mode === 2 ? cursor() : if2());
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
