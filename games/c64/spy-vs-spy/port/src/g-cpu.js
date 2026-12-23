// The computer's spy: a stack of tasks, the goals behind them, the search for a way through the
// embassy, and the stick it works out from them, pass by pass.
//
// A task, at the stack's place i ($02A5,x): its place across TX and deep TZ (or the trapulator's
// button), its room TROOM, the object or door there TOBJ, what it is for TFOR, its kind TKIND and
// flag TFLAG. The route to it, W* + n, is a list of places counted down from $F1CD,x; the one he
// makes for now is copied to n = 0.
(function (root) {
'use strict';
(root.SpyGroups = root.SpyGroups || {}).cpu = P => {
const { M, T, V } = P, neg = v => (v & 0x80) !== 0, S = () => M[V.spy];
const TOP = 0x2A5, STATE = 0x2A7, STUCK = 0x2AF, PLAN_OFF = 0x291;
const TX = 0xF0C0, TZ = 0xF0D0, TROOM = 0xF0E0, TFOR = 0xF0F0, TOBJ = 0xF100, TKIND = 0xF110, TFLAG = 0xF120, ORDER = 0xF130;
const WX = 0xF135, WZ = 0xF15B, WROOM = 0xF181, WOBJ = 0xF1A7, WAYS = 0xF1CD;
const DIST = 0xEF80, FROM = 0xEFA6, BY_DOOR = 0xEFCC;
const NONE = 0xFF, FIRE = 0xEF, UP = 0xFE, DOWN = 0xFD, LEFT = 0xFB, RIGHT = 0xF7;
const trace = n => P.io.vicWrite(0x24, n);         // the step number the game leaves in an unseen colour register

P.reset_computer_player = () => P.reset_computer_spy(1);
P.reset_computer_spy = x => {
  M[0x0E] = x;
  for (const a of [0x293, TOP + x, 0x28F, 0x296, TKIND, ORDER, 0x29B]) M[a] = 0;
  M[WAYS + x] = 1;
  for (const a of [STATE + x, 0x28E, 0x28D, 0x299]) M[a] = 0xFF;
  // the four items in a turned round order
  let n = (P.random() & 3) + 1;
  for (let i = 4; i >= 1; i--) { M[ORDER + i] = n; n = n < 4 ? n + 1 : 1; }
};
P.computer_player = x => {
  if (M[V.action + x] | M[V.stun + x]) { M[V.cpu_stick + x] = NONE; M[PLAN_OFF] = NONE; return; }
  if (M[PLAN_OFF]) { M[PLAN_OFF] = 0; P.reset_computer_player(); }
  if (M[V.frozen + x]) return P.cpu_set_input(x, NONE);
  trace(0);
  M[STUCK + x] = 0;
  const last = [[0x2B3, V.across], [0x2B5, V.depth], [0x2B7, V.height]];
  if ((M[V.cpu_stick + x] & 0x0F) !== 0x0F && last.every(([a, v]) => M[a + x] === M[v + x]) && P.inc(0x2B1 + x) >= 2) { M[0x2B1 + x] = 0; M[STUCK + x]++; }
  for (const [a, v] of last) M[a + x] = M[v + x];
  if (!neg(M[V.host])) return P.cpu_fight(x);
  if (M[0x296]) P.reset_computer_spy(x);
  M[0x29A] = 0;
  for (let i = 4; i >= 1; i--) if (!neg(M[V.in_case + i])) M[0x29A]++;
  if (M[STATE + x] !== 0xFF) return P.cpu_task_kind(x);
  const t = M[TOP + x], kind = M[TKIND + t];
  if (kind === 3) return P.cpu_set_input(x, UP);
  if (kind === 1 && M[TFLAG + t] && !neg(M[V.held + x])) return P.cpu_set_input(x, P.random() | FIRE);
  P.cpu_next_task(x);
};
P.cpu_next_task = x => {
  for (;;) {
    M[STATE + x] = 8;
    if (neg(P.dec(TOP + x))) { trace(2); P.cpu_new_plan(x); }
    let again = false;
    while (!again) {
      x = S();
      P.spy_room_ptr(x);
      const t = M[TOP + x], kind = M[TKIND + t];
      if (!kind) { M[0x29B] = 0; return P.cpu_trapulator(x); }
      if (kind !== 0xFF) {
        M[0x29B] = M[0x298] = M[TFLAG + t];
        return P.cpu_route();
      }
      M[0x29B] = 0;                                // fetch item i, unless somebody has it
      const i = M[TFOR + t];
      if (neg(M[V.item_place + i]) || (i >= 1 && !neg(M[V.in_case + i]))) again = true;
      else { M[0x297] = 2; M[0x2A0] = 0; P.push_item_trip(i); }
    }
  }
};
P.cpu_route = () => {
  const x = S();
  P.spy_room_ptr(x);
  const t = M[TOP + x];
  M[WX + 1] = M[TX + t]; M[WZ + 1] = M[TZ + t];
  M[WROOM + 1] = M[0x2A2] = M[TROOM + t];
  M[WOBJ + 1] = M[TOBJ + t];
  M[0x2A3] = 0; M[0x2B1 + x] = 0; M[WAYS + x] = 1;
  trace(3);
  P.route_search();
  trace(4);
  P.route_to_waypoints();
  trace(5);
  M[STATE + x] = 8;
  P.take_waypoint(M[WAYS + x]);
  M[0x299] = M[WROOM];
  P.cpu_task_kind(x);
};
P.take_waypoint = n => { for (const w of [WX, WZ, WROOM, WOBJ]) M[w] = M[w + n]; };
P.cpu_task_kind = x => {
  const kind = M[TKIND + M[TOP + x]];
  if (!kind) return P.cpu_trapulator(x);
  return kind === 2 ? P.cpu_maybe_trap(x) : P.cpu_walk(x);
};
P.cpu_walk = x => {
  if (P.cpu_check_route(x)) return P.cpu_route();
  trace(9);
  const r = M[WROOM], obj = M[WOBJ];
  if (r >= M[T.level_rooms + M[V.level]]) return P.cpu_replan();
  P.other_room_ptr_y(r);
  if (obj) {
    if (!neg(obj) && obj - 1 >= M[P.rec2(T.rec_furn_count)]) return P.cpu_replan();
    if (M[neg(obj) ? P.rec2(T.rec_door_link, obj & 7) : P.rec2(T.rec_furn_type, obj - 1)] === 0xFF) return P.cpu_replan();
  }
  P.spy_room_ptr(S());
  P.cpu_steer(S());
  trace(0x0B);
  P.spy_room_ptr(S());
};
P.cpu_set_input = (x, v) => { M[V.cpu_stick + x] = v; P.spy_room_ptr(S()); };
P.cpu_replan = () => { P.reset_computer_player(); P.cpu_set_input(1, NONE); };
P.cpu_trapulator = x => {
  const t = M[TOP + x], done = () => { M[STATE + x] = NONE; P.cpu_set_input(x, NONE); };
  trace(0x0E);
  if (neg(M[V.trapulator + x])) {                  // the arrow to the button, then fire
    if (!neg(M[V.held + x])) return done();
    if (M[TZ + t] !== M[0x202 + x]) return P.cpu_set_input(x, DOWN);
    if (M[TX + t] !== M[0x200 + x]) return P.cpu_set_input(x, RIGHT);
    return P.cpu_set_input(x, P.random() | FIRE);
  }
  if (M[V.on_map + x]) {                           // forty turns of the map
    if (!M[0x293]) M[0x293] = 0x28;
    if (M[0x293] < 2) return P.cpu_set_input(x, FIRE);
    M[0x293]--;
    return P.cpu_set_input(x, NONE);
  }
  if (M[0x293] === 1) { M[0x293] = 0; return done(); }
  if (M[TFOR + t] === M[V.held + x]) return done();
  M[WOBJ] = 0;
  if (M[V.ahead + x]) {                            // away from whatever fire would search
    if (P.cpu_look_around(x, 7)) { M[0x4030] = P.random(); M[0x0F] = M[0x4030] & 7; }
    return P.cpu_set_input(x, M[T.random_moves + M[0x0F]]);
  }
  const c = M[V.cpu_stick + x];
  P.cpu_set_input(x, (c === FIRE || c === NONE ? c : FIRE) ^ 0x10);
};

// ---- the traps on the way. True when the route is to be worked out again
P.cpu_check_route = x => {
  const done = () => { P.spy_room_ptr(S()); return false; };
  if (M[0x29B]) return done();
  const held = M[V.held + x], iq = M[V.iq];
  if (!neg(held) && (held < 0x0A || held >= 0x0F)) return done();
  if (iq < 3 && (P.random() & 3)) { M[0x29B] = 1; return done(); }
  M[0x0D] = Math.max(iq - 1, 1);
  let need = 0;                                    // the remedy wanted, plus 1
  for (let n = M[WAYS + x]; ;) {
    M[0x0B] = n;
    M[0x29C] = M[WROOM + n];
    P.room_ptr_x(M[WROOM + n]);
    M[0x29D] = M[WOBJ + n];
    if (neg(M[0x29D])) {
      const trap = M[P.rec(T.rec_door_flags, M[0x29D] & 7)] & 0xF0;
      if (trap) { need = trap === 0x60 ? 3 : 4; break; }
    }
    n = P.dec(0x0B);
    if (n < 1 || !P.dec(0x0D)) break;
  }
  if (!need) {                                     // the piece of furniture at the end of it
    M[0x29C] = M[WROOM + 1];
    P.room_ptr_y(M[WROOM + 1]);
    const obj = M[WOBJ + 1];
    if (!obj || neg(obj)) return done();
    M[0x29D] = obj - 1;
    const trap = M[P.rec(T.rec_furn_trap, obj - 1)];
    if (!neg(trap)) return done();
    need = (trap & 7) - 3 & 0xFF;
    if (M[0xF1CE] >= 4) return done();
  }
  // how far off the remedy is, and how much longer the way round: 0 none, 1 near, 2 far
  M[0x2A3] = need; M[0x298] = 1;
  P.route_search();
  M[0x0B] = neg(M[0x298]) ? 0 : M[0x2A1] < 3 ? 1 : 2;
  let round = 0;
  if (M[WAYS + x] >= 2 && neg(M[0x29D])) {
    M[0x2A2] = M[WROOM + 1]; M[0x2A3] = 0; M[0x298] = 1;
    P.route_search();
    round = neg(M[0x298]) ? 0 : (M[0x2A1] - M[WAYS + x] & 0xFF) < 8 ? 1 : 2;
  }
  M[0x0F] = round;
  const a = M[T.cpu_weight_items + (M[0x29A] >= 3 ? 1 : 0)] + M[T.cpu_weight_route + round] + M[T.cpu_weight_remedy + M[0x0B]];
  M[0x29B] = 1;
  const choice = M[T.cpu_trap_choice + (a & 0xFF)];
  if (choice === 1) return true;                   // round it
  if (choice === 2) return done();                 // through it
  // the remedy first: three tasks, and one to take up again an item in his hand
  if (M[WAYS + x] >= 2) M[TOP + x]++;
  if (!neg(M[V.held + x])) { const t = M[TOP + x]; M[TFOR + t] = M[V.held + x] - 0x0A; M[TKIND + t] = 0xFF; M[TOP + x]++; }
  M[0x297] = 2; M[0x2A0] = 1;
  M[0x2A4] = M[0x29C];
  P.room_ptr_y(M[0x29C]);
  if (neg(M[0x29D])) P.push_door_target(M[0x29D] & 7); else P.push_furniture_trip(M[0x29D]);
  M[TOP + x]++;
  M[0x2A4] = M[0x29E];
  P.room_ptr_y(M[0x29E]);
  P.push_furniture_trip(M[0x29F]);
  M[TOP + x]++;
  M[0x297] = 1;
  P.push_room_trip(x, 1);
  return true;
};
// A trap of his own, now and then, where he goes through or searches
P.cpu_maybe_trap = x => {
  const walk = () => P.cpu_walk(S());
  if (M[0x29B]) return walk();
  P.spy_room_ptr(x);
  const r = M[WROOM];
  if (r === M[0x299] || r !== M[V.room + x]) return walk();
  M[0x299] = r;
  const held = M[V.held + 1];
  if (!neg(held) && (held >= 0x0F || held < 0x0A)) return walk();
  const n = M[WAYS + x], obj = M[WOBJ + n];
  if (!obj) return walk();
  const plan = (i, y) => { P.cpu_plan_trap(i, y); M[TOP + S()]++; M[0x29B] = 1; P.cpu_next_task(S()); };
  if (!neg(obj)) {                                 // furniture
    if (n >= 2 || (P.random() & 3)) return walk();
    M[0x0E] = obj - 1;
    if (P.cpu_put_item_down(obj - 1) || neg(M[P.rec(T.rec_furn_trap, obj - 1)])) return walk();
    for (let i = M[P.rec(T.rec_furn_count)] - 1; i >= 0; i--) if (i !== M[0x0E] && (M[P.rec(T.rec_furn_contents, i)] & 3) !== 2) return plan(i, 0);
    return walk();
  }
  if (n < 4) return walk();
  const s = M[0x0E] = obj & 7;
  if (s >= 3 || (P.random() & 7) >= 3 || M[P.rec(T.rec_door_flags, s)] & 0xF0) return walk();
  let d = 3;
  while (d >= 0 && (d === s || M[P.rec(T.rec_door_link, d)] === 0xFF || M[P.rec(T.rec_door_flags, d)] & 0xF0)) d--;
  if (d < 0 || (d === 2 && M[WROOM] === M[V.exit_room]) || P.cpu_put_item_down(d)) return walk();
  plan(d, 2);
};
// A task to take up again what he holds. True when his hands hold something else
P.cpu_put_item_down = i => {
  const x = S(), held = M[V.held + x];
  if (neg(held)) return false;
  if (held >= 0x0F || held < 0x0A) return true;
  M[0x0A] = i;
  const t = P.inc(TOP + x);
  M[TFOR + t] = held - 0x0A; M[TKIND + t] = 0xFF;
  return false;
};

// ---- fighting
P.cpu_fight = x => {
  const o = M[V.other], put = v => { M[V.cpu_stick + x] = v; P.spy_room_ptr(S()); };
  trace(7);
  P.spy_room_ptr(x);
  if (M[V.action + o] | M[V.stun + o]) return put(NONE);
  if (!M[0x296]) { M[0x296] = 1; M[V.cpu_stick + x] = NONE; M[0x2AD + x] = P.random() & 1; }
  M[0x0D] = M[V.across + x] + 0x19; M[0x10] = M[V.across + o] + 0x19;
  M[4] = Math.abs(M[0x10] - M[0x0D]);
  M[0x12] = M[0x2AD + x];
  if (M[V.hits + x] >= 5 && (!P.club_in_reach(x) || M[V.hits + x] >= M[V.hits + o] || M[V.stick + o] & 0x10)) return P.cpu_flee(x);
  if (P.club_in_reach(x)) {
    const c = M[V.cpu_stick + x];
    if (!(c & 0x10) && (c & 0x0F) !== 0x0F) {
      if (!neg(P.dec(0x2AB + x))) return P.spy_room_ptr(S());
      M[0x2AB + x] = 2;
      if (!neg(P.dec(0x2A9 + x))) return put((c & 3) === 3 ? c ^ 0x0C : c ^ 3);   // the other way: a swing
    }
    M[0x2AD + x] = P.random() & 1;
    M[0x2A9 + x] = 1;
    M[0x2AB + x] = M[T.iq_swing_rate + M[V.iq]];
    return put(M[0x2AD + x] ? 0xEE : 0xE7);
  }
  // to within reach of him, on his nearer side
  M[0x0F] = P.random() & 1;
  M[WZ] = M[V.depth + o];
  const reach = M[0x0F] = M[T.club_reach + (M[V.depth + o] >> 1 & 0xFE | M[0x0F])] - 2;
  const to = M[V.across + o] + (M[0x0D] >= M[0x10] ? reach : -reach) & 0xFF;
  M[WX] = neg(to) ? Math.max(to, 0xE8) : Math.min(to, 0x19);
  M[STATE + x] = P.random() & 8;
  trace(8);
  P.cpu_walk_to(x);
  trace(7);
  P.spy_room_ptr(S());
};
P.cpu_flee = x => {
  const go = v => P.cpu_set_input(x, v), iq = M[V.iq];
  if (iq < 3 && !(P.random() & (iq === 2 ? 0xF0 : 1))) return go(M[T.random_moves + (M[V.rnd] & 7)]);
  const r = P.random();
  if (!(r & 0x0F)) return go(r >= 0x80 ? UP : DOWN);
  M[0x10] = M[V.depth + M[V.other]];
  const z = M[V.depth + x];
  if (z >= M[0x10] ? z < 0x13 : z >= 6) return go(z >= M[0x10] ? DOWN : UP);
  const c = M[V.across + x] + 0x19 & 0xFF;
  if (c < 0x0F) return go(RIGHT);
  if (c >= 0x23) return go(LEFT);
  const on = M[V.cpu_stick + x] | 0xF3;
  if (on !== 0xFF) return go(on);
  go(P.random() & 1 ? LEFT : RIGHT);
};

// ---- the steps of a route. STATE: bit 7 at a piece of furniture, 6 opening a door, 5 searching, 4
// going through, 3 across before depth
P.cpu_store_input = (x, v) => { M[V.cpu_stick + x] = v; };
P.cpu_steer = x => {
  if (M[V.room + x] !== M[WROOM]) return P.cpu_waypoint_done(x);
  const st = M[STATE + x];
  if (st & 0x80) return P.cpu_at_search(x);
  if (st & 0x40) return P.cpu_open_door(x);
  if (st & 0x20) return P.cpu_open_furniture(x);
  if (st & 0x10) return P.cpu_door_ahead(x);
  if (M[WOBJ] === 0x85 || (M[WAYS + x] === 1 && M[TKIND + M[TOP + x]] === 1) || P.cpu_at_object(x)) return P.cpu_walk_to(x);
  P.cpu_search(x);
};
// Carry set, true here, when he is 2 or more away
P.cpu_close_across = x => { M[0x10] = M[V.across + x] + 0x19; return Math.abs((M[WX] + 0x19 & 0xFF) - M[0x10]) >= 2; };
P.cpu_close_depth = x => { M[0x10] = M[V.depth + x]; return Math.abs(M[WZ] - M[0x10]) >= 2; };
const column = v => v + 0x19 & 0xFF;
const goAcross = (x, to) => { M[0x10] = M[V.across + x] + 0x19; P.cpu_store_input(x, column(to) >= M[0x10] ? RIGHT : LEFT); };
const goDeep = (x, to) => { M[0x10] = M[V.depth + x]; P.cpu_store_input(x, to >= M[0x10] ? DOWN : UP); };
P.cpu_walk_to = x => {
  if (!P.cpu_close_across(x) && !P.cpu_close_depth(x)) return P.cpu_arrived(x);
  if (M[WOBJ] !== 0x85 && (M[V.ahead + x] === 0x85 || M[V.ahead + x] === 0x86)) {   // round the open hole
    P.other_room_ptr_y(M[WROOM]);
    if (neg(M[P.rec2(T.rec_link_down)])) M[STUCK + x] = 1;
  }
  let across = (M[STATE + x] & 8) !== 0;
  for (;;) {
    if (across) {
      if (P.cpu_close_across(x)) {
        if (!M[STUCK + x]) return goAcross(x, M[WX]);
        const c = column(M[V.across + x]);         // round what is in the way, by the middle of the room
        M[0x10] = c;
        if (column(M[WX]) >= c ? c < 0x28 : c >= 0x0B) return goDeep(x, 0x0C);
      } else if (!P.cpu_close_depth(x)) return goDeep(x, M[WZ]);
      M[STATE + x] &= 0xF7; M[STUCK + x] = 0;
    }
    if (P.cpu_close_depth(x)) {
      if (!M[STUCK + x]) return goDeep(x, M[WZ]);
      const c = column(M[V.across + x]);
      if (c < 8 || c >= 0x2B) return goAcross(x, 0x19);
    } else if (!P.cpu_close_across(x)) return goAcross(x, M[WX]);
    M[STATE + x] |= 8; M[STUCK + x] = 0;
    across = true;
  }
};
P.cpu_arrived = x => {
  if (M[0x296]) return P.cpu_store_input(x, NONE);
  if (M[WAYS + x] === 1 && M[TKIND + M[TOP + x]] === 1) { M[STATE + x] = NONE; return P.cpu_store_input(x, NONE); }
  if (!P.cpu_at_object(x)) return P.cpu_search(x);
  if (P.random() & 1) goAcross(x, M[WX]); else goDeep(x, M[WZ]);
};
P.cpu_search = x => { M[STATE + x] |= 0x80; M[0x294] = 0; P.cpu_at_search(x); };
P.cpu_at_search = x => {                           // $A513
  for (;;) {
    if (M[0x294]) {
      if (P.dec(0x294) === 0) {
        if (neg(M[V.doorway + x])) { M[STATE + x] = 4; return P.cpu_store_input(x, NONE); }
        M[0x294] = 8;
      }
      return P.cpu_store_input(x, M[T.search_moves + M[0x295]]);
    }
    if (M[V.ahead + x] !== M[WOBJ]) {              // turning until it is in front of him
      if (P.cpu_at_object(x)) { M[0x4020] = P.random(); M[0x0F] = M[0x4020] & 3; }
      return P.cpu_store_input(x, M[T.random_moves + M[0x0F]]);
    }
    if ((M[0x28E] | 0x80) !== M[WOBJ] || M[WROOM] !== M[0x28D] || neg(M[V.doorway + x])) break;
    M[0x295] = M[V.doorway + x]; M[0x294] = 4;     // out of the doorway he means to trap
  }
  M[STATE + x] &= 0x7F;
  M[0x290] = M[V.fire + x] >= 0x80 ? 1 : 0;
  M[0x292] = 0x0A;
  if (M[WOBJ] >= 0x80) { M[STATE + x] |= 0x40; return P.cpu_open_door(x); }
  M[STATE + x] |= 0x20;
  P.cpu_open_furniture(x);
};
P.cpu_open_furniture = x => {
  if (!M[0x290] && !neg(M[V.fire + x])) return P.cpu_store_input(x, NONE);
  M[0x290] = 1;
  if (P.dec(0x292) === 0) return P.cpu_wander(x);
  if (M[V.fire + x] === 0 || (!neg(M[V.fire + x]) && !(M[V.fire + x] & 1))) return P.cpu_waypoint_done(x);
  P.cpu_store_input(x, FIRE);
};
P.cpu_wander = x => { const r = P.random(); M[STATE + x] = r & 8; P.cpu_store_input(x, M[T.random_moves + (r & 7)]); };
P.cpu_open_door = x => {
  if (!M[0x290] && !neg(M[V.fire + x])) return P.cpu_store_input(x, NONE);
  M[0x290] = 1;
  if (P.dec(0x292) === 0) return P.cpu_wander(x);
  const s = M[WOBJ] & 7, open = neg(M[P.rec(T.rec_door_link, s)]);
  if (s === M[0x28E] && M[WROOM] === M[0x28D]) {   // the door he means to trap, shut and with the trap in his hand
    if (open) return P.cpu_store_input(x, FIRE);
    if (!M[0x28F] && !neg(M[V.fire + x])) return P.cpu_store_input(x, NONE);
    M[0x28F] = 1;
    if (!neg(M[V.held + x])) return P.cpu_store_input(x, FIRE);
    M[0x28F] = 0; M[0x28E] = 0xFF;
    return P.cpu_waypoint_done(x);
  }
  if (!open) return P.cpu_store_input(x, FIRE);
  M[STATE + x] = M[STATE + x] & 0xBF | 0x10;
  if (M[WAYS + x] < 2) { M[STATE + x] = NONE; return P.cpu_store_input(x, NONE); }
  P.cpu_door_ahead(x);
};
P.cpu_door_ahead = x => {
  if (M[V.room + x] !== M[WROOM]) return P.cpu_waypoint_done(x);
  const s = M[0x0F] = M[WOBJ] & 7;
  if (!neg(M[P.rec(T.rec_door_link, s)])) return P.cpu_wander(x);
  P.cpu_store_input(x, M[T.door_moves + s]);
};
P.cpu_waypoint_done = x => {
  const n = P.dec(WAYS + x);
  if (n) { P.take_waypoint(n); M[STATE + x] = 8; } else M[STATE + x] = NONE;
  P.cpu_store_input(x, NONE);
};
// Whether what he wants is in one of the eight cells round him: 0 when it is, 1 when not
P.cpu_at_object = x => P.cpu_look_around(x, 7);
P.cpu_look_around = (x, y) => {
  for (; y >= 0; y--) {
    M[0x0F] = y;
    P.count('look');
    const c = M[V.across + x] + M[T.look_around_dx + y] + 0x19 & 0xFF, z = M[V.depth + x] + M[T.look_around_dz + y] & 0xFF;
    M[V.at_x] = neg(c) ? 0 : Math.min(c, 0x32);
    M[V.at_z] = neg(z) ? 0 : Math.min(z, 0x18);
    M[0x19] = 0; M[0x1A] = 6 + M[V.map_page + x];
    if (M[P.map_cell_at(M[V.at_x], M[V.at_z])] === M[WOBJ]) return 0;
  }
  return 1;
};

// ---- the plans
P.cpu_new_plan = x => {
  if ((P.random() & 7) || M[0x29A] >= 4) return P.cpu_choose_goal(x);
  M[TOP + x]++;                                    // one time in eight, a look at the map
  M[0x293] = 0;
  P.push_trapulator_task(x, 5);
  M[TOP + x]++;
  M[0x297] = 1;
  P.push_room_trip(x, 1);
};
P.cpu_plan_trap = (i, y) => {
  const x = S();
  M[0x0A] = i;
  M[0x0D] = P.random() & 1;
  y += M[0x0D];
  M[0x0B] = y;
  M[TOP + x] += y === 3 ? 3 : 2;
  P.push_trapulator_task(x, y);
  M[TOP + x]--;
  P.cpu_plan_trap_target(x);
  M[TOP + x] += M[0x0B] === 3 ? 3 : 2;
  M[0x297] = 1;
  P.push_room_trip(x, 1);
};
P.cpu_plan_trap_target = x => {
  P.room_ptr_y(M[V.room + x]);
  M[0x297] = 2; M[0x2A0] = 1;
  if (M[0x0B] < 2) { M[0x28E] = 0xFF; return P.push_furniture_trip(M[0x0A]); }
  if (M[0x0B] !== 2) { P.pick_furniture(); M[TOP + x]--; }   // the gun's string, tied first
  M[0x28E] = M[0x0A];
  P.push_door_target(M[0x0A]);
};
P.pick_furniture = () => {
  let i = M[P.rec(T.rec_furn_count)];
  do i--; while (i >= 1 && (P.random() & 1));
  M[0x28E] = 0xFF;
  P.push_furniture_trip(i);
};
P.push_door_target = s => {
  const place = M[P.rec(T.rec_door_place, s)], fixed = M[T.door_across + s];
  M[V.at_x] = (s < 2 ? fixed : place) + M[T.door_target_dx + s];
  M[V.at_z] = (s < 2 ? place : fixed) + M[T.door_target_dz + s];
  M[0x0D] = s | 0x80;
  P.push_task();
};
P.push_trapulator_task = (x, b) => {
  M[V.at_x] = M[T.trap_button_col + b]; M[V.at_z] = M[T.trap_button_row + b];
  M[0x2A4] = M[0x28D] = M[V.room + x];
  M[0x28F] = M[0x0D] = M[0x297] = M[0x2A0] = 0;
  M[0x0F] = M[0x0B] + 4;
  P.push_task();
};
P.cpu_choose_goal = x => {
  const holds = h => (h >= 0x0F || h < 0x0A ? 0 : h === 0x0A ? 1 : 2);
  M[0x0F] = holds(M[V.held + 1]); M[0x12] = holds(M[V.held]);
  const a = M[T.cpu_goal_own + M[0x0F]] + M[T.cpu_goal_other + M[0x12]] + M[T.cpu_goal_count + M[0x29A]] & 0xFF;
  M[0x2A0] = 0;
  M[TOP + x]++;
  const goal = M[T.cpu_goal_table + a];
  M[0x297] = goal === 1 || goal === 2 ? 2 : 1;
  if (goal === 1) return P.push_item_trip(0);
  if (goal === 2) return P.cpu_goal_next_item();
  if (goal === 3) return P.push_room_trip(x, 1);
  if (goal === 4) return P.cpu_goal_chase();
  if (goal === 5) return P.cpu_goal_exit_or_chase();
  P.cpu_goal_exit();
};
P.cpu_goal_next_item = () => {
  const loose = i => neg(M[V.in_case + i]);
  let n;
  for (n = 4; n >= 1; n--) {                       // the next loose one whose furniture has no trap
    const i = M[ORDER + n];
    if (!loose(i) || neg(M[V.item_place + i])) continue;
    P.other_room_ptr_x(M[V.item_room + i]);
    if (!neg(M[P.rec2(T.rec_furn_trap, M[V.item_place + i] - 1 & 0xFF)])) break;
  }
  if (n < 1) for (n = 4; n >= 1; n--) { const i = M[ORDER + n]; if (loose(i) && !neg(M[V.item_place + i])) break; }
  M[0x0F] = n;
  P.push_item_trip(M[ORDER + n]);
};
P.push_room_trip = (x, flag) => { M[0x2A0] = flag; P.push_trip_to(M[V.room + x]); };
P.cpu_goal_chase = () => { M[0x2A0] = 0; P.push_trip_to(M[V.room + M[V.other]]); };
P.push_trip_to = r => { M[0x2A4] = r; M[0x0D] = M[0x0F] = M[V.at_x] = 0; M[V.at_z] = 0x0C; P.push_task(); };
P.cpu_goal_exit_or_chase = () => {
  if (P.irq(V.minutes + 1) < P.irq(V.minutes)) return P.cpu_goal_chase();
  M[0x2A0] = 0;
  P.push_trip_to(M[V.exit_room]);
};
P.cpu_goal_exit = () => {
  M[0x0D] = 0x82; M[0x0F] = 0;
  M[0x2A4] = M[V.exit_room];
  P.room_ptr_y(M[V.exit_room]);
  M[V.at_x] = M[P.rec(T.rec_place_back)] + M[T.exit_target_dx];
  M[V.at_z] = M[T.exit_target_dz] + M[T.exit_target_dz2];
  M[0x297] = 3;
  P.push_task();
};
P.push_item_trip = i => {
  M[0x2A4] = M[V.item_room + i];
  P.room_ptr_y(M[0x2A4]);
  M[0x0F] = 1;
  P.push_furniture_trip(M[V.item_place + i]);
};
P.push_furniture_trip = i => {
  M[0x0D] = i + 1;
  const type = M[P.rec(T.rec_furn_type, i)];
  M[V.at_x] = M[P.rec(T.rec_furn_across, i)]; M[V.at_z] = M[P.rec(T.rec_furn_depth, i)];
  P.point(0x17, T.furniture_rec_lo, T.furniture_rec_hi, type);
  if (type < 9) {                                  // to the side that faces the room
    const f = P.ptr(0x17), w = M[f + 1];
    M[V.at_z] += M[f + 2] >> 1;
    M[V.at_x] += neg(w) ? -(w & 0x7F) : w;
  }
  P.push_task();
};
P.push_task = () => {
  const t = M[TOP + S()];
  M[TX + t] = M[V.at_x]; M[TZ + t] = M[V.at_z]; M[TROOM + t] = M[0x2A4];
  M[TOBJ + t] = M[0x0D]; M[TFOR + t] = M[0x0F]; M[TKIND + t] = M[0x297]; M[TFLAG + t] = M[0x2A0];
};

// ---- the way through the embassy: breadth first, from his room outwards
P.route_search = () => {
  M[0x0D] = 1; M[0x2A1] = M[0x10] = M[0x12] = 0;
  for (let i = 0x23; i >= 0; i--) M[DIST + i] = 0;
  const x = S(), here = M[V.room + x];
  let found = !P.route_goal(here);
  if (!found) { M[DIST + here] = 0xFF; found = P.route_step(here); }
  while (!found) {
    M[0x0D]++; M[0x10]++;
    P.count('round');
    if (P.inc(0x2A1) >= 0x23) { M[0x298] |= 0x80; break; }
    for (let r = 0x23; r >= 0 && !found; r--) if (M[DIST + r] === M[0x10]) { M[0x12] = r; found = P.route_step(r); }
  }
  if (found) M[0x2A4] = M[0x2A2];
  P.spy_room_ptr(x);
};
// The rooms beyond room r's doors. True when one is the goal
P.route_step = r => {
  M[0x0F] = r;
  P.count('step');
  P.room_ptr_y(r);
  for (let s = 5; s >= 0; s--) {
    const to = M[P.rec(T.rec_door_link, s)] & 0x7F;
    if (to === 0x7F) continue;
    if (M[0x298]) { M[0x0E] = to; if (M[P.rec(T.rec_door_flags, s)] & 0xF0) continue; }   // not past a trap
    if (r === M[V.exit_room] && s === 2) continue;
    if (!M[DIST + to]) { M[FROM + to] = r; M[DIST + to] = M[0x0D]; M[BY_DOOR + to] = s; }
    if (!P.route_goal(to)) return true;
  }
  return false;
};
// 0 when room r is what is looked for: the room $02A2; or with $02A3 a room with that remedy, or one of the items
P.route_goal = r => {
  const want = M[0x2A3];
  if (!want) return r === M[0x2A2] ? 0 : 1;
  if (want >= 5) {
    for (let i = 4; i >= 1; i--) if (M[V.item_room + i] === r) { M[0x2A2] = r; return 0; }
    return 1;
  }
  M[T.remedy_compare] = want - 1 << 2 | 2;
  P.point(0xE5, T.room_rec_lo, T.room_rec_hi, r);
  const a = P.ptr(0xE5);
  let i = M[a + M[T.rec_furn_count]] - 1;
  do {
    if (M[a + M[T.rec_furn_contents + i]] === M[T.remedy_compare]) { M[0x29F] = i; M[0x2A2] = M[0x29E] = r; return 0; }
  } while (--i >= 0);
  return 1;
};
P.route_to_waypoints = () => {
  const x = S(), here = M[0x0C] = M[V.room + x];
  for (let r = M[0x2A4]; r !== here;) {
    const from = M[0x0A] = M[FROM + r], s = M[0x0E] = M[BY_DOOR + r];
    P.count('way');
    P.room_ptr_x(from);
    const place = M[P.rec(T.rec_door_place, s)], fixed = M[T.door_across + s];
    M[V.at_x] = (s < 2 ? fixed : place) + M[T.door_target_dx + s];
    M[V.at_z] = (s < 2 ? place : fixed) + M[T.door_target_dz + s];
    const n = P.inc(WAYS + x);
    M[WX + n] = M[V.at_x]; M[WZ + n] = M[V.at_z]; M[WROOM + n] = from; M[WOBJ + n] = s | 0x80;
    r = from;
  }
  P.spy_room_ptr(x);
};
};
})(typeof window !== 'undefined' ? window : globalThis);
