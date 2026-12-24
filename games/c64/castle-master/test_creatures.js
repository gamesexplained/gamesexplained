#!/usr/bin/env node
// Holds the Graphics tab's dragon and spirits (graphics.html's block cm-creatures) to the game, as
// the page's port plays it (play.html, itself held to the game's code by test_play.js and
// port/test). The port goes from the loader's jump into the Wilderness. Then:
// - in every room of the castle that has a spirit, the player is put in front of it and to one side
//   of it, the spirit is up as its script puts it up, and the game draws the view. The page's
//   castleCreatures, from the same place and angles, must draw the same objects, and its faces
//   painted in the C64's pixels must be the game's own buffer but for a few pixels at the faces'
//   edges, where the game rounds as it goes and the page does not;
// - the page's records for the room must be the objects that the game has visible there;
// - in the Dragon's Lair, rocks are thrown with the joystick's fire button. With 19 spirits destroyed
//   a rock in the dragon's face leaves its count of hits (variable 23) alone. With 20, one in an eye
//   (object 17) does too, each one in the face (object 9) adds 1, and the 21st hides every object
//   the page calls the dragon, makes the spirits destroyed 21 and scores 75,000.
// It exits 1 on any difference.
//   node games/c64/castle-master/test_creatures.js
const path = require('path');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const g = game(__dirname);
globalThis.window = globalThis;                    // the page's scripts hand over on window
g.lib('c64'); g.lib('sid'); g.lib('cpu6502');
const page = g.read('play.html');
for (const m of page.matchAll(/^\/\* (port\/\S+\.js) \*\/$/gm)) g.run('play.html', m[1], 'CMPort');
const cost = JSON.parse(/^window\.CM_COST = (.*);$/m.exec(page)[1]);
const data = JSON.parse(/<script type="application\/json" id="cm-data">([^<]*)<\/script>/.exec(page)[1]);
const { castleCreatures, castleTurn, CASTLE_KINDS } = g.run('graphics.html', 'cm-creatures', 'castleCreatures', 'castleTurn', 'CASTLE_KINDS');
g.sameBlock('cm-music');
const C = castleCreatures(g.listing().ram), STEP = Math.PI / 36;
let bad = 0;
const want = (ok, ...w) => { if (!ok) { bad++; console.log('FAIL', ...w); } };

const count = (k) => C.list.filter((s) => s.kind === k).length;
want(C.list.length === 21, C.list.length + ' spirits, not 21');
want([count('bat'), count('rat'), count('ghost'), count('roof'), count('dragon')].join() === '4,4,11,1,1', 'the shapes are shared out', count('bat'), count('rat'), count('ghost'), count('roof'), count('dragon'));

const rt = CMPage.create({ data, cost }), P = rt.P, M = rt.M;
const run = (n, keys = []) => { rt.input.keys = new Set(keys); for (let i = 0; i < n; i++) rt.runFrame(); };
const tap = (k, hold, after) => { run(hold, [k]); run(after); };
run(60); tap('1', 6, 54); tap('RETURN', 6, 54); tap('2', 6, 54); tap('RETURN', 6, 454); tap('SPACE', 6, 300);
want(M[0x2429] === 1, 'after the opening the area is', M[0x2429], 'and not the Wilderness');
const st = CMModern.attach(rt), draw = P.DRAW_SORTED_VISIBLE_QUEUE;
let last = null;
P.DRAW_SORTED_VISIBLE_QUEUE = function (r) { const v = draw.call(this, r), pic = st.pending; last = { pic, buf: M.slice(pic.buffer, pic.buffer + 3600) }; return v; };

const record = (id) => { M[0x105C] = id; P.FIND_OBJECT_BY_ID({ a: 0, x: 0, y: 0 }); return M[0x7C] | M[0x7D] << 8; };
function enter(area, entrance) {
  M[0x1047] = M[0x2429]; M[0x2429] = area; M[0x1066] = entrance;
  P.ENTER_DESTINATION_AREA({});
  M[0x2455] = 16; M[0x246A] = 32;                  // strength, and the spirits' clock, as a game starts
}
// the player put somewhere (the records' units) looking some way (steps), and the view drawn
function stand(x, y, z, yaw, pitch) {
  [x, y, z].forEach((v, k) => { const w = Math.round(v * 64); M[0x2407 + 2 * k] = w & 255; M[0x2408 + 2 * k] = w >> 8; });
  M[0x2411] = (yaw + 72) % 72; M[0x2410] = (pitch + 72) % 72;
  last = null;
  // the redraw asked for until it comes, since a pass clears the asking as it starts; no drop to the floor
  for (let i = 0; i < 300 && !last; i++) { M[0x1059] = 0xFC; M[0x105A] = 0xFF; M[0x1087] = 0; rt.runFrame(); }
  return last;
}

