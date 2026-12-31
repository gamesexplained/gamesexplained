/* port/src/doors.js */
// Moving into a new position ($AF8F-$B2FB), the doors, and the items' uses ($B2FC-$B53D). A
// character's next position is tried at $81A4 (x, y and height words) before it is taken: the
// hero may walk through a door, anyone may be stopped by a wall, a fence or the room's edge, and
// two characters who meet step round each other, a guard who reaches the hero catching him.
(function (G) {
  'use strict';
  const TGE = G.TGE;
  TGE.parts.push(function (P, M) {
    const word = a => TGE.word(M, a), setWord = (a, v) => TGE.setWord(M, a, v);
    const lo = (hl, n) => (hl & 0xFF00) | ((hl + n) & 0xFF);

    // $AF8F: the slot at iy tries the position at $81A4, a_ its next animation frame. The hero,
    // while the player has the controls, may go through a door (door_handling); then walls and
    // fences (wall_check, not while he cuts the wire) and, for a character, other characters
    // (bump) can stop him. Bits 6 and 7 of IY+7 mark the try; when nothing stops it the position
    // and frame (IY+$17) are taken and bit 6 cleared. True (zero flag) when the move was made.
    P.touch = function (iy, a_) {
      M[0x81AA] = a_;
      M[iy + 7] |= 0xC0;
      const hero = (iy & 0xFF) === 0;
      if (hero && M[0xA139]) P.door_handling(iy);
      if (!hero || (M[0x8001] & 3) !== 2) { if (!P.wall_check(iy)) return false; }
      if (M[iy] < 0x1A) { if (!P.bump(iy)) return false; }
      M[iy + 7] &= ~0x40;
      M.copyWithin(lo(iy, 0x0F), 0x81A4, 0x81AA);
      M[iy + 0x17] = M[0x81AA];
      return true;
    };

    // $AFDF: the position at $81A4 for the slot at iy against everyone on screen (the eight slots
    // from the hero's): within 4 on x and y and 24 in height is a meeting. A guard chasing the
    // hero who meets him catches him (solitary), unless he is the prisoner with the bribe
    // (take_bribe). A stove or the crate is pushed along, towards a line it slides on. Then if
    // the other is standing, or walking straight at this one, this one steps aside (an input
    // from $B0F8 by its direction, and the order of its axes swapped); otherwise it stops. Its
    // delay is set to 5. True (zero flag) when no one is met.
    P.bump = function (iy) {
      const near = (mine, other) => {
        const hi = (other + 4) & 0xFFFF;
        if (mine === hi) return true;
        if (mine > hi) return false;
        return mine >= ((hi - 8) & 0xFFFF);
      };
      for (let hl = 0x8001, b = 8; b; b--, hl = lo(hl, 0x20)) {
        if (M[hl] & 0x80) continue;
        const s = lo(hl, -1);
        if (!near(word(0x81A4), word(lo(s, 0x0F)))) continue;
        if (!near(word(0x81A6), word(lo(s, 0x11)))) continue;
        let dh = (M[0x81A8] - M[lo(s, 0x13)]) & 0xFF;
        if (M[0x81A8] < M[lo(s, 0x13)]) dh = (-dh) & 0xFF;
        if (dh >= 0x18) continue;
        if ((M[iy + 1] & 0x0F) === 1 && s === 0x8000) {
          if (M[0xAF8E] === M[iy]) P.take_bribe(iy);
          else { P.solitary(); return false; }
        }
        if (M[s] >= 0x1A) {
          let p = lo(s, 0x11), c = 0x23, a = M[iy + 0x0E];
          if (M[s] === 0x1C) { p = lo(p, -2); c = 0x36; a ^= 1; }
          if (a === 0) { if (M[p] !== c) M[p] = M[p] > c ? M[p] - 1 : M[p] + 1; }
          else if (a === 1) { if (M[p] !== ((c + 7) & 0xFF)) M[p] = (M[p] + 1) & 0xFF; }
          else if (a === 2) M[p] = (c - 7) & 0xFF;
          else if (M[p] !== ((c - 7) & 0xFF)) M[p] = (M[p] - 1) & 0xFF;
        }
        if ((M[lo(s, 0x0D)] & 0x7F) && ((M[lo(s, 0x0E)] ^ 2) !== M[iy + 0x0E])) M[iy + 0x0D] = 0x80;
        else {
          const c = M[iy + 0x0E];
          M[iy + 0x0D] = M[(0xB0F8 + c) & 0xFFFF];
          if (c & 1) M[iy + 7] |= 0x20; else M[iy + 7] &= ~0x20;
        }
        M[iy + 7] = (M[iy + 7] & 0xF0) | 0x05;
        return false;
      }
      return true;
    };

    // $B107: the prisoner in the slot at iy reaches the hero, who is holding the bribe: points
    // and morale (reward_big), the prisoner goes back to his route, and, if the hero still holds
    // the bribe, it is gone (its room $3F) and every guard and dog on screen follows the prisoner
    // (flags 4): HE TAKES THE BRIBE, AND ACTS AS DECOY.
    P.take_bribe = function (iy) {
      P.reward_big();
      M[iy + 1] = 0;
      P.follow_route(iy, iy + 2);
      let de = 0x8215;
      if (M[de] !== 5) { de = 0x8216; if (M[de] !== 5) return; }
      M[de] = 0xFF;
      M[0x76EC] = 0x3F;
      P.draw_hands();
      for (let s = 0x8020, b = 7; b; b--, s = lo(s, 0x20)) if (M[s] < 0x14) M[s + 1] = 0x04;
      P.queue_message(0x11, 0x00);
      P.queue_message(0x12, 0x00);
    };

    // $B14C: the position at $81A4 against the camp's walls and fences outdoors: 24 boxes at
    // $B53E, six bytes each (x, x, y, y, height, height, in units of 8), widened a little. Inside
    // one, bit 5 of IY+7 (the order the axes are walked) is flipped and the result is false
    // (not zero). Indoors the room's own edges and furniture (indoor_bounds).
    P.wall_check = function (iy) {
      if (M[0x68A0]) return P.indoor_bounds(iy);
      const N = P.N;
      for (let de = 0xB53E, b = 0x18; b; b--, de += 6) {
        N.wcmp++; if (word(0x81A4) < ((P.times8(M[de]) + 2) & 0xFFFF)) continue;
        N.wcmp++; if (word(0x81A4) >= ((P.times8(M[de + 1]) + 4) & 0xFFFF)) continue;
        N.wcmp++; if (word(0x81A6) < P.times8(M[de + 2])) continue;
        N.wcmp++; if (word(0x81A6) >= ((P.times8(M[de + 3]) + 4) & 0xFFFF)) continue;
        N.wcmp++; if (word(0x81A8) < P.times8(M[de + 4])) continue;
        N.wcmp++; if (word(0x81A8) >= ((P.times8(M[de + 5]) + 2) & 0xFFFF)) continue;
        M[iy + 7] ^= 0x20;
        return false;
      }
      return true;
    };

    // $B1D4: the door in $68A1 checked against the nine lockable doors at $F05D (bit 7 set while
    // locked). True (zero flag) if it is open or not one of them; locked, THE DOOR IS LOCKED is
    // queued, with the door's number.
    P.door_locked = function () {
      const c = M[0x68A1] & 0x7F;
      for (let hl = 0xF05D, b = 9; b; b--, hl++) {
        if ((M[hl] & 0x7F) !== c) continue;
        if (!(M[hl] & 0x80)) return true;
        P.queue_message(0x05, c);
        return false;
      }
      return true;
    };

    // $B1F5: the hero tries the doors. Outdoors the first 16 pairs of door records at $78D6, the
    // one he faces from (its low two bits are the direction he must face: the first of each pair
    // for directions 0 and 1, the second for 2 and 3), within reach (door_in_range). Unless it is
    // locked, he goes through to its room, at the other record's position (transition).
    P.door_handling = function (iy) {
      if (M[0x68A0]) return P.door_handling_interior(iy);
      const e = M[iy + 0x0E];
      let hl = e < 2 ? 0x78D6 : 0x78DA;
      for (let b = 0x10; b; b--, hl = (hl + 8) & 0xFFFF) {
        if ((M[hl] & 3) !== e) continue;
        if (P.door_in_range(hl).cf) continue;
        M[0x68A1] = (0x10 - b) & 0xFF;
        if (!P.door_locked()) return;
        M[iy + 0x1C] = (M[hl] >> 2) & 0x3F;
        return P.transition(iy, (M[hl] & 3) < 2 ? hl + 5 : hl - 3);
      }
    };

    // $B252: is the position at $81A4 within reach of the door whose record is at hl? Its x and y
    // (scaled by 4) less 3 to plus 3. In reach when the carry is clear; the zero flag is what
    // the last subtraction left.
    P.door_in_range = function (hl) {
      const test = (pos, v) => {
        let bc = P.times4(v);
        let cy = (bc & 0xFF) < 3 ? 1 : 0;
        bc = (bc - 3) & 0xFFFF;
        let r = pos - bc - cy;
        if (r < 0) return { cf: true, zf: false };
        cy = ((bc & 0xFF) + 6) > 0xFF ? 1 : 0;
        bc = (bc + 6) & 0xFFFF;
        r = pos - bc - cy;
        return { cf: r >= 0, zf: (r & 0xFFFF) === 0 };
      };
      const x = test(word(0x81A4), M[(hl + 1) & 0xFFFF]);
      if (x.cf) return x;
      return test(word(0x81A6), M[(hl + 2) & 0xFFFF]);
    };

    // $B29F: indoors, the position at $81A4 must be inside the room's bounds (four bytes at $6B85
    // for the room's shape, $81BE) and outside each of its furniture's boxes, listed after the
    // count at $81BF. When it is not, bit 5 of IY+7 is flipped and the result is false.
    P.indoor_bounds = function (iy) {
      const bc = (0x6B85 + ((M[0x81BE] * 4) & 0xFF)) & 0xFFFF;
      const x = M[0x81A4], y = M[0x81A6];
      const blocked = () => { M[iy + 7] ^= 0x20; return false; };
      if (M[bc] < x) return blocked();
      if (((M[bc + 1] + 4) & 0xFF) >= x) return blocked();
      if (((M[bc + 2] - 4) & 0xFF) < y) return blocked();
      if (M[bc + 3] >= y) return blocked();
      for (let hl = 0x81C0, b = M[0x81BF]; b; b--, hl += 4) {
        if (x < M[hl] || x >= M[hl + 1]) continue;
        if (y < M[hl + 2] || y >= M[hl + 3]) continue;
        return blocked();
      }
      return true;
    };

    // $B2FC: the hero back outdoors: the window's map position from his place on the screen
    // (x / 8 - 11, y / 8 - 6), room 0, the map drawn, the characters and things set up again and
    // the zoom box opened.
    P.redraw_outdoors = function () {
      P.slot_screen_pos(0x8000);
      M[0x81BB] = (P.div8(M[0x8018], M[0x8019]).a - 0x0B) & 0xFF;
      M[0x81BC] = (P.div8(M[0x801A], M[0x801B]).a - 0x06) & 0xFF;
      M[0x68A0] = 0;
      P.copy_map_view();
      P.redraw_map();
      P.setup_movables();
      P.zoombox();
    };

    // $B32D: indoors the hero tries the doors of the room, listed at $81D6 (ended by $FF): one
    // he faces from (its low two bits), within 3 of its x and y, not locked. He goes to its
    // room at the far side's position: the next record, or the one before for a door whose
    // number has bit 7 set.
    P.door_handling_interior = function (iy) {
      for (let p = 0x81D6; ; p++) {
        const a = M[p];
        if (a === 0xFF) return;
        M[0x68A1] = a;
        const rec = P.door_record(a);
        const c = M[rec];
        if ((M[iy + 0x0E] & 3) !== (c & 3)) continue;
        let ok = true;
        for (let i = 0; i < 2; i++) {
          const v = M[rec + 1 + i], pos = M[0x81A4 + 2 * i];
          if (((v - 3) & 0xFF) >= pos || ((v + 3) & 0xFF) < pos) { ok = false; break; }
        }
        if (!ok) continue;
        if (!P.door_locked()) return;
        M[iy + 0x1C] = (c >> 2) & 0x3F;
        let hl = (rec + 5) & 0xFFFF;
        if (M[0x68A1] & 0x80) hl = (hl - 8) & 0xFFFF;
        return P.transition(iy, hl);
      }
    };

    // $B387: the parcel opened: it is gone (its room $3F) from the hand that held it, and what it
    // holds (the item at $A263) is put down at the hero's feet: YOU OPEN THE BOX, and points.
    P.use_parcel = function () {
      M[0x771D] = 0x3F;
      M[M[0x8215] === 0x0C ? 0x8215 : 0x8216] = 0xFF;
      P.draw_hands();
      P.drop_at_hero(M[0xA263]);
      P.queue_message(0x0C, P.leak.c);
      P.reward_big();
    };

    // $B3A8: the bribe offered: the first prisoner on screen (number 20 and up) is kept at $AF8E
    // and comes for the hero (flags 1).
    P.use_bribe = function () {
      for (let hl = 0x8020, b = 7; b; b--, hl = lo(hl, 0x20)) {
        const a = M[hl];
        if (a === 0xFF || a < 0x14) continue;
        M[0xAF8E] = a;
        M[hl + 1] = 0x01;
        return;
      }
    };

    // $B3C4: the poison put in the food, if the hero holds both and it is not poisoned already:
    // bit 5 of the food's record, the food drawn in bright magenta ($DD70), and points.
    P.use_poison = function () {
      if (M[0x8215] !== 7 && M[0x8216] !== 7) return;
      if (M[0x76F9] & 0x20) return;
      M[0x76F9] |= 0x20;
      M[0xDD70] = 0x43;
      P.draw_hands();
      P.reward_big();
    };

    // $B3E1: the uniform put on (the hero's sprite set $CEA6), unless he wears it already or is
    // in the tunnels.
    P.use_uniform = function () {
      if (M[0x8015] === 0xA6) return;
      if (M[0x68A0] >= 0x1D) return;
      setWord(0x8015, 0xCEA6);
      P.reward_big();
    };

    // $B3F6: the shovel clears the fallen earth in room 50 (the object at $7077), once: the room
    // built and drawn again, and points.
    P.use_shovel = function () {
      if (M[0x68A0] !== 0x32) return;
      if (M[0x7077] === 0xFF) return;
      M[0x7077] = 0xFF;
      M[0x708C] = 0;
      P.setup_room();
      P.window_colour();
      P.draw_room_tiles();
      P.reward_big();
    };

    // $B417: the wire cutters at a fence: the four upright fences (walls 12 to 15) when the hero is
    // within one along them and right at their line (from one side or the other), then the three
    // across (16 to 18). He starts to cut (flags 2) facing it, crawling (directions 4 to 7), at
    // height 12, without the uniform, for 96 passes (to $A145): CUTTING THE WIRE.
    P.use_snips = function () {
      let hl = 0xB589, de = 0x81B9;
      for (let b = 4; b; b--, hl = (hl + 6) & 0xFFFF) {
        const y = M[de];
        if (y >= M[hl] || y < M[hl - 1]) continue;
        const x = M[0x81B8];
        if (x === M[hl - 2]) return P.cut_wire(4);
        if (((x - 1) & 0xFF) === M[hl - 2]) return P.cut_wire(6);
      }
      hl = (hl - 3) & 0xFFFF;
      for (let b = 3; b; b--, hl = (hl + 6) & 0xFFFF) {
        const x = M[0x81B8];
        if (x < M[hl] || x >= M[hl + 1]) continue;
        const y = M[0x81B9];
        if (y === M[hl + 2]) return P.cut_wire(5);
        if (((y - 1) & 0xFF) === M[hl + 2]) return P.cut_wire(7);
      }
    };
    // $B470: the cut begins, the hero facing a.
    P.cut_wire = function (a) {
      M[0x800E] = a; M[0x800D] = 0x80;
      M[0x8001] = 0x02;
      M[0x8013] = 0x0C;
      setWord(0x8015, 0xCE2E);
      M[0xA145] = (M[0xA12F] + 0x60) & 0xFF;
      P.queue_message(0x0B, 0x00);
    };

    // $B495: the lockpick at a locked door near the hero (nearest_door): its entry in the list of
    // locks kept at $A143, the time it opens at $A145 (255 passes on), and the hero picks (flags
    // 1): PICKING THE LOCK.
    P.use_lockpick = function () {
      const r = P.nearest_door();
      if (!r.zf) return;
      setWord(0xA143, r.hl);
      M[0xA145] = (M[0xA12F] + 0xFF) & 0xFF;
      M[0x8001] = 0x01;
      P.queue_message(0x0A, r.c);
    };

    // $B4AE, $B4B2, $B4B6: the red, yellow and green keys open doors 22, 13 and 14.
    P.use_red_key = function () { P.use_key(0x16); };
    P.use_yellow_key = function () { P.use_key(0x0D); };
    P.use_green_key = function () { P.use_key(0x0E); };
    // $B4B8: a key used at a locked door near the hero: the right door is unlocked (IT IS OPEN,
    // and points), any other gives INCORRECT KEY. The message is queued with the flags the item's
    // dispatch left (use_item), pushed and popped into C beside the key's door.
    P.use_key = function (b) {
      const c = P.leak.f;
      const r = P.nearest_door();
      if (!r.zf) return;
      if ((M[r.hl] & 0x7F) !== b) { P.queue_message(0x07, c); return; }
      M[r.hl] &= 0x7F;
      P.reward_big();
      P.queue_message(0x06, c);
    };

    // $B4D0: a locked door within reach of the hero. Outdoors the first five locks at $F05D, both
    // sides of each door (door_in_range); indoors the eight from $F05F (the last seven and the zero after them, door 0, which no room lists), any of this room's doors
    // ($81D6) within 3 of the hero. Gives { zf: true, hl: the lock's entry, c } when found; c is
    // the door's number indoors and 0 outdoors. Outdoors, when none is found, the zero flag is
    // what the last door_in_range left.
    P.nearest_door = function () {
      if (!M[0x68A0]) {
        let zf = false, hl = 0xF05D;
        for (let b = 5; b; b--, hl++) {
          let d = P.door_record(M[hl] & 0x7F);
          let r = P.door_in_range(d);
          if (!r.cf) return { zf: true, hl, c: 0 };
          r = P.door_in_range((d + 4) & 0xFFFF);
          if (!r.cf) return { zf: true, hl, c: 0 };
          zf = r.zf;
        }
        return { zf, hl, c: 0 };
      }
      for (let hl = 0xF05F, b = 8; b; b--, hl++) {
        const c = M[hl] & 0x7F;
        let de = 0x81D6;
        while (M[de] !== 0xFF && (M[de] & 0x7F) !== c) de++;
        if (M[de] === 0xFF) continue;
        const rec = (P.door_record(M[de]) + 1) & 0xFFFF;
        let ok = true;
        for (let i = 0; i < 2; i++) {
          const v = M[rec + i], pos = M[0x81A4 + 2 * i];
          if (((v - 3) & 0xFF) >= pos || ((v + 3) & 0xFF) < pos) { ok = false; break; }
        }
        if (ok) return { zf: true, hl, c };
      }
      return { zf: false, hl: 0xF067, c: 0 };
    };
  });
})(typeof window !== 'undefined' ? window : globalThis);
// end of port/src/doors.js
