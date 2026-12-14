// The creatures and objects ($9D41-$9F15, $A01B-$A054, $A1AB-$A7F7, $A858-$A97F, $AAED-$AC23,
// $AD07-$ADBD): the handler of each kind of object the main loop visits, and what they share.
// A handler is entered with IX at its slot and the registers the main loop leaves (g-main.js):
// D is $98, or $97 for the slot after Sabre Man's turn, and a creature that meets the room's left
// or right edge keeps that D as its y ($A44B returns before it works y out), as the game's does.
(function (root) {
'use strict';
const G = root.SWGroups = root.SWGroups || {};

G.objects = function (P) {
  const M = P.M, w = P.w, sb = P.sb;
  const rlc = (v, n) => { v &= 255; for (let k = 0; k < n; k++) v = ((v << 1) | (v >> 7)) & 255; return v; };
  const rrc = (v, n) => { v &= 255; for (let k = 0; k < n; k++) v = ((v >> 1) | (v << 7)) & 255; return v; };
  const neg = v => (-v) & 255;
  P.rlc = rlc; P.rrc = rrc;
  // Sabre Man's kind less $10 is below $20 while he walks or fights, the times he can be touched
  const active = () => ((M[0x9702] - 0x10) & 255) < 0x20;

  // touching ($AB01): carry when Sabre Man, walking or fighting and in the room, is within C to the
  // right of the object's x and L to its left, and within H below and B above its y; $AB0E is
  // entered with A his kind less $10 (L and H: $0C and $0F while he walks, $1C and $0F fighting)
  const touchFrom = (a, ix, b, c) => {
    const l = a < 0x10 ? 0x0C : 0x1C, h = 0x0F;
    let x = M[0x9705] - M[ix + 3];
    if (x < 0) { if (neg(x) >= l) return false; } else if (x >= c) return false;
    const y = M[0x9706] - M[ix + 4];
    if (y < 0) return neg(y) < b;
    return y < h;
  };
  P.def(0xAB01, 'touching', r => {
    if (M[0x96B5]) return { cf: false, zf: false };
    if (!active()) return { cf: false };
    return { cf: touchFrom((M[0x9702] - 0x10) & 255, r.ix, r.b & 255, r.c & 255) };
  });
  P.def(0xAB0E, 'touching_AB0E', r => ({ cf: touchFrom(r.a & 255, r.ix, r.b & 255, r.c & 255) }));
  // hit_sabreman ($AB36): carry when the creature touches Sabre Man while his colour is white
  // ($47); it knocks him down ($9704: 1 or 2 by bit 0 of D) unless he is fighting and facing it.
  // $AB3D starts at the room's test, leaving out the colour's.
  const hitFrom = (ix, b, c, d) => {
    if (M[0x9703] !== M[ix + 1]) return { cf: false };
    if (!P.touching({ ix, b, c }).cf) return { cf: false };
    const k = (M[0x9702] - 0x10) & 255;
    let knock = true;
    if (k >= 0x10) {
      const left = M[0x9705] < M[ix + 3];
      knock = (k & 8) ? !left : left;
    }
    if (knock) M[0x9704] = (d & 1) ? 1 : 2;
    return { cf: true };
  };
  P.def(0xAB36, 'hit_sabreman', r => (M[0x9707] !== 0x47 ? { cf: false } : hitFrom(r.ix, r.b & 255, r.c & 255, r.d & 255)));
  P.def(0xAB3D, 'hit_sabreman_AB3D', r => hitFrom(r.ix, r.b & 255, r.c & 255, r.d & 255));
  // same_position ($AAED): zero when (E, D) is the object's place
  const same = (ix, e, d) => e === M[ix + 3] && d === M[ix + 4];
  P.def(0xAAED, 'same_position', r => ({ zf: same(r.ix, r.e & 255, r.d & 255) }));

  // the drawing every handler ends with: draw_moving ($AD46), draw_and_colour ($AD5D), draw_new
  // ($AD63)
  P.def(0xAD5D, 'draw_and_colour', r => { P.move_sprite({ ix: r.ix }); return P.colour_object({ ix: r.ix }); });
  P.def(0xAD63, 'draw_new', r => { P.draw_sprite({ ix: r.ix }); return P.colour_object({ ix: r.ix }); });
  P.def(0xAD46, 'draw_moving', r => {
    const ix = r.ix, c = M[0x9703];
    if (c === M[ix + 1]) return M[0x96A2] !== c ? P.draw_new({ ix }) : P.draw_and_colour({ ix });
    if (M[0x96A2] !== c) return {};
    return P.erase_sprite({});
  });
  // set_speed ($AD86): +6 to A, or minus A while it moves left
  P.def(0xAD86, 'set_speed', r => { const ix = r.ix; M[ix + 6] = (M[ix + 6] & 0x80) ? neg(r.a) : r.a & 255; return {}; });
  // flip_frame ($AD93): the other frame, on even passes
  P.def(0xAD93, 'flip_frame', r => { if (!(M[0x9693] & 1)) M[r.ix] ^= 1; return {}; });
  P.def(0xADA2, 'turn_round', r => { M[r.ix] ^= 2; M[r.ix + 6] = neg(M[r.ix + 6]); return {}; });
  P.def(0xADB3, 'turn_round_2', r => { M[r.ix] ^= 4; M[r.ix + 6] = neg(M[r.ix + 6]); return {}; });
  P.def(0xADBD, 'no_handler', () => ({}));
  // next_frame ($AC0E): the next of four frames, on even passes
  P.def(0xAC0E, 'next_frame', r => {
    if (M[0x9693] & 1) return {};
    const c = M[r.ix];
    M[r.ix] = (c & 0xFC) | ((c + 1) & 3);
    return {};
  });

  // offscreen_life ($A493): a creature out of Sabre Man's room counts up +8 and goes at $40
  P.def(0xA493, 'offscreen_life', r => {
    const ix = r.ix;
    M[ix + 8] = (M[ix + 8] + 1) & 255;
    if (M[ix + 8] >= 0x40) M[ix] = 0;
    return {};
  });
  // creature_dies ($A4A6), fire_burnt_out ($A4A1), creature_points ($A4B3)
  P.def(0xA4B3, 'creature_points', r => P.add_score({ b: 1, c: ((rlc(M[r.ix], 3) & 0x30) + 0x65) & 255 }));
  P.def(0xA4A6, 'creature_dies', r => {
    P.death_noise({});
    P.creature_points({ ix: r.ix });
    M[r.ix] = 0x08;
    return P.draw_and_colour({ ix: r.ix });
  });
  P.def(0xA4A1, 'fire_burnt_out', r => { M[0x96B4] = 0x10; return P.creature_dies(r); });

  // speed_pixels ($B031): a speed in sixteenths of a pixel to whole pixels, toward zero
  const pixels = v => { const s = sb(v); return (s >= 0 ? s >> 4 : -((-s) >> 4)) & 255; };
  P.pixels = pixels;
  P.def(0xB031, 'speed_pixels', r => { const a = pixels(r.a); return { a, sf: !!(a & 0x80) }; });
  // move_bounded ($A44B): the place the speeds (+6, +7) take the object at IX to, kept inside the
  // play area: B bit 0 when x met an edge (and y is not worked out: D is the caller's), bit 1 when y
  // did
  P.def(0xA44B, 'move_bounded', r => {
    const ix = r.ix, c = M[0x96AD];
    let b = 0, e, d = r.d & 255;
    let a = pixels(M[ix + 6]);
    if (a & 0x80) {
      const s = a + M[ix + 3];
      e = s & 255;
      if (s < 256) return { b: 1, e: 0, d, de: d << 8 };
    } else {
      e = (a + M[ix + 3]) & 255;
      if (e + c > 255) { e = neg(c); return { b: 1, e, d, de: d << 8 | e }; }
    }
    a = pixels(M[ix + 7]);
    if (a & 0x80) {
      d = (a + M[ix + 4]) & 255;
      if (d < 0x27) { d = 0x27; b |= 2; }
    } else {
      d = (a + M[ix + 4]) & 255;
      if (d >= 0xBF) { d = 0xBF; b |= 2; }
    }
    return { b, e, d, de: d << 8 | e };
  });
  P.def(0xA5A9, 'bounce_x', r => { M[r.ix + 6] = neg(M[r.ix + 6]); M[r.ix] ^= 2; return {}; });
  P.def(0xA5BA, 'bounce_y', r => { M[r.ix + 7] = neg(M[r.ix + 7]); return {}; });
  // clamp_speed ($AFD0): A no faster than B either way, by the sign the caller's ADD left
  P.def(0xAFD0, 'clamp_speed', r => {
    let a = r.a & 255;
    const b = r.b & 255;
    if (a & 0x80) { a = neg(a); if (a >= b) a = b; return { a: neg(a) }; }
    return { a: a < b ? a : b };
  });
  // face_heading ($A4C3): the frame that faces the way +6 moves
  P.def(0xA4C3, 'face_heading', r => {
    const ix = r.ix, c = rlc(M[ix + 6], 2) & 2;
    M[ix] = ((M[ix] & 0xFD) | c) ^ 3;
    return {};
  });
  // new_heading ($A5CD): a moving creature rests ($A609); one at rest moves off at speeds from the
  // table at $A601, by the random byte and FRAMES
  P.def(0xA609, 'rest', r => {
    const ix = r.ix;
    M[ix + 6] = 0; M[ix + 7] = 0;
    M[ix + 2] = (M[0x9695] & 7) | 8;
    return {};
  });
  P.def(0xA5CD, 'new_heading', r => {
    const ix = r.ix;
    if (M[ix + 6] | M[ix + 7]) return P.rest({ ix });
    const a = M[0xA601 + (M[0x9695] & 7)];
    M[ix + 6] = a;
    if (a & 0x80) M[ix] &= ~2; else M[ix] |= 2;
    M[ix + 7] = M[0xA601 + (P.frames() & 7)];
    return {};
  });

  // fire_handler ($9D91), kinds $34-$37
  P.def(0x9E64, 'fire_colour', () => { let a = M[0x9695] & 7; if (a < 2) a |= 6; return { a: a | 0x40 }; });
  P.def(0x9E53, 'fire_speed', r => ({ a: M[(0x9E5C + (r.a & 255)) & 0xFFFF] }));
  P.def(0x9E0E, 'fire_heading', r => {
    const ix = r.ix;
    M[ix + 2] = 0x40;
    if (!(M[0x9693] & 1)) {
      M[ix + 6] = P.fire_speed({ a: M[0x9695] & 7 }).a;
      M[ix + 7] = (M[0x9693] + P.readR()) & 255;
      return {};
    }
    M[ix + 6] = M[0x9705] < M[ix + 3] ? 0xC0 : 0x40;
    // the game's slip: with Sabre Man above, the second speed set is +6's again
    if (M[0x9706] < M[ix + 4]) M[ix + 6] = 0x40; else M[ix + 7] = 0x40;
    return {};
  });
  P.def(0x9D91, 'fire_handler', r => {
    const ix = r.ix;
    if (M[0x9703] !== M[ix + 1]) return P.offscreen_life({ ix });
    M[0x96AD] = 0x17;
    P.remember_sprite({ ix });
    if (!active()) return P.creature_dies({ ix });
    M[ix + 8] = (M[ix + 8] - 1) & 255;
    if (!M[ix + 8]) return P.fire_burnt_out({ ix });
    M[ix + 2] = (M[ix + 2] - 1) & 255;
    if (!M[ix + 2]) P.fire_heading({ ix });
    let { b, e, d } = P.move_bounded({ ix, d: r.d });
    if (b & 1) P.bounce_x({ ix }); else if (b & 2) P.bounce_y({ ix });
    ({ e, d } = P.scenery_block({ ix, e, d, b: 0x17, c: 0x0F }));
    if (same(ix, e, d)) P.fire_heading({ ix });
    M[ix] = (M[0x9695] & 3) | 0x34;
    M[ix + 5] = P.fire_colour({}).a;
    M[ix + 3] = e; M[ix + 4] = d;
    if (M[0x9707] === 0x47 && P.touching({ ix, b: 0x13, c: 0x0F }).cf) M[0x9704] = (rlc(M[0x9705], 1) & 1) + 1;
    P.draw_and_colour({ ix });
    return P.fire_crackle({});
  });

  // the hippo: awake ($9E72; kinds $A0-$A3, $A8-$AB), asleep ($9EB3; $A4-$A7, $AC-$AF), and the
  // frame it shows while it sleeps ($9F06)
  P.def(0x9E72, 'hippo_awake', r => {
    const ix = r.ix;
    P.remember_sprite({ ix });
    P.flip_frame({ ix });
    M[0x96AD] = 0x20;
    if (!M[ix + 2]) {
      let { e, d } = P.move_across_rooms({ ix });
      ({ e, d } = P.scenery_block({ ix, e, d, b: 0x17, c: 0x1F }));
      if (!same(ix, e, d)) return P.rhino_AD28({ ix, e, d });
      M[ix] |= 4;
      return P.draw_moving({ ix });
    }
    M[ix + 2] = (M[ix + 2] - 1) & 255;
    P.hit_sabreman({ ix, b: 0x0F, c: 0x1C, d: rrc(M[ix], 1) & 1 });
    return P.draw_moving({ ix });
  });
  P.def(0x9F06, 'hippo_look', r => { M[r.ix] = (M[r.ix] & 0xF3) | (M[0x9695] & 8); return {}; });
  P.def(0x9EB3, 'hippo_asleep', r => {
    const ix = r.ix, c = M[ix + 1];
    P.roam({ ix });
    if (M[ix + 1] !== c) P.hippo_look({ ix });
    if (M[0x9703] !== M[ix + 1]) return {};
    P.remember_sprite({ ix });
    M[0x96AD] = 0x20;
    const d = rrc(M[ix], 1) & 1;
    let hit;
    if (M[0x96B5]) hit = P.touching_AB0E({ ix, a: M[0x96B5], b: 0x0F, c: 0x1C }).cf;
    else if (!active()) hit = P.touching_AB0E({ ix, a: (M[0x9702] - 0x10) & 255, b: 0x0F, c: 0x1C }).cf;
    else hit = P.hit_sabreman({ ix, b: 0x0F, c: 0x1C, d }).cf;
    if (!hit) return P.draw_and_colour({ ix });
    M[ix] &= ~4;
    P.turn_round({ ix });
    M[ix + 2] = 0x0F;
    P.draw_and_colour({ ix });
    return P.snort({});
  });
  // roam ($A630): a creature out of Sabre Man's room, more than a row of rooms from him, moves to
  // the room of its column in his row or the row above or below, at the spot the room's kind keeps
  P.def(0xA630, 'roam', r => {
    const ix = r.ix, b = M[0x9703];
    if (b === M[ix + 1]) return {};
    let a = ((M[ix + 1] >> 4) & 15) - ((b >> 4) & 15);
    if (a < 0) a = -a;
    if (a < 2) return {};
    let s, cy;
    if (M[0x9695] & 1) { s = b + 0x10; cy = s > 255; } else { s = b - 0x10; cy = s < 0; }
    a = cy ? b : s & 255;
    a = (a & 0xFC) | (M[ix + 1] & 3);
    if (a === b) return {};
    M[ix + 1] = a;
    const hl = P.orchid_spot({ ix }).hl;
    M[ix + 3] = M[hl]; M[ix + 4] = M[hl + 1];
    return {};
  });

  // guardian_handler ($9F16), kinds $94-$95: it blocks the cave until the amulet is whole, then
  // steps aside from Sabre Man
  P.def(0x9F16, 'guardian_handler', r => {
    const ix = r.ix;
    if (M[0x9703] !== M[ix + 1]) return {};
    P.remember_sprite({ ix });
    if ((M[0x970D] & 0x0F) !== 0x0F) {
      P.flip_frame({ ix });
      if (!P.hit_sabreman_AB3D({ ix, b: 0x17, c: 0x0F, d: r.d }).cf) return P.draw_and_colour({ ix });
      M[0x9704] = 0x80;
      P.snort({});
      return P.draw_and_colour({ ix });
    }
    let e;
    if (M[0x9705] & 0x80) {
      M[ix + 6] = 0xE0;
      e = P.move_across_rooms({ ix }).e;
      if (e < 0x40) return P.draw_and_colour({ ix });
    } else {
      M[ix + 6] = 0x20;
      e = P.move_across_rooms({ ix }).e;
      if (e >= 0xC0) return P.draw_and_colour({ ix });
    }
    M[ix + 3] = e;
    P.flip_frame({ ix });
    return P.draw_and_colour({ ix });
  });

  // amulet_message ($A01B): the message for the pieces found (bits 0-3 of +11)
  P.def(0xA01B, 'amulet_message', r => {
    let c = 0;
    for (let k = 0; k < 4; k++) if (M[r.ix + 0x0B] & (1 << k)) c++;
    const de = c === 1 ? 0xA055 : c === 2 ? 0xA0A7 : c === 3 ? 0xA0F4 : 0xA13B;
    return P.print_list({ de, b: 4 });
  });
  // amulet_piece_handler ($A1AB), kinds $90-$93: it glints; Sabre Man touching it takes it, its bit
  // set in his +11 with bit 7 to show the amulet, 7,500 points
  P.def(0xA1AB, 'amulet_piece_handler', r => {
    const ix = r.ix;
    if (M[0x9703] !== M[ix + 1]) return {};
    if (!(M[0x9693] & 1)) M[ix + 5] = ((M[ix + 5] + 1) & 3) | 0x44;
    if (!P.touching({ ix, b: 0x0C, c: 0x0C }).cf) return P.paint_object({ ix });
    let c = M[0x970D] | 0x80;
    c |= 1 << [0, 1, 2, 3][Math.min(3, (M[ix] - 0x90) & 255)];
    M[0x970D] = c;
    P.draw_sprite({ ix });
    M[ix] = 0;
    return P.add_score({ b: 0x75, c: 0x00 });
  });
  // place_amulet ($A255): the four pieces, kinds $93 down to $90, in rooms from one of the eight
  // lists at $A29D, each at its room kind's spot in the table at $DC6C
  P.def(0xA255, 'place_amulet', () => {
    let de = 0xA29D + (M[0x9695] & 7) * 4, ix = 0x97FE;
    for (let b = 4; b; b--, ix += 12) {
      M[ix] = (b + 0x8F) & 255;
      const room = M[de++];
      M[ix + 1] = room;
      const hl = 0xDC6C + M[0x6066 + room] * 8;
      M[ix + 3] = M[hl]; M[ix + 4] = M[hl + 1];
      M[ix + 5] = 0x46;
    }
    return {};
  });
  // place_objects ($A2BD): the two objects of each room ($DDEC, 512 bytes): an object where bit 7
  // of a byte of the ROM is clear, read from (pass counter AND $1F) x 256 + FRAMES on; its spot
  // from the count's two low bits, its kind from the random byte, which R stirs for each
  P.def(0xA2BD, 'place_objects', () => {
    let hl = 0xDDEC, de = (M[0x9693] & 0x1F) << 8 | P.frames();
    for (let bc = 0x200; bc; bc--) {
      const a = M[de]; de = (de + 1) & 0xFFFF;
      if (a >= 0x80) { M[hl++] = 0; continue; }
      M[hl++] = (rrc(bc & 255, 2) & 0xC0) | (M[0x9695] & 0x0F);
      M[0x9695] = (M[0x9695] + P.readR()) & 255;
      P.count('object');
    }
    P.count('place', 0x200);
    return {};
  });
  // extra_life ($A2F8): one more life, up to 9
  P.def(0xA2F8, 'extra_life', () => {
    if (M[0x96BD] >= 9) return {};
    M[0x96BD]++;
    return P.print_lives({});
  });
  // the objects: extra_life_handler ($A305, kind $85), object_handler ($A312, $80-$84, $86-$8F),
  // paint_object ($A31A), pick_up_object ($A323): taken for 150 points, its byte in the table
  // cleared
  P.def(0xA31A, 'paint_object', r => { M[0x96A5] = 0x10; M[0x96A6] = 0x02; return P.colour_object({ ix: r.ix }); });
  P.def(0xA323, 'pick_up_object', r => {
    const ix = r.ix;
    P.draw_sprite({ ix });
    P.poke(w(ix + 6), 0);
    M[ix] = 0;
    P.add_score({ b: 0x01, c: 0x50 });
    return P.tone_short({});
  });
  P.def(0xA305, 'extra_life_handler', r => {
    if (!P.touching({ ix: r.ix, b: 0x0C, c: 0x0C }).cf) return P.paint_object(r);
    P.extra_life({});
    return P.pick_up_object(r);
  });
  P.def(0xA312, 'object_handler', r => (P.touching({ ix: r.ix, b: 0x0C, c: 0x0C }).cf ? P.pick_up_object(r) : P.paint_object(r)));
  // room_objects ($A33B): the slots at $97E6 and $97F2 from the room's two bytes in the table
  P.def(0xA39C, 'room_object_entry', r => ({ hl: 0xDDEC + 2 * M[r.ix + 1] }));
  P.def(0xA356, 'make_object', r => {
    const ix = r.ix, c = r.a & 255, at = r.hl;
    let de = r.de;
    M[de] = ((c & 0x0F) + 0x80) & 255;
    M[de + 1] = M[ix + 1];
    const hl = 0xDC6C + M[0x6066 + M[ix + 1]] * 8 + (rlc(c, 3) & 6);
    M[de + 3] = M[hl]; M[de + 4] = M[hl + 1];
    M[de + 5] = M[0xA3A7 + (c & 0x0F)];
    P.setw(de + 6, at);
    return {};
  });
  P.def(0xA33B, 'room_objects', r => {
    const ix = r.ix, hl = 0xDDEC + 2 * M[ix + 1];
    M[0x97E6] = 0;
    if (M[hl]) P.make_object({ ix, a: M[hl], de: 0x97E6, hl });
    M[0x97F2] = 0;
    if (M[hl + 1]) P.make_object({ ix, a: M[hl + 1], de: 0x97F2, hl: hl + 1 });
    return {};
  });

  // the sparkle a creature hatches from: sparkle_handler ($A3C5, kinds 1-5), sparkle_end ($A3E0,
  // 6), and near_fighting_sabreman ($A3B7), which a fighting Sabre Man's sabre reaches
  P.def(0xA3B7, 'near_fighting_sabreman', r => {
    if (((M[0x9702] - 0x20) & 255) >= 0x10) return { cf: false };
    return P.touching({ ix: r.ix, b: 0x0C, c: 0x10 });
  });
  P.def(0xA3C5, 'sparkle_handler', r => {
    const ix = r.ix;
    if (M[0x9703] !== M[ix + 1]) return P.offscreen_life({ ix });
    P.remember_sprite({ ix });
    if (P.near_fighting_sabreman({ ix }).cf) return P.creature_dies({ ix });
    M[ix]++;
    P.sparkle_tone({ ix });
    return P.draw_and_colour({ ix });
  });
  P.def(0xA3E0, 'sparkle_end', r => {
    const ix = r.ix;
    if (M[0x9703] !== M[ix + 1]) return P.offscreen_life({ ix });
    P.remember_sprite({ ix });
    let c = 0;
    for (let k = 0; k < 4; k++) if (M[0x970D] & (1 << k)) c++;
    c = c * 2 + 8;
    let a = M[0x9693] & 0x0F;
    if (a >= c) a &= 7;
    M[ix] = M[0xA41A + a];
    P.new_heading({ ix });
    return P.draw_and_colour({ ix });
  });
  // the puff a creature dies in: puff_handler ($A42A, kinds 8-$0C) and puff_end ($A43B, $0D)
  P.def(0xA42A, 'puff_handler', r => {
    const ix = r.ix;
    if (M[0x9703] !== M[ix + 1]) { M[ix] = 0; return {}; }
    P.remember_sprite({ ix });
    M[ix]++;
    return P.draw_and_colour({ ix });
  });
  P.def(0xA43B, 'puff_end', r => {
    const ix = r.ix;
    if (M[0x9703] === M[ix + 1]) P.draw_sprite({ ix });
    M[ix] = 0;
    return {};
  });

  // chaser_handler ($A4D7), kinds $68-$6B and $74-$7B: speeds up toward Sabre Man by 8 a pass to
  // $30; when it is level with him its y speed is set to his y, the game's slip
  P.def(0xA4D7, 'chaser_handler', r => {
    const ix = r.ix;
    if (M[0x9703] !== M[ix + 1]) return P.offscreen_life({ ix });
    M[0x96AD] = 0x17;
    P.remember_sprite({ ix });
    if (!active()) return P.creature_dies({ ix });
    const clamp = (a, add) => P.clamp_speed({ a: (a + add) & 255, b: 0x30 }).a;
    let a = (M[0x9705] - M[ix + 3]) & 255;
    if (a) a = clamp(M[0x9705] > M[ix + 3] ? 8 : 0xF8, M[ix + 6]);
    M[ix + 6] = a;
    a = M[0x9706];
    if (a !== M[ix + 4]) a = clamp(a > M[ix + 4] ? 8 : 0xF8, M[ix + 7]);
    M[ix + 7] = a;
    P.face_heading({ ix });
    let { b, e, d } = P.move_bounded({ ix, d: r.d });
    if (b & 1) P.bounce_x({ ix }); else if (b & 2) P.bounce_y({ ix });
    ({ e, d } = P.scenery_block({ ix, e, d, b: 0x17, c: 0x17 }));
    M[ix + 3] = e; M[ix + 4] = d;
    if (!P.hit_sabreman({ ix, b: 0x13, c: 0x13, d }).cf) return P.draw_and_colour({ ix });
    return P.creature_dies({ ix });
  });
  // wanderer_handler ($A54F): the creatures that wander and rest
  P.def(0xA54F, 'wanderer_handler', r => {
    const ix = r.ix;
    let d = r.d & 255;
    if (M[0x9703] !== M[ix + 1]) return P.offscreen_life({ ix });
    M[0x96AD] = 0x17;
    P.remember_sprite({ ix });
    if (!active()) return P.creature_dies({ ix });
    M[ix + 2] = (M[ix + 2] - 1) & 255;
    if (!M[ix + 2]) P.new_heading({ ix });
    if (M[ix + 6] | M[ix + 7]) {
      let b, e;
      ({ b, e, d } = P.move_bounded({ ix, d }));
      if (b & 1) P.bounce_x({ ix }); else if (b & 2) P.bounce_y({ ix });
      ({ e, d } = P.scenery_block({ ix, e, d, b: 0x17, c: 0x17 }));
      if (same(ix, e, d)) P.new_heading({ ix });
      M[ix] ^= 1;
      M[ix + 3] = e; M[ix + 4] = d;
    }
    if (!P.hit_sabreman({ ix, b: 0x13, c: 0x13, d }).cf) return P.draw_and_colour({ ix });
    return P.creature_dies({ ix });
  });

  // orchid_handler ($A680), kinds $48-$4F: a flower that opens and closes; open, Sabre Man
  // touching it eats it and takes its colour ($A737)
  const orchidCells = (ix, hl) => {
    hl = P.colour_cells({ hl, b: ((~M[ix]) & 7) ? 2 : 3, c: 1, d: 0x44 }).hl;
    if (!(M[ix] & 7)) return;
    P.colour_cells({ hl, b: ((~M[ix]) & 7) ? 2 : 3, c: 1, d: M[ix + 5] });
  };
  const orchidDraw = ix => {
    P.move_sprite({ ix });
    orchidCells(ix, P.attr(M[ix + 3], M[ix + 4]));
    return {};
  };
  const orchidTimer = (ix, hl) => {
    P.setw(ix + 6, hl);
    P.eat_orchid({ ix });
    return orchidDraw(ix);
  };
  const orchidFlip = ix => {
    M[ix + 2] ^= 8;
    if (M[ix + 2]) return orchidTimer(ix, 0x0010);
    return orchidTimer(ix, (P.frames() & 0x3F) + 0x80);
  };
  P.def(0xA70D, 'orchid_open_step', r => {
    const ix = r.ix;
    M[ix] = (M[ix] + 1) & 255;
    if (!((~M[ix]) & 7)) return orchidFlip(ix);
    return orchidDraw(ix);
  });
  P.def(0xA680, 'orchid_handler', r => {
    const ix = r.ix;
    P.remember_sprite({ ix });
    let hl = w(ix + 6);
    if (hl) {
      if (active() && !M[0x96B5]) hl = (hl - 1) & 0xFFFF;
      return orchidTimer(ix, hl);
    }
    if (M[0x9693] & 1) return orchidDraw(ix);
    if (!M[ix + 2]) return P.orchid_open_step({ ix });
    M[ix] = (M[ix] - 1) & 255;
    if (M[ix] & 7) return orchidDraw(ix);
    M[ix + 5] = M[0xA6FD + (P.frames() & 0x0F)];
    return orchidFlip(ix);
  });
  P.def(0xA737, 'eat_orchid', r => {
    const ix = r.ix;
    if ((~M[ix]) & 7) return {};
    if (!P.touching({ ix, b: 0x0F, c: 0x0F }).cf) return {};
    M[0x96B0] = 0xC0;
    M[ix + 6] = 0; M[ix + 7] = 0;
    M[0x9707] = M[ix + 5];
    if (M[ix + 5] === 0x47) M[0x96B0] = 0;
    return P.tone_high({});
  });
  // orchid_spot ($A7D4): the place in the room for the orchid (and a roaming creature), by the room
  // kind, from the table at $D6A6; orchid_state ($A7E8): the orchid's two bytes kept for a room kind
  P.def(0xA7D4, 'orchid_spot', r => ({ hl: 0xD6A6 + 2 * M[0x6066 + M[r.ix + 1]] }));
  P.def(0xA7E8, 'orchid_state', r => ({ hl: 0xA7F8 + 2 * M[0x6066 + (r.a & 255)] }));
  // orchid_setup ($A763): the orchid slot ($97DA) for Sabre Man's room from its kind's two bytes
  P.def(0xA763, 'orchid_setup', r => {
    const ix = r.ix, hl = 0xA7F8 + 2 * M[0x6066 + M[ix + 1]];
    const c = M[hl], b = M[hl + 1];
    M[0x97DA] = (c & 7) | 0x48;
    M[0x97DB] = M[ix + 1];
    M[0x97DC] = c & 8;
    const s = 0xD6A6 + 2 * M[0x6066 + M[ix + 1]];
    M[0x97DD] = M[s]; M[0x97DE] = M[s + 1];
    M[0x97DF] = (b & 7) | 0x40;
    M[0x97E0] = b & 0xF8;
    M[0x97E1] = (c >> 4) & 0x0F;
    return {};
  });
  // orchid_save ($A79F): the orchid slot's state back into the bytes of the room left ($96AB)
  P.def(0xA79F, 'orchid_save', () => {
    const hl = 0xA7F8 + 2 * M[0x6066 + M[0x96AB]], x = 0x97DA;
    M[hl] = (M[x] & 7) | (M[x + 2] & 8) | ((M[x + 7] << 4) & 0xF0);
    M[hl + 1] = (M[x + 6] & 0xF8) | (M[x + 5] & 7);
    return {};
  });

  // the wolf: wolf_handler ($A858, kinds $50-$57), wolf_rearing ($A8F5, $58 and $5C), wolf_landing
  // ($A964, $59 and $5D), and their parts
  const wolfMove = ix => {
    let { e, d } = P.move_across_rooms({ ix });
    ({ e, d } = P.scenery_block({ ix, e, d, b: 0x17, c: 0x1F }));
    if (same(ix, e, d)) P.turn_round_2({ ix });
    M[ix + 3] = e; M[ix + 4] = d;
    return P.wolf_touch({ ix });
  };
  P.def(0xA880, 'wolf_touch', r => {
    const ix = r.ix;
    if (M[0x9707] === 0x47 && M[0x9703] === M[ix + 1] && P.touching({ ix, b: 0x0F, c: 0x1C }).cf) {
      M[0x9704] = (rrc((~M[ix]) & 255, 2) & 1) + 1;
      if (((M[0x9702] - 0x20) & 255) >= 0x10) P.turn_round_2({ ix });
    }
    return P.draw_moving({ ix });
  });
  P.def(0xA858, 'wolf_handler', r => {
    const ix = r.ix;
    P.remember_sprite({ ix });
    M[0x96AD] = 0x20;
    P.next_frame({ ix });
    P.wolf_aim({ ix });
    P.wolf_held({ ix });
    return wolfMove(ix);
  });
  P.def(0xA8B2, 'wolf_held', r => {
    const ix = r.ix;
    if (M[0x9703] !== M[ix + 1]) return {};
    if (M[ix + 2] & 0xF0) return {};
    if (M[ix + 6] & 0x80) {
      if (M[0x9705] >= M[ix + 3]) return {};
      if (((M[0x9702] - 0x28) & 255) >= 8) return {};
    } else {
      if (M[0x9705] < M[ix + 3]) return {};
      if (((M[0x9702] - 0x20) & 255) >= 8) return {};
    }
    M[ix] = (M[ix] & 0xFC) | 0x08;
    M[ix + 2] = 0x0F;
    return {};
  });
  P.def(0xA8F5, 'wolf_rearing', r => {
    const ix = r.ix;
    P.remember_sprite({ ix });
    let count = true;
    if (M[0x9703] === M[ix + 1]) {
      const a = (M[0x9702] - 0x20) & 255;
      if (a < 0x10 && ((rrc(a, 1) & 4) ^ M[ix]) & 4) count = false;
    }
    if (count) {
      M[ix + 2] = (M[ix + 2] - 1) & 255;
      if (!M[ix + 2]) { M[ix] = (M[ix] + 1) & 255; M[ix + 2] = 0x08; }
    }
    return P.wolf_touch({ ix });
  });
  P.def(0xA922, 'wolf_aim', r => {
    const ix = r.ix;
    if ((M[0x9703] & 0xF0) !== (M[ix + 1] & 0xF0)) { M[ix + 2] = 0; return {}; }
    if (M[ix + 2]) return {};
    M[ix + 2] = 1;
    let right;
    if (M[0x9703] === M[ix + 1]) right = M[0x9705] >= M[ix + 3];
    else right = M[0x9703] >= M[ix + 1];
    if (right) { M[ix + 6] = 0x40; M[ix] |= 4; } else { M[ix + 6] = 0xC0; M[ix] &= ~4; }
    return {};
  });
  P.def(0xA964, 'wolf_landing', r => {
    const ix = r.ix;
    P.remember_sprite({ ix });
    M[ix + 2] = (M[ix + 2] - 1) & 255;
    if (!M[ix + 2]) {
      M[ix] &= ~8;
      M[ix + 2] = 0x10;
      let a = M[ix + 6];
      if (a & 0x80) a = (a - 0x40) & 255;
      M[ix + 6] = (a + 0x20) & 255;
    }
    return wolfMove(ix);
  });

  // native_handler ($AB74), kinds $38-$3F: natives roam, run about, knock Sabre Man down, and call
  // out near a piece of the amulet in their row or column of rooms ($9D41)
  P.def(0xABEF, 'native_heading_ABEF', r => {
    const ix = r.ix, a = r.a & 255;
    M[ix + 6] = a;
    if (a & 0x80) M[ix] &= ~4; else M[ix] |= 4;
    M[ix + 7] = M[(r.bc + (P.frames() & 3)) & 0xFFFF];
    return {};
  });
  P.def(0xABDE, 'native_heading', r => {
    if (!same(r.ix, r.e & 255, r.d & 255)) return {};
    return P.native_heading_ABEF({ ix: r.ix, a: M[0xAC24 + (M[0x9695] & 3)], bc: 0xAC24 });
  });
  P.def(0x9D41, 'native_amulet_test', r => {
    const ix = r.ix;
    for (let hl = 0x97FE, b = 4; b; b--, hl += 12) {
      if (!M[hl]) continue;
      const room = M[hl + 1];
      if ((room & 0x0F) === (M[ix + 1] & 0x0F)) {
        let a = (M[hl + 3] - M[ix + 3]) & 255;
        if (a & 0x80) a = neg(a);
        if (a < 0x10) return { cf: true, a };
      }
      if ((room & 0xF0) === (M[ix + 1] & 0xF0)) {
        let a = (M[hl + 4] - M[ix + 4]) & 255;
        if (a & 0x80) a = neg(a);
        if (a < 0x10) return { cf: true, a };
      }
    }
    return { cf: false };
  });
  P.def(0xAB74, 'native_handler', r => {
    const ix = r.ix;
    P.roam({ ix });
    P.remember_sprite({ ix });
    M[0x96AD] = 0x10;
    let { e, d } = P.move_across_rooms({ ix });
    ({ e, d } = P.scenery_block({ ix, e, d, b: 0x17, c: 0x0F }));
    P.native_heading({ ix, e, d });
    M[ix + 3] = e; M[ix + 4] = d;
    P.next_frame({ ix });
    if (P.hit_sabreman({ ix, b: 0x0F, c: 0x0C, d: rrc(M[ix], 2) & 1 }).cf) {
      P.native_heading_ABEF({ ix, a: (M[0x9702] & 8) ? 0x40 : 0xC0, bc: 0xAC24 });
      P.snort({});
    }
    const t = P.native_amulet_test({ ix });
    if (!t.cf || M[0x9703] !== M[ix + 1]) return P.draw_moving({ ix });
    P.native_call({ ix, a: t.a });
    const colour = M[ix + 5];
    M[ix + 5] = 0x46;
    P.draw_moving({ ix });
    M[ix + 5] = colour;
    return {};
  });

  // rhino_handler ($AD07), kinds $30-$33: charges about; touching Sabre Man it knocks him down and
  // turns, or, when he fights, is driven off ($AD69)
  P.def(0xAD28, 'rhino_AD28', r => {
    const ix = r.ix;
    M[ix + 3] = r.e & 255; M[ix + 4] = r.d & 255;
    if (P.hit_sabreman({ ix, b: 0x0F, c: 0x1C, d: rrc(M[ix], 1) & 1 }).cf) {
      if (!M[0x9704]) return P.rhino_driven_off({ ix });
      P.turn_round({ ix });
    }
    return P.draw_moving({ ix });
  });
  P.def(0xAD07, 'rhino_handler', r => {
    const ix = r.ix;
    P.remember_sprite({ ix });
    P.flip_frame({ ix });
    M[0x96AD] = 0x20;
    let { e, d } = P.move_across_rooms({ ix });
    ({ e, d } = P.scenery_block({ ix, e, d, b: 0x17, c: 0x1F }));
    if (same(ix, e, d)) { P.set_speed({ ix, a: 0x30 }); P.turn_round({ ix }); }
    return P.rhino_AD28({ ix, e, d });
  });
  P.def(0xAD69, 'rhino_driven_off', r => {
    const ix = r.ix;
    if (M[0x9702] & 8) { M[ix] |= 2; M[ix + 6] = 0x60; } else { M[ix] &= ~2; M[ix + 6] = 0xA0; }
    P.snort({});
    return P.draw_moving({ ix });
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