// ---- every spirit in its room
let views = 0, worst = 0, sum = 0;
for (const s of C.list) {
  const ids = CASTLE_KINDS[s.kind].ids, all = [...new Set(C.list.filter((q) => q.area === s.area).map((q) => q.kind))].flatMap((k) => CASTLE_KINDS[k].ids);
  const recs = C.records(s.area, all), own = recs.filter((o) => ids.includes(o[7]));
  want(own.length === ids.length, 'area', s.area, s.kind, own.length, 'of its', ids.length, 'objects');
  const mid = [0, 1, 2].map((k) => (Math.min(...own.map((o) => o[1 + k])) + Math.max(...own.map((o) => o[1 + k] + o[4 + k]))) / 2);
  const back = { dragon: 34, ghost: 24, bat: 18, rat: 10, roof: 10 }[s.kind];
  for (const turn of [0, 0.6]) {
    enter(s.area, 174); run(60);
    // up, as the global scripts put it up on the player's first move ($9D44) and a shot at the Courtyard's object 30 does
    for (const id of all) M[record(id)] &= 0xBF;
    const e = [mid[0] - Math.sin(turn) * back, s.kind === 'roof' ? 58 : Math.max(mid[1], 6), mid[2] - Math.cos(turn) * back];
    const v = stand(...e, Math.round(turn / STEP), Math.round(Math.atan2(e[1] - mid[1], back) / STEP));
    if (!v) { want(false, 'area', s.area, s.kind, 'was not drawn'); continue; }
    views++;
    const pose = v.pic.pose, eye = [pose.x, pose.y, pose.z], seen = v.pic.objects.filter((o) => (o[0] & 15) && (o[0] & 15) !== 2 && !(o[0] & 0x40)).map((o) => o[7]).sort((a, b) => a - b);
    const mine = recs.filter((o) => (o[0] & 15) !== 2).map((o) => o[7]).sort((a, b) => a - b);
    want(seen.join() === mine.join(), 'area', s.area, 'visible in the game', seen.join(), 'on the page', mine.join());
    // the page's faces in the game's pixels, with the game's own background, against its buffer
    const scene = C.faces(recs, eye, castleTurn(pose.yaw * STEP, pose.pitch * STEP)), sky = CMModern.scene(P, v.pic);
    want(ids.some((id) => scene.some((o) => o.id === id)), 'area', s.area, s.kind, 'is not in the page\'s view');
    const buf = CMModern.paintBuffer({ pic: v.pic, objects: scene, s: sky.s, yaw: sky.yaw });
    let d = 0;
    for (let i = 0; i < 3600; i++) for (let q = 0; q < 8; q += 2) if (((buf[i] ^ v.buf[i]) >> q) & 3) d++;
    sum += d; worst = Math.max(worst, d);
    want(d < 14400 * 0.06, 'area', s.area, s.kind, 'turned', turn, 'differs in', d, 'of 14400 pixels');
    if (process.env.CM_VERBOSE) console.log(s.area, s.kind, turn, d);
  }
}
want(sum < views * 14400 * 0.03, 'the views differ in', sum, 'pixels of', views * 14400);

// ---- the dragon's hits
enter(21, 174); run(60); M[0x243C] &= ~0x20;
stand(63, 12, 20, 0, -3); run(100);
const hits = () => M[0x2438 + 23], score = () => M[0x2442] | M[0x2443] << 8 | M[0x2444] << 16;
// a rock at a point of the view, 0-119 each way, y up: what it hit, once the game says a shot landed
function rock(x, y) {
  for (let tries = 0; tries < 4; tries++) {
    M[0x2467] = 0xFF; M[0x2465] = x; M[0x2466] = y; M[0x2455] = 16;
    rt.input.joy = 0xEF;
    let hit = 0;
    for (let i = 0; i < 400 && !M[0x1084]; i++) rt.runFrame();
    hit = M[0x1082]; rt.input.joy = 0xFF;
    run(150);
    if (hit) return hit;
  }
  return 0;
}
const before = score();
M[0x2454] = 19;
want(rock(60, 80) === 9 && hits() === 0, 'with 19 spirits destroyed a rock in the face counted', hits());
M[0x2454] = 20;
want(rock(48, 99) === 17 && hits() === 0, 'a rock in the eye counted', hits());
for (let n = 1; n <= 21; n++) {
  want(!(M[record(9)] & 0x40), 'the dragon is gone after', n - 1, 'hits');
  want(rock(60, 80) === 9 && hits() === n, 'hit', n, 'leaves the count at', hits());
}
for (const id of CASTLE_KINDS.dragon.ids) want(M[record(id)] & 0x40, 'object', id, 'of the dragon is still there');
want(M[0x2454] === 21, 'the spirits destroyed are', M[0x2454]);
want(score() - before === 75000, 'the dragon scored', score() - before);

console.log(`${views} views of the ${C.list.length} spirits in their rooms, ${(100 - 100 * sum / (views * 14400)).toFixed(1)} % of the game's pixels, the worst ${worst} of 14400 off; the dragon after 21 hits in the face`);
console.log(bad ? 'FAIL: ' + bad : 'ok');
process.exit(bad ? 1 : 0);
