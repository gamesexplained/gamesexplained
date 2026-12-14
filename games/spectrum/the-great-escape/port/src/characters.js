/* port/src/characters.js */
// The characters ($C41C-$CD69): the 26 people of the camp are kept in records at $7612 (seven bytes
// each: number, room, x, y, height, route, step), and the ones near the hero are brought into the
// seven slots at $8020 (32 bytes each), where they walk on the screen. Off the screen a character
// walks his route a step at a time, one character a pass (move_one_character); in a slot he is given
// an input like the player's (character_behaviour). Guards and dogs watch for the hero and for items
// out of place (run_suspicion); a guard who catches the hero sends him to solitary.
(function (G) {
  'use strict';
  const TGE = G.TGE;
  TGE.parts.push(function (P, M) {
    const word = a => TGE.word(M, a), setWord = (a, v) => TGE.setWord(M, a, v);
    const lo = (hl, n) => (hl & 0xFF00) | ((hl + n) & 0xFF);
    // A write the game makes through a pointer that, in one rare path, points into the ROM, where
    // the write does nothing.
    const w = (a, v) => { a &= 0xFFFF; if (a >= 0x4000) M[a] = v & 0xFF; };
    // A step forwards along route byte hl, or backwards when the route is reversed (bit 7).
    const step = hl => {
      const s = (hl + 1) & 0xFFFF;
      w(s, (M[hl] & 0x80) ? M[s] - 1 : M[s] + 1);
    };

    // $C41C: characters in the hero's room who are not on screen yet are given a slot (spawn).
    // Outdoors only those whose place falls within the window's map position ($81BB), widened by 8
    // each way: the screen column and row worked out as the screen positions are.
    P.bring_in_characters = function () {
      const v = word(0x81BB);
      const e = Math.max((v & 0xFF) - 8, 0), d = Math.max((v >> 8) - 8, 0);
      for (let hl = 0x7612, b = 26; b; b--, hl = (hl + 7) & 0xFFFF) {
        if (M[hl] & 0x40) continue;
        const room = M[hl + 1];
        if (M[0x68A0] !== room) continue;
        if (room === 0) {
          let c = (0 - M[hl + 2] - M[hl + 3] - M[hl + 4]) & 0xFF;
          if (d >= c || Math.min(d + 0x20, 0xFF) < c) continue;
          c = ((0x40 + M[hl + 3] - M[hl + 2]) * 2) & 0xFF;
          if (e >= c || Math.min(e + 0x28, 0xFF) < c) continue;
        }
        P.spawn(hl);
      }
    };

    // $C47E: a slot whose character is in another room, or has walked out of the window (widened by
    // 9 each way), is given up (release_slot).
    P.drop_offscreen = function () {
      const v = word(0x81BB);
      const e = Math.max((v & 0xFF) - 9, 0), d = Math.max((v >> 8) - 9, 0);
      for (let s = 0x8020, b = 7; b; b--, s = lo(s, 0x20)) {
        if (M[s] === 0xFF) continue;
        let go = M[0x68A0] !== M[s + 0x1C];
        if (!go) {
          let c = P.div8_round(M[s + 0x1A], M[s + 0x1B]).a;
          if (d >= c || Math.min(d + 0x22, 0xFF) < c) go = true;
          else {
            c = P.div8(M[s + 0x18], M[s + 0x19]).a;
            if (e >= c || Math.min(e + 0x2A, 0xFF) < c) go = true;
          }
        }
        if (go) P.release_slot(s);
      }
    };

    // $C4E0: the character whose record is at rec given a free slot, if there is one and he would
    // not stand in anyone or anything (bump, wall_check): marked on screen, his sprite chosen by
    // kind (the commandant, a guard, a dog, a prisoner), his position, room and route copied in,
    // and his first target worked out. Indoors his arrival beeps twice.
    P.spawn = function (rec) {
      if (M[rec] & 0x40) return;
      let s = 0x8020, b = 7;
      for (; b; b--, s += 0x20) if (M[s] === 0xFF) break;
      if (!b) return;
      const iy = s;
      let de = rec + 1, hl = 0x81A4;
      const room = M[de++];
      if (room === 0) {
        for (let i = 0; i < 3; i++, de++) { const bc = P.times8(M[de]); M[hl++] = bc & 0xFF; M[hl++] = bc >> 8; }
      } else {
        for (let i = 0; i < 3; i++, de++) { M[hl++] = M[de]; M[hl++] = 0; }
      }
      let z = P.bump(iy);
      if (z) z = P.wall_check(iy);
      if (!z) return;
      M[rec] |= 0x40;
      const n = M[rec] & 0x1F;
      M[s] = n; M[s + 1] = 0;
      const t = n === 0 ? 0xCD9A : n < 0x10 ? 0xCD9E : n < 0x14 ? 0xCDA2 : 0xCDA6;
      M[s + 8] = M[t]; M[s + 9] = M[t + 1];
      M[s + 0x15] = M[t + 2]; M[s + 0x16] = M[t + 3];
      M.copyWithin(s + 0x0F, 0x81A4, 0x81AA);
      const now = M[s + 0x1C] = M[0x68A0];
      if (now) { P.beep(0x20, 0x40); P.beep(0x20, 0x30); }
      M[s + 2] = M[rec + 5]; M[s + 3] = M[rec + 6];
      let r = rec + 5;
      while (M[r] !== 0) {
        M[0xA13E] = 0;
        const tg = P.route_target(r);
        if (tg.a === 0xFF) { P.route_end(iy, s + 2); r = s + 2; continue; }
        if (tg.a === 0x80) M[iy + 1] |= 0x40;
        for (let i = 0; i < 3; i++) M[s + 4 + i] = M[(tg.hl + i) & 0xFFFF];
        break;
      }
      M[s + 7] = 0;
      P.slot_screen_pos(s);
      P.character_behaviour(iy);
    };

    // $C5D3: the slot at hl given up. The stoves and the crate (numbers 26 to 28) keep their place
    // in the room's table of things that move; a character's position, room and route go back to
    // his record, his on-screen mark cleared. A dog leaving the screen starts again on route $FF
    // (wandering), in the area of step 0 or, for dogs 18 and 19, step $18.
    P.release_slot = function (hl) {
      const a = M[hl];
      if (a === 0xFF) return;
      if (a >= 0x1A) {
        M[hl] = 0xFF; M[hl + 1] = 0xFF; M[hl + 7] = 0;
        const de = a === 0x1A ? 0x69AE : a === 0x1B ? 0x69C0 : 0x69B7;
        M.copyWithin(de, hl + 0x0F, hl + 0x15);
        return;
      }
      const rec = P.char_record(a);
      M[rec] &= ~0x40;
      M[rec + 1] = M[hl + 0x1C];
      M[hl + 7] = 0;
      if (M[hl + 0x1C] === 0) P.pos_to_small(hl + 0x0F, rec + 2);
      else for (let i = 0; i < 3; i++) M[rec + 2 + i] = M[hl + 0x0F + 2 * i];
      const n = M[hl];
      M[hl] = 0xFF; M[hl + 1] = 0xFF;
      if (n >= 0x10 && n < 0x14) { M[hl + 2] = 0xFF; M[hl + 3] = n < 0x12 ? 0x00 : 0x18; }
      M[rec + 5] = M[hl + 2]; M[rec + 6] = M[hl + 3];
    };

    // $C651: the target of the route whose number is at hl and step at hl + 1. Route $FF wanders:
    // the step's low three bits made random and the step taken as a place. Otherwise the route's
    // byte at that step (from the table of routes at $7738, read backwards for a reversed route):
    // $FF, the route's end, gives a $FF and hl back; below 40 a door, whose pair is the other way
    // round for a reversed route, gives $80 and its position (door_record + 1); 40 and up a place
    // from the table at $783A, giving 0 and its address.
    P.route_target = function (hl) {
      const place = v => (0x783A + ((v * 2) & 0xFF)) & 0xFFFF;
      const s = (hl + 1) & 0xFFFF;
      if (M[hl] === 0xFF) {
        w(s, M[s] & 0xF8);
        const v = ((P.random() & 7) + M[s]) & 0xFF;
        w(s, v);
        return { a: 0, hl: place(v) };
      }
      const c = M[s];
      const de = (P.route_ptr(M[hl]) + (c === 0xFF ? 0xFFFF : c)) & 0xFFFF;
      const v = M[de];
      if (v === 0xFF) return { a: 0xFF, hl };
      if ((v & 0x7F) < 0x28) {
        const door = (M[hl] & 0x80) ? v ^ 0x80 : v;
        return { a: 0x80, hl: (P.door_record(door) + 1) & 0xFFFF };
      }
      return { a: 0, hl: place((v - 0x28) & 0xFF) };
    };

    // $C6A0: one character off the screen walks his route a little, the next one each pass ($8217
    // counts round the 26). In a room he first notices an item that does not belong there and
    // sends it home (stray_item, item_discovered). He moves up to 2 (outdoors) or 6 (indoors) a
    // pass on x and y towards his target; at a door he comes out of its other side, in its room.
    // At his route's end the commandant (on route 36) and characters 12 and up have their event
    // (character_event); the others turn round and walk it back.
    P.move_one_character = function () {
      M[0xA13E] = 0xFF;
      let a = (M[0x8217] + 1) & 0xFF;
      if (a === 0x1A) a = 0;
      M[0x8217] = a;
      const rec = P.char_record(a);
      if (M[rec] & 0x40) return;
      if (M[rec + 1]) { const r = P.stray_item(M[rec + 1]); if (r.zf) P.item_discovered(r.c); }
      const hl = rec + 5;
      if (M[hl] === 0) return;
      const t = P.route_target(hl);
      if (t.a === 0xFF) {
        const k = M[0x8217];
        const ev = k === 0 ? (M[hl] & 0x7F) === 0x24 : k >= 0x0C;
        if (!ev) { M[hl] ^= 0x80; step(hl); return; }
        return P.character_event(hl, 0);
      }
      const speed = M[rec + 1] === 0 ? 2 : 6;
      if (t.a === 0x80) {
        let tg = t.hl;
        if (M[rec + 1] === 0) { M[0x81A4] = M[tg] >> 1; M[0x81A5] = M[tg + 1] >> 1; tg = 0x81A4; }
        let arrived = P.move_toward(rec + 2, tg, speed);
        arrived += P.move_toward(rec + 3, tg + 1, speed);
        if (arrived !== 2) return;
        let door = (t.hl - 1) & 0xFFFF;
        M[rec + 1] = (M[door] & 0xFC) >> 2;
        door = (M[door] & 3) < 2 ? door + 5 : door - 3;
        if (M[rec + 1]) for (let i = 0; i < 3; i++) M[rec + 2 + i] = M[door + i];
        else for (let i = 0; i < 3; i++) M[rec + 2 + i] = M[door + i] >> 1;
      } else {
        let arrived = P.move_toward(rec + 2, t.hl, speed);
        arrived += P.move_toward(rec + 3, (t.hl + 1) & 0xFFFF, speed);
        if (arrived !== 2) return;
      }
      if (M[hl] === 0xFF) return;
      step(hl);
    };

    // $C79A: the byte at de moved towards the byte at hl by at most c; 1 when they are already
    // equal (the game counts these in B).
    P.move_toward = function (de, hl, c) {
      const diff = (M[de] - M[hl]) & 0xFF;
      if (!diff) return 1;
      if (M[de] >= M[hl]) M[de] = (M[de] - Math.min(diff, c)) & 0xFF;
      else M[de] = (M[de] + Math.min((-diff) & 0xFF, c)) & 0xFF;
      return 0;
    };

    // $C7B9: character a's record, $7612 + 7a.
    P.char_record = function (a) { return (0x7612 + ((((a * 8) & 0xFF) - a) & 0xFF)) & 0xFFFF; };

    // $C7C6: what happens when the route at hl ends. Routes 7 to 12 put a prisoner to bed
    // (sleeps), 18 to 22 sit one at breakfast (sits); others are looked up in the table at $C7F9,
    // pairs of route and the number of a handler in the table at $C829. A route not in it is
    // cleared: the character stands still.
    const EVENTS = {
      0xC864: hl => { w(hl, 0xFF); w(hl + 1, 0x08); },
      0xC85C: hl => { w(hl, 0xFF); w(hl + 1, 0x10); },
      0xC860: hl => { w(hl, 0xFF); w(hl + 1, 0x38); },
      0xC86C: (hl, iy) => M[0xA13E] ? P.bed_route_kept(hl) : P.bed_route(hl, iy),
      0xC83F: hl => { M[0xA13A] = 0; w(hl, 0xFF); w(hl + 1, 0x08); },
      0xC877: (hl, iy) => M[0xA13E] ? P.breakfast_route_kept(hl) : P.breakfast_route(hl, iy),
      0xC845: hl => { w(hl, 0x03); w(hl + 1, 0x15); },
      0xC882: hl => { w(hl, 0x05); w(hl + 1, 0x00); },
      0xC88D: () => P.hero_sleeps(),
      0xC889: () => P.hero_sits(),
      0xC84C: hl => { w(hl, 0xA4); w(hl + 1, 0x03); M[0xA139] = 0; P.set_hero_route_always(0x25, 0x00); },
    };
    P.character_event = function (hl, iy) {
      const a = M[hl];
      if (a >= 0x07 && a < 0x0D) return P.sleeps(a, hl);
      if (a >= 0x12 && a < 0x17) return P.sits(a, hl);
      for (let i = 0; i < 24; i++) {
        if (M[0xC7F9 + 2 * i] !== a) continue;
        const h = word(0xC829 + ((M[0xC7FA + 2 * i] * 2) & 0xFF));
        if (!EVENTS[h]) throw new Error('character_event: no handler at $' + h.toString(16));
        return EVENTS[h](hl, iy);
      }
      w(hl, 0);
    };

    // $C892: once a pass, every guard and dog on screen looks about. The bell ringing for ever ($A130
    // = 0) sets every guard near the ground chasing the hero (alarm). Food the dogs found keeps them
    // a while ($C891); when that runs out it is taken away, its poison gone. A guard watches for items
    // out of place (look_around) and, while the flag is red or the player has the controls, for the
    // hero himself (notice_hero); a dog smells the food when it is near (bit 7 of its room byte).
    // Every slot is then moved on (character_behaviour), and the hero too when the game steers him.
    P.run_suspicion = function () {
      M[0xA13E] = 0;
      if (M[0xA130] === 0) P.alarm();
      if (M[0xC891]) {
        M[0xC891] = (M[0xC891] - 1) & 0xFF;
        if (!M[0xC891]) { M[0x76F9] &= ~0x20; P.item_discovered(0x07); }
      }
      for (let iy = 0x8020, b = 7; b; b--, iy += 0x20) {
        if (M[iy + 1] === 0xFF) continue;
        const a = M[iy] & 0x1F;
        if (a < 0x14) {
          P.look_around(iy);
          if (M[0xA138] || M[0xA139]) P.notice_hero(iy);
          if (a > 0x0F && (M[0x76FA] & 0x80)) M[iy + 1] = 0x03;
        }
        P.character_behaviour(iy);
      }
      if (M[0xA138]) return;
      if (!M[0xA13A] && M[0xA139]) return;
      P.character_behaviour(0x8000);
    };

    // The multipliers character_behaviour plants at $CA13 and $CA4B, which scale a target's byte to
    // the units of a position: 8 outdoors, 4 for a door's position outdoors, 1 indoors.
    P.times8 = a => (a * 8) & 0x7FF;
    P.times4 = a => (a * 4) & 0x3FF;
    const SCALE = { 0xB1C7: a => P.times8(a), 0xB295: a => P.times4(a), 0xCB75: a => a };

    // $CA11 (x, from hl at the target's x) and $CA49 (y, from hl at its y): the slot's position
    // compared with the target's. Within 2 the axis is done (bit 5 of IY+7 set after x, cleared
    // after y) and hl moves to the other axis's target byte; otherwise the input to walk that way.
    // A difference of exactly 3 above leaves the zero flag set from its comparison, so the caller
    // takes the axis as done with hl holding the difference, not an address.
    const axis = (iy, hl, add, back, more, less, bit5) => {
      const scale = SCALE[word(add === 0x0B ? 0xCA13 : 0xCA4B)];
      const bc = scale(M[hl & 0xFFFF]);
      const p = lo(hl, add), p1 = lo(p, 1);
      const v = ((M[p] | (M[p1] << 8)) - bc) & 0xFFFF;
      const done = () => {
        if (bit5) M[iy + 7] |= 0x20; else M[iy + 7] &= ~0x20;
        return { z: true, a: 0, hl: lo(p1, -back) };
      };
      if (v === 0) return done();
      if (v & 0x8000) {
        if ((v >> 8) === 0xFF && (v & 0xFF) >= 0xFE) return done();
        return { z: false, a: less, hl: v };
      }
      if (v >> 8) return { z: false, a: more, hl: v };
      if ((v & 0xFF) < 3) return done();
      return { z: (v & 0xFF) === 3, a: more, hl: v };
    };
    P.axis_x = (iy, hl) => axis(iy, hl, 0x0B, 0x0B, 0x08, 0x04, true);
    P.axis_y = (iy, hl) => axis(iy, hl, 0x0C, 0x0E, 0x05, 0x07, false);

    // $C9F5: input a given to the slot at iy, marked new (bit 7) when it changes.
    P.set_input = function (iy, a) {
      if (a === M[iy + 0x0D]) return;
      M[iy + 0x0D] = a | 0x80;
    };

    // $C918: the character in the slot at iy given an input towards his target, once his delay
    // (the low nibble of IY+7) has run out. What the target is depends on the slot's flags (IY+1):
    // 1 the hero (a guard chasing him), 2 the same while the player has the controls, otherwise
    // the guard goes back to his route; 3 the food (a dog); 4 the prisoner who took the bribe;
    // 0 the route's target at IY+4. x and y are walked one after the other (bit 5 of IY+7 says
    // which comes first), and when both are reached the character has arrived (arrived).
    P.character_behaviour = function (iy) {
      const t7 = M[iy + 7];
      if (t7 & 0x0F) { M[iy + 7] = (t7 - 1) & 0xFF; return; }
      const f = M[iy + 1];
      let route = false;
      if (f === 1 || (f === 2 && M[0xA139])) {
        M[iy + 4] = M[0x81B8]; M[iy + 5] = M[0x81B9];
      } else if (f === 2) {
        M[iy + 1] = 0;
        return P.follow_route(iy, iy + 2);
      } else if (f === 3) {
        if (!(M[0x76FA] & 0x80)) {
          M[iy + 1] = 0; M[iy + 2] = 0xFF; M[iy + 3] = 0;
          return P.follow_route(iy, iy + 1);
        }
        M[iy + 4] = M[0x76FB]; M[iy + 5] = M[0x76FC];
      } else if (f === 4) {
        const k = M[0xAF8E];
        let found = 0;
        if (k !== 0xFF) for (let s = 0x8020, b = 7; b; b--, s = lo(s, 0x20)) if (M[s] === k) { found = s; break; }
        if (!found) { M[iy + 1] = 0; return P.follow_route(iy, iy + 2); }
        if (!M[0x68A0]) P.pos_to_small(found + 0x0F, iy + 4);
        else { M[iy + 4] = M[found + 0x0F]; M[iy + 5] = M[found + 0x11]; }
      } else route = true;
      if (route && M[iy + 2] === 0) return P.set_input(iy, 0);
      const fn = M[0x68A0] ? 0xCB75 : (M[iy + 1] & 0x40) ? 0xB295 : 0xB1C7;
      setWord(0xCA13, fn); setWord(0xCA4B, fn);
      let r;
      if (!(M[iy + 7] & 0x20)) {
        r = P.axis_x(iy, iy + 4);
        if (!r.z) return P.set_input(iy, r.a);
        r = P.axis_y(iy, r.hl);
        if (r.z) return P.arrived(iy, r.hl);
        return P.set_input(iy, r.a);
      }
      r = P.axis_y(iy, iy + 5);
      if (!r.z) return P.set_input(iy, r.a);
      r = P.axis_x(iy, r.hl);
      if (!r.z) return P.set_input(iy, r.a);
      return P.arrived(iy, lo(r.hl, -1));
    };

    // $CA81: the character in the slot at iy has reached his target (hl at IY+4). A guard chasing
    // the hero (flags 1) has caught him: the hero goes to solitary, unless this is the prisoner
    // who took the bribe (take_bribe). A dog at the food (flags 3) eats: $C891 counts down from
    // $20, or $FF for poisoned food, and his route is cleared. On a route, a door is gone through
    // (its room set in the slot and the character moved to the far side, transition, with a beep)
    // and anything else is a step on to the next target (follow_route).
    P.arrived = function (iy, hl) {
      const c = M[iy + 1], f = c & 0x3F;
      if (f === 1) return M[0xAF8E] === M[iy] ? P.take_bribe(iy) : P.solitary();
      if (f === 2 || f === 4) return;
      if (f) {
        M[0xC891] = (M[0x76F9] & 0x20) ? 0xFF : 0x20;
        w(lo(hl, -2), 0);
        return P.set_input(iy, 0);
      }
      if (!(c & 0x40)) {
        hl = lo(hl, -2);
        if (M[hl] !== 0xFF) step(hl);
        return P.follow_route(iy, hl);
      }
      hl = lo(hl, -2);
      const de = (P.route_ptr(M[hl]) + M[lo(hl, 1)]) & 0xFFFF;
      let a = M[de];
      if (M[hl] & 0x80) a ^= 0x80;
      step(hl);
      let door = P.door_record(a);
      M[iy + 0x1C] = (M[door] >> 2) & 0x3F;
      door = ((M[door] & 3) < 2 ? door + 5 : door - 3) & 0xFFFF;
      if ((iy & 0xFF) === 0) { M[iy + 1] &= ~0x40; P.follow_route(iy, iy + 2); }
      P.transition(iy, door);
      P.beep(0x20, 0x30);
    };

    // $CB23: the next target of the route at hl (for the slot at iy) put at hl + 2, bit 6 of the
    // slot's flags set for a door. At the route's end, route_end.
    P.follow_route = function (iy, hl) {
      for (;;) {
        const t = P.route_target(hl);
        if (t.a !== 0xFF) {
          if (t.a === 0x80) M[iy + 1] |= 0x40;
          const de = lo(hl, 2);
          w(de, M[t.hl]); w(de + 1, M[(t.hl + 1) & 0xFFFF]);
          return;
        }
        if (!P.route_end(iy, hl, true)) return;
      }
    };

    // $CB2D: the route at hl has ended. For the hero (hl = $8002), the commandant on route 36 and
    // characters 12 and up, its event (character_event); if that gave a new route the next target
    // is found (follow_route). Others turn round and walk their route back.
    // inner: called from follow_route, which goes on itself (true: a new route to follow).
    P.route_end = function (iy, hl, inner) {
      let ev;
      if ((hl & 0xFF) === 2) ev = true;
      else {
        const a = M[iy] & 0x1F;
        ev = a === 0 ? (M[hl] & 0x7F) === 0x24 : a >= 0x0C;
      }
      if (!ev) { w(hl, M[hl] ^ 0x80); step(hl); return false; }
      P.character_event(hl, iy);
      if (M[hl] === 0) return false;
      if (inner) return true;
      P.follow_route(iy, hl);
      return false;
    };

    // $CB75: the multiplier used indoors, by 1.
    // $CB79: the address of route a's bytes, from the table at $7738 (bit 7, reversal, dropped).
    P.route_ptr = function (a) { return word((0x7738 + ((a * 2) & 0xFF)) & 0xFFFF); };

    // $CB85: a random number from 0 to 15: the next byte of a page of code, through the pointer at
    // $C41A whose low byte goes round.
    P.random = function () {
      const p = word(0xC41A), q = lo(p, 1);
      setWord(0xC41A, q);
      return M[q] & 0x0F;
    };

    // $CB98: the hero is caught and goes to solitary. The bell stops; what he holds is taken (and
    // put back where it came from, item_discovered); items lying in the three areas of the camp
    // are taken too. He is put in room 24 behind door 20, morale down 35, the people of the camp
    // and the clock reset (reset_people), the commandant set on route 36 from (116, 100), and the
    // messages YOU ARE IN SOLITARY, WAIT FOR RELEASE and ANOTHER DAY DAWNS queued. The game steers
    // him from now ($A13A) and he enters the cell.
    P.solitary = function () {
      M[0xA130] = 0xFF;
      let c = M[0x8215]; M[0x8215] = 0xFF; P.item_discovered(c);
      c = M[0x8216]; M[0x8216] = 0xFF; P.item_discovered(c);
      P.draw_hands();
      for (let hl = 0x76C9, b = 16; b; b--, hl += 7) {
        if (M[hl] & 0x3F) continue;
        const item = M[hl - 1];
        for (let area = 0; area < 3; area++) {
          if (P.in_area(area, hl + 1)) { P.item_discovered(item); break; }
        }
      }
      M[0x801C] = 0x18; M[0x68A1] = 0x14;
      P.morale_down(0x23);
      P.reset_people();
      M.copyWithin(0x7613, 0xCC31, 0xCC37);
      P.queue_message(0x0D, 0); P.queue_message(0x0E, 0); P.queue_message(0x13, 0);
      M[0xA13A] = 0xFF; M[0xA139] = 0;
      setWord(0x8015, 0xCE2E);
      M[0x800E] = 0x03; M[0x8002] = 0;
      P.transition(0x8000, 0x7AC6);
    };

    // $CC37: the guard in the slot at iy looks for the hero. In the guard's uniform the hero fools
    // all but the commandant; a guard after the bribe sees nothing. Outdoors the guard sees along
    // the way he faces, a column or row either side of him; indoors he sees the whole room. Seen
    // while the flag is red, the bell rings for ever and every guard comes (alarm); otherwise this
    // guard, if he is near the ground, comes for the hero (flags 2).
    P.notice_hero = function (iy) {
      if (M[iy] !== 0 && M[0x8015] === 0xA6) return;
      if (M[iy + 1] === 0x04) return;
      if (!M[0x68A0]) {
        const cf = P.pos_to_small(lo(iy, 0x0F), 0x81B2);
        const dir = M[iy + 0x0E], c = (dir >> 1) | (cf ? 0x80 : 0);
        const hx = M[0x81B8], hy = M[0x81B9], gx = M[0x81B2], gy = M[0x81B3];
        const near = (g, h) => { const a = (g - 1) & 0xFF; return a < h && ((a + 2) & 0xFF) >= h; };
        const ahead = (g, h) => { let carry = g < h; if (!(c & 1)) carry = !carry; return !carry; };
        if (dir & 1) { if (!near(gx, hx) || !ahead(gy, hy)) return; }
        else if (!near(gy, hy) || !ahead(gx, hx)) return;
      }
      if (M[0xA138]) { M[0xA130] = 0; P.alarm(); return; }
      if (M[iy + 0x13] >= 0x20) return;
      M[iy + 1] = 0x02;
    };

    // $CCAB: every guard on screen near the ground (height below 32) chases the hero (flags 1).
    P.alarm = function () {
      for (let s = 0x8020, b = 7; b; b--, s += 0x20) {
        if (M[s] >= 0x14) continue;
        if (M[s + 0x13] >= 0x20) continue;
        M[s + 1] = 0x01;
      }
    };

    // $CCCD: the guard at iy looks for items out of place. Indoors, any item in the room that
    // belongs elsewhere (stray_item). Outdoors, any item marked near the hero (bit 7 of its room
    // byte) but the food and item 11; after skipping one of those the search goes on a byte out of
    // step, testing bit 7 of item numbers instead. Either raises the alarm.
    P.look_around = function (iy) {
      const room = M[0x68A0];
      if (room) { if (P.stray_item(room).zf) P.alarm(); return; }
      for (let hl = 0x76C9, b = 16; b; b--, hl += 7) {
        if (!(M[hl] & 0x80)) continue;
        hl--;
        const n = M[hl] & 0x0F;
        if (n !== 0x0B && n !== 0x07) { P.alarm(); return; }
      }
    };

    // $CCFB: an item in room c that belongs in another (its home in the table at $CD6A), not the
    // parcel (item 12): { zf: true, c: its number }. When none is found the zero flag is what the
    // last item's comparison left.
    P.stray_item = function (c) {
      let zf = false;
      for (let hl = 0x76C9, b = 16; b; b--, hl += 7) {
        if ((M[hl] & 0x3F) !== c) { zf = false; continue; }
        const n = M[hl - 1] & 0x0F;
        if (M[0xCD6A + ((n * 3) & 0xFF)] === c) { zf = true; continue; }
        if (n === 0x0C) { zf = true; continue; }
        return { zf: true, c: n };
      }
      return { zf, c };
    };

    // $CD31: item c (unless $FF) found and sent back to its home in the table at $CD6A: ITEM
    // DISCOVERED, morale down 5, its record's room, x and y set from the table, height 5 indoors
    // or 0 outdoors, and its screen position worked out. The whole byte c is used for the record's
    // and the table's address, so an item number carrying its picked-up flag (bit 7) lands
    // elsewhere in memory.
    P.item_discovered = function (c) {
      if (c === 0xFF) return;
      const n = c & 0x0F;
      P.queue_message(0x10, c);
      P.morale_down(0x05);
      const t = 0xCD6A + ((n * 2 + c) & 0xFF);
      const home = M[t];
      const rec = P.item_record(c);
      M[rec] &= 0x7F;
      for (let i = 0; i < 3; i++) M[rec + 1 + i] = M[t + i];
      if (home) { M[rec + 4] = 0x05; P.item_screen_pos_in(rec + 4); }
      else { M[rec + 4] = 0x00; P.item_screen_pos_out(rec + 4); }
    };
  });
})(typeof window !== 'undefined' ? window : globalThis);
// end of port/src/characters.js
