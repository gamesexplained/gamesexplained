// A race for the pages' demonstrations: the whole game, as the Play tab runs it (page/runtime.js on
// the port, src/), begun at any place on any course. Every rule in it is the port's, so a
// demonstration only chooses the place, holds the stick and looks at the game's memory. No DOM:
// page/view.js draws it, and ../../test_stages.js plays the pages' scenes in node.
//
//   const st = BuggyStage.create({ ram, cost }, scene)
//     ram     the game's 64 KB as the loader hands over (the listing's bytes); cost  port/cost.json
//     scene   { course: 0 to 4 (Offroad, North, East, West, South), leg: 0 to 4, at: distance,
//               speed: on the speedometer, hi: true for HI, bare: true for a road with no objects,
//               ghost: true for a buggy that touches nothing, line: true to begin on the start
//               line with the lights, setup(st) }
//   st.frame(unseen)    a frame of time; returns what C64.renderFrame draws, unless it is not to be seen
//   st.stick(bits)      the stick: 1 up, 2 down, 4 left, 8 right, 16 fire
//   st.auto             the driver that holds the stick while the reader does not: { heading: where
//                       on the road ($80 the middle, more to the right), speed } or null
//   st.keys             a Set of the C64's keys held (page/runtime.js, KEY)
//   st.put(type, lane, slot)   an object on the road at the far end, as a course's record does it
//   st.warp(leg, at)    the race moved to a place: the streams' pointers, the bends up to there, the map
//   st.wrap(name, f)    f(routine, arguments) in place of the port's routine, which it calls
//   st.speed, st.time, st.score, st.leg, st.distance   as the panel has them
// BuggyStage.course(ram, c): the course's five legs, read from its lists: { objects: [{ at, type, lane,
// slot }], bends: [{ at, size }], end }.
(function (root) {
'use strict';
const N = root.BuggyNames, SCRATCH = 0x0B00;       // a record of the stage's own, in the title's code
const UNSEEN = new Uint8Array(0x10000);               // no byte of memory watched
const UP = 1, DOWN = 2, LEFT = 4, RIGHT = 8, FIRE = 16;
// what crashes a buggy that meets it: trees, bushes, boulders, fences, walls, barrels, posts, the other vehicle
const HARD = new Set([0x01, 0x08, 0x09, 0x0A, 0x0C, 0x0D, 0x10, 0x11, 0x1B, 0x1E, 0x20, 0x21, 0x22, 0x23]);
const COURSES = ['Offroad', 'North', 'East', 'West', 'South'];
const encode = a => { let s = ''; for (let i = 0; i < a.length; i += 0x4000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x4000)); return btoa(s); };

// A leg's lists end at its checkpoint (type $1D); a record's distance is a byte, so it counts laps of 256
function course(ram, c) {
  const w = a => ram[a] | ram[a + 1] << 8, block = w(0x9F80 + 2 * c), at = a => block + a - 0xE095, legs = [];
  for (let leg = 0; leg < 5; leg++) {
    const objects = [], bends = [], from = w(0x9F8C + 10 * c + 2 * leg), turns = w(0x9FBE + 10 * c + 2 * leg);
    let laps = 0, last = 0;
    for (let p = at(from); ; p += 3) {
      if (ram[p] < last) laps++;
      last = ram[p];
      objects.push({ at: 256 * laps + ram[p], type: ram[p + 1], lane: ram[p + 2] >> 4, slot: ram[p + 2] & 15 });
      if (ram[p + 1] === 0x1D || objects.length > 400) break;
    }
    last = -1;
    for (let p = at(turns); ; p += 3) {
      const d = ram[p] << 8 | ram[p + 1];
      if (d <= last || d > legs_end(objects)) break;      // the list ends with a distance no leg has
      last = d;
      bends.push({ at: d, size: ram[p + 2] > 127 ? ram[p + 2] - 256 : ram[p + 2] });
    }
    legs.push({ objects, bends, from, turns, end: objects[objects.length - 1].at });
  }
  return legs;
}

const legs_end = objects => objects[objects.length - 1].at;

function create(o, scene) {
  const c = scene.course || 0, packed = o.packed || (o.packed = encode(o.ram));
  const data = { ram: packed, colour: o.none || (o.none = encode(new Uint8Array(0x400))), vic: new Array(0x40).fill(0), cmp: 0, latch: 0, enable: 0,
    pra: 0x7F, ddra: 0xFF, ddrb: 0, pra2: 0x3F, ddra2: 0x3F, lastLine: 0, cpu: { pdir: 47, pdata: 55, p: 36, cycles: 0 } };
  const rt = root.BuggyPage.create({ data, cost: o.cost }), M = rt.M, P = rt.P;
  // the same routines on the same memory, taking none of the game's time, for the stage's own calls
  const Q = root.BuggyPort.makePort(M, Object.assign({}, P.io, { tick: null, sei: null, cli: null }));
  const st = { rt, M, P, Q, N, scene, frames: 0, keys: new Set(), auto: null, legs: course(o.ram, c), racing: false };
  st.wrap = (name, f) => { const was = P[name]; P[name] = (...a) => f(was, a); };
  // The title and the menu passed over: what they leave for a race, by the game's own routines
  P.title_and_menu = function* () {
    const vic = P.io.vicWrite;
    vic(0x15, 0); vic(0x11, 0x1B); vic(0x18, 0x1A); vic(0x16, 0x10); P.io.cia2Write(0, P.io.cia2Read(0) & 0xFC | 2);
    M[N.course] = c;
    yield* P.install_title_irq();
    P.swap_course_graphics();
    P.set_course_streams();
    yield* P.wait_raster_48();
    yield* P.swap_course_data();
    vic(0x20, 0);
    st.racing = true;
  };

  // the score's table and the entry of a name, which wait for the player, are never come to
  P.show_score_table = function* () { st.done = true; for (;;) yield* P.wait_raster_48(); };

  // ---- what the panel shows
  Object.defineProperties(st, {
    speed: { get: () => M[N.shown_speed] }, time: { get: () => M[N.time_left] }, leg: { get: () => M[N.leg_number] },
    distance: { get: () => 256 * M[N.distance_hi] + M[N.distance_lo] },
    score: { get: () => [0, 1, 2, 3, 4].reduce((s, i) => 10 * s + M[0x44DE + i] - 0x30, 0) },
    crashed: { get: () => M[N.crash_count] > 0 }, heading: { get: () => M[N.road_heading] },
  });
  st.setSpeed = v => { M[N.target_speed] = v; for (let i = 0; i < 230 && M[N.shown_speed] !== v; i++) Q.update_speedometer(); M[N.road_speed] = M[N.speed_to_road_speed + (v >> 3)]; };
  st.setGear = hi => { M[N.gear_high] = hi ? 1 : 0; if (hi) Q.show_gear_hi(); else Q.show_gear_lo(); };
  st.setTime = n => { const d = (a, v) => { M[a] = 0x47 + 2 * v; M[a + 1] = 0x48 + 2 * v; }; M[N.time_left] = M[N.time_copy] = n; d(0x4462, Math.floor(n / 10)); d(0x4464, n % 10); };

  // ---- the stick, the reader's or the driver's: towards a speed, and towards a place on the road
  let held = 0;
  st.stick = bits => { held = bits; };
  const drive = () => {
    const a = st.auto, v = M[N.shown_speed], h = M[N.road_heading];
    if (!a || M[N.lights_left]) return 0;
    let bits = 0;
    const want = a.speed === undefined ? 200 : a.speed;
    if (want > 165 && !M[N.gear_high] && v >= 90 && st.frames & 8) bits |= FIRE;
    if (v < want) bits |= UP; else if (v > want + 1) bits |= DOWN;
    const way = a.avoid ? st.dodge() : 0;
    if (way) return bits | way;
    if (a.steer !== false && !M[N.jump_stage]) { const to = a.heading !== undefined ? a.heading : st.twin() ? 0xA8 : 0x80; if (h > to + 9) bits |= LEFT; else if (h < to - 9) bits |= RIGHT; }
    return bits;
  };
  // a double bridge ahead or under the wheels, which has water in its middle
  const twins = st.legs.map(L => L.objects.filter(r => r.type === 0x28).map(r => [r.at - 90, L.objects.find(q => q.type === 0x29 && q.at > r.at).at + 75]));
  st.twin = () => { const d = st.distance; return M[N.leg_number] < 5 && twins[M[N.leg_number]].some(([a, b]) => d >= a && d < b); };
  // The way round what stands ahead: each thing that would crash the buggy, where its lane meets the
  // buggy's row, and the nearer side of it. 0 with the road clear
  st.dodge = () => {
    const at = M[N.race_sprite_x];
    let bits = 0, nearest = 0x28;
    for (let y = 2; y < 8; y++) {
      const type = M[N.slot_object_type + y], p = M[N.slot_progress + y];
      if (!HARD.has(type) || p <= nearest || p > 0x74) continue;
      const keep = [N.race_sprite_x + y, N.lower_x_high, N.slot_object_type + y, N.slot_saved_y, N.race_sprite_y + y, N.slot_screen_row + y, N.call_ptr_lo, N.call_ptr_hi].map(b => [b, M[b]]);
      Q.place_object_sideways(y, 0x66);
      let x = M[N.race_sprite_x + y] + (M[N.lower_x_high] & M[N.slot_set_masks + y] ? 256 : 0);
      if (type === 0x0A) x -= 8;
      for (const [b, v] of keep) M[b] = v;
      const width = type === 0x0A || type === 0x0C || type === 0x0B ? 48 : 24, d = x + width / 2 - (at + 24);
      if (Math.abs(d) > width / 2 + 34) continue;
      nearest = p;
      bits = M[N.edge_touch] === 1 ? RIGHT : M[N.edge_touch] === 2 ? LEFT : d > 0 ? LEFT : RIGHT;
    }
    return bits;
  };
  st.frame = unseen => {
    const bits = held || drive();
    st.held = bits;
    rt.input.joy = 0x1F & ~bits;
    rt.input.keys = st.keys;
    if (scene.bare) quiet();
    st.frames++;
    st.last = rt.runFrame();
    // The site's C64 compares memory every few lines, to draw a frame as the beam did, and that is most
    // of a frame's work: a frame that is not to be drawn compares none
    const keep = st.last.keep;
    if (unseen) { keep.reads = UNSEEN; delete keep.S; } else if (keep.reads === UNSEEN) delete keep.reads;
    return st.last;
  };
  // the list of objects turned to a record whose distance never comes
  const quiet = () => { M[SCRATCH] = M[N.distance_lo] + 128; M[N.object_stream_lo] = SCRATCH & 255; M[N.object_stream_hi] = SCRATCH >> 8; };
  st.put = (type, lane = 0, slot = 2) => {
    M[SCRATCH + 4] = 0; M[SCRATCH + 5] = type; M[SCRATCH + 6] = lane << 4 | slot;
    M[N.stream_ptr_lo] = SCRATCH + 4 & 255; M[N.stream_ptr_hi] = SCRATCH >> 8;
    Q.call_object_routine(N.object_start_routines, type, slot);
  };

  st.warp = (leg, at) => {
    const L = st.legs[leg], list = Q.word(Q.word(N.object_stream_tables + 2 * c) + 2 * leg), turns = Q.word(Q.word(N.bend_stream_tables + 2 * c) + 2 * leg);
    M[0x44DB] = 0x31 + leg; M[N.leg_number] = leg; M[N.leg_index] = 2 * leg;
    M[N.distance_hi] = at >> 8; M[N.distance_lo] = at;
    const i = L.objects.findIndex(r => r.at > at), k = L.bends.findIndex(b => b.at > at);
    const next = list + 3 * (i < 0 ? L.objects.length - 1 : i);
    M[N.object_stream_lo] = next; M[N.object_stream_hi] = next >> 8;
    const b = turns + 3 * (k < 0 ? L.bends.length : k);
    M[N.bend_stream_lo] = b; M[N.bend_stream_hi] = b >> 8;
    // the bends passed on the way, each step of them by the game's routine
    M[N.road_speed] = M[N.road_speed] || 1;
    for (const x of L.bends) { if (x.at > at) break; M[N.bend_pending] = x.size; while (M[N.bend_pending]) Q.apply_bend(); }
  };

  if (scene.ghost) st.wrap('test_hit_buggy', () => false);
  // ---- to the start line, and from there past the lights and the banner to the place asked for
  const until = f => { for (let i = 0; !f(); i++) { if (i > 900) throw new Error('the race did not start'); rt.runFrame(); } };
  until(() => st.racing && M[0xFFFF] !== 0x0C && rt.colour[0x10F] !== undefined && M[N.lights_left] && M[0x7F3F] === 0xFF && M[N.road_row] >= 0x48);
  if (!scene.line) {
    // the banner climbs as the buggy's first eight steps are taken, on the distance the course counts
    M[N.lights_left] = 1; M[N.light_timer] = 1;
    M[N.object_stream_lo] = SCRATCH & 255; M[N.object_stream_hi] = SCRATCH >> 8;
    st.setSpeed(150); st.setGear(true);
    until(() => { M[SCRATCH] = M[N.distance_lo] + 128; rt.input.joy = 0x1F & ~UP; return !M[N.start_banner_timer]; });
    st.warp(scene.leg || 0, scene.at || 0);
    // South's sea, on from the start of the race, ends for good with the first leg's water
    if (c === 4 && (scene.leg || scene.at > 1585)) M[N.water_colour_on] = 0xFF;
    st.setGear(!!scene.hi || (scene.speed || 0) > 165);
    st.setSpeed(scene.speed === undefined ? 150 : scene.speed);
    M[N.clock_frames] = M[N.clock_rates + M[N.clock_rate_course_offsets + c] + (scene.leg || 0)];
    st.setTime(scene.time === undefined ? 60 : scene.time);
    for (let i = 0; i < 4; i++) M[0x44DE + i] = 0x30;
    M[N.score_tens_to_add] = 0;
  }
  if (scene.auto !== null) st.auto = Object.assign({ speed: scene.speed === undefined ? 150 : scene.speed }, scene.auto);
  if (scene.setup) scene.setup(st);
  return st;
}
root.BuggyStage = { create, course, COURSES, UP, DOWN, LEFT, RIGHT, FIRE };
})(typeof window !== 'undefined' ? window : globalThis);
