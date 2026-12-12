// How an object moves ($9023-$9559, $9A4B-$9F33): the scheduler that picks the object due, the
// handlers each kind of object runs (its first word, from its template), the shared end every move
// comes to (a step, the animation, the touches, the room's edge), and the probes of the map round
// an object. g-object.js's header says how the tangle of jumps is ported: run(pc, r) is the
// game's code from pc on, case by case. r is one object of registers, changed in place.
(function (root) {
'use strict';
(root.SBGroups = root.SBGroups || {}).move = P => {
  const M = P.M;
  const neg = v => (-v) & 255;
  const HL = r => (r.h << 8) | r.l;
  const ST = (a, v) => P.store(a, v & 255);
  const IB = a => P.irqByte(a);
  const rlca = a => ((a << 1) | (a >> 7)) & 255;
  const rrca = a => ((a >> 1) | (a << 7)) & 255;
  // a call that may drop return addresses: true when the caller is to return at once
  const dropped = (r, pop) => { if (!r.skip) return false; r.skip = r.skip - 1 + pop; return true; };

  // --- the code from pc on ---
  function* run(pc, r) {
    let pop = 0, a, t, o, y;
    const ret = () => { r.skip = pop; return r; };
    for (;;) {
      o = r.h << 8;
      y = r.iy;
      switch (pc) {
        // jump_start: a jump up (E negative). Standing still, a ladder above (ladder_above) climbs
        // instead; the jump's animation by its run-up ($24): straight up $7B00, short $7A51, long
        // $7A7A; then the jump's steps (anim_step from $9225).
        case 0x9023:
          if (!r.d) {
            yield* P.ladder_above(r); if (dropped(r, pop)) return r;
            if (r.a) { pc = 0x906C; continue; }
          }
          r.b = 0x7B; r.c = 0x00;
          if (r.d) {
            r.b = 0x7A; r.c = 0x51; r.l = 0x24;
            if (M[o + 0x24] >= 4) r.c = 0x7A;
          }
          r.l = 0x30; P.anim_set(r);
          pc = 0x9225; continue;
        // hurt_start: knocked back. Hiro by $69DC (and down 4), off a ladder first; another object
        // by its $08; the animation from its $06 page, counted at $31 (from $9240).
        case 0x904A:
          if (r.h === 0x5D) {
            r.a = M[0x69DC]; r.e = 4; r.l = 2;
            if (M[o + 2] & 8) { pc = 0x9078; continue; }
            r.c = r.a; pc = 0x9061; continue;
          }
          r.l = 8; r.c = M[o + 8];
        // falls through
        case 0x9061:
          r.l = 6; r.b = M[o + 6]; r.l = 0x31; P.anim_set(r);
          pc = 0x9240; continue;
        // climb_start: onto a ladder (bit 3 of $02), animation $7AAF counted at $36
        case 0x906C:
          r.l = 2; M[o + 2] |= 8; r.b = 0x7A; r.c = 0xAF; r.l = 0x36; pc = 0x917E; continue;
        // climb_end: off the ladder, two pixels on, animation $7AE8 counted at $32
        case 0x9078:
          r.l = 2; M[o + 2] &= ~8 & 255; r.b = 0x7A; r.c = 0xE8; r.l = 1;
          r.a = (M[o + 1] + 2) & 255; M[o + 1] = r.a;
          pc = 0x90A1; continue;
        // face_hiro: a pause ($28) over, the object turns to face Hiro, effect 9, and its own
        // animation ($0E on page $76) counted at $32
        case 0x9087:
          r.a = (M[0x5D2A] * 2) & 255; r.l = 1;
          r.a = r.a < M[o + 1] ? 0xFE : 2;
          r.l = 0x1B; M[o + 0x1B] = r.a;
          r.a = 9; ST(0x8454, 9);
          r.b = 0x76; r.l = 0x0E; r.c = M[o + 0x0E];
        // falls through
        case 0x90A1:
          r.l = 0x32; pc = 0x917E; continue;
        // hit_start: its hit animation ($09 on its $06 page) counted at $34
        case 0x90A6:
          r.l = 9; r.c = M[o + 9]; r.l = 6; r.b = M[o + 6]; r.l = 0x34; pc = 0x917E; continue;
        // turn_round: run-up cleared, the turn ($07 on $06) counted at $33
        case 0x90B1:
          r.a = 0; r.l = 0x24; M[o + 0x24] = 0; r.l = 0x25; M[o + 0x25] = 0;
          r.l = 7; r.c = M[o + 7]; r.l = 6; r.b = M[o + 6]; r.l = 0x33; pc = 0x917E; continue;
        // land: Hiro lands after falling $26 lines: from $14 he is hurt by the fall less $11, at
        // most $0E (effect 1, animation $7ABC, the hurt at $35); a shorter fall lands ($7AB6).
        // Reached from floor_check, whose return it drops along with its caller's.
        case 0x90C3:
          r.l = 0x26; r.a = M[o + 0x26]; M[o + 0x26] = 0;
          if (r.a < 0x14) {
            if (!r.a) { r.zf = true; return ret(); }
            pop++; r.b = 0x7A; r.c = 0xB6; pc = 0x90A1; continue;
          }
          r.a = (r.a - 0x11) & 255; r.e = 0x0E;
          if (r.a >= 0x0E) r.a = 0x0E;
          pop++;
          ST(0x8454, 1);
          r.b = 0x7A; r.c = 0xBC; r.l = 0x35; pc = 0x9180; continue;
        // strike: the move Hiro let go ($6650 in L: 1 punch $7A46, 2 high kick $7ACE, 3 low sweep
        // $7ADB), effect $0B, bit 4 of $02 while it lands
        case 0x90EC:
          r.b = 0x7A; r.c = 0x46; r.l = (r.l - 1) & 255;
          if (r.l) { r.c = 0xCE; r.l = (r.l - 1) & 255; if (r.l) r.c = 0xDB; }
          r.a = 0x0B; ST(0x8454, 0x0B); r.l = 2; M[o + 2] |= 0x10;
        // falls through
        // strike_anim: the move used ($6650 0), effect $0A, its animation counted at $34
        case 0x9104:
          r.a = 0; ST(0x6650, 0); r.a = 0x0A; ST(0x8454, 0x0A); r.l = 0x34; pc = 0x917E; continue;
        // caught: an object near enough to Hiro (near_hiro) that catches: knocked (knock_back),
        // its animation $7BB5
        case 0x9112:
          P.knock_back(r); r.b = 0x7B; r.c = 0xB5; pc = 0x90A1; continue;
        // vanish: the object gone for good (bit 7 of $02, map bit cleared by mark_gone), frame
        // A-1, its last animation $7B5D counted at $38, then held still
        case 0x911A:
          M[HL(r)] = 0; r.l = 2; M[o + 2] |= 0x80; M[o + 2] &= ~0x20 & 255;
          r.l = 0x23; r.a = (r.a - 1) & 255; M[o + 0x23] = r.a;
          P.mark_gone(r);
          r.l = 0x0F; r.b = 0x7B; r.c = 0x5D; M[o + 0x0F] = 0x5D;
          r.l = 0x38; P.anim_set(r);
          pc = 0x91DB; continue;
        // fall_kill: an enemy fallen on the floor dies (its $0F $37, bit 5 of $10)
        case 0x9159:
          pop++; r.l = 0x0F; M[o + 0x0F] = 0x37; r.l = 0x10; ST(o + 0x10, IB(o + 0x10) | 0x20);
          return ret();
        // die_start: dying (bit 5 of $10): the big picture moves on; another runs its death,
        // $0F on page $7B ($58 also bit 5 of $02), counted at $37
        case 0x9163:
          r.l = 0x1C; r.a = M[o + 0x1C];
          r.d = 0; r.e = 0;
          if (r.a === 0x25) { pc = 0x9B56; continue; }
          r.l = 0x0F; r.a = M[o + 0x0F];
          if (r.a === 0x58) { r.l = 2; M[o + 2] |= 0x20; }
          r.c = r.a; r.b = 0x7B; r.l = 0x37;
        // falls through
        // anim_start: an animation from BC: its length into the counter at L, its first frame
        case 0x917E:
          r.a = M[r.b << 8 | r.c]; inc(r);
        // falls through
        case 0x9180:
          M[HL(r)] = r.a; r.l = 0x22; M[o + 0x22] = 0;
          P.anim_set_a(r);
          r.l = 0x3B; pc = 0x9191; continue;
        // anim_next: the next frame of the animation running (its place at $3A)
        case 0x918C:
          r.l = 0x3A; r.c = M[o + 0x3A]; r.l = 0x3B; r.b = M[o + 0x3B];
        // falls through
        case 0x9191:
          r.a = M[r.b << 8 | r.c]; inc(r);
          M[o + 0x3B] = r.b; r.l = 0x3A; M[o + 0x3A] = r.c;
          r.l = 0x23; M[o + 0x23] = r.a;
          pc = 0x9B53; continue;
        // the counters' handlers (dispatch, from $73E7), entered with L at the counter running:
        // count_vanish ($31...): at its end the object goes (vanish) or is about to ($02 bit 5)
        case 0x91A9:
          t = (M[HL(r)] - 1) & 255; M[HL(r)] = t;
          if (t) { pc = 0x918C; continue; }
          r.l = 2;
          if (!(M[o + 2] & 0x20)) { M[o + 2] |= 0x20; pc = 0x9B53; continue; }
          r.a = 0; r.l = 0x39; r.a = M[o + 0x39];
          if (r.a) { pc = 0x911A; continue; }
          r.l = 2; M[o + 2] = 0; r.l = 0x1C; r.a = M[o + 0x1C];
          if (r.a === 0x48) { r.a = 0; ST(0x6651, 0); }
          P.mark_gone(r);
          Object.assign(r, P.spawn_seen(r));
          return ret();
        // count_rise: the counter at $38 run down, bit 5 of $02 set, four lines up each time
        case 0x91D4:
          t = (M[HL(r)] - 1) & 255; M[HL(r)] = t;
          if (!t) { r.l = 2; M[o + 2] |= 0x20; }
        // falls through
        case 0x91DB:
          r.d = 0; r.e = 0xFC; pc = 0x9B56; continue;
        // count_turn: at the counter's value 2 the object turns ($1B negated)
        case 0x91E1:
          r.a = M[HL(r)];
          if (r.a === 2) { r.l = 0x1B; r.a = neg(M[o + 0x1B]); M[o + 0x1B] = r.a; r.l = 0x33; }
        // falls through
        case 0x91EE:
          t = (M[HL(r)] - 1) & 255; M[HL(r)] = t;
          if (!t) { pc = 0x9201; continue; }
          pc = 0x918C; continue;
        // count_strike: the counter of a move; once its frame hits (bit 4 of $02), the blow tried
        // (strike_hit)
        case 0x91F4:
          t = (M[HL(r)] - 1) & 255; M[HL(r)] = t;
          if (!t) { pc = 0x9201; continue; }
          r.l = 2;
          if (M[o + 2] & 0x10) { yield* P.strike_hit(r); if (dropped(r, pop)) return r; }
          pc = 0x918C; continue;
        case 0x9201:
          P.unplace_frame(r); r.d = 0; r.e = 0; pc = 0x9CD5; continue;
        // count_hurt: Hiro loses 2 of his energy (lose_energy) each frame of the hurt ($35)
        case 0x920A: {
          const keep = { h: r.h, l: r.l, iy: r.iy };
          r.a = 2; P.lose_energy(r);
          r.iy = keep.iy; r.h = keep.h; r.l = keep.l; o = r.h << 8;
        }
        // falls through
        case 0x9215:
          t = (M[HL(r)] - 1) & 255; M[HL(r)] = t;
          if (!t) { pc = 0x9AEC; continue; }
          pc = 0x918C; continue;
        // count_jump: a jump's steps ($30), its end a fall (fall_start)
        case 0x921C:
          t = (M[HL(r)] - 1) & 255; M[HL(r)] = t;
          if (!t) { pc = 0x9CD1; continue; }
          r.l = 0x3A; r.c = M[o + 0x3A]; r.l = 0x3B; r.b = M[o + 0x3B];
        // falls through
        case 0x9225:
          P.anim_step(r);
          if (!r.d) {
            yield* P.ceiling_check(r); if (dropped(r, pop)) return r;
            if (r.zf) { pc = 0x9CD1; continue; }
          }
          yield* P.floor_check(r); if (dropped(r, pop)) return r;
          pc = 0x9B56; continue;
        // count_knock: knocked back ($31) step by step, at its end bit 4 of $10 cleared
        case 0x9238:
          t = (M[HL(r)] - 1) & 255; M[HL(r)] = t;
          if (!t) { pc = 0x9249; continue; }
          r.l = 0x3A; r.c = M[o + 0x3A]; r.l = 0x3B; r.b = M[o + 0x3B];
        // falls through
        case 0x9240:
          P.anim_step(r);
          yield* P.floor_check(r); if (dropped(r, pop)) return r;
          pc = 0x9B56; continue;
        case 0x9249:
          P.unplace_frame(r); r.l = 0x10; ST(o + 0x10, IB(o + 0x10) & ~0x10); pc = 0x9B53; continue;
        // hiro_attack: Hiro's move let go ($6650 in A, kept at $69E1): bare hands (no weapon,
        // $664B 0) strike; with a weapon, unless a message is up ($6602 bit 0), it is thrown: a
        // copy of its template at $64F0 made from the weapon's own ($A652 for type $3F + its
        // number), placed beside Hiro by his facing, made the object at $6600 with its power from
        // the meter: shuriken ($42) the meter x 4, $43 by eighths, $44 by the move; past column
        // $9C it is spent at once; the weapon's throws ($6649) down one, unless a Medusa-type is
        // out in the room ($9A59), then Hiro's throw ($7AEF)
        case 0x926E:
          M[0x69E1] = r.a; r.l = r.a;
          r.a = M[0x664B];
          if (!r.a) { pc = 0x90EC; continue; }
          r.c = r.a;
          r.a = IB(0x6652);
          if (r.a) { pc = 0x9AEC; continue; }
          r.a = M[0x6602];
          if (r.a & 1) { r.cf = true; return ret(); }
          {
            const keep = r.h << 8 | r.l;
            let a2 = ((r.c - 1) + 0x40) & 255;
            let s = P.w(0x7200 + ((a2 & 0x7F) << 1 & 255));
            const cp = (d) => { M[d] = M[s]; s = (s + 1) & 0xFFFF; };
            cp(0x64F0); cp(0x64F1); cp(0x64F6); cp(0x64F7); cp(0x64FA); cp(0x64FE); cp(0x64FF);
            const e0 = a2;
            a2 = M[0x5D1B] & 0x80 ? M[0x64F6] : 6;
            let b = (M[0x5D01] + a2) & 255, c = (M[0x5D00] + 0x0A) & 255;
            const typ = e0;
            P.spawn({ a: typ, b, c, h: 0x66, de: 0x64EE });
            M[0x661B] = M[0x5D1B];
            M[0x663F] = 0;
            if (typ < 0x43) M[0x663F] = (IB(0x69E3) * 4) & 255;
            else if (typ === 0x43) M[0x660C] = (neg((IB(0x69E3) >> 3) & 7) + 5) & 255;
            else if (typ === 0x44) M[0x6605] = (((IB(0x6650) - 1) * 2) + 0xF3) & 255;
            if (M[0x6601] >= 0x9C) P.kill_object({ h: 0x66, l: 0x01 });
            if (!M[0x9A59]) M[0x6649] = (M[0x6649] - 1) & 255;
            r.b = 0x7A; r.c = 0xEF;
            r.h = keep >> 8; r.l = keep & 255;
          }
          pc = 0x9104; continue;
        // hiro_still: no control (a message up, $6652): stand, or walk left from column $58 on
        case 0x9321:
          r.a &= 0x40; r.d = 0; r.e = 0;
          if (!r.a) { r.e = 0xFF; r.a = M[0x5D01]; if (r.a >= 0x58) r.d = 0xFF; }
          pc = 0x933F; continue;
        // hiro_control: Hiro's handler: the controls (read_direction) as a step, or standing still
        case 0x9333:
          r.a = IB(0x6652);
          if (r.a) { pc = 0x9321; continue; }
          {
            const s = P.read_direction({ d: r.d, e: r.e });
            r.a = s.a; r.d = s.d; r.e = s.e;
            if (!s.cf) { pc = 0x9C39; continue; }
          }
        // falls through
        case 0x933F:
          r.d = (r.d << 1) & 255; r.e = (r.e << 2) & 255;
          pc = 0x9AFD; continue;

        // --- the handlers of the other objects ---
        // pace: walks two pixels a step for $27 steps, then turns to face Hiro if level with him,
        // or a random way and time
        case 0x9348:
          r.l = 0x27; r.a = 0; r.e = 0;
          if (!M[o + 0x27]) { pc = 0x936B; continue; }
          M[o + 0x27]--; pc = 0x9365; continue;
        case 0x9352:
          t = IB(0x8473);
          r.a = (t * 4) & 255;
          r.d = t & 0x40 ? 2 : 0xFE;
          r.l = 0x1B; M[o + 0x1B] = r.d; r.a &= 7; r.l = 0x27; M[o + 0x27] = r.a;
        // falls through
        case 0x9365:
          r.l = 0x1B; r.d = M[o + 0x1B]; pc = 0x9B05; continue;
        case 0x936B:
          t = M[0x5D2A] * 2; r.l = 1;
          r.a = t & 255;
          if (r.a === M[o + 1]) { pc = 0x9352; continue; }
          r.d = 2;
          if (r.a >= M[o + 1]) { pc = 0x9B05; continue; }
          r.d = 0xFE; pc = 0x9B05; continue;
        // still: does not move (floor_check only)
        case 0x937E:
          r.d = 0; r.e = 0;
          yield* P.floor_check(r); if (dropped(r, pop)) return r;
          pc = 0x9B66; continue;
        // spin: no step, its frame counted on ($25)
        case 0x9387:
          r.d = 0; r.e = 0; r.l = 0x25; M[o + 0x25]++; pc = 0x9B85; continue;
        // lurk: still until Hiro is near (near_hiro), then caught (bit 7 of $10 stays) or its
        // frame $0A shown and knocked
        case 0x9390:
          P.near_hiro(r);
          if (!r.cf) { r.l = 0x10; if (!(IB(o + 0x10) & 0x80)) { pc = 0x9B85; continue; } return ret(); }
          r.l = 0x0A; r.a = 1; M[o + 0x0A] = 1;
          P.knock_back(r); pc = 0x9B85; continue;
        // trap: caught when Hiro is near
        case 0x93A8:
          P.near_hiro(r);
          if (r.cf) { pc = 0x9112; continue; }
          return ret();
        // bob: two pixels one way for $3F steps and back, $12 its reach
        case 0x93AF:
          r.a = 0; r.e = 0; r.l = 0x12; r.a = M[o + 0x12];
          if (!r.a) { pc = 0x93C0; continue; }
          M[o + 0x12] = 0; r.l = 0x3E; M[o + 0x3E] = r.a;
        // falls through
        case 0x93BA:
          r.l = 0x3F; M[o + 0x3F] = r.a; r.a = (r.a + 1) & 255; r.l = 0x40; M[o + 0x40] = r.a;
        // falls through
        case 0x93C0:
          r.d = 2; r.l = 0x3F; t = (M[o + 0x3F] - 1) & 255; M[o + 0x3F] = t;
          if (!(t & 0x80)) { pc = 0x9B05; continue; }
          r.l = 0x40; t = (M[o + 0x40] - 1) & 255; M[o + 0x40] = t;
          if (!t) { pc = 0x93D1; continue; }
          r.d = 0xFE; pc = 0x9B05; continue;
        case 0x93D1:
          r.l = 0x3E; r.a = M[o + 0x3E]; pc = 0x93BA; continue;
        // follow_path: a path of steps from its $06/$07 (path), facing $12; stopped when near
        // Hiro: a guard ($11 nonzero) keeps its post at $27
        case 0x93D6:
          r.l = 0x12; r.a = M[o + 0x12]; r.l = 0x1B; M[o + 0x1B] = r.a;
          P.near_hiro(r);
          if (r.zf) { pc = 0x93FB; continue; }
          if (r.cf) { r.l = 0x11; r.e = M[o + 0x11]; M[o + 0x11] = 0; r.l = 0x27; M[o + 0x27] = r.e; }
        // falls through
        case 0x93EB:
          pc = 0x9B53; continue;
        case 0x93EE:
          r.l = 0x27; r.a = M[o + 0x27]; r.l = 0x11; M[o + 0x11] = r.a; pc = 0x93EB; continue;
        case 0x93F6:
          P.kill_object(r); pc = 0x93EB; continue;
        case 0x93FB:
          r.l = 5; r.a = M[o + 5];
          r.a = r.a === 0x46 ? 1 : (r.l = 0x12, M[o + 0x12]);
          r.l = 0x1B; M[o + 0x1B] = r.a;
        // falls through
        case 0x940A:
          r.a = 0; r.l = 0x3E; r.a = M[o + 0x3E];
          if (r.a) { r.l = 0x3A; r.c = M[o + 0x3A]; r.l = 0x3B; r.b = M[o + 0x3B]; pc = 0x9450; continue; }
          pc = 0x9422; continue;
        case 0x9417:
          r.l = 3; r.a = M[o + 3];
          if (r.a === 0xD6) { pc = 0x93EE; continue; }
          if (r.a === 0x0A) { pc = 0x93F6; continue; }
        // falls through
        case 0x9422:
          r.l = 7; r.c = M[o + 7]; r.l = 6; r.b = M[o + 6];
          r.l = 0x3F; r.a = M[r.b << 8 | r.c]; M[o + 0x3F] = r.a;
          r.c = (r.c + 1) & 255; r.l = 0x40; r.a &= 0x3F; M[o + 0x40] = r.a;
          pc = 0x943D; continue;
        case 0x9433:
          r.l = 0x40; t = (M[o + 0x40] - 1) & 255; M[o + 0x40] = t;
          if (t & 0x80) { pc = 0x9422; continue; }
          if (!t) { pc = 0x9417; continue; }
          r.c = (r.c + 2) & 255;
        // falls through
        case 0x943D:
          yield* P.path_spawn(r);
          r.a = (M[r.b << 8 | r.c] + 1) & 255; r.c = (r.c + 1) & 255;
          r.l = 0x3E; M[o + 0x3E] = r.a; r.l = 0x3A; M[o + 0x3A] = r.c; r.l = 0x3B; M[o + 0x3B] = r.b;
          r.a = 0x40; P.random_frame(r);
        // falls through
        case 0x9450:
          r.l = 0x3E; t = (M[o + 0x3E] - 1) & 255; M[o + 0x3E] = t;
          if (!t) { pc = 0x9433; continue; }
          r.a = 0x80; P.random_frame(r);
          r.a = M[r.b << 8 | r.c]; r.c = (r.c + 1) & 255; r.e = r.a;
          r.a = M[r.b << 8 | r.c];
          r.l = 0x12;
          if (M[o + 0x12] & 0x80) r.a = neg(r.a);
          r.d = r.a;
          r.l = 0x1C; r.a = M[o + 0x1C];
          if (r.a === 0x48) P.toward_hiro(r);
          r.l = 0x25; M[o + 0x25]++;
          r.l = 0x1C; r.a = M[o + 0x1C];
          if (r.a === 0x2D) P.wall_check(r);
          pc = 0x9B56; continue;
        // thrown: a thrown weapon's handler: $3F steps of $1B x 2 pixels, then spent
        case 0x9514:
          r.l = 0x3F; t = (M[o + 0x3F] - 1) & 255; M[o + 0x3F] = t;
          if (!t) { P.kill_object(r); pc = 0x9B53; continue; }
          r.l = 0x1B; r.d = (M[o + 0x1B] * 2) & 255; r.e = 0;
          pc = 0x9B28; continue;

        // --- the scheduler's dispatch ($9A99): the object due ---
        case 0x9A99:
          r.l = 0x1A; r.e = M[o + 0x1A]; r.l = 0x1D; ST(o + 0x1D, r.e);
          r.l = 0x28; r.a |= M[o + 0x28];
          if (r.a) {
            t = (M[o + 0x28] - 1) & 255; M[o + 0x28] = t;
            if (t) { r.a = t; r.l = 0x1D; ST(o + 0x1D, t); return ret(); }
            r.a = 0; r.l = 0x0E; r.a = M[o + 0x0E];
            if (r.a) { pc = 0x9087; continue; }
          }
          P.end_word_timer(r);
          M[0x9BE9] = r.a;
          r.d = 0x73; r.e = 0xE5; r.l = 0x2F;
          for (r.b = 9; r.b; r.b--) {
            r.e = (r.e + 2) & 255; r.l++; r.a |= M[o + r.l];
            if (r.a) {
              r.c = M[0x7300 | r.e]; r.b = M[0x7300 | r.e + 1];
              pc = r.b << 8 | r.c; r.ix = pc; break;
            }
          }
          if (r.b) continue;
          r.l = 2;
          if (M[o + 2] & 2) { pc = 0x9CD9; continue; }
          // three BITs, each a read of its own (the interrupt sets bit 5 when the word timer ends)
          r.l = 0x10;
          if (IB(o + 0x10) & 0x10) { pc = 0x904A; continue; }
          if (IB(o + 0x10) & 0x20) { pc = 0x9163; continue; }
          if (IB(o + 0x10) & 4) { pc = 0x90A6; continue; }
          r.a = r.h;
          if (r.h === 0x5D) { r.a = IB(0x6650); if (r.a) { pc = 0x926E; continue; } }
        // falls through
        case 0x9AEC:
          r.l = 3; r.c = M[o + 3]; r.l = 4; r.b = M[o + 4];
          pc = r.b << 8 | r.c; r.ix = pc; continue;

        // --- the move every handler comes to ---
        // move_object: a step D, E (pixels across, lines down). On a ladder, climbing
        // (climb_move); a step against its facing turns it; up jumps; across walks; down, off a
        // ladder's top
        case 0x9AFD:
          r.a = 0; r.l = 2;
          if (M[o + 2] & 8) { pc = 0x9C4A; continue; }
        // falls through
        case 0x9B05:
          r.a = r.d;
          if (r.a) { r.l = 0x1B; if ((r.a ^ M[o + 0x1B]) & 0x80) { pc = 0x90B1; continue; } }
        // falls through
        case 0x9B0F:
          r.a = r.e;
          if (r.a & 0x80) { pc = 0x9023; continue; }
          if (!r.a) { pc = 0x9B25; continue; }
          r.a = r.d;
          if (!r.a) {
            yield* P.ladder_below(r); if (dropped(r, pop)) return r;
            if (!r.zf) { pc = 0x906C; continue; }
            r.e = r.d; pc = 0x9B4A; continue;
          }
          r.e = 0;
        // falls through
        case 0x9B25:
          yield* P.floor_check(r); if (dropped(r, pop)) return r;
        // falls through
        case 0x9B28:
          P.wall_check(r);
          if (r.h !== 0x5D || r.d) {
            r.l = 0x24; M[o + 0x24]++; r.l = 0x25; M[o + 0x25]++;
            r.l = 0x10;
            if (!(IB(o + 0x10) & 8)) { pc = 0x9B56; continue; }
            ST(o + 0x10, IB(o + 0x10) & ~8); r.l = 2; M[o + 2] &= ~2 & 255; r.d = 0;
            pc = 0x9B56; continue;
          }
        // falls through
        case 0x9B4A:
          r.a = 0;
        // falls through
        case 0x9B4B:
          r.l = 0x24; M[o + 0x24] = r.a; r.l = 0x25; M[o + 0x25] = r.a; pc = 0x9B56; continue;
        // move_end: the step taken: the old line kept at $95B4, a shut door (door_blocks), the
        // touches (touches), the step added, kept at $21/$22, the frame (animate), and Hiro at
        // the room's edge (room_edge); others ask to be drawn (bit 1 of $20)
        case 0x9B53:
          r.d = 0; r.e = 0;
        // falls through
        case 0x9B56:
          r.l = 0; r.a = M[o]; M[0x95B4] = r.a;
          if (r.h === 0x5D) {
            const s = P.door_blocks({ d: r.d, e: r.e });
            r.d = s.d; r.e = s.e;
          }
        // falls through
        case 0x9B66: {
          const keep = { iy: r.iy, h: r.h, l: r.l, d: r.d, e: r.e };
          P.touches(r);
          r.d = keep.d; r.e = keep.e; r.h = keep.h; r.l = keep.l; r.iy = keep.iy; o = r.h << 8;
        }
        // falls through
        case 0x9B71:
          r.l = 0; r.a = (M[o] + r.e) & 255; M[o] = r.a;
          r.l = 1; r.a = (M[o + 1] + r.d) & 255; M[o + 1] = r.a;
        // falls through
        case 0x9B7A:
          r.a = r.e; r.l = 0x21; M[o + 0x21] = ((r.e << 24 >> 26) & 255); r.l = 0x22; M[o + 0x22] = r.d;
        // falls through
        case 0x9B85:
          P.animate(r);
          r.a = M[0x845F];
          if (r.a) return ret();
          r.l = 0x1C; r.a = M[o + 0x1C];
          if (r.a === 0x24) { P.step_sound(r); Object.assign(r, P.room_edge(r)); return ret(); }
          if (r.a >= 0x47) { r.cf = false; return ret(); }
          r.l = 0x20; M[o + 0x20] |= 2;
          return ret();
        // stand_still: Hiro with no direction: his run-up ended
        case 0x9C39:
          r.l = 0x24; r.a = M[o + 0x24];
          if (!r.a) { r.zf = true; return ret(); }
          M[o + 0x24] = 0; r.l = 0x25; M[o + 0x25] = 0; r.d = 0; r.e = 0;
          pc = 0x9B7A; continue;
        // climb_move: on a ladder: up, until the rungs end (a cell $53 above stops him); down,
        // until his feet reach the floor ($55 below steps him off down 4); across, off the
        // ladder (climb_end, half the step)
        case 0x9C4A:
          r.a = r.e;
          if (!(r.e & 0x80)) { pc = 0x9C6F; continue; }
          r.d = 0;
          yield* P.ceiling_check(r); if (dropped(r, pop)) return r;
          {
            const lo = (0x10 + M[r.iy]) & 255;
            const hi = (M[r.iy + 1] + 2) & 255;
            r.h = hi; r.l = lo;
            const c = P.cell_at(r); r.l = c.a;
            r.h = 0x6A; r.a = M[HL(r)];
            r.h = r.iy >> 8; r.l = 0;
            if (r.a !== 0x53) { pc = 0x9B56; continue; }
            r.e = 0; pc = 0x9B56; continue;
          }
        case 0x9C6F: {
          const de = { d: r.d, e: r.e };
          yield* P.floor_probe(r); if (dropped(r, pop)) return r;
          r.b = de.d; r.c = de.e;
          if (!r.zf) { pc = 0x9B56; continue; }
          r.l = 0x16; r.a = M[o + 0x16]; r.l = 0;
          const lo = (r.a + M[o]) & 255;
          r.l = 1; const hi = (M[o + 1] + 2) & 255;
          r.h = hi; r.l = lo;
          const c = P.cell_at(r); r.l = c.a;
          r.h = 0x6A; r.a = M[HL(r)];
          r.h = 0x5D;
          r.e = r.a === 0x55 ? 4 : 0;
        }
        // falls through
        case 0x9C93:
          r.d = r.b; r.a = r.d;
          if (!r.a) { pc = 0x9B56; continue; }
          r.l = 0x1B; r.d = ((r.d << 24) >> 25) & 255; M[(r.h << 8) + 0x1B] = r.d;
          pc = 0x9078; continue;
        // fall_start: a jump's end: falling (bits 1 and 2 of $02)
        case 0x9CD1:
          r.l = 0x30; M[o + 0x30] = 0;
        // falls through
        case 0x9CD5:
          r.l = 2; M[o + 2] |= 2;
        // falls through
        // falling: down until a floor (floor_probe), the height fallen counted at $26
        case 0x9CD9:
          r.l = 2; M[o + 2] |= 4;
          yield* P.floor_probe(r); if (dropped(r, pop)) return r;
          o = r.h << 8;
          r.l = 0x26; r.a = r.e;
          if (!r.a) M[o + 0x26] = 0xFF;
          M[o + 0x26] = (M[o + 0x26] + 1) & 255;
          r.a = 1; pc = 0x9B4B; continue;
        default:
          throw new Error('Switchblade port: no code at $' + pc.toString(16));
      }
    }
  }
  const inc = r => { r.c = (r.c + 1) & 255; if (!r.c) r.b = (r.b + 1) & 255; };
  const entry = (a, name) => P.def(a, name, function* (r) { return yield* run(a, r); });
  [[0x9023, 'jump_start'], [0x904A, 'hurt_start'], [0x9061, 'hurt_anim'], [0x906C, 'climb_start'],
    [0x9078, 'climb_end'], [0x9087, 'face_hiro'], [0x90A1, 'anim_32'], [0x90A6, 'hit_start'],
    [0x90B1, 'turn_round'], [0x90C3, 'land'], [0x90EC, 'strike'], [0x9104, 'strike_anim'],
    [0x9112, 'caught'], [0x911A, 'vanish'], [0x9159, 'fall_kill'], [0x9163, 'die_start'],
    [0x917E, 'anim_start'], [0x9180, 'anim_start_a'], [0x918C, 'anim_next'], [0x9191, 'anim_frame'],
    [0x91A9, 'count_vanish'], [0x91D4, 'count_rise'], [0x91DB, 'rise'], [0x91E1, 'count_turn'],
    [0x91EE, 'count_anim'], [0x91F4, 'count_strike'], [0x9201, 'count_end'], [0x920A, 'count_hurt'],
    [0x9215, 'count_hurt_9215'], [0x921C, 'count_jump'], [0x9225, 'jump_step'], [0x9238, 'count_knock'],
    [0x9240, 'knock_step'], [0x9249, 'knock_end'], [0x926E, 'hiro_attack'], [0x9321, 'hiro_still'],
    [0x9333, 'hiro_control'], [0x933F, 'hiro_step'], [0x9348, 'pace'], [0x9352, 'pace_random'],
    [0x9365, 'pace_on'], [0x936B, 'pace_hiro'], [0x937E, 'still'], [0x9387, 'spin'], [0x9390, 'lurk'],
    [0x93A8, 'trap'], [0x93AF, 'bob'], [0x93BA, 'bob_reach'], [0x93C0, 'bob_step'], [0x93D1, 'bob_back'],
    [0x93D6, 'follow_path'], [0x93EB, 'path_hold'], [0x93EE, 'path_post'], [0x93F6, 'path_end'],
    [0x93FB, 'path_face'], [0x940A, 'path_run'], [0x9417, 'path_last'], [0x9422, 'path_start'],
    [0x9433, 'path_next'], [0x943D, 'path_leg'], [0x9450, 'path_step'], [0x9514, 'thrown'],
    [0x9A99, 'run_due'], [0x9AEC, 'run_handler'], [0x9AFD, 'move_object'], [0x9B05, 'move_dx'],
    [0x9B0F, 'move_dy'], [0x9B25, 'move_fall'], [0x9B28, 'move_wall'], [0x9B4A, 'move_halt'],
    [0x9B4B, 'move_runup'], [0x9B53, 'move_none'], [0x9B56, 'move_end'], [0x9B66, 'move_touch'],
    [0x9B71, 'move_add'], [0x9B7A, 'move_keep'], [0x9B85, 'move_frame'], [0x9C39, 'stand_still'],
    [0x9C4A, 'climb_move'], [0x9C6F, 'climb_down'], [0x9C93, 'climb_off'], [0x9CD1, 'fall_start'],
    [0x9CD5, 'fall_start_9cd5'], [0x9CD9, 'falling']].forEach(([a, n]) => entry(a, n));

  // object_step ($9A4B): which object moves. Every other call the message or weapon at $66 (when
  // its status has bit 0) is due first, else, while a Medusa-type is out ($9A59), the creature it made at $60; then, unless
  // a message holds play ($6602 bit 7), Hiro, then each of $5E-$65 that is solid (bit 2 of $02);
  // the first whose timer ($1D) has run out moves (run_due), in place of the slot's own, which
  // moves when its timer has run out. Returns the page of the object that ran (H, IY).
  P.def(0x9A4B, 'object_step', function* (r) {
    r.l = 0; r.iy = r.h << 8;
    let a = rlca(M[0x9A51]); M[0x9A51] = a;
    const due = function* (d, check) {
      if (check && !(M[d << 8 | 2] & 1)) return false;
      if (IB(d << 8 | 0x1D)) return false;
      r.d = r.h; r.e = 0; r.h = d; r.l = 0; r.iy = d << 8; r.a = 0;
      yield* run(0x9A99, r);
      return true;
    };
    if (a & 1) { if (yield* due(0x66, true)) return r; }
    else if (M[0x9A59]) { if (yield* due(0x60, true)) return r; }
    if (M[0x6602] & 0x80) return r;
    if (yield* due(0x5D, false)) return r;
    for (let d = 0x5E; d < 0x66; d++) if (M[d << 8 | 2] & 4) { if (yield* due(d, false)) return r; }
    r.d = 0x66; r.e = 2;
    if (IB(r.h << 8 | 0x1D)) return r;
    r.a = 0; r.l = 0x1D;
    yield* run(0x9A99, r);
    return r;
  });


  // --- the probes of the map round an object ---
  // floor_check ($9CF8), floor_probe ($9CEE, a step of 4 down): for an object that falls (bit 1
  // of $10) stepping down or not at all, the floor under it (floor_hit). Returns H the object's.
  P.def(0x9CF8, 'floor_check', function* (r) { r.c = M[r.iy + 0x16]; return yield* floorTest(r); });
  P.def(0x9CEE, 'floor_probe', function* (r) {
    r.d = 0; r.e = 4; r.a = (M[r.iy + 0x16] - 4) & 255; r.c = r.a;
    return yield* floorTest(r);
  });
  function* floorTest(r) {
    if (!(IB(r.iy + 0x10) & 2)) r.zf = true;
    else {
      r.a = r.e;
      if (r.e & 0x80) r.zf = false;
      else { yield* P.floor_hit(r); if (dropped(r, 0)) return r; }
    }
    r.h = r.iy >> 8; r.l = 0;
    return r;
  }
  // floor_hit ($9D0A): only when the object's feet (its place plus the step and C) are on a
  // cell's top line: the floor bits of the cells under it (floor_under). None: it falls (bits 1
  // and 2 of $02) unless on a ladder. Floor: the step down stops (E 0); one that was falling
  // lands: Hiro by land, an enemy of types $20-$22 by fall_kill, one of below $20 is knocked
  // (knock_back) unless the cell is a ladder or rope (block_kind). Its RET goes past its caller's.
  P.def(0x9D0A, 'floor_hit', function* (r) {
    const y = r.iy;
    r.h = (r.d + M[y + 1]) & 255;
    r.a = (r.e + M[y]) & 255; r.l = r.a;
    r.a = (r.a + r.c) & 0x0F;
    if (r.a) { r.zf = false; return r; }
    P.floor_under(r);
    r.h = y >> 8; r.l = 0;
    r.skip = 1;
    if (r.zf) {
      r.l = 2;
      if (M[y + 2] & 8) { r.zf = false; return r; }
      M[y + 2] |= 6; r.a = M[y + 2]; r.zf = false;
      return r;
    }
    r.e = 0; r.l = 2;
    if (!(M[y + 2] & 2)) { r.zf = true; return r; }
    M[y + 2] &= 0xF9; r.l = 0x1C; r.a = M[y + 0x1C];
    if (r.a === 0x24 || (r.a >= 0x20 && r.a < 0x23)) {
      r.skip = 0;
      yield* run(r.a === 0x24 ? 0x90C3 : 0x9159, r);
      r.skip = (r.skip || 0) + 1;
      return r;
    }
    if (r.a >= 0x20) { r.a = 0; r.zf = true; return r; }
    r.l = r.b;
    const keep = { h: r.h, l: r.l };
    P.block_kind(r);
    r.h = keep.h; r.l = keep.l;
    if (r.zf) return r;
    P.knock_back(r);
    r.skip = 1;
    return r;
  });
  // floor_under ($9D58): the floor bits of the cells under the object: under its middle when it
  // is being knocked (bit 6 of $20) or at its edge when bit 7, else under either side of its
  // middle (floor_cell). Z when there is none; B the cell.
  P.def(0x9D58, 'floor_under', r => {
    const a = M[r.iy + 0x20];
    if (a & 0x40) { r.b = 0; return P.floor_cell(r); }
    if (a & 0x80) { r.b = 8; return P.floor_cell(r); }
    r.b = ((M[r.iy + 0x15] >> 1) - 1) & 255;
    P.floor_cell(r);
    if (!r.zf) return r;
    r.b = M[r.iy + 0x15] >> 1;
    return P.floor_cell(r);
  });
  // floor_cell ($9D7A): the cell at H + B across and L + C down (cell_at): Z when its floor bits
  // ($6700, the low two) are clear; B the cell.
  P.def(0x9D7A, 'floor_cell', r => {
    const h = r.h, l = r.l;
    const s = P.cell_at({ h: (h + r.b) & 255, l: (l + r.c) & 255 });
    r.b = s.a; r.a = M[0x6700 + s.a] & 3; r.zf = !r.a;
    r.h = h; r.l = l;
    return r;
  });
  // wall_check ($9D8E): an object that stops at walls (bit 0 of $10), stepping across (D) and not
  // past column $95: the cells beside it at the step (wall_probe), from 1 pixel in when going
  // left (not before column 5) or its width less 2 when right. A wall stops the step (D 0) and
  // makes the next frame at once ($9BE9 $80); a thrown weapon (types $40-$46) is spent.
  P.def(0x9D8E, 'wall_check', r => {
    const y = r.iy;
    r.h = y >> 8; r.l = 0x10;
    if (!(IB(y + 0x10) & 1)) { r.zf = true; return r; }
    r.l = 1; r.a = M[y + 1];
    if (r.a >= 0x95) { r.cf = false; r.zf = r.a === 0x95; return r; }
    r.c = r.a; r.a = r.d;
    if (!r.a) { r.zf = true; return r; }
    if (r.d & 0x80) {
      if (5 >= r.c) { r.cf = false; r.zf = r.c === 5; return r; }
      r.a = 1;
    } else r.a = (M[y + 0x15] - 2) & 255;
    P.wall_probe(r);
    r.h = y >> 8; r.l = 0;
    if (!r.zf) return r;
    r.d = 0; r.a = 0x80; M[0x9BE9] = 0x80;
    r.l = 0x1C; r.a = M[y + 0x1C];
    if (r.a < 0x40 || r.a >= 0x47) return r;
    return P.kill_object(r);
  });
  // wall_probe ($9E31): the cells at A across, 8 lines down (probe_8), half its height, and its
  // height less 4: Z at the first solid one.
  P.def(0x9E31, 'wall_probe', r => {
    P.probe_8(r);
    if (r.zf) return r;
    r.a = rrca(M[r.iy + 0x16]); probe(r);
    if (r.zf) return r;
    r.a = (M[r.iy + 0x16] - 4) & 255;
    return probe(r);
  });
  // probe_8 ($9E1A): B = A, the cell 8 lines down (probe).
  P.def(0x9E1A, 'probe_8', r => { r.b = r.a; r.a = 8; return probe(r); });
  // probe ($9E3E): the cell at the object's place plus D + B across and E + A down (cell_at,
  // kept at $69E2): what the object breaks there first (cell_pickup); Z when it is solid, a back
  // layer at $6800 from 1 to $1A. Off the map's foot ($E0 on) it is not.
  const probe = r => {
    const y = r.iy;
    r.a = (((r.a + r.e) & 255) + M[y]) & 255; r.l = r.a;
    if (r.a >= 0xE0) { r.zf = r.a === 0xE0; r.cf = false; return r; }
    r.a = (((r.d + M[y + 1]) & 255) + r.b) & 255; r.h = r.a;
    P.cell_at(r);
    M[0x69E2] = r.a; r.l = r.a;
    r.done = false;
    P.cell_pickup(r);
    if (r.done) { r.done = false; return r; }
    r.h = 0x68; r.a = M[0x6800 + r.l];
    if (r.a < 1) { r.cf = true; r.zf = false; return r; }
    if (r.a >= 0x1A) { r.cf = false; r.zf = r.a === 0x1A; return r; }
    r.cf = false; r.zf = true; return r;
  };
  P.def(0x9E3E, 'probe', probe);
  // cell_pickup ($9E61): Hiro mid-strike ($34) or a thrown weapon (types $40-$46) breaks a
  // breakable cell (block_kind): effect $0D, the cell cleared and redrawn (break_block,
  // hide_cell_a), sparkles (sparkle), $CE points; it counts as solid unless the weapon is $41.
  // Any other object meets a ladder or rope cell as solid. done: probe returns at once.
  P.def(0x9E61, 'cell_pickup', r => {
    const y = r.iy;
    r.a = M[y + 0x1C];
    let brk = false;
    if (r.a === 0x24) { r.c = r.a; r.a = M[y + 0x34]; if (r.a) brk = true; else r.a = r.c; }
    if (!brk && r.a >= 0x40 && r.a < 0x47) brk = true;
    if (!brk) {
      P.block_kind(r);
      if (!r.zf) return r;
      r.c = (r.c - 1) & 255;
      if (r.c) { r.zf = false; return r; }
      r.b = 0x9E; r.c = 0x56; r.zf = true; r.done = true;
      return r;
    }
    P.block_kind(r);
    if (!r.zf) return r;
    M[y + 2] &= ~0x10 & 255;
    ST(0x8454, 0x0D);
    const keep = { b: r.b, c: r.c, d: r.d, e: r.e, iy: r.iy, h: r.h, l: r.l };
    P.break_block(r);
    M[keep.h << 8 | keep.l] = 0;
    P.hide_cell_a({ a: M[0x6DFF] & 0xFC, l: keep.l, c: keep.c });
    P.sparkle({});
    r.iy = keep.iy;
    P.add_score({ e: 0xCE, iy: r.iy });
    P.print_panel_texts({});
    r.b = keep.b; r.c = keep.c; r.d = keep.d; r.e = keep.e;
    r.a = M[r.iy + 0x1C];
    if (r.a === 0x41) { r.a = 0x42; r.zf = false; } else r.zf = true;
    r.h = keep.h; r.l = keep.l;
    r.done = true;
    return r;
  });
  // block_kind ($9EBB): what cell L is: Z with C 1 for a ladder or rope ($19, $1A on layer $6900,
  // $8D or $19 on $6A00), Z with C 0 for a breakable block ($8C on either); H the layer it was
  // found on.
  P.def(0x9EBB, 'block_kind', r => {
    r.c = 1; r.h = 0x69; r.a = M[0x6900 + r.l];
    if (r.a === 0x19 || r.a === 0x1A) { r.zf = true; return r; }
    r.c = 0;
    if (r.a === 0x8C) { r.zf = true; return r; }
    r.h = 0x6A; r.a = M[0x6A00 + r.l];
    if (r.a === 0x8C) { r.zf = true; return r; }
    r.c = 1;
    r.zf = r.a === 0x8D || r.a === 0x19;
    r.cf = r.a < 0x19;
    return r;
  });
  // break_block ($9ED7): the broken cell L loses its floor bit 1, its entry in the room's list
  // at $5B01 (pairs: what, cell) marked broken in the bits at $6DFE, and what was inside (the
  // low five bits) made an object in a free slot from $5E with its template's first two bytes
  // copied to $65BF, at the cell's place (type with bit 7, template $65B8), solid (bits 1 and 2).
  P.def(0x9ED7, 'break_block', r => {
    M[0x6700 + r.l] &= ~2 & 255;
    r.a = r.l;
    let hl = 0x5B01, b = 1;
    for (;;) { hl++; if (r.a === M[hl]) break; hl++; b++; }
    hl--;
    const de = hl;
    let a = 0, cy = 1;
    for (; b; b--) { const n = (a >> 1) | (cy << 7); cy = a & 1; a = n; }
    M[0x6DFE] |= a;
    a = M[de] & 0x1F;
    if (!a) { r.zf = true; return r; }
    M[0x9F1C] = a;
    let s = P.w(0x7200 + (((a & 0x7F) << 1) & 255));
    M[0x65BF] = M[s]; M[0x65C0] = M[(s + 1) & 0xFFFF];
    M[0x65C1] = 1; M[0x65C2] = 0;
    const f = P.free_slot_at({ b: 7, h: 0x5E, l: 2 });
    if (f.cf) return r;
    P.spawn({ a: M[0x9F1C] | 0x80, b: f.d, c: f.e, h: f.h, de: 0x65B8 });
    M[f.h << 8 | 2] |= 6;
    return r;
  });
  // ceiling_check ($9DF1): going up (E negative), the cell above the head (head_probe): a solid
  // one stops the rise (E 0). Z when it stopped or there was no rise. H the object's.
  P.def(0x9DF1, 'ceiling_check', function* (r) { P.ceiling_probe(r); r.h = r.iy >> 8; r.l = 0; return r; });
  P.def(0x9DF8, 'ceiling_probe', r => {
    r.a = r.e;
    if (!(r.e & 0x80)) { r.zf = !r.e; return r; }
    P.head_probe(r);
    if (!r.zf) return r;
    r.e = 0; return r;
  });
  // head_probe ($9E02): the cells 8 lines down at 1 pixel in and at its width less 2 (one of them
  // when bit 6 or 7 of $20 says it is being knocked or at an edge).
  P.def(0x9E02, 'head_probe', r => {
    const a = M[r.iy + 0x20];
    if (a & 0x40) { r.a = 1; return P.probe_8(r); }
    if (!(a & 0x80)) { r.a = 1; P.probe_8(r); if (r.zf) return r; }
    r.a = (M[r.iy + 0x15] - 2) & 255;
    return P.probe_8(r);
  });
  // strike_hit ($9DCA): Hiro's blow lands on the cell in front: 1 or 2 pixels in facing left,
  // his width less 2 or 3 facing right (the low sweep, move 3, the wider), 8 lines down or, for
  // the sweep, his height less 4 (probe).
  P.def(0x9DCA, 'strike_hit', function* (r) {
    r.d = 0; r.e = 0; r.h = r.iy >> 8; r.l = 0;
    r.b = 1; r.c = 2;
    if (M[0x69E1] === 3) { r.b = 2; r.c = 3; }
    r.l = 0x1B;
    r.a = M[r.iy + 0x1B] & 0x80 ? r.b : (M[r.iy + 0x15] - r.c) & 255;
    r.b = r.a;
    if (M[0x69E1] === 3) r.a = (M[r.iy + 0x16] - 4) & 255; else r.a = 8;
    probe(r);
    r.h = r.iy >> 8; r.l = 0;
    return r;
  });
  // ladder_above ($9CA7) and ladder_below ($9CA1, through floor_probe): the cell beside the
  // object's feet (floor_check's B, $14 back for above) a ladder top ($73C5, $73C6 on $6A00) with
  // Hiro on a cell's column ($01's low four bits 0 or 8): A 1, else 0.
  P.def(0x9CA7, 'ladder_above', function* (r) {
    r.e = 0;
    yield* P.floor_check(r); if (dropped(r, 0)) return r;
    if (!r.zf) return r;
    r.b = (r.b - 0x14) & 255;
    return ladderAt(r);
  });
  P.def(0x9CA1, 'ladder_below', function* (r) {
    yield* P.floor_probe(r); if (dropped(r, 0)) return r;
    if (!r.zf) return r;
    return ladderAt(r);
  });
  const ladderAt = r => {
    r.l = r.b; r.h = 0x6A; r.a = M[0x6A00 + r.l];
    const k = r.a === M[0x73C5] ? 0 : r.a === M[0x73C6] ? 1 : -1;
    r.b = 0; r.c = k < 0 ? 0 : 1 - k;
    r.h = r.iy >> 8; r.l = 0;
    if (k >= 0) {
      r.l = 1; r.a = M[r.iy + 1] & 0x0F;
      if (!r.a || r.a === 8) { r.a = (r.a + 1) & 255; r.zf = false; return r; }
    }
    r.a = 0; r.zf = true; return r;
  };
  // step_sound ($9BA2): Hiro's footstep (effect 7) on his frames $26 and $28, unless the sound
  // driver says one is playing (the operand at $9BA3).
  P.def(0x9BA2, 'step_sound', r => {
    r.a = IB(0x9BA3);
    if (r.a) { r.zf = false; return r; }
    r.l = 0x23; r.a = M[(r.h << 8) + 0x23];
    if (r.a === 0x26 || r.a === 0x28) { r.a = 7; ST(0x8454, 7); }
    return r;
  });
  // animate ($9BB6): an object with no counter running (obj_busy) and not dead (bit 7 of $10;
  // bit 6 becomes bit 7) asks to be redrawn and takes its next frame: none ($06 0) its frame
  // $0A, held for $0C; falling its frame $0A; climbing the ladder frames at $7AFB by its line; else its frames
  // from its $05/$06 list by $25, the frame time $0C (doubled when the operand at $9BE9 has bit 7).
  P.def(0x9BB6, 'animate', r => {
    const o = r.h << 8;
    r.l = 0x20; M[o + 0x20] |= 1;
    if (!P.obj_busy({ h: r.h }).zf) { r.zf = false; return r; }
    r.l = 0x20; M[o + 0x20] &= 0xFE;
    r.l = 0x10;
    if (IB(o + 0x10) & 0x80) { r.zf = false; return r; }
    if (IB(o + 0x10) & 0x40) { ST(o + 0x10, IB(o + 0x10) | 0x80); ST(o + 0x10, IB(o + 0x10) & ~0x40); }
    r.l = 0x20; M[o + 0x20] |= 1;
    r.a = 0; r.l = 6; r.a = M[o + 6];
    if (!r.a) { r.l = 0x0C; r.a = M[o + 0x0C]; return frameA(r, o); }
    r.l = 2;
    if (M[o + 2] & 2) { r.a = 1; return frameA(r, o); }
    M[o + 2] &= ~4 & 255;
    if (M[o + 2] & 8) {
      r.a = 4; P.set_timer(r);
      r.d = 0x7A; r.e = 0xFB; r.c = 4; r.l = 0;
      r.a = (M[o] >> 2) & 0x0F;
      r.a %= 4;
      return frameN(r, o);
    }
    r.l = 0x0C; r.a = M[o + 0x0C];
    if (M[0x9BE9] & 0x80) r.a = ((r.a << 1) | 1) & 255;
    P.set_timer(r);
    r.l = 5; r.e = M[o + 5]; r.d = M[o + 6];
    r.c = M[r.d << 8 | r.e];
    r.l = 0x25; r.a = M[o + 0x25];
    if (r.a >= r.c) { r.a = 0; M[o + 0x25] = 0; }
    return frameN(r, o);
  });
  const frameN = (r, o) => {
    r.a = (r.a + 1) & 255;
    r.e = (r.e + r.a) & 255;
    r.a = M[r.d << 8 | r.e];
    r.l = 0x23; M[o + 0x23] = r.a;
    return r;
  };
  const frameA = (r, o) => {
    P.set_timer(r);
    r.l = 0x0A; r.a = M[o + 0x0A]; r.l = 0x23; M[o + 0x23] = r.a;
    return r;
  };
  // --- the routines the movement calls ---
  // anim_set ($919C): a counter's length from BC into (HL); anim_set_a ($919F) the frame's timer
  // (set_timer) and its frame set and offset (place_frame) from the bytes after.
  P.def(0x919C, 'anim_set', r => { M[HL(r)] = M[r.b << 8 | r.c]; inc(r); return P.anim_set_a(r); });
  P.def(0x919F, 'anim_set_a', r => {
    r.a = M[r.b << 8 | r.c]; inc(r);
    P.set_timer(r);
    P.place_frame(r);
    r.a = 0; r.zf = true;
    return r;
  });
  // set_timer ($9C32): the object's frame time ($1A) and its timer ($1D) set to A.
  P.def(0x9C32, 'set_timer', r => { r.l = 0x1A; M[r.h << 8 | 0x1A] = r.a; r.l = 0x1D; ST(r.h << 8 | 0x1D, r.a); return r; });
  // place_frame ($A6B1): the next three bytes at BC: the offset across facing left or right
  // (added to $01, kept at $3D), and the frame set (frame_set).
  P.def(0xA6B1, 'place_frame', r => {
    const o = r.h << 8;
    M[o + 0x3D] = M[o + 1];
    let e;
    if (M[o + 0x1B] & 0x80) { e = M[r.b << 8 | r.c]; inc(r); } else { inc(r); e = M[r.b << 8 | r.c]; }
    r.e = e;
    M[o + 0x3D] = e; M[o + 1] = (M[o + 1] + e) & 255;
    inc(r); r.a = M[r.b << 8 | r.c]; inc(r);
    return frameSet(r, r.a);
  });
  // unplace_frame ($A6A1): the offset at $3D taken back off $01, and the frame set at $3C.
  P.def(0xA6A1, 'unplace_frame', r => {
    const o = r.h << 8;
    const a = M[o + 0x3D]; M[o + 0x3D] = 0;
    M[o + 1] = (M[o + 1] - a) & 255;
    r.a = M[o + 0x3C];
    return frameSet(r, r.a);
  });
  // frame_set ($A6D0): frame set A at $14, its five bytes from $6082 + 5A to $15-$19.
  const frameSet = (r, a) => {
    const o = r.h << 8;
    M[o + 0x14] = a;
    P.frame_set_copy({ a, de: o + 0x15 });
    r.l = 0x14; r.d = r.h; r.e = 0x1A;
    return r;
  };
  P.def(0xA6D8, 'frame_set_copy', r => {
    const s = (0x6082 + 5 * r.a) & 0xFFFF;
    for (let k = 0; k < 5; k++) M[(r.de + k) & 0xFFFF] = M[(s + k) & 0xFFFF];
    return { de: (r.de + 5) & 0xFFFF, a: r.a };
  });
  // anim_step ($9253): the next step of a counted animation at BC: its frame ($23), the step down
  // (E) and across (D, turned by the facing), its place kept at $3A; then wall_check.
  P.def(0x9253, 'anim_step', r => {
    const o = r.h << 8;
    r.a = M[r.b << 8 | r.c]; M[o + 0x23] = r.a; inc(r);
    r.e = M[r.b << 8 | r.c]; inc(r);
    r.a = M[r.b << 8 | r.c];
    if (M[o + 0x1B] & 0x80) r.a = neg(r.a);
    r.d = r.a; inc(r);
    M[o + 0x3A] = r.c; M[o + 0x3B] = r.b;
    return P.wall_check(r);
  });
  // mark_gone ($9137): an object of the map (its $29, then cleared) marked as gone in the room's
  // bits at $6EFE, so it stays gone.
  P.def(0x9137, 'mark_gone', r => {
    const o = r.h << 8;
    r.l = 0x29; r.a = M[o + 0x29];
    if (!r.a) { r.zf = true; return r; }
    const b = r.a;
    M[o + 0x29] = 0;
    let n = (M[0x6ADD] - b + 1) & 255;
    let d = 0, e = 0, cy = 1;
    do {
      const ne = (e >> 1) | (cy << 7); cy = e & 1; e = ne;
      const nd = (d >> 1) | (cy << 7); cy = d & 1; d = nd;
      n = (n - 1) & 255;
    } while (n);
    M[0x6EFE] |= e; M[0x6EFF] |= d;
    r.b = 0x6E; r.c = 0xFF; r.d = d; r.e = e; r.a = M[0x6EFF];
    return r;
  });
  // knock_back ($9D50): the object set to be knocked (bit 6 of $10, bit 7 cleared).
  P.def(0x9D50, 'knock_back', r => {
    const a = r.h << 8 | 0x10;
    r.l = 0x10; ST(a, IB(a) | 0x40); ST(a, IB(a) & ~0x80); r.a = 0; r.zf = true; return r;
  });
  // kill_object ($97A3): the object set to die (bit 5 of $10).
  P.def(0x97A3, 'kill_object', r => { r.l = 0x10; ST(r.h << 8 | 0x10, IB(r.h << 8 | 0x10) | 0x20); return r; });
  // end_word_timer ($9987): an object with bit 7 of its type has its word timer set to $00FF
  // (and the bit cleared).
  P.def(0x9987, 'end_word_timer', r => {
    const o = r.h << 8;
    r.l = 0x1C;
    if (!(M[o + 0x1C] & 0x80)) { r.zf = true; return r; }
    M[o + 0x1C] &= 0x7F;
    r.b = 0; r.c = 0xFF;
    return P.word_timer(r);
  });
  // word_timer ($9991): the object's word timer ($1E) set to BC.
  P.def(0x9991, 'word_timer', r => {
    r.l = 0x1F; ST(r.h << 8 | 0x1E, r.c); ST(r.h << 8 | 0x1F, r.b); return r;
  });
  // near_hiro ($9529): carry when Hiro is inside the object's reach: the box at $5FA8 + 4 x its
  // $11 (from, to across; from, to down), measured from the object; NZ unless it has no reach.
  P.def(0x9529, 'near_hiro', r => {
    const o = r.h << 8;
    r.l = 0x11; r.a = M[o + 0x11];
    if (!r.a) { r.zf = true; r.cf = false; return r; }
    const ix = (0x5FA8 + 4 * r.a) & 0xFFFF;
    r.ix = ix; r.b = 0; r.d = 0; r.e = 4;
    r.l = 0; r.a = (M[0x5D00] - M[o]) & 255;
    if (r.a < M[ix] && r.a >= M[ix + 1]) { r.cf = false; r.zf = r.a === M[ix + 1]; return r; }
    r.l = 1; r.a = (M[0x5D01] - M[o + 1]) & 255;
    if (r.a >= M[ix + 2]) { r.cf = true; r.zf = r.a === M[ix + 2]; return r; }
    if (r.a >= M[ix + 3]) { r.cf = false; r.zf = r.a === M[ix + 3]; return r; }
    r.cf = true; r.zf = false; return r;
  });
  // random_frame ($9505): when A's bit is set in $3F, a random frame 0-7 at $0C (the RNG at
  // $A632, its registers kept).
  P.def(0x9505, 'random_frame', r => {
    r.l = 0x3F; r.a &= M[r.h << 8 | 0x3F];
    if (!r.a) { r.zf = true; return r; }
    const a = P.random({}).a;
    r.a = a & 7; r.l = 0x0C; M[r.h << 8 | 0x0C] = r.a;
    return r;
  });
  // toward_hiro ($94E1): the step bent toward Hiro: down 4 or up 4 unless within 16 lines; across
  // 2 toward him unless within 4 pixels.
  P.def(0x94E1, 'toward_hiro', r => {
    const o = r.h << 8;
    r.l = 0; r.a = (((M[0x5D00] - M[o]) & 255) + 0x10) & 255;
    if (r.a >= 0x20) r.e = (r.a - 0x20) & 0x80 ? 0xFC : 4;
    r.l = 1; r.a = (((M[0x5D01] - M[o + 1]) & 255) + 4) & 255;
    if (r.a < 8) { r.cf = true; return r; }
    r.cf = false; r.d = (r.a - 8) & 0x80 ? 0xFE : 2;
    return r;
  });
  // path_spawn ($947D): a path's step that names an object for a Medusa-type spawner ($25-$29):
  // the object of its list (at $11 on its $06 page: a count, then pairs) matching the step is made
  // in slot $60 (one already there let finish first by running it), placed by the
  // step's offset from the spawner, effect 6, facing as the spawner.
  P.def(0x947D, 'path_spawn', function* (r) {
    const o = r.h << 8;
    r.d = M[HL(r)];
    r.l = 0x1C; r.a = M[o + 0x1C];
    if (r.a < 0x25 || r.a >= 0x2A) return r;
    const keepBC = { b: r.b, c: r.c }, keepHL = { h: r.h, l: 9 };
    const want = r.d;
    const de = M[o + 9] | M[o + 10] << 8;
    let p = r.b << 8 | M[o + 0x11];
    let n = M[p]; p = (p & 0xFF00) | ((p + 1) & 255);
    let found = -1;
    for (; n; n--) {
      if (M[p] === want) { found = p; break; }
      p = (p & 0xFF00) | ((p + 2) & 255);
    }
    if (found < 0) { r.b = keepBC.b; r.c = keepBC.c; r.h = keepHL.h; r.l = 9; r.a = want; r.d = de >> 8; r.e = de & 255; return r; }
    M[0x61E0] = M[(found & 0xFF00) | ((found + 1) & 255)];
    let e = de & 255, d = de >> 8;
    if (M[0x6002] & 1) {
      const keepIY = r.iy;
      P.kill_object({ h: 0x60 });
      do { yield* P.run_object({ h: 0x60, l: 2, b: 0, c: 0 }); } while (M[0x6002] & 1);
      r.iy = keepIY;
    }
    const c = (M[o] + e) & 255, b = (M[o + 1] + d) & 255;
    P.spawn({ a: 0x2D, b, c, h: 0x60, de: 0x61DC });
    ST(0x8454, 6);
    M[0x601B] = M[o + 0x1B];
    r.h = keepHL.h; r.l = 0x1C; r.d = 0x60; r.e = 0x1C;
    r.b = keepBC.b; r.c = keepBC.c;
    return r;
  });
  // cell_at ($8EB5): the map cell under the pixel H (across) and line L: $7000's row start
  // (L / 16) plus H / 8.
  P.def(0x8EB5, 'cell_at', r => {
    const a = ((r.h >> 3) & 0x1F) + M[0x7000 + (r.l >> 4)];
    r.h = 0x70; r.l = r.l >> 4; r.a = a & 255;
    return r;
  });
  // cell_pixels ($8EC7): the cell at $69E2 ($8ECA: A) as pixels: D across (column x 8), E down
  // (row x 16).
  P.def(0x8EC7, 'cell_pixels', r => P.cell_pixels_a({ a: M[0x69E2] }));
  P.def(0x8ECA, 'cell_pixels_a', r => {
    const col = r.a % 20, row = (r.a / 20) | 0;
    return { a: (row * 16) & 255, d: (col * 8) & 255, e: (row * 16) & 255 };
  }, false);
  // free_slot ($9F29): a free slot (status bit 0 clear) from page H on, B of them; carry when
  // none. $9F29 first works out the cell's pixels (cell_pixels) in DE.
  P.def(0x9F29, 'free_slot_at', r => { const s = P.cell_pixels({}); r.d = s.d; r.e = s.e; return P.free_slot(r); });
  P.def(0x9F2C, 'free_slot', r => {
    for (; r.b; r.b--, r.h++) if (!(M[r.h << 8 | r.l] & 1)) { r.cf = false; return r; }
    r.cf = true; return r;
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
