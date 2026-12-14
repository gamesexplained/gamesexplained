// The objects ($63DA-$6707, $6875-$6928, $6A6C-$6E9C, $6F91-$7086, $7327-$766C): the handler for
// each type the main loop dispatches on, and what they share: the tests against the ledges, Jetman
// and the lasers, explosions, the controls. Each handler is entered with ix, its record's address.
(function (root) {
'use strict';
const G = root.JPGroups = root.JPGroups || {};
G.objects = function (P) {
  const M = P.M, w = P.w, setw = P.setw;
  const neg = a => (-a) & 255;
  const isNeg = a => (a & 0x80) !== 0;
  const pass = () => M[0x5DCC];
  const random = () => M[0x5DCE];

  // ---- the controls
  // read_kempston ($733A): IN A,($1F) with A as it stands, inverted
  P.def(0x733A, 'read_kempston', a => (~P.io.in((a << 8) | 0x1F)) & 255);
  const row = a => { P.io.out((a << 8) | 0xFD, a); return P.io.in((a << 8) | 0xFE); };
  // read_left_right ($733E): bit 0 clear for right, bit 1 for left
  P.def(0x733E, 'read_left_right', () => {
    const o = M[0x5CF3];
    if (o & 2) return P.read_kempston(o);
    let a = row(0xFE) & 0x1E;
    if (a !== 0x1E) return (a & 0x14) === 0x14 ? 0xFD : 0xFE;
    a = row(0x7F) & 0x1E;
    if (a === 0x1E) return 0xFF;
    return (a & 0x14) === 0x14 ? 0xFE : 0xFD;
  });
  // two half-rows, either held: the value given, or $FF
  const rows2 = (a1, a2, held) => {
    if ((row(a1) & 0x1F) !== 0x1F) return held;
    if ((row(a2) & 0x1F) !== 0x1F) return held;
    return 0xFF;
  };
  P.def(0x7374, 'read_fire', () => { const o = M[0x5CF3]; return o & 2 ? P.read_kempston(o) : rows2(0xFD, 0xBF, 0xEF); });
  P.def(0x7393, 'read_thrust', () => { const o = M[0x5CF3]; return o & 2 ? P.read_kempston(o) : rows2(0xFB, 0xDF, 0xF7); });

  // ---- the tests
  // platform_test ($761D): the object against the four ledges at $6000; the flags (E)
  P.def(0x761D, 'platform_test', ix => {
    let e = 0;
    for (let hl = 0x6000, b = 4; b; b--, hl += 4) {
      e = 0;
      let a = (M[hl + 1] - M[ix + 1]) & 255;
      if (isNeg(a)) { a = neg(a); e |= 0x40; }
      else if ((M[ix] & 0x3F) === 3) {
        const d = (a - 9) & 255;
        if (!isNeg(d)) a = d;
      }
      const reach = M[hl + 3];
      if (a >= reach) continue;
      if (((a + 0x12) & 255) >= reach) e |= 8;
      a = (neg((M[hl + 2] - M[ix + 2]) & 255) + 2) & 255;
      if (isNeg(a)) continue;
      if (a < 2) return e | 0x80 | 4;
      if (a < M[ix + 7]) return e | 4;
      if (((a - 2) & 255) >= M[ix + 7]) continue;
      return e | 0x10 | 4;
    }
    return e;
  });
  // touches_jetman ($6E20): 1 when the object touches Jetman flying or walking, else 0
  P.def(0x6E20, 'touches_jetman', ix => {
    const t = M[0x5D00] & 0x3F;
    if (t !== 1 && t !== 2) return 0;
    let a = (M[0x5D01] - M[ix + 1]) & 255;
    if (isNeg(a)) a = neg(a);
    if (a >= 0x0C) return 0;
    a = (M[0x5D02] - M[ix + 2]) & 255;
    let d = 0x15;
    if (isNeg(a)) { a = (neg(a) + 0x0E) & 255; d = M[ix + 7]; }
    return a < d ? 1 : 0;
  });
  // laser_hits ($6E52): 1 when a laser's beam is at the object, that laser's head then stopped
  P.def(0x6E52, 'laser_hits', ix => {
    for (let hl = 0x5D08, b = 4; b; b--, hl += 8) {
      if (!M[hl]) continue;
      const x3 = M[hl + 3];
      if (!(x3 & 4)) continue;
      let a = ((x3 & 0xF8) - M[ix + 1]) & 255, c = 0x20;
      if (isNeg(a)) { a = neg(a); c = 8; }
      if (a >= c) continue;
      a = neg((M[hl + 1] - M[ix + 2]) & 255);
      if (isNeg(a)) continue;
      a = (a + 0x0C) & 255;
      if (a >= M[ix + 7]) continue;
      M[hl + 2] &= 0xF8;
      return 1;
    }
    return 0;
  });

  // ---- explosions
  // explode ($6894): the object becomes an explosion, its facing and type 3 kept in byte 6;
  // explode_slow ($68AB): one that moves on every other pass, keeping a
  const explodeSet = (ix, a, slow) => { M[ix + 5] = slow; M[ix + 6] = a; M[ix] = 8; M[ix + 4] = 0; };
  P.def(0x6894, 'explode', ix => explodeSet(ix, (M[ix] & 0xC0) | 3, 0));
  P.def(0x68AB, 'explode_slow', (ix, a) => explodeSet(ix, a, 1));
  // explode_jetman ($6875)
  P.def(0x6875, 'explode_jetman', () => {
    const ix = 0x5D80;
    M[ix + 1] = M[0x5D01]; M[ix + 2] = M[0x5D02];
    P.explode_slow(ix, M[0x5D00]);
    M[0x5D00] = 0;
  });
  // alien_hits_jetman ($648D): both explode, with the low sound
  P.def(0x648D, 'alien_hits_jetman', ix => { P.explode(ix); P.start_sound(1); P.explode_jetman(); });
  // explosion ($68B1): type 8
  P.def(0x68B1, 'explosion', ix => {
    M[0x5DCB] = (M[0x5DCB] + 1) & 255;
    const f = M[ix + 4];
    if (!(pass() & M[ix + 5])) M[ix + 4] = (M[ix + 4] + 1) & 255;
    const de = w(0x690F + ((f << 1) & 255));
    if (f >= 6) {
      M[ix] = M[ix + 6];
      P.save_old(ix); P.erase_sprite();
      M[ix] = 0;
      if ((M[ix + 6] & 0x3F) < 3) P.life_lost();
      return;
    }
    if (f >= 3) return P.erase_rows(P.old_sprite_at(M[ix + 1], M[ix + 2], de));
    P.draw_sprite_de(ix, de);
    M[ix + 3] = (random() & 7) | 0x42;
    P.colour_sprite(ix);
  });

  // ---- the aliens
  const count = () => { M[0x5DCB] = (M[0x5DCB] + 1) & 255; };
  // alien_start ($6CE7)
  P.def(0x6CE7, 'alien_start', ix => { P.save_old(ix); M[0x5DC2] = (M[ix] & 0xC0) | 3; });
  // draw_alien ($6D7A): as type 3, its type then put back
  P.def(0x6D7A, 'draw_alien', ix => {
    const t = M[ix];
    M[ix] = (t & 0xC0) | 3;
    P.move_sprite(ix); P.colour_sprite(ix);
    M[ix] = t;
  });
  // alien_shot ($6C28): an explosion and the rising sound; alien_scored ($6D93): bc points first,
  // then an explosion and the low sound
  P.def(0x6C28, 'alien_shot', ix => { P.explode(ix); P.start_sound(0); });
  P.def(0x6D93, 'alien_scored', (ix, bc) => { P.add_score(bc); P.explode(ix); P.start_sound(1); });
  // the side a ledge turns an alien to: byte 4 bit 6 from the test's bit 6 (flip for the aliens
  // whose bit 6 means the other way)
  const side = (ix, e, flip) => { M[ix + 4] = (M[ix + 4] & 0xBF) | ((e & 0x40) ^ flip); };

  // alien_diver ($63DA): type 7
  P.def(0x63DA, 'alien_diver', ix => {
    count(); P.alien_start(ix);
    let l = 0, h;
    const dive = a => {
      M[ix + 4] |= 2;
      M[ix + 5] = (((pass() + a) & 0x7F) | 0x20);
      M[ix + 3] = 0x47;
    };
    if (!(M[ix + 4] & 2)) {
      if (!(random() & 0x1F)) dive(0);
      const a = (M[0x5D02] - 0x0C) & 255;
      if (a === M[ix + 2]) dive(a);
      h = pass() & 0x40 ? 2 : 0xFE;
    } else {
      M[ix + 5] = (M[ix + 5] - 1) & 255;
      if (!M[ix + 5]) return diverDestroyed(ix);
      l = M[ix] & 0x40 ? 0xFC : 4;
      h = M[0x5D02] < M[ix + 2] ? 0xFE : 2;
    }
    // diver_move ($643D)
    M[ix] = (M[ix] & 0xC0) | 3;
    M[ix + 1] = (M[ix + 1] + l) & 255;
    M[ix + 2] = (M[ix + 2] + h) & 255;
    P.move_sprite(ix); P.colour_sprite(ix);
    if (M[ix + 2] < 0x28) return diverDestroyed(ix);
    if (P.laser_hits(ix) & 1) return diverDestroyed(ix);
    if (P.platform_test(ix) & 4) return diverDestroyed(ix);
    if (P.touches_jetman(ix) === 1) return P.alien_hits_jetman(ix);
    M[ix] = (M[ix] & 0xC0) | 7;
  });
  // diver_destroyed ($6481): 55 points, the engine's sound, an explosion
  const diverDestroyed = P.def(0x6481, 'diver_destroyed', ix => {
    P.add_score(0x0055); P.engine_sound(ix, 0); P.explode(ix);
  });

  // alien_bouncer ($6A6C): type 17
  P.def(0x6A6C, 'alien_bouncer', ix => {
    count(); P.alien_start(ix);
    if (P.laser_hits(ix) === 1) { P.add_score(0x0080); return P.alien_shot(ix); }
    if (P.touches_jetman(ix) === 1) return P.alien_hits_jetman(ix);
    M[0x5DC9] = 0;
    for (;;) {
      const e = P.platform_test(ix);
      if (e & 4) {
        if (e & 0x80) M[ix + 4] &= 0x7F;
        else if (e & 0x10) M[ix + 4] |= 0x80;
        else side(ix, e, 0);
      }
      M[ix + 1] = (M[ix + 1] + (M[ix + 4] & 0x40 ? 2 : 0xFE)) & 255;
      let a = M[ix + 2];
      if (M[ix + 4] & 0x80) a = (a + 2) & 255;
      else { a = (a - 2) & 255; if (a < 0x24) M[ix + 4] |= 0x80; }
      M[ix + 2] = a;
      if (M[0x5DC9]) return P.draw_alien(ix);
      M[0x5DC9] = 1;
    }
  });

  // speed_step ($6C12): speed c as a 16-bit step (c x 32)
  const step = c => ((c << 4) & 0xF0) << 1;
  // alien_chaser ($6AEF): type 15
  P.def(0x6AEF, 'alien_chaser', ix => {
    count(); P.alien_start(ix);
    if (P.laser_hits(ix) === 1) { P.add_score(0x0050); return P.alien_shot(ix); }
    if (P.touches_jetman(ix) === 1) return P.alien_hits_jetman(ix);
    M[0x5DC9] = 0;
    for (;;) {
      const e = P.platform_test(ix);
      if (e & 4) {
        if (e & 0x80) M[ix + 4] &= 0x7F;
        else if (e & 0x10) M[ix + 4] |= 0x80;
        else side(ix, e, 0x40);
      }
      // across
      let v = M[ix + 5], b = v & 0xF0, c = v & 0x0F, left;
      if (isNeg((M[0x5D01] - M[ix + 1]) & 255)) {          // Jetman to the left
        if (M[ix + 4] & 0x40) { if (c < 0x0F) c++; left = true; }
        else { c = (c - 1) & 255; if (c) left = false; else { M[ix + 4] |= 0x40; left = true; } }
      } else {
        if (M[ix + 4] & 0x40) { c = (c - 1) & 255; if (c) left = true; else { M[ix + 4] &= 0xBF; left = false; } }
        else { if (c < 0x0F) c++; left = false; }
      }
      let hl = (M[ix + 1] << 8 | b);
      hl = (left ? hl - step(c) : hl + step(c)) & 0xFFFF;
      M[ix + 1] = hl >> 8; M[ix + 5] = (hl & 0xF0) | c;
      // up and down
      v = M[ix + 6]; b = v & 0xF0; c = v & 0x0F;
      let up;
      if (isNeg((M[0x5D02] - M[ix + 2]) & 255)) {          // Jetman above
        if (M[ix + 4] & 0x80) { c = (c - 1) & 255; if (c) up = false; else { M[ix + 4] &= 0x7F; up = true; } }
        else { if (c < 0x0F) c++; up = true; }
      } else {
        if (M[ix + 4] & 0x80) { if (c < 0x0F) c++; up = false; }
        else { c = (c - 1) & 255; if (c) up = true; else { M[ix + 4] |= 0x80; up = false; } }
      }
      hl = (M[ix + 2] << 8 | b);
      hl = (up ? hl - step(c) : hl + step(c)) & 0xFFFF;
      if ((hl >> 8) < 0x28) M[ix + 4] |= 0x80;
      M[ix + 2] = hl >> 8; M[ix + 6] = (hl & 0xF0) | c;
      if (M[0x5DC9]) return P.draw_alien(ix);
      M[0x5DC9] = 1;
    }
  });

  // alien_darter ($6C2F): type 6
  P.def(0x6C2F, 'alien_darter', ix => {
    count(); P.alien_start(ix);
    M[0x5DC9] = 0;
    if (P.laser_hits(ix) === 1) return P.alien_scored(ix, 0x0040);
    if (P.touches_jetman(ix) === 1) return P.alien_hits_jetman(ix);
    for (;;) {
      const e = P.platform_test(ix);
      if (e & 4) {
        if (e & 0x80) M[ix + 4] &= 0x7F;
        else if (e & 0x10) M[ix + 4] |= 0x80;
        else side(ix, e, 0);
      }
      if (!(M[ix + 4] & 1)) {
        const r = random();
        if (!(r & 0x0F)) {
          M[ix + 4] |= 1;
          M[ix + 6] = ((pass() & 0x1F) + 0x10) & 255;
          M[ix + 4] = (M[ix + 4] & 0x7F) | (r & 0x80);
          continue;
        }
      }
      if (M[ix + 4] & 1) {
        let a = M[ix + 2];
        if (M[ix + 4] & 0x80) a = (a + 2) & 255;
        else { a = (a - 2) & 255; if (a < 0x28) M[ix + 4] |= 0x80; }
        M[ix + 2] = a;
        M[ix + 6] = (M[ix + 6] - 1) & 255;
        if (!M[ix + 6]) M[ix + 4] &= 0xFE;
      }
      M[ix + 1] = (M[ix + 1] + (M[ix + 4] & 0x40 ? 2 : 0xFE)) & 255;
      if (M[0x5DC9]) return P.draw_alien(ix);
      M[0x5DC9] = 1;
    }
  });

  // alien_ball ($6CF5): type 5
  P.def(0x6CF5, 'alien_ball', ix => {
    P.alien_start(ix); count();
    if (P.laser_hits(ix) === 1) return P.alien_scored(ix, 0x0060);
    if (P.touches_jetman(ix) === 1) return P.alien_hits_jetman(ix);
    M[0x5DC9] = 0;
    for (;;) {
      const e = P.platform_test(ix);
      if (e & 4) {
        if (e & 0x80) { M[ix + 4] &= 0x7F; M[ix + 6] = (random() + 8) & 255; }
        else if (e & 0x10) M[ix + 4] |= 0x80;
        else side(ix, e, 0x40);
      }
      M[ix + 1] = (M[ix + 1] + (M[ix + 4] & 0x40 ? 0xFE : 2)) & 255;
      const hl = (M[ix + 6] << 1) & 0xFFFF, de = M[ix + 2] << 8 | M[ix + 5];
      const r = (M[ix + 4] & 0x80 ? de + hl : de - hl) & 0xFFFF;
      M[ix + 5] = r & 255; M[ix + 2] = r >> 8;
      if ((r >> 8) < 0x28) M[ix + 4] |= 0x80;
      if (M[ix + 4] & 0x80) {
        M[ix + 6] = (M[ix + 6] + 1) & 255;
        if (!M[ix + 6]) M[ix + 6] = 0xFF;
      } else {
        M[ix + 6] = (M[ix + 6] - 1) & 255;
        if (!M[ix + 6]) M[ix + 4] |= 0x80;
      }
      if (M[0x5DC9]) return P.draw_alien(ix);
      M[0x5DC9] = 1;
    }
  });

  // alien_meteor ($6DD3): type 3
  P.def(0x6DD3, 'alien_meteor', ix => {
    P.save_old(ix); count();
    M[ix + 1] = (M[ix + 4] & 0x40 ? M[ix + 1] - M[ix + 5] : M[ix + 1] + M[ix + 5]) & 255;
    M[ix + 2] = (M[ix + 2] + M[ix + 6]) & 255;
    P.move_sprite(ix); P.colour_sprite(ix);
    if (P.platform_test(ix) & 4) return meteorExplodes(ix);
    if (P.laser_hits(ix)) { P.add_score(0x0025); return meteorExplodes(ix); }
    if (P.touches_jetman(ix) === 1) P.alien_hits_jetman(ix);
  });
  const meteorExplodes = ix => { P.explode(ix); P.start_sound(0); };

  // ---- items
  // item_sprite ($64E5): the sprite at byte a + byte 6 of the table at $67C3
  const itemSprite = (ix, a) => w(0x67C3 + ((a + M[ix + 6]) & 255));
  const spriteAt = a => w(0x67C3 + a);
  // bonus_item ($6498): type 14
  const drawItem = ix => { P.move_sprite_de(ix, itemSprite(ix, 0)); P.colour_sprite(ix); };
  P.def(0x6498, 'bonus_item', ix => {
    P.save_old(ix);
    if (!(P.platform_test(ix) & 4)) M[ix + 2] = (M[ix + 2] + 2) & 255;
    if (P.touches_jetman(ix) === 1) {
      P.erase_sprite_de(itemSprite(ix, 0));
      M[ix] = 0;
      P.add_score(0x0250);
      return P.bonus_sound();
    }
    // bonus_colour ($64C2): the kind's routine from the table at $64CD
    const r = w(0x64CD + (M[ix + 6] & 0x0F));
    if (r === 0x64D7) M[ix + 3] = 0x46;
    else if (r === 0x64F3) M[ix + 3] = 0x44;
    else if (r === 0x64F9) M[ix + 3] = (pass() & 0x1F) < 0x18 ? 0 : 0x45;
    else if (r === 0x650E) { let a = (pass() >> 2) & 7; if (!a) a = 1; M[ix + 3] = a | 0x40; }
    else throw new Error('bonus_item: no colour routine at $' + r.toString(16));
    drawItem(ix);
  });

  // rocket_part ($651F): type 4
  P.def(0x651F, 'rocket_part', ix => {
    P.save_old(ix);
    const s = M[ix + 4];
    const draw = () => { P.move_sprite(ix); P.colour_sprite(ix); };
    const fall = () => { M[ix + 2] = (M[ix + 2] + 2) & 255; draw(); };
    const inRocket = () => { P.erase_sprite(); M[ix] = 0; P.part_in_sound(0); };
    if (s & 4) {
      // part_dropping ($659C)
      const k = M[ix + 6];
      if (k === 0x18) {
        if (M[ix + 2] < 0xB0) return fall();
        M[0x5D35] = (M[0x5D35] + 1) & 255;
        return inRocket();
      }
      if ((((k << 1) & 255) + M[ix + 2] & 255) < 0xB7) return fall();
      M[0x5D3C] |= 1;
      M[0x5D34] = (M[0x5D34] + 1) & 255;
      P.build_rocket((M[ix + 6] + 8) & 255);
      return inRocket();
    }
    if (s & 2) {
      // part_carried ($6578)
      M[ix + 1] = M[0x5D01]; M[ix + 2] = M[0x5D02];
      let a = (M[0x5D31] - M[ix + 1]) & 255;
      if (isNeg(a)) a = neg(a);
      if (a < 6) { M[ix + 4] |= 4; M[ix + 1] = M[0x5D31]; }
      return draw();
    }
    if (!(s & 1)) {
      // part_waiting ($654B)
      P.draw_sprite_de(ix, itemSprite(ix, (M[0x5DF0] >> 1 | M[0x5DF0] << 7) & 6));
      return P.colour_sprite(ix);
    }
    if (P.touches_jetman(ix) === 1) {
      // part_picked_up ($655A)
      M[ix + 4] |= 2;
      P.erase_sprite();
      P.add_score(0x0100);
      P.pickup_sound(0);
      M[ix + 1] = M[0x5D01]; M[ix + 2] = M[0x5D02];
      P.save_old(ix);
      return draw();
    }
    if (!(P.platform_test(ix) & 4)) return fall();
    draw();
  });

  // item_place ($6612): one of the 16 x positions at $6620, by the random number
  P.def(0x6612, 'item_place', () => M[0x6620 + (random() & 0x0F)]);
  const jetmanAlive = () => { const t = M[0x5D00] & 0x3F; return t !== 0 && t < 3; };
  const copy8 = (s, d) => { for (let k = 0; k < 8; k++) M[d + k] = M[s + k]; };
  // spawn_bonus ($65DF)
  P.def(0x65DF, 'spawn_bonus', () => {
    if (!jetmanAlive()) return;
    if (M[0x5D40]) return;
    if (pass() & 0x7F) return;
    copy8(0x6038, 0x5D40);
    M[0x5D41] = P.item_place();
    let a = P.readR() & 0x0E;
    if (a & 8) a &= 8;
    M[0x5D46] = a | 0x20;
  });
  // spawn_fuel ($6630)
  P.def(0x6630, 'spawn_fuel', () => {
    if (!jetmanAlive()) return;
    if (M[0x5D38]) return;
    if (M[0x5D35] >= 6) return;
    if ((~pass()) & 0x0F) return;
    copy8(0x6030, 0x5D38);
    M[0x5D39] = P.item_place();
  });
  // clear_records ($665B), clear_b_records ($6660): the type byte of b records, 8 bytes apart
  const clearB = (hl, b) => { do { M[hl] = 0; hl += 8; P.N.clear++; } while (--b); };
  P.def(0x6660, 'clear_b_records', clearB);
  P.def(0x665B, 'clear_records', () => clearB(0x5D38, 12));

  // ---- the rocket
  // draw_flames ($6669)
  P.def(0x6669, 'draw_flames', ix => {
    M[ix + 2] = (M[ix + 2] + 0x15) & 255; M[0x5DC1] = (M[0x5DC1] + 0x15) & 255;
    const y = M[ix + 2];
    if (y === 0xB8) { P.erase_sprite_de(0x7F8C); P.erase_sprite_de(0x7FAF); }
    else if (y < 0xB8) {
      const de = pass() & 4 ? 0x7F8C : 0x7FAF;
      P.erase_sprite_de(0x7F8C); P.erase_sprite_de(0x7FAF);
      P.draw_sprite_de(ix, de);
      M[ix + 3] = 0x42;
      P.colour_sprite(ix);
    }
    M[ix + 2] = (M[ix + 2] - 0x15) & 255; M[0x5DC1] = (M[0x5DC1] - 0x15) & 255;
  });
  // draw_rocket ($6733): its parts, each 16 pixels above the last, then its colours
  const drawRocket = P.def(0x6733, 'draw_rocket', ix => {
    const x = M[ix + 1], y = M[ix + 2];
    let b = M[ix + 4] || 256, c = 0;
    do {
      const a = ((((M[0x5DF0] >> 2) | (M[0x5DF0] << 6)) & 3) | c) << 1 & 255;
      P.move_sprite_de(ix, spriteAt(a));
      M[ix + 2] = (M[ix + 2] - 0x10) & 255; M[0x5DC1] = (M[0x5DC1] - 0x10) & 255;
      c = (c + 4) & 255;
    } while (--b);
    M[0x5DC4] = 2; M[0x5DC3] = 0;
    M[ix + 2] = y;
    setw(0x5DCF, x | y << 8);
    const rows = (n, colour) => {
      M[ix + 3] = colour;
      n = n & 255 || 256;
      do { P.colour_sprite(ix); M[0x5DD0] = (M[0x5DD0] - 8) & 255; } while (--n);
    };
    const n = (M[ix + 4] << 1) & 255;
    const fuel = M[ix + 5];
    if (n < 6 || !fuel) return rows(n, 0x47);
    const blink = (((pass() >> 2) | (pass() << 6)) & 4) | 0x43;
    if (fuel >= 6) return rows(n, blink);
    rows(fuel, 0x43);
    rows((6 - fuel) & 255, 0x47);
  });
  // rocket_takeoff ($66C7): type 10
  P.def(0x66C7, 'rocket_takeoff', ix => {
    P.save_old(ix);
    M[ix + 2] = (M[ix + 2] - 1) & 255;
    P.engine_sound(ix, 0);
    P.draw_flames(ix);
    if (M[ix + 2] >= 0x28) return drawRocket(ix);
    M[0x5DF0] = (M[0x5DF0] + 1) & 255;
    P.clear_records();
    M[ix] = (M[ix] + 1) & 255;
    M[ix + 5] = 0;
    P.start_level();
  });
  // rocket_landing ($66EB): type 11
  P.def(0x66EB, 'rocket_landing', ix => {
    P.save_old(ix);
    M[ix + 2] = (M[ix + 2] + 1) & 255;
    P.engine_sound(ix, 0);
    P.draw_flames(ix);
    if (M[ix + 2] >= 0xB7) { M[ix] = 9; P.place_jetman(); }
    drawRocket(ix);
  });
  // rocket_on_pad ($6707): type 9
  P.def(0x6707, 'rocket_on_pad', ix => {
    P.save_old(ix);
    if (P.touches_jetman(ix) === 1 && M[ix + 5] >= 6) {
      M[ix] = (M[ix] + 1) & 255;
      P.save_old(0x5D00); P.erase_sprite();
      M[0x5D00] = 0;
      M[0x5DF1] = (M[0x5DF1] + 1) & 255;
      return P.draw_lives();
    }
    drawRocket(ix);
  });

  // ---- lasers
  // fire_laser ($6F91): on a frame in four, the first free laser record
  P.def(0x6F91, 'fire_laser', () => {
    if (P.irqByte(0x5C78) & 3) return;
    let hl = 0x5D08, b = 4;
    for (; b; b--, hl += 8) if (!M[hl]) break;
    if (!b) return;
    M[hl] = 0x10;
    const t = M[0x5D00];
    let c = (M[0x5D01] & 0xF8) | 5;
    if (t & 0x40) c = (c - 8) & 255;
    else c = (((M[0x5D01] & 7 ? c + 8 : c) + 0x10) & 0xFE) & 255;
    M[hl + 1] = (M[0x5D02] - 0x0D) & 255;
    M[hl + 2] = c;
    const a = c & 0xFB;
    M[hl + 3] = a; M[hl + 4] = a; M[hl + 5] = a;
    M[hl + 6] = (random() & 0x38) | 0x84;
    M[hl + 7] = M[0x6FE9 + (random() & 3)];
    P.laser_sound();
  });
  // laser ($6FFC): type 16
  P.def(0x6FFC, 'laser', ix => {
    const y = M[ix + 1];
    let a = M[ix + 2];
    tail: {
      if (!(a & 4)) break tail;
      const l = a, e = (l + (l & 1 ? 0xF8 : 8)) & 255;
      const sa = P.screen_address(l, y);
      if (y < 0x80 && M[sa]) { M[ix + 2] &= 0xFB; break tail; }
      M[ix + 2] = e;
      M[sa] = 0xFF;
      M[P.colour_address(l, y)] = M[ix + 7];
      a = (M[ix + 6] - 8) & 255;
      M[ix + 6] = a;
      if (!(a & 0xF8)) M[ix + 2] &= 0xFB;
    }
    // laser_tail ($703E): the three segments behind the head, each clearing its share of the bits
    const masks = [0x03, 0x1C, 0xE0];
    let k = 0, atHead = true;
    for (let bc = ix + 3, n = 3; n; n--, bc++) {
      if (!((M[bc] ^ M[ix + 2]) & 0xF8)) { k++; continue; }
      atHead = false;
      if (!(M[bc] & 4)) {
        // tail_wait ($7066)
        M[ix + 6] = (M[ix + 6] - 1) & 255;
        if (M[ix + 6] & 7) return;
        M[ix + 6] = (random() & 3) | 4 | M[ix + 6];
        M[bc] |= 4;
        return;
      }
      // tail_erase ($7086)
      const l = M[bc];
      M[bc] = (l + (l & 1 ? 0xF8 : 8)) & 255;
      const sa = P.screen_address(l, y);
      M[sa] &= ~masks[k] & 255;
      k++;
    }
    if (atHead) M[ix] = 0;
  });

  // ---- Jetman
  // flash_label ($61BD) and unflash_label ($61D3): the player's label's three cells flashing or not
  const label = (on) => {
    let ca = P.colour_address(M[0x5DD1] ? 0xD8 : 0x18, 0);
    for (let b = 3; b; b--, ca++) M[ca] = on ? M[ca] | 0x80 : M[ca] & 0x7F;
  };
  P.def(0x61BD, 'flash_label', () => label(true));
  P.def(0x61D3, 'unflash_label', () => label(false));
  // the speed's change: 8 less the acceleration at $5DCA
  const accel = () => (8 - M[0x5DCA]) & 255;
  // jetman_flying ($73B2): type 1
  P.def(0x73B2, 'jetman_flying', ix => {
    if (M[0x5DD7]) {
      M[0x5DD7] = (M[0x5DD7] - 1) & 255;
      if (M[0x5DD7]) return P.flash_label();
      P.bonus_sound();
      P.unflash_label();
    }
    P.save_old(ix);
    const k = P.read_left_right();
    let speedUpX;
    if (!(k & 1)) { M[ix] &= 0xBF; speedUpX = !(M[ix + 4] & 0x40); }
    else if (!(k & 2)) { M[ix] |= 0x40; speedUpX = !!(M[ix + 4] & 0x40); }
    else speedUpX = null;
    if (speedUpX === true) {
      const a = (accel() + M[ix + 5]) & 255;
      M[ix + 5] = a >= 0x40 ? 0x40 : a;
    } else if (speedUpX === false) {
      const a = ((M[0x5DCA] - 8) + M[ix + 5]) & 255;
      if (!isNeg(a)) M[ix + 5] = a;
      else { M[ix + 5] = 0; M[ix + 4] ^= 0x40; }
    } else if (pass() & 1) {
      const a = ((M[0x5DCA] - 8) + M[ix + 5]) & 255;
      M[ix + 5] = isNeg(a) ? 0 : a;
    }
    // move_x ($740F)
    let hl = (M[ix + 5] << 3) & 0xFFFF, de = M[ix + 1] << 8 | M[0x5DC7];
    hl = (M[ix + 4] & 0x40 ? de - hl : de + hl) & 0xFFFF;
    M[0x5DC7] = hl & 255; M[ix + 1] = hl >> 8;
    // read_hover ($742D)
    let hover;
    const o = M[0x5CF3];
    if (o & 2) {
      const j = P.read_kempston(o);
      hover = !(j & 4);
    } else hover = rows2(0xEF, 0xF7, 0) === 0;
    if (hover) M[ix + 6] = 0;
    else {
      const t = P.read_thrust();
      let up;
      if (t & 8) { M[ix] |= 0x80; up = !!(M[ix + 4] & 0x80); }
      else { M[ix] &= 0x7F; up = !(M[ix + 4] & 0x80); }
      if (up) {
        const a = (accel() + M[ix + 6]) & 255;
        M[ix + 6] = a >= 0x3F ? 0x3F : a;
      } else {
        const a = ((M[0x5DCA] - 8) + M[ix + 6]) & 255;
        if (!isNeg(a)) M[ix + 6] = a;
        else { M[ix + 6] = 0; M[ix + 4] ^= 0x80; }
      }
    }
    // move_y ($7481)
    hl = (M[ix + 6] << 3) & 0xFFFF; de = M[ix + 2] << 8 | M[0x5DC8];
    hl = (M[ix + 4] & 0x80 ? de + hl : de - hl) & 0xFFFF;
    M[0x5DC8] = hl & 255; M[ix + 2] = hl >> 8;
    const y = hl >> 8;
    if (y >= 0xC0) M[ix + 4] &= 0x7F;
    else if (y < 0x2A) {
      M[ix + 4] |= 0x80;
      const a = M[ix + 6] >> 1;
      if (a) M[ix + 6] = a;
    }
    // jetman_platforms ($74A8)
    const e = P.platform_test(ix);
    if (e & 4) {
      if (e & 0x80) {
        M[ix + 4] &= 0x7F;
        M[ix] = (M[ix] & 0xC0) | 2;
        M[ix + 5] = 0; M[ix + 6] = 0;
      } else if (e & 0x10) M[ix + 4] |= 0x80;
      else side(ix, e, 0x40);
    }
    drawJetman(ix);
  });
  // draw_jetman ($74C7): drawn, and a laser when fire is held
  const drawJetman = P.def(0x74C7, 'draw_jetman', ix => {
    P.move_sprite(ix); P.colour_sprite(ix);
    if (!(P.read_fire() & 0x10)) P.fire_laser();
  });
  // jetman_walking ($7571): type 2
  P.def(0x7571, 'jetman_walking', ix => {
    P.save_old(ix);
    const k = P.read_left_right();
    if (!(k & 1)) { M[ix + 1] = (M[ix + 1] + 1) & 255; M[ix] &= 0xBF; M[ix + 4] &= 0xBF; M[ix + 5] = 0x20; }
    else if (!(k & 2)) { M[ix + 1] = (M[ix + 1] - 1) & 255; M[ix] |= 0x40; M[ix + 4] |= 0x40; M[ix + 5] = 0x20; }
    else M[ix + 5] = 0;
    // walking_thrust ($7584)
    let off = !(P.read_thrust() & 8);
    if (!off) {
      const e = P.platform_test(ix);
      if (!(e & 4)) off = true;
      else if ((e & 8) && !M[ix + 5]) {
        if (M[ix] & 0x40) M[ix + 1] = (M[ix + 1] - 1) & 255;
        else { M[ix + 1] = (M[ix + 1] + 1) & 255; M[ix + 5] = 0x20; }
      }
    }
    if (off) {
      // jetman_takes_off ($75B4)
      M[ix] = (M[ix] & 0xC0) | 1;
      if (!M[0x5D48]) {
        M[0x5D48] = 3; M[0x5D49] = M[0x5D01]; M[0x5D4A] = M[0x5D02];
        P.explode(0x5D48);
      }
      M[ix + 2] = (M[ix + 2] - 2) & 255;
    }
    drawJetman(ix);
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
