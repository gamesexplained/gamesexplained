// The city's people ($A017-$A991): each character walks a route of waypoints through the streets
// and into rooms, finding its way along the street segments a step at a time; the ones near the
// player are drawn, greet him, pick his pocket, or come after him; and the names of the two
// nearest are shown in the panel.
//
// A character's record (its address in $A195 while it is moved): +0 the next record, +2 its
// heading, +3 and +4 its first and last walking frames, +5 and +7 its place, +9 its line on the
// screen, +$0A the ticks left of its current walk, +$0B its frame's sprite, +$0C that frame's mask, +$0D a
// pause, +$0E who it is, +$0F the map it is on, +$10 its waypoint, +$11 the segment it is on,
// +$13 its habits, +$14 the steps left, +$16 what it is doing (the handlers at $A202), +$17 a
// count for greeting and pickpocketing, +$18 the room it is in, +$19 its waypoints, +$25 its name.
// The waypoint being worked on is copied to $5BF6 (place, heading, room).
(function (root) {
'use strict';
const G = root.DDGroups = root.DDGroups || {};
G.ai = function (P) {
  const M = P.M, w = P.w, setw = P.setw;
  const copy = (s, d, n) => { for (let k = 0; k < n; k++) M[(d + k) & 0xFFFF] = M[(s + k) & 0xFFFF]; };
  const among = (a, at, n) => { for (let k = 0; k < n; k++) if (M[at + k] === a) return true; return false; };
  const rec = () => w(0xA195);

  // find_route_segment ($A017): the segment of the list at ix that holds the point (bc across the
  // street, de along it, give or take 4): { c, ix }, c set when there is none, or (in the city,
  // $A19E nought) when two characters are on it already
  P.def(0xA017, 'find_route_segment', (bc, de, ix) => {
    setw(0xBB88, bc);
    de = (de - 4) & 0xFFFF;
    for (;; ix = (ix + 12) & 0xFFFF) {
      const d = w(ix) - de;
      if (d < 0) continue;
      if (d - 9 >= 0) return { c: true, ix };
      const b = w(0xBB88);
      if (w(ix + 2) - b - 1 >= 0) continue;
      if (w(ix + 4) < b) continue;
      if (M[0xA19E]) return { c: false, ix };
      let n = 0;
      for (let k = 0; k < 12; k++) if (w(0xB137 + 2 * k) === ix) n++;
      return { c: n >= 2, ix };
    }
  });
  // measure_segment_ends ($A07A): for the segment at ix (its six bytes copied to $BB8A), how far
  // the character is from the ends of the cross street it meets: $A076 the steps back to one
  // behind, $A078 on to one ahead (nought for none)
  P.def(0xA07A, 'measure_segment_ends', (a, ix) => {
    copy(ix, 0xBB8A, 6);
    const cx = rec();
    let hl;
    if (!(a & 1)) { hl = w(cx + 7); ix = w(0x5BE8); } else { hl = w(cx + 5); ix = w(0x5BE6); }
    setw(0xBB88, hl - 4);
    setw(0xA076, 0); setw(0xA078, 0);
    const hi = w(0xBB8E);
    for (;; ix = (ix + 12) & 0xFFFF) {
      const v = w(ix);
      if (v < w(0xBB8C)) continue;
      if (v - hi - 1 >= 0) return;
      const pos = w(0xBB8A);
      if (w(ix + 2) - pos - 1 >= 0) continue;
      if (w(ix + 4) < pos) continue;
      const d = v - w(0xBB88);
      if (d < 0) { setw(0xA076, 4 - (d & 0xFFFF)); continue; }
      if (d - 9 < 0) continue;
      setw(0xA078, d - 4);
      return;
    }
  });
  // pick_axis ($A11A): for heading a, the character's place along the street (de) and across it
  // (bc), and the map's list of segments that run that way (ix)
  P.def(0xA11A, 'pick_axis', (a, ix) => (a & 1
    ? { de: w(ix + 7), bc: w(ix + 5), ix: w(0x5BE8) }
    : { de: w(ix + 5), bc: w(ix + 7), ix: w(0x5BE6) }));
  // load_waypoint ($A140): the character's waypoint (+$10) copied to $5BF6
  P.def(0xA140, 'load_waypoint', ix => { copy((M[ix + 0x10] * 6 + 0x13 + rec()) & 0xFFFF, 0x5BF6, 6); });
  // spawn_door_for_character ($A15C): a door actor opening the waypoint's door: the record, or
  // nought when none is free
  P.def(0xA15C, 'spawn_door_for_character', () => {
    const ix = P.alloc_actor();
    if (!ix) return 0;
    M[0xB0EA] = (M[0xB0EA] + 1) & 255;
    setw(ix + 3, 0x8CFE);
    M[ix + 2] = 0x92;
    M[ix + 0x0A] = M[0x5BFA];
    setw(ix + 5, w(0x5BF6)); setw(ix + 7, w(0x5BF8));
    M[ix + 9] = 0x10; M[ix + 0x0E] = 1;
    return ix;
  });

  // step_character ($A19F): the character in $A195 moved on a tick, unless it is held (+$13 bit 6)
  P.def(0xA19F, 'step_character', () => {
    const ix = rec();
    if (M[ix + 0x13] & 0x40) return;
    walk(ix);
  });
  // $A1A8: a step of the current walk: the next frame (or the standing frame on its last step,
  // when a pause follows), and a unit along its heading; at the walk's end, ai_think
  function walk(ix) {
    if (!M[ix + 0x0A]) return P.ai_think(ix);
    M[ix + 0x0A] = (M[ix + 0x0A] - 1) & 255;
    let a;
    if (!M[ix + 0x0A] && M[ix + 0x0D]) a = M[ix + 4];
    else { a = (M[ix + 0x0B] + 1) & 255; if (a >= M[ix + 4]) a = M[ix + 3]; }
    M[ix + 0x0B] = a;
    const hd = M[ix + 2], p = hd & 1 ? ix + 7 : ix + 5;
    setw(p, hd === 0 || hd === 3 ? w(p) - 1 : w(p) + 1);
  }
  // ai_think ($A222): a pause counted down; then the steps left of the route walked on, or the
  // next thing to do by +$16 (the table at $A202)
  P.def(0xA222, 'ai_think', ix => {
    if (M[ix + 0x0D]) { M[ix + 0x0D]--; return; }
    return next(ix);
  });
  function next(ix) {
    const hl = w(ix + 0x14);
    if (hl) return P.ai_walk_steps(ix, hl);
    M[0xA19E] = 0;
    const a = w(0xA202 + 2 * M[ix + 0x16]);
    if (!a) throw new Error('ai_think: state ' + M[ix + 0x16] + ' jumps to $0000, which the game never does');
    return P.callFn(a, ix);
  }
  // ai_next_waypoint ($A24A): on to the next waypoint (a thief, $0E = 2, first looks at the player)
  P.def(0xA24A, 'ai_next_waypoint', ix => (M[ix + 0x0E] === 2 ? P.thief_check(ix) : toWaypoint(ix)));
  function toWaypoint(ix) {
    M[ix + 0x16] = 1;
    P.load_waypoint(ix);
    return P.ai_plan_path(ix);
  }
  // ai_at_door ($A25C): at a waypoint's door: when no other door is opening, a door actor on each
  // side of it (the far side's place from the table at $8705), then a pause of 8 before going in
  P.def(0xA25C, 'ai_at_door', () => {
    let ix = rec();
    P.load_waypoint(ix);
    if (!M[0x5BFB]) return reached(ix);
    if (M[0xB19A] || M[0xB0EA]) return;
    if (!(M[ix + 0x13] & 2)) {
      // a door actor that cannot be had leaves IX on the record before it
      ix = P.spawn_door_for_character() || ix;
      M[ix + 0x0C] = 0;
      const a = M[0x5BFA];
      copy(0x8705 + 4 * a, 0x5BF6, 4);
      M[0x5BFA] = a ^ 2;
      ix = P.spawn_door_for_character() || ix;
      M[ix + 2] = 0x93;
      M[ix + 0x0C] = M[0x5BFB];
      ix = rec();
    }
    M[ix + 0x16]++;
    M[ix + 0x0D] = 8;
  });
  // ai_enter_room ($A2B3): through the door into its room: the room's map from the room table at
  // $B5C4, the place inside the door, and on to the room's middle ($A199)
  P.def(0xA2B3, 'ai_enter_room', ix => {
    P.load_waypoint(ix);
    M[ix + 0x18] = M[0x5BFB];
    copy(0x8705 + 4 * M[0x5BFA], rec() + 5, 4);
    M[ix + 0x16]++;
    let hl = 0xB5C4, b = M[ix + 0x18];
    do { hl = (hl + M[hl]) & 0xFFFF; b = (b - 1) & 255; } while (b);
    M[ix + 0x0F] = ((M[hl + 1] >> 4) & 0x0F) + 1;
    return P.ai_state_4(ix);
  });
  // ai_state_4 ($A2EF): to the room's middle
  P.def(0xA2EF, 'ai_state_4', ix => { copy(0xA199, 0x5BF6, 5); return P.ai_plan_path(ix); });
  // ai_leave_room ($A2FD): back to the door, facing out
  P.def(0xA2FD, 'ai_leave_room', ix => {
    P.load_waypoint(ix);
    copy(0x8705 + 4 * M[0x5BFA], 0x5BF6, 4);
    M[0x5BFA] ^= 2;
    return P.ai_plan_path(ix);
  });
  // ai_in_street ($A31E): out in the street again: when the segment outside is not crowded, the
  // door is opened (ai_at_door)
  P.def(0xA31E, 'ai_in_street', ix => {
    P.load_waypoint(ix);
    M[0xA19E] = 0;
    const r = M[0x5BFA] & 1
      ? P.find_route_segment(w(0x5BF6), w(0x5BF8), w(0x690D))
      : P.find_route_segment(w(0x5BF8), w(0x5BF6), w(0x690B));
    if (r.c) return;
    return P.ai_at_door();
  });
  // ai_reached ($A352): at the waypoint: its place taken, and on to the next (the first two in
  // turn; one that walks to the player, +$13 bit 2, goes after him at the end of each round)
  P.def(0xA352, 'ai_reached', ix => {
    P.load_waypoint(ix);
    copy(0x5BF6, rec() + 5, 4);
    return reached(ix);
  });
  function reached(ix) {
    M[ix + 0x18] = 0; M[ix + 0x16] = 1; M[ix + 0x0F] = 1;
    M[ix + 0x10]++;
    if (M[ix + 0x10] < 3) return P.ai_next_waypoint(ix);
    M[ix + 0x10] = 1;
    if (M[ix + 0x13] & 4) return P.ai_chase(ix);
    return P.ai_next_waypoint(ix);
  }
  // thief_check ($A389): a thief goes after the player when he carries something marked (bit 7)
  P.def(0xA389, 'thief_check', ix => {
    if (!((M[0xB14F] | M[0xB150] | M[0xB151]) & 0x80)) return toWaypoint(ix);
    return P.ai_chase(ix);
  });
  // ai_chase ($A394): to the player's place, when he is in the streets
  P.def(0xA394, 'ai_chase', ix => {
    if (M[0xB158] !== 1) return toWaypoint(ix);
    M[ix + 0x16] = 0x0A;
    return toPlayer(ix);
  });
  function toPlayer(ix) {
    copy(0xB15A, 0x5BF6, 4);
    M[0x5BFA] = M[0xB16A];
    return P.ai_plan_path(ix);
  }
  P.def(0xA3B3, 'ai_state_11', ix => P.ai_next_waypoint(ix));
  P.def(0xA3B6, 'ai_state_12', ix => toPlayer(ix));
  // ai_state_13 and ai_state_15 ($A3B8, $A3CC): wait while the player offers or is held, then
  // state 1 or 4
  P.def(0xA3B8, 'ai_state_13', ix => afterWait(ix, 1));
  P.def(0xA3CA, 'ai_state_14', ix => toPlayer(ix));
  P.def(0xA3CC, 'ai_state_15', ix => afterWait(ix, 4));
  function afterWait(ix, b) {
    if (M[0xB0DC] || M[0xB0E8]) return;
    M[ix + 0x16] = b;
    return next(ix);
  }
  // ai_plan_path ($A3D0): the way to the target in $5BF6 on the character's map ($6903, eight bytes
  // a map): when the target is on the segment it stands on, straight there; otherwise by a
  // crossing (ai_find_crossing)
  P.def(0xA3D0, 'ai_plan_path', ix => {
    M[0xA19E] = M[ix + 0x18];
    copy(0x6903 + 8 * M[ix + 0x0F], 0x5BE6, 4);
    const slot = (0xB135 + 2 * M[ix + 0x0E]) & 0xFFFF;
    setw(0xA197, slot);
    setw(slot, 0);
    const ax = P.pick_axis(M[0x5BFA], ix);
    setw(0x5BEA, 0);
    const r = P.find_route_segment(ax.bc, ax.de, ax.ix);
    if (r.c) return P.ai_find_crossing();
    setw(0x5BEA, r.ix);
    let hl = w(0x5BF6), de = w(0x5BF8);
    const a = M[0x5BFA];
    if (a & 1) [hl, de] = [de, hl];
    if (hl !== w(r.ix)) return P.ai_find_crossing();
    if (w(r.ix + 2) - de - 1 >= 0) return P.ai_find_crossing();
    if (w(r.ix + 4) < de) return P.ai_find_crossing();
    const cx = rec();
    const d = P.abs_difference(a & 1 ? w(cx + 5) : w(cx + 7), de);
    if (!d) return P.ai_find_crossing();
    M[cx + 0x0D] = 1;
    M[cx + 0x16]++;
    const st = M[cx + 0x16];
    return P.set_route(st === 0x0D || st === 0x0F ? 2 : d, w(0x5BEA), M[0x5BFA], 0, 3);
  });
  // set_route ($A480): hl steps along segment ix, heading c (or b when the target is the other
  // way, a's bit 0 saying which axis), the segment noted as the character's. Turning straight back
  // twice in a row sets it after the player
  P.def(0xA480, 'set_route', (hl, ix, a, b, c) => {
    setw(0xA078, hl);
    const place = w(ix);
    setw(w(0xA197), ix);
    const cx = rec();
    setw(cx + 0x11, ix);
    if (!ix) return;
    let de, dir;
    if (a & 1) { setw(cx + 7, place); de = w(cx + 5); hl = w(0x5BF6); dir = b; }
    else { setw(cx + 5, place); de = w(cx + 7); hl = w(0x5BF8); dir = c; }
    if (hl - de >= 0) dir ^= 2;
    const old = M[cx + 2];
    M[cx + 2] = dir;
    let l = M[cx + 0x13] & 0x7F;
    if ((dir ^ 2) === old && M[cx + 0x16] === 1) {
      l |= 0x80;
      if (l === M[cx + 0x13]) { M[cx + 0x16] = 0x0A; l &= 0x7F; }
    }
    M[cx + 0x13] = l;
    return P.ai_walk_steps(cx, w(0xA078));
  });
  // ai_walk_steps ($A4FF): a walk of up to (FRAMES & $7F) + 10 of the hl steps left (never more
  // than hl's low byte; $20 when that is nought), with a pause of $1E after it when steps are left
  P.def(0xA4FF, 'ai_walk_steps', (ix, hl) => {
    const st = M[ix + 0x16];
    if (st === 2 || st === 6) M[ix + 0x0D] = 1;
    let a = ((P.irqByte(0x5C78) & 0x7F) + 0x0A) & 255;
    if (a >= (hl & 255)) a = hl & 255;
    if (!a) a = 0x20;
    M[ix + 0x0A] = a;
    hl = (hl - a) & 0xFFFF;
    if (hl && M[ix + 0x16] !== 0x0A) M[ix + 0x0D] = 0x1E;
    setw(ix + 0x14, hl);
    return walk(ix);
  });
  // ai_find_crossing ($A53D): the target is off this street: the cross street through the
  // character's place, and which end of it leads nearer; failing that, along this street to the
  // nearest crossing (ai_route_choice)
  P.def(0xA53D, 'ai_find_crossing', () => {
    const cx = rec();
    let c = w(0x5BF6) - w(cx + 5) < 0 ? 0 : 2;
    let b = w(0x5BF8) - w(cx + 7) < 0 ? 3 : 1;
    if (M[0x5BFA] & 1) [b, c] = [c, b];
    M[0xA193] = c; M[0xA194] = b;
    const ax = P.pick_axis(M[0x5BFA] ^ 1, cx);
    setw(0x5BF0, 0);
    const r = P.find_route_segment(ax.bc, ax.de, ax.ix);
    if (!r.c) {
      setw(0x5BF0, r.ix);
      P.measure_segment_ends(M[0x5BFA] ^ 1, r.ix);
      let hl = w(0xA076), de = w(0xA078);
      const s = M[0xA193];
      if (s !== 0 && s !== 3) [hl, de] = [de, hl];
      setw(0x5BF2, hl); setw(0x5BF4, de);
      if (hl) return P.set_route(hl, w(0x5BF0), M[0x5BFA] ^ 1, 0, 3);
    }
    if (!w(0x5BEA)) return backTo();
    P.measure_segment_ends(M[0x5BFA], w(0x5BEA));
    let hl = w(0xA076), de = w(0xA078);
    const s = M[0xA194];
    if (s !== 0 && s !== 3) [hl, de] = [de, hl];
    return P.ai_route_choice(hl, de);
  });
  // ai_route_choice ($A5E4): along this street the way that has a crossing, or else the cross
  // street's other way
  P.def(0xA5E4, 'ai_route_choice', (hl, de) => {
    setw(0x5BEC, hl); setw(0x5BEE, de);
    if (hl) return P.set_route(hl, w(0x5BEA), M[0x5BFA], 0, 3);
    if (de) return P.set_route(de, w(0x5BEA), M[0x5BFA], 2, 1);
    return backTo();
  });
  function backTo() { return P.set_route(w(0x5BF4), w(0x5BF0), M[0x5BFA] ^ 1, 2, 1); }

  // draw_characters ($A64B): every character moved a tick (the list from $B135), and those on the
  // player's segment and in his room, near enough to be in view, drawn: the frame and its mask turned to
  // face the way they walk as the camera sees it, masked into the view. On the way, a character
  // within $0C of the player greets him, catches him with stolen goods (a thief), comes to see an
  // offer, or picks his pocket. The ones close enough to name go on a list (the game's stack) for
  // show_character_names
  P.def(0xA64B, 'draw_characters', () => {
    M[0xA637] = 0;
    const named = [];
    let link = 0xB135;
    for (;;) {
      const hl = w(link);
      if (!hl) return P.show_character_names(named);
      setw(0xA195, hl);
      P.step_character();
      const ix = rec();
      link = ix;
      const away = () => { M[ix + 0x17] = 0; };
      if (w(0xB165) !== w(ix + 0x11) || M[0xB16D] !== M[ix + 0x18]) { away(); continue; }
      const hd = M[0xB160];
      let a, de;
      if (hd & 1) { a = w(0xB15A); de = w(ix + 5); } else { a = w(0xB15C); de = w(ix + 7); }
      if (!(hd & 2)) [a, de] = [de, a];
      setw(0xBB88, a);
      const d = P.abs_difference(a, de);
      if (d >> 8) { away(); continue; }
      let c = 0x22;
      if (!(M[ix + 0x13] & 0x10) && M[ix + 0x0B] !== M[ix + 4]) c = 0x24;
      if (d >= c) { away(); continue; }
      if (!M[0xB0E9]) {
        if (d < 0x0C) meet(ix, d);
        if (M[ix + 0x13] & 1) continue;
      }
      // $A75A
      let mask = 0x39;
      if (!(M[ix + 0x13] & 0x10)) {
        let x = (w(0xBB88) - de + 0x1E) & 0xFFFF;
        if (!(x & 0x8000)) {
          x &= 0xFFFE;
          if (x < 0x3D) { named.push({ ix, bc: 0x8000 | ((x * 4) & 255) }); M[0xA637]++; }
        }
        let p = M[ix + 0x0B];
        if (p >= 0x3C) p = (p - 0x14) & 255;
        mask = M[0xA5FA + p];
      }
      M[ix + 0x0C] = mask;
      const t = (M[0xB160] - M[ix + 2]) & 255;
      if (t & 1) {
        const f = ((t >> 2) | (t << 6)) & 255;
        // the mark in bit 7 of the width says which way the sprite faces now
        if (!((f ^ M[P.sprite_header(M[ix + 0x0B])]) & 0x80)) P.mirror_sprite(M[ix + 0x0B]);
        if (!((f ^ M[P.sprite_header(M[ix + 0x0C])]) & 0x80)) P.mirror_sprite(M[ix + 0x0C]);
      }
      let line = M[0xB160] & 2 ? 0x13 : 0x11;
      if (M[ix + 0x13] & 0x10) line += 0x28;
      M[ix + 9] = line;
      P.draw_sprite_clipped(0, ix);
    }
  });
  // $A6D1: a character close to the player, d away
  function meet(ix, d) {
    M[0xBB8A] = d;
    if (M[ix + 0x0E] === 2 && (M[0xB14F] | M[0xB150] | M[0xB151]) & 0x80 && among(M[ix + 0x16], 0xA630, 5)) {
      M[0xB0E8] = 1;
      return setState(ix, 0x0C);
    }
    P.greet_player(ix);
    if (!M[0xB0DC]) { if (M[ix + 0x13] & 8) P.pickpocket(ix); return; }
    if ((M[0x5E56] | M[0x5E57]) & 0x10) return;
    if (w(0xB0E2)) return;
    if (!among(M[ix + 0x16], 0xA630, 7)) return;
    setw(0xB0E2, ix);
    if (M[ix + 0x13] & 0x40) return;
    setState(ix, among(M[ix + 0x16], 0xA635, 2) ? 0x0E : 0x0C);
  }
  function setState(ix, a) {
    M[ix + 0x16] = a;
    M[ix + 0x0A] = 0; M[ix + 0x15] = 0; M[ix + 0x14] = 0; M[ix + 0x0D] = 0;
  }
  // show_character_names ($A7EA): the named characters' initials and frames drawn in the panel's
  // top row, newest last; the two names printed when they changed
  P.def(0xA7EA, 'show_character_names', (named = []) => {
    copy(0xA63C, 0xA638, 4);
    copy(0x5C92, 0xA63C, 4);
    for (let k = 0; k < 0x40; k++) M[0x5A00 + k] = 0;
    for (let a = M[0xA637]; a; a = (a - 1) & 255) {
      const { ix, bc } = named.pop();
      setw(0xA63C, w(0xA63E));
      setw(0xA63E, ix);
      P.draw_char_nibble(M[ix + 0x25] & 0xDF, w(0xBEDC), 8, 2);
      P.draw_frame_piece(0xD4, bc, M[(0xA63F + M[ix + 0x0E]) & 0xFFFF]);
    }
    let same = true;
    for (let k = 0; k < 4; k++) if (M[0xA638 + k] !== M[0xA63C + k]) same = false;
    if (same) return;
    P.CHAN_OPEN(1);
    copy(0x5C92, 0x5A76, 4);
    copy(0x5C96, 0x5A96, 4);
    P.print_inline(0xA872);
    P.print_names();
  });
  // print_names ($A879): the two names, at rows 4 and 3, column 22
  P.def(0xA879, 'print_names', () => {
    for (let b = 2, ix = 0xA63C; b; b--, ix += 2) {
      let hl = w(ix);
      if (!hl) continue;
      P.RST10(0x16); P.RST10(b + 2); P.RST10(0x16);
      hl = (hl + 0x25) & 0xFFFF;
      for (let k = 0; k < 4; k++) { P.print_char(M[hl]); hl = (hl + 1) & 0xFFFF; }
    }
  });
  // greet_player ($A8E2): the first time a character comes close: "good day" ("good evening" by
  // night), or a map seller's offer
  P.def(0xA8E2, 'greet_player', ix => {
    if (M[ix + 0x13] & 0x10) return;
    if (M[ix + 0x17]) return;
    if (M[ix + 0x13] & 1) return;
    M[ix + 0x17] = 1;
    if (M[0xB0DC] || M[0xB0E8]) return;
    P.show_message(0xA903);
    let hl;
    if (M[ix + 0x0E] === 0x0A) hl = M[ix + 0x13] & 0x20 ? 0xA8BF : 0xA8CF;
    else hl = M[0xB0D6] ? 0xA8B6 : 0xA8A9;
    P.print_string(hl);
  });
  // pickpocket ($A934): a pickpocket next to the player (within 2), every fifth tick: all his
  // money when the money is selected, or the selected thing unless it is one of the seven at
  // $A92D; "your pardon"
  P.def(0xA934, 'pickpocket', ix => {
    const g = M[ix + 0x17];
    if (g !== 1) { if (g > 1) M[ix + 0x17]--; return; }
    if (M[0xBB8A] >= 2) return;
    M[ix + 0x17] = 5;
    const sel = M[0xB152];
    if (!sel) P.zero_bytes(0xA956);
    else {
      const slot = 0xB14E + sel;
      if (among(M[slot] & 0x7F, 0xA92D, 7)) return;
      M[slot] = 0;
      M[0xB152] = 1;
    }
    P.show_message(0xA95C);
    P.draw_inventory_panel();
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
