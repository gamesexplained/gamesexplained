/* port/src/schedule.js */
// The day's timetable ($A15F-$A51B): the clock, the fifteen events it sets off, and the routines
// that give the hero, the prisoners and the guards their routes for each part of the day, put them
// to bed and sit them down to breakfast.
(function (G) {
  'use strict';
  const TGE = G.TGE;
  TGE.parts.push(function (P, M) {
    const word = a => TGE.word(M, a), setWord = (a, v) => TGE.setWord(M, a, v);
    // $A15F: the game window's attributes, 23 cells across and 16 rows down from $5847, set to a.
    P.set_window_colour = function (a) {
      let hl = 0x5847;
      for (let c = 16; c; c--) { for (let b = 0; b < 23; b++) M[hl + b] = a; hl += 32; }
    };
    // $A1A0: the clock moves on (0 to 139, then round again), and the event for the new time, if
    // there is one in the table at $A173, runs. Each event is entered with A = 40 and BC = $A130,
    // the bell, so that one instruction sets it ringing; C ($30) also goes into the queue with the
    // event's message.
    const EVENTS = { 0xA1C3: 'ev_lights_out', 0xA1D3: 'ev_new_day', 0xA1E7: 'ev_wake_up', 0xA1F0: 'ev_roll_call_walk',
      0xA1F9: 'ev_breakfast_walk', 0xA202: 'ev_breakfast_over', 0xA206: 'ev_exercise_walk', 0xA215: 'ev_exercise_over',
      0xA219: 'ev_bed_walk', 0xA228: 'ev_parcel', 0xA264: 'ev_guards_back', 0xA26A: 'ev_guards_out', 0xEF9A: 'roll_call' };
    P.timed_event = function () {
      let t = (M[0xA13D] + 1) & 0xFF;
      if (t === 0x8C) t = 0;
      M[0xA13D] = t;
      for (let i = 0, hl = 0xA173; i < 15; i++, hl += 3) {
        if (M[hl] !== t) continue;
        const h = word(hl + 1);
        P.call_at(h, EVENTS, 0x28, 0xA130);
        return;
      }
    };
    // a routine reached through a table of addresses: the port's function for it
    P.call_at = function (a, names, ...args) {
      const n = names[a];
      if (!n || !P[n]) throw new Error('no routine for $' + a.toString(16));
      return P[n](...args);
    };
    const ring = () => { M[0xA130] = 0x28; };
    // $A1C3: night: the hero, unless he is in bed already, is sent to bed (route 44, step 1); the
    // searchlights come on and the window takes the night's colours.
    P.ev_lights_out = function () {
      if (!M[0xA13F]) P.set_hero_route(0x2C, 0x01);
      P.lights(0xFF);
    };
    // $A1D3: a new day: ANOTHER DAY DAWNS, morale down 25, the searchlights off.
    P.ev_new_day = function () {
      P.queue_message(0x13, 0x30);
      P.morale_down(0x19);
      P.lights(0);
    };
    // $A1DE: the searchlights on or off ($A146), then the window's colours chosen for the time and
    // the place.
    P.lights = function (a) {
      M[0xA146] = a;
      P.set_window_colour(P.window_colour());
    };
    // $A1E7: the bell, TIME TO WAKE UP, and everyone out of bed.
    P.ev_wake_up = function () { ring(); P.queue_message(0x01, 0x30); P.wake_up(); };
    // $A1F0: the bell, ROLL CALL, and everyone off to it.
    P.ev_roll_call_walk = function () { ring(); P.queue_message(0x08, 0x30); P.roll_call_walk(); };
    // $A1F9: the bell, BREAKFAST TIME, and everyone off to the mess.
    P.ev_breakfast_walk = function () { ring(); P.queue_message(0x02, 0x30); P.breakfast_walk(); };
    // $A202: the bell, and breakfast is over.
    P.ev_breakfast_over = function () { ring(); P.end_breakfast(); };
    // $A206: the bell, EXERCISE TIME, the gates to the yard opened ($F05D), and everyone off to it.
    P.ev_exercise_walk = function () { ring(); P.queue_message(0x03, 0x30); setWord(0xF05D, 0x0100); P.yard_walk(); };
    // $A215: the bell, and everyone back from the yard.
    P.ev_exercise_over = function () { ring(); P.yard_back(); };
    // $A219: the bell, the gates shut again, TIME FOR BED, and everyone off to bed.
    P.ev_bed_walk = function () { ring(); setWord(0xF05D, 0x8180); P.queue_message(0x04, 0x30); P.bed_walk(); };
    // $A228: a Red Cross parcel, unless the last one is still somewhere ($3F in the low six bits of
    // its room means nowhere): the first of the four items at $A25F that is nowhere goes in it, the
    // parcel is put back in its place from $A259, and RED CROSS PARCEL is queued.
    P.ev_parcel = function () {
      if ((M[0x771D] & 0x3F) !== 0x3F) return;
      for (let i = 0; i < 4; i++) {
        const it = M[0xA25F + i];
        const hl = P.item_record(it);
        if ((M[hl + 1] & 0x3F) !== 0x3F) continue;
        M[0xA263] = it;
        M.copyWithin(0x771D, 0xA259, 0xA25F);
        P.queue_message(0x09, 0x00);
        return;
      }
    };
    // $A264 and $A26A: the four guards 12 to 15 given routes 38 to 41 at night, reversed from step 3
    // ($A264) or forwards from step 0 ($A26A).
    P.ev_guards_back = function () { P.guards_routes(0xA6, 0x03); };
    P.ev_guards_out = function () { P.guards_routes(0x26, 0x00); };
    // $A26E: guards 12 to 15 given routes a, a + 1, a + 2 and a + 3, all at step c.
    P.guards_routes = function (a, c) {
      for (let i = 0; i < 4; i++) P.set_char_route(0x0C + i, (a + i) & 0xFF, c);
    };
    // $A289: everyone out of bed: the hero (moved to the foot of his bed if he was in it) on route
    // 42, the prisoners 20-22 placed in room 3 and 23-25 in room 5, the ten in the list at $A27F
    // sent on routes 5 (the first five) and 6 (the rest), and every bed made empty again.
    P.wake_up = function () {
      if (M[0xA13F]) { M[0x800F] = 0x2E; M[0x8011] = 0x2E; }
      M[0xA13F] = 0;
      P.set_hero_route(0x2A, 0x00);
      let hl = 0x769F;
      for (let b = 0; b < 3; b++, hl += 7) M[hl] = 3;
      for (let b = 0; b < 3; b++, hl += 7) M[hl] = 5;
      P.routes_halves(0x05, 0x00);
      // seven times through a list of six beds: the seventh address is the first two bytes of the
      // room shapes after it, $1A42, in the ROM, where the write does nothing
      for (let i = 0; i < 7; i++) { const bed = word(0x6B79 + 2 * i); if (bed >= 0x4000) M[bed] = 0x09; }
      M[0x6C61] = 0x09;
      const r = M[0x68A0];
      if (r === 0 || r >= 6) return;
      P.setup_room(); P.draw_room_tiles();
    };
    // $A2E2: breakfast over: the hero (moved off the bench if he sat on it) on route 16 reversed
    // from step 3, prisoners 20-22 placed in room 25 and 23-25 in room 23, the ten sent the same
    // way (16 and 17), every bench made empty, and the room drawn again if the hero is in one.
    P.end_breakfast = function () {
      if (M[0xA137]) { M[0x800F] = 0x34; M[0x8011] = 0x3E; }
      M[0xA137] = 0;
      P.set_hero_route(0x90, 0x03);
      let hl = 0x769F;
      for (let b = 0; b < 3; b++, hl += 7) M[hl] = 0x19;
      for (let b = 0; b < 3; b++, hl += 7) M[hl] = 0x17;
      P.routes_halves(0x90, 0x03);
      for (const a of [0x6F17, 0x6F1A, 0x6F1D, 0x6F4F, 0x6F52, 0x6F55, 0x6F58]) M[a] = 0x0D;
      const r = M[0x68A0];
      if (r === 0 || r >= 0x1D) return;
      P.setup_room(); P.draw_room_tiles();
    };
    // $A33F: the hero's route set to b, step c, unless he is in solitary.
    P.set_hero_route = function (b, c) {
      if (M[0xA13A]) return;
      P.set_hero_route_always(b, c);
    };
    // $A344: the hero's route set even in solitary: bit 6 of his flags cleared, the route stored
    // in his slot at $8002 and his target worked out from it.
    P.set_hero_route_always = function (b, c) {
      M[0x8001] &= ~0x40;
      M[0x8002] = b; M[0x8003] = c;
      P.set_route(0x8003);
    };
    // $A351: bedtime: the hero on route 5 reversed from step 2, and the ten in the list the same.
    P.bed_walk = function () { P.set_hero_route(0x85, 0x02); P.routes_halves(0x85, 0x02); };
    // $A35F: the ten characters in the list at $A27F given routes a, a + 1 and so on, all at step c.
    P.routes_each = function (a, c) {
      for (let i = 0; i < 10; i++) P.set_char_route(M[0xA27F + i], (a + i) & 0xFF, c);
    };
    // $A373: the ten characters at $A27F given route a, the first five, and a + 1, the rest.
    P.routes_halves = function (a, c) {
      for (let i = 0; i < 10; i++) {
        P.set_char_route(M[0xA27F + i], a, c);
        if (i === 4) a = (a + 1) & 0xFF;
      }
    };
    // $A38C: character a's route set to a_, step c: in his slot if he is on screen (bit 6 of his
    // record), with his target worked out at once; otherwise in his record.
    P.set_char_route = function (a, a_, c) {
      let hl = P.char_record(a);
      if (!(M[hl] & 0x40)) { P.store_route(hl + 5, a_, c); return; }
      const ch = M[hl] & 0x1F;
      for (let s = 0x8020, b = 7; b; b--, s += 0x20) {
        if (M[s] !== ch) continue;
        M[s + 1] &= ~0x40;
        P.store_route(s + 2, a_, c);
        P.set_route(s + 3);
        return;
      }
    };
    // $A3BB: the target of the slot whose route ends at hl - 1 worked out (route_target) and put at
    // slot + 4: a place, a door (bit 6 of the slot's flags set) or the route's end (follow_route).
    P.set_route = function (hl) {
      M[0xA13E] = 0;
      const t = P.route_target(hl - 1);
      const de = hl + 1;
      M[de] = M[t.hl]; M[de + 1] = M[t.hl + 1];
      if (t.a === 0xFF) {
        const slot = (de & 0xFF00) | ((de + 2 - 6) & 0xFF);
        P.follow_route(slot, slot + 2);
      } else if (t.a === 0x80) {
        const f = (de & 0xFF00) | ((de + 2 - 5) & 0xFF);
        M[f] |= 0x40;
      }
    };
    // $A3ED: the route a_, step c, stored at hl.
    P.store_route = function (hl, a_, c) { M[hl] = a_; M[(hl + 1) & 0xFFFF] = c; };
    // $A3F3 and $A3F8: a character whose route has ended at bedtime is sent to bed: the character
    // kept at $8217 when it is off screen, the one in the slot at IY when it is on; the hero gets
    // route 44.
    P.bed_route_kept = function (hl) { P.bed_route_for(M[0x8217], hl); };
    P.bed_route = function (hl, iy) {
      const a = M[iy];
      if (a) return P.bed_route_for(a, hl);
      P.set_hero_route(0x2C, 0x00);
    };
    // $A404: the route to bed for character a stored at hl: guards (19 and below) route 13 forwards
    // or, for an odd number, reversed from step 1; the prisoners from 20 their own, number - 13.
    P.bed_route_for = function (a, hl) {
      M[hl + 1] = 0;
      if (a <= 0x13) {
        if (a & 1) { M[hl + 1] = 1; a = 0x8D; } else a = 0x0D;
      } else a = (a - 0x0D) & 0xFF;
      M[hl] = a;
    };
    // $A420: prisoner a (18 to 23) sits down at breakfast: his bench in room 25 (18-20) or room 23
    // (21-23) shows him sitting, and he leaves the screen (sit_or_sleep).
    P.sits = function (a, hl) {
      let n = (a - 0x12) & 0xFF, base = 0x6F4F;
      if (n >= 3) { base = 0x6F17; n = (n - 3) & 0xFF; }
      M[(base + n * 3) & 0xFFFF] = 0x05;
      P.sit_or_sleep(a, a < 0x15 ? 0x19 : 0x17, hl);
    };
    // $A444: prisoner a (7 to 12) goes to bed: his bed, through the table at $6B79, shows him
    // asleep, in room 3 (7-9) or room 5 (10-12), and he leaves the screen.
    P.sleeps = function (a, hl) {
      const bed = word(0x6B79 + (((a - 7) * 2) & 0xFF));
      M[bed] = 0x17;
      P.sit_or_sleep(a, a < 0x0A ? 0x03 : 0x05, hl);
    };
    // $A462: the character whose route is at hl leaves the screen: the route's first byte is
    // cleared, and he is marked gone, in his slot at hl + $1A when the hero is in room c, where the
    // room is built and drawn again with him on the bench or in the bed, or at hl - 4 otherwise.
    P.sit_or_sleep = function (a, c, hl) {
      M[hl] = 0;
      if (M[0x68A0] !== c) { M[hl - 4] = 0xFF; return; }
      M[(hl & 0xFF00) | ((hl + 0x1A) & 0xFF)] = 0xFF;
      P.rebuild_room();
    };
    // $A479: the room set up from its definition and drawn.
    P.rebuild_room = function () { P.setup_room(); P.draw_room_tiles(); };
    // $A47F: the hero sits at breakfast: room 25's bench shows him, the flag at $A137 set.
    P.hero_sits = function () { M[0x6F58] = 0x13; P.hero_rests(0xA137); };
    // $A489: the hero goes to bed: his bed in room 2 shows him, the flag at $A13F set.
    P.hero_sleeps = function () { M[0x6C61] = 0x17; P.hero_rests(0xA13F); };
    // $A491: the flag at hl set, the hero's route cleared and his position zeroed, his place on the
    // screen worked out again, and the room drawn with him in the furniture.
    P.hero_rests = function (hl) {
      M[hl] = 0xFF;
      M[0x8002] = 0;
      for (let i = 0; i < 4; i++) M[0x800F + i] = 0;
      P.slot_screen_pos(0x8000);
      P.rebuild_room();
    };
    // $A4A9, $A4B7, $A4C5: the hero and the ten off to the yard (route 14), back from it (route 14
    // reversed from step 4) and to breakfast (route 16).
    P.yard_walk = function () { P.set_hero_route(0x0E, 0x00); P.routes_halves(0x0E, 0x00); };
    P.yard_back = function () { P.set_hero_route(0x8E, 0x04); P.routes_halves(0x8E, 0x04); };
    P.breakfast_walk = function () { P.set_hero_route(0x10, 0x00); P.routes_halves(0x10, 0x00); };
    // $A4D3 and $A4D8: a character whose route has ended at breakfast is sent to sit: as at bedtime,
    // the one kept at $8217 or the one at IY; the hero gets route 43.
    P.breakfast_route_kept = function (hl) { P.breakfast_route_for(M[0x8217], hl); };
    P.breakfast_route = function (hl, iy) {
      const a = M[iy];
      if (a) return P.breakfast_route_for(a, hl);
      P.set_hero_route(0x2B, 0x00);
    };
    // $A4E4: the route to a bench for character a stored at hl: guards route 24, or 25 for an odd
    // number; the prisoners number - 2.
    P.breakfast_route_for = function (a, hl) {
      M[hl + 1] = 0;
      if (a <= 0x13) a = (a & 1) ? 0x19 : 0x18;
      else a = (a - 2) & 0xFF;
      M[hl] = a;
    };
    // $A4FD: roll call: the ten at $A27F each on a route of their own from 26, the hero on 45.
    P.roll_call_walk = function () { P.routes_each(0x1A, 0x00); P.set_hero_route(0x2D, 0x00); };
    // $A50B: the screen put back after a message across it: the room or the map built and drawn,
    // the window copied to the screen and coloured white.
    P.clear_screen = function () {
      P.wipe_tiles(); P.draw_room_tiles(); P.zoombox(); P.blit_window(0xFFF9); P.set_window_colour(0x07);
    };
  });
})(typeof window !== 'undefined' ? window : globalThis);
