// The stage the demonstrations play on: the port (port/src) on the Play page's machine
// (port/page/runtime.js), started in a scene of the page's own instead of at the options screen, so
// that a trap, a fight or a plan is the game's own code at work, seen close up. It runs in a page and
// in node (../../test_stage.js); only SpyStage.mount touches the page.
//
//   const st = SpyStage.create(ram, { level, players, iq, seed, show, setup, script, each, program })
//     ram       the listing's 64 KB (C64.load('listing.json').ram)
//     level     1-8 (1); players 2 (default: both spies follow their sticks) or 1 (the computer plays
//               the black spy, at iq 1-5); seed  the random numbers' start, so a scene always runs alike
//     show      true: the airport's door is there from the start
//     setup(st) once the embassy is built and before the first pass: the place to arrange the scene
//     script    function*(st), one step a frame: it moves the sticks (st.walk, st.press, st.wait)
//     each(st)  after every frame
//     program   'demo': the game's own demonstration, from its recorded moves; 'record': a game in the
//               demonstration's embassy with the recorder that made it switched on, writing over them
//   st.frame()              one frame of the game: true until it has ended (st.ended)
//   st.stick[x]             the ways and fire held for spy x, 0 white, 1 black: up 1 down 2 left 4 right 8 fire 16
//   st.spies(white, black)  puts them somewhere: { room, across -25..25, depth 0..24, facing, held }
//   st.room(r, { colour, furniture: [{ wall, at, type, contents, trap }], doors: [{ slot, to, at, open, trap }] })
//                           lays room r out afresh; a door is made on both its sides
//   st.score(x), st.seconds(x)   a spy's score, below zero too, and the seconds on his clock
//   st.picture(px, view)    the screen's 320 by 200 as colour numbers, from the game's memory and the
//                           video chip's registers (view 'clean': the rooms as kept without the spies)
//
// Pictures and memory are compared with the site's model of the video chip by test_stage.js.
(function (root) {
'use strict';
const b64 = a => { if (typeof Buffer !== 'undefined') return Buffer.from(a).toString('base64'); let s = ''; for (let i = 0; i < a.length; i += 8192) s += String.fromCharCode.apply(null, a.subarray(i, i + 8192)); return btoa(s); };
const UP = 1, DOWN = 2, LEFT = 4, RIGHT = 8, FIRE = 16, W = 320, H = 200;
// Ten of the spies' shapes the listing's moment of play had mirrored, and bytes play had written over
// (port/test/lib.js): turned back, so the start is the disk's
const TURNED = [13, 14, 15, 16, 47, 48, 49, 50, 51, 52], LEFT_OVER = [16, 255, 31, 23, 108, 62, 1, 1, 75, 17];
function start(listing) {
  const ram = Uint8Array.from(listing), rev = v => (v & 3) << 6 | (v & 12) << 2 | (v & 48) >> 2 | v >> 6;
  for (const s of TURNED) {
    const a = ram[0xB9E8 + s] | ram[0xBA2A + s] << 8, w = (ram[0xBA6C + 2 * s] >> 2) + 1, rows = ram[0xBA6D + 2 * s] + 1;
    for (let r = 0; r < rows; r++) ram.set(Array.from(ram.subarray(a + r * w, a + r * w + w), rev).reverse(), a + r * w);
  }
  ram[0x6637] = 0; ram.set(LEFT_OVER, 0xCFF6);
  for (const [a, b] of [[0x02, 0x900], [0x2E00, 0x4000], [0x6000, 0x6600], [0xE000, 0xF700], [0xFC00, 0xFFFA]]) ram.fill(0, a, b);
  return ram;
}
function machine(ram) {
  const vic = new Array(64).fill(0);
  vic[0x11] = 0x1B; vic[0x16] = 0xC8; vic[0x18] = 0x15; vic[0x20] = vic[0x21] = 1;
  return { ram: b64(ram), colour: b64(new Uint8Array(1024)), vic, cmp: 0, latch: 0, enable: 0, pra: 0x7F, ddra: 0xFF, ddrb: 0, pra2: 0x3F, ddra2: 0x3F, lastLine: -1, cpu: { pdir: 0x2F, pdata: 0x37, p: 4, cycles: 0 } };
}

// the scene under way when a port is made: its program takes the place of the options screen
let making = null;
(root.SpyGroups = root.SpyGroups || {}).stage = P => {
  const scene = making;
  if (!scene) return;
  const { M, V, T } = P, o = scene.o, monitorOff = P.monitor_off;
  P.options_screen = function* () {
    for (const h of [0, 1]) { M[V.host] = h; for (const w of monitorOff()) if (w === null) yield; }   // its waits passed over
    if (o.program) M[V.demo_mode] = o.program === 'demo' ? 0xFF : 1; else {
      M[V.opt_level] = o.level || 1; M[V.opt_players] = o.players || 2; M[V.opt_iq] = o.iq || 3; M[V.opt_hide] = o.show ? 2 : 1;
      M[V.demo_mode] = 0;
    }
    for (const w of P.options_done()) if (w === null) yield;
  };
  const seed = P.seed_random;
  P.seed_random = function* () {
    if (o.program) return yield* seed.call(P);
    yield* seed.call(P);
    let s = (o.seed || 1) * 2654435761 >>> 0;
    for (let i = 0; i < 5; i++) { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; M[V.rnd + i] = s >>> 8; }
  };
  P.main = function* () {
    yield* P.start_up();
    try {
      yield* P.new_game();
      scene.begin();
      for (;;) yield* P.main_loop();
    } catch (e) { if (e !== P.RESTART) throw e; }
    scene.st.ended = true;
    for (;;) yield { cp: 0x66DC, own: 5000 };
  };
};

function create(listing, o = {}) {
  const scene = { o, st: null, begin: null };
  making = scene;
  let rt;
  try { rt = root.SpyPage.create({ data: machine(start(listing)), cost: root.SPY_COST }); } finally { making = null; }
  rt.frameAt(rt.frame).keep.reads = new Uint8Array(65536);   // no picture is asked of the beam, so memory is not compared line by line
  const { M, P } = rt, { V, T } = P;
  const st = {
    rt, M, P, V, T, o, stick: [0, 0], frames: 0, ended: false, ready: false, note: '', data: {}, keys: rt.input.keys,
    frame() {
      if (st.ended) return false;
      if (script && !scriptDone) scriptDone = script.next().done;
      rt.input.joy = 0x1F & ~st.stick[0]; rt.input.joy1 = 0x1F & ~st.stick[1];
      last = rt.runFrame(); st.frames++;
      if (o.each) o.each(st);
      return !st.ended;
    },
    get idle() { return scriptDone; },
    run(f) { script = f(st); scriptDone = false; },   // a new script from now on
    stop() { if (!scriptDone) { script = null; scriptDone = true; st.stick[0] = st.stick[1] = 0; } },
    rec: r => M[T.room_rec_lo + r] | M[T.room_rec_hi + r] << 8,
    links: r => Array.from({ length: 6 }, (_, s) => M[st.rec(r) + M[T.rec_door_link + s]]),
    noItems() { for (let i = 0; i < 5; i++) { M[V.item_room + i] = 0x60; M[V.item_place + i] = 0; } },   // the five items out of the way
    room: (r, d) => layRoom(st, r, d), spies: (a, b) => placeSpies(st, a, b), picture: (px, v) => picture(st, last, px, v),
    score(x) { const bcd = v => (v >> 4) * 10 + (v & 15), n = bcd(M[V.score_hi + x]) * 100 + bcd(M[V.score_lo + x]); return M[V.score_neg + x] ? n - 10000 : n; },
    setScore(x, n) { const v = n < 0 ? n + 10000 : n, b = k => (k / 10 | 0) << 4 | k % 10; M[V.score_neg + x] = n < 0 ? 0x80 : 0; M[V.score_hi + x] = b(v / 100 | 0); M[V.score_lo + x] = b(v % 100); },
    seconds: x => { const bcd = v => (v >> 4) * 10 + (v & 15); return bcd(M[V.minutes + x]) * 60 + bcd(M[V.seconds + x]); },
    setClock(x, s) { const b = k => (k / 10 | 0) << 4 | k % 10; M[V.minutes + x] = b(s / 60 | 0); M[V.seconds + x] = b(s % 60); M[V.frames + x] = 0x50; P.draw_clock(x); },
    owes: x => (M[V.penalty + x] & 0x80 ? M[V.penalty + x] & 0x7F : 0),
    // ---- for a script: each is a generator, used with yield*
    *wait(n) { for (let i = 0; i < n; i++) yield; },
    *until(f, most = 900) { for (let i = 0; i < most && !f(); i++) yield; },
    // walks spy x to a place in his room, across first unless deep is true
    *walk(x, across, depth, deep = false, most = 600) {
      const sg = v => (v & 0x80 ? v - 256 : v);
      for (const way of deep ? 'da' : 'ad') {
        let was = null, still = 0;
        for (let i = 0; i < most; i++) {
          const d = way === 'a' ? across - sg(M[V.across + x]) : depth - M[V.depth + x];
          if (Math.abs(d) < 2 || M[V.action + x] || M[V.stun + x]) break;
          st.stick[x] = way === 'a' ? (d > 0 ? RIGHT : LEFT) : (d > 0 ? DOWN : UP);
          const at = M[V.across + x] + ',' + M[V.depth + x] + ',' + M[V.room + x];
          if (at === was) { if (++still > 30) break; } else { was = at; still = 0; }
          yield;
        }
        st.stick[x] = 0;
        yield* st.wait(5);
      }
    },
    // holds the ways and fire in bits for n frames, then lets go for as long
    *press(x, bits, n = 9, after = 9) { st.stick[x] = bits; yield* st.wait(n); st.stick[x] = 0; yield* st.wait(after); },
    // opens spy x's trapulator and takes button b: 0 bomb, 1 spring, 2 water bucket, 3 time bomb, 4 gun, 5 map
    *trapulator(x, b) {
      for (let i = 0; i < 12 && M[V.trapulator + x] < 0x80; i++) yield* st.press(x, FIRE);
      yield* st.until(() => M[V.trapulator + x] === 0x82, 200);
      const col = b >> 1, row = b & 1;
      while (M[0x202 + x] !== row) { st.stick[x] = DOWN; const was = M[0x202 + x]; yield* st.until(() => M[0x202 + x] !== was, 60); st.stick[x] = 0; yield* st.wait(8); }
      while (M[0x200 + x] !== col) { st.stick[x] = RIGHT; const was = M[0x200 + x]; yield* st.until(() => M[0x200 + x] !== was, 60); st.stick[x] = 0; yield* st.wait(8); }
      yield* st.wait(10);
      st.stick[x] = FIRE; yield* st.until(() => M[V.trapulator + x] < 0x80, 90); st.stick[x] = 0; yield* st.wait(10);
    },
  };
  let script = null, scriptDone = true, last = null;
  scene.st = st;
  scene.begin = () => { st.ready = true; if (o.setup) o.setup(st); };
  for (let i = 0; i < 900 && !st.ready; i++) rt.runFrame();
  if (!st.ready) throw new Error('the scene never began');
  // the time the arranging took is paid and both monitors are drawn, once each spy has had four turns
  for (let i = 0, turns = 0, was = -1; i < 200 && turns < 8; i++) { last = rt.runFrame(); if (M[V.spy] !== was) { was = M[V.spy]; turns++; } }
  if (o.script) { script = o.script(st); scriptDone = false; }
  return st;
}

// ---- arranging a scene, in the game's own records
const WALL = { left: 0, right: 1, back: 2 };
function layRoom(st, r, d) {
  const { M, T, V } = st, at = st.rec(r), put = (f, i, v) => { M[at + M[f + i]] = v; };
  if (d.colour !== undefined) put(T.rec_colour, 0, d.colour);
  if (d.doors) {
    for (let s = 0; s < 6; s++) { put(T.rec_door_link, s, 0xFF); put(T.rec_door_flags, s, 4); put(T.rec_door_place, s, 0x80); }
    for (const q of d.doors) {
      const s = q.slot, back = [1, 0, 3, 2, 5, 4][s], p = q.at || 0, place = M[(s < 2 ? T.door_place_side : T.door_place_back) + p], far = st.rec(q.to), open = q.open ? 0x80 : 0, trap = (q.trap || 0) << 4;
      put(T.rec_door_link, s, q.to | open); put(T.rec_door_flags, s, p | trap); put(T.rec_door_place, s, place);
      if (q.to === r) continue;                    // the airport's door leads nowhere else
      M[far + M[T.rec_door_link + back]] = r | open; M[far + M[T.rec_door_flags + back]] = p | trap; M[far + M[T.rec_door_place + back]] = place;
    }
    for (const n of new Set([r, ...d.doors.map(q => q.to)])) marks(st, n);
  }
  if (d.furniture) {
    put(T.rec_furn_count, 0, d.furniture.length);
    d.furniture.forEach((f, i) => {
      const wall = WALL[f.wall], rec = M[T.furniture_rec_lo + f.type] | M[T.furniture_rec_hi + f.type] << 8;
      put(T.rec_furn_type, i, f.type);
      put(T.rec_furn_across, i, wall < 2 ? M[rec] : f.at); put(T.rec_furn_depth, i, wall < 2 ? f.at : M[rec]);
      put(T.rec_furn_contents, i, f.contents === undefined ? M[T.furniture_contents + f.type] : f.contents);
      put(T.rec_furn_trap, i, f.trap ? f.trap | 0x80 : 0);
    });
  }
}
function marks(st, r) {
  const { M, P, T } = st, at = st.rec(r), floor = M[7];
  M[7] = 0;
  P.room_ptr_x(r);
  for (let s = 0; s < 6; s++) M[at + M[T.rec_door_mark + s]] = P.door_screen_pos(s, M[at + M[T.rec_door_place + s]]) & 0xFC;
  M[7] = floor;
}
function placeSpies(st, ...who) {
  const { M, P, V, T } = st;
  const both = who[0].room === who[1].room;
  for (let x = 0; x < 2; x++) {
    const w = who[x];
    M[V.room + x] = w.room; M[V.across + x] = w.across || 0; M[V.depth + x] = w.depth === undefined ? 12 : w.depth;
    M[V.facing + x] = w.facing === undefined ? 1 : w.facing; M[V.height + x] = 0;
    M[V.held + x] = w.held === undefined ? 0xFF : w.held;
    M[V.floor + x] = M[T.floor_line + (both ? 0 : x)]; M[V.map_page + x] = both ? 0 : x;
    M[V.box_left + x] = M[V.box_right + x] = 0x0E; M[V.box_top + x] = M[V.box_bottom + x] = M[V.depth + x] + M[V.floor + x];
    M[0xEF20 + 0x30 * x + w.room] = 1;
  }
  M[V.spy] = 1; M[V.other] = 0;
  if (both) {
    M[V.host] = 0; M[V.front] = M[V.front_was] = M[V.depth] < M[V.depth + 1] ? 1 : 0;
    P.draw_room(0); P.restore_room(0); P.save_both_backdrops(); M[V.recopy] = 0; P.copy_shared_backdrop();
  } else { M[V.host] = M[V.front] = M[V.front_was] = 0xFF; P.draw_room(0); P.draw_room(1); }
}

// ---- the picture: the bitmap at $4000 with the matrix at $6000 and colour RAM, each half in its
// background colour, and the eight sprites as each half's interrupt set them
const SPLIT = 100;                                 // the line of the picture where the lower half begins
function picture(st, F, px, view) {
  const { M, rt, V } = st, C = rt.colour, R = [F.vic.slice(), null];
  px = px || new Uint8Array(W * H);
  // the registers in force in each half: those written by a third of the way down it
  let half = 0;
  for (const [line, , a, v] of F.writes) {
    if (line >= 145 && !half) { half = 1; R[1] = R[0].slice(); }
    if (a >= 0xD000 && a < 0xD02F && line >= 12 && !(half ? line >= 200 : line >= 100)) R[half][a - 0xD000] = v;
  }
  if (!R[1]) R[1] = R[0].slice();
  for (let row = 0; row < 25; row++) for (let col = 0; col < 40; col++) {
    const i = 40 * row + col, m = M[0x6000 + i], c1 = m >> 4, c2 = m & 15, c3 = C[i] & 15;
    let from = 0x4000 + 8 * i;
    if (view === 'clean') {
      const top = row >= 2 && row <= 10, low = row >= 14 && row <= 22;
      if ((top || low) && col >= 2 && col < 27) from = 0x2E00 + 0x900 * (low ? 1 : 0) + 256 * (row - (low ? 14 : 2)) + 16 + 8 * (col - 2);
    }
    for (let l = 0; l < 8; l++) {
      const b = M[from + l], y = 8 * row + l, bg = R[y < SPLIT ? 0 : 1][0x21] & 15;
      let p = y * W + 8 * col;
      for (let s = 6; s >= 0; s -= 2) { const v = b >> s & 3, c = v ? (v === 1 ? c1 : v === 2 ? c2 : c3) : bg; px[p++] = c; px[p++] = c; }
    }
  }
  if (view === 'clean' || view === 'bitmap') return px;
  for (let h = 0; h < 2; h++) for (let n = 7; n >= 0; n--) {
    const r = R[h];
    if (!(r[0x15] >> n & 1)) continue;
    const sx = (r[2 * n] | (r[0x10] >> n & 1) << 8) - 24, sy = r[2 * n + 1] - 50, a = 0x4000 + 64 * M[0x63F8 + n];
    for (let y = Math.max(sy, h ? SPLIT : 0); y < Math.min(sy + 21, h ? H : SPLIT); y++) for (let i = 0; i < 24; i++) {
      const X = sx + i;
      if (X < 0 || X >= W) continue;
      const v = M[a + 3 * (y - sy) + (i >> 3)] >> (6 - (i & 6)) & 3;
      if (v) px[y * W + X] = (v === 1 ? r[0x25] : v === 2 ? r[0x27 + n] : r[0x26]) & 15;
    }
  }
  return px;
}
// One room of the embassy, with nobody in it, as the game draws it in the upper monitor: 200 by 72
// colour numbers. A port of its own draws it, on a copy of the scene's memory, so the scene never knows
function roomPicture(st, r, px) {
  const D = st.painter = st.painter || (() => { const M = st.M.slice(); return { M, P: root.SpyPort.makePort(M, {}) }; })();
  const { M, P } = D, { V, T } = st;
  if (!D.ready) { D.ready = true; for (const k of ['read', 'write', 'vicRead', 'vicWrite', 'sidRead', 'sidWrite', 'colourRead', 'colourWrite']) P.io[k] = () => 0; }
  M.set(st.M.subarray(0xE000, 0xE600), 0xE000); M[V.exit_room] = st.M[V.exit_room];
  M[V.host] = 0xFF; M[V.floor] = M[T.floor_line]; M[V.map_page] = 0; M[V.room] = r; M[V.guard] = 0;
  P.draw_room(0);
  const bg = M[V.colour];
  px = px || new Uint8Array(200 * 72);
  for (let row = 0; row < 9; row++) for (let col = 0; col < 25; col++) for (let l = 0; l < 8; l++) {
    const b = M[0x2E10 + 256 * row + 8 * col + l], m = M[0x6000 + 40 * (row + 2) + col + 2];
    let p = (8 * row + l) * 200 + 8 * col;
    for (let s = 6; s >= 0; s -= 2) { const v = b >> s & 3, c = v ? (v === 1 ? m >> 4 : v === 2 ? m & 15 : 0) : bg; px[p++] = c; px[p++] = c; }
  }
  return px;
}
// Embassies by the hundred: the scene's level built again and again by the game's own build_embassy, on
// a port and a memory of its own. roll() gives the rooms of the five things, the briefcase first
function roller(st) {
  const M = st.M.slice(), P = root.SpyPort.makePort(M, {}), { V } = st;
  for (const k of ['read', 'write', 'vicRead', 'vicWrite']) P.io[k] = () => 0;
  return () => { P.build_embassy(); return M.slice(V.item_room, V.item_room + 5); };
}
root.SpyStage = { roller, create, start, picture, roomPicture, UP, DOWN, LEFT, RIGHT, FIRE, W, H, SPLIT };
})(typeof window !== 'undefined' ? window : globalThis);
