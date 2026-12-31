'use strict';
// The races on How it works, Discoveries, Controls, Levels and Graphics, played in node: each scene
// (port/page/scenes-*.js) in its race (port/page/stage.js), with the outcome its page states. The races
// run the port, which port/test/ and test_play.js hold to the game's own code; this holds the pages to
// the port. build.py keeps the pages' copies of these files the same as the files.
//   node games/c64/buggy-boy/test_stages.js
const fs = require('fs'), path = require('path'), at = f => path.join(__dirname, f);
const lib = require('./port/test/lib.js');
for (const f of ['c64', 'collide']) require(path.join(lib.REPO, 'site/lib/' + f + '.js'));
require(at('port/src/core.js'));
for (const f of fs.readdirSync(at('port/src'))) require(at('port/src/' + f));
for (const f of ['runtime', 'cost', 'stage', 'things', 'scenes-how', 'scenes-discoveries', 'scenes-graphics']) {
  if (f === 'cost') globalThis.window = globalThis;
  require(at('port/page/' + f + '.js'));
}
const N = BuggyNames, S = BuggyScenes, stock = { ram: lib.memory(), cost: globalThis.BUGGY_COST };
let fails = 0;
const T0 = Date.now(), check = (ok, what) => { if (!ok) fails++; console.log((ok ? 'ok   ' : 'FAIL ') + what + ' (' + Math.round((Date.now() - T0) / 1000) + ' s)'); };
check(JSON.stringify(stock.cost) === JSON.stringify(JSON.parse(fs.readFileSync(at('port/cost.json'), 'utf8'))), 'port/page/cost.js holds port/cost.json');

// a scene with changes, and a view that only listens
function open(scene, change) {
  Object.assign(scene, change);
  const v = { said: '', say(t) { this.said = t.replace(/<[^>]*>/g, ''); }, restart() {} }, st = v.st = BuggyStage.create(stock, scene);
  if (scene.begin) scene.begin(st, v);
  v.go = (n, until) => { for (let i = 0; i < n; i++) { if (scene.tick) scene.tick(st, v); st.frame(true); if (scene.after) scene.after(st, v); if (until && until(st)) return i; } return n; };
  return v;
}
const reach = (v, scene, n = 1600) => v.go(n, st => scene.over(st)) < n;

// ---- a race begun part of the way is the race the game has got to by itself
{
  const far = BuggyStage.create(stock, { course: 0, at: 5, speed: 180, hi: true, ghost: true }), near = BuggyStage.create(stock, { course: 0, at: 700, speed: 180, hi: true, ghost: true });
  while (far.distance < 860) far.frame(true);
  while (near.distance < 860) near.frame(true);
  const same = [N.road_left_kerb_x, N.road_right_kerb_x, N.verge_left_line_x, N.verge_right_line_x].every(a => [0, 20, 40, 60].every(r => far.M[a + r] === near.M[a + r]));
  const things = st => [2, 3, 4, 5, 6, 7].map(k => st.M[N.slot_object_type + k]).join();
  check(same && things(far) === things(near) && far.M[N.bend_stream_lo] === near.M[N.bend_stream_lo], 'a race begun at step 700 is at 860 as one begun at 5: the road, the things on it and the next bend');
}
// ---- How it works
{
  const v = open(S.road); v.go(150);
  const off = r => (v.st.M[0x0490 + r] << 24) >> 24;
  check(off(0) > 24 && off(36) < 5 && off(71) === 0, 'a bend: ' + v.said);
  const far = v.st.M[N.road_left_kerb_x], near = v.st.M[N.road_left_kerb_x + 71]; v.st.stick(5); v.go(40);
  check(v.st.M[N.road_left_kerb_x] === far && Math.abs((v.st.M[N.road_left_kerb_x + 71] - near << 24) >> 24) > 8, 'steering moves the near end and leaves the far end');
}
{
  const v = open(S.stripes); v.go(40);
  const lines = S.stripes.lines(v.st), F = v.st.frame();
  const writes = F.writes.filter(w => w[2] === 0xD021 && w[0] > 178);
  check(lines.length === 13 && writes.length >= 12, 'the ground\'s background colour is written on ' + writes.length + ' lines below the first');
  const ink = v.st.M.slice(0x7400, 0x7F40); while (v.st.M[N.bend_now]) v.go(1);
  S.stripes.frozen = true; S.stripes.kept = null; const G = Object.assign({}, F, { writes: F.writes.slice() }); S.stripes.alter(G); S.stripes.frozen = false;
  check(G.writes.length === F.writes.length && ink.length === 0xB40, 'stopping the colours keeps every write');
}
for (const [i, times] of [[0, 8], [2, 8], [3, 6], [4, 4], [5, 4]]) {
  const v = open(S.thing, { kind: i }); let most = 0;
  v.go(420, () => { most = Math.max(most, S.thing.seen.length); });
  check(most === times || i === 2 && most >= 7, 'thing ' + i + ' goes through ' + most + ' pictures');
}
for (const [which, course, leg, from, blocked] of [[0, 0, 0, 715], [1, 1, 2, 935], [2, 0, 0, 1840], [3, 1, 0, 415], [4, 2, 0, 1488], [5, 0, 0, 2300]]) {
  const v = open(S.painted, { which, course, leg, at: from }); let stopped = false, sky = 1;
  const ok = v.go(1500, st => { if (st.M[N.buggy_stopped]) stopped = true; if (st.M[N.tunnel_in_stage] > 0x48) sky = Math.min(sky, st.M[N.sky_colour]); return S.painted.over(st); }) < 1500;
  check(ok && !stopped && (which !== 0 || sky === 0) && (which !== 1 || sky === 1) && (which > 1 && which < 4 || S.painted.changed > 200), 'painted ' + which + ': driven through by the driver, ' + S.painted.changed + ' cells recoloured');
  void blocked;
}
{ const v = open(S.finish), seen = new Set(); v.go(1500, st => { seen.add(v.said.slice(0, 9)); return st.done; }); check(v.st.done && seen.size === 4, 'the finish: the beam, GOAL!, the bonus screen and the end'); }
{
  const d = BuggyDrag.create(stock.ram); for (let i = 0; i < 500; i++) d.frame();
  const [lo, hi, both] = d.cars.map(c => c.way), v = d.cars.map(c => c.M[N.shown_speed]);
  check(both > lo + 60 && lo > hi + 60 && v[0] === 165 && v[2] === 226, 'ten seconds of the drag race: LO ' + Math.round(lo) + ' steps, HI ' + Math.round(hi) + ', both ' + Math.round(both));
}
// ---- Discoveries
for (const speed of [8, 12, 36, 40, 100]) {
  const v = open(S.creep, { speed }); let fifty = false;
  const ok = v.go(1600, st => { if (S.creep.hit && st.speed >= 48) fifty = true; return S.creep.over(st); }) < 1600;
  check(ok && fifty && S.creep.hit.from === speed, 'a wall at ' + speed + ' km/h: ' + v.said);
}
{ // and from the start line, the way a player would: up tapped to 12 km/h, into what stands by the road
  const st = BuggyStage.create(stock, { course: 0, line: true, auto: { speed: 12, heading: 0x40 } }); let was = 0, jump = 0;
  for (let i = 0; i < 6000 && !jump; i++) { was = st.speed; st.frame(true); if (st.speed > was + 5) jump = was; }
  let over = false; for (let i = 0; i < 60; i++) { st.frame(true); over = over || st.crashed; }
  check(jump > 8 && jump < 16 && over, 'from the start line at 12 km/h into the first thing at the side: ' + jump + ' to 50, and a crash');
}
{
  const a = open(S.jump, { log: true }), over = reach(a, S.jump); const flew = S.jump.flew && !S.jump.crash;
  const b = open(S.jump, { log: false }); reach(b, S.jump);
  check(over && flew && S.jump.crash && !S.jump.flew, 'the log lifts the buggy over the wall, and without it the wall is hit');
}
{
  const paid = [6, 16, 30, 60].map(gap => { const v = open(S.owed, { gap }), ok = reach(v, S.owed); return ok ? v.st.score - S.owed.first : -1; });
  check(paid.every((p, i) => !i || p >= paid[i - 1]) && paid[0] < 200 && paid[1] < 300 && paid[3] === 530, 'a flag 6, 16, 30 and 60 steps behind a 500 gate: ' + paid.join(', ') + ' points for both');
  const st = BuggyStage.create(stock, { course: 0, leg: 2, at: 1500, speed: 200, hi: true, ghost: true }); let owed = 0, was = 0;
  for (let i = 0; i < 400 && !owed; i++) { was = st.M[N.score_tens_to_add]; st.frame(true); if (was > 5 && st.M[N.score_tens_to_add] < 4) owed = was; }
  check(owed > 10, 'on Offroad\'s third leg the flag after the 500 gate finds ' + 10 * owed + ' points still owed');
}
{ // the last checkpoint on TIME 0 finishes the course
  const st = BuggyStage.create(stock, { course: 1, leg: 4, at: 2690, speed: 200, hi: true, ghost: true, time: 1 }); st.M[N.clock_frames] = 30; let zero = 0;
  for (let i = 0; i < 600 && !st.M[N.goal_message_state]; i++) { if (!st.time) zero = 1; st.frame(true); }
  check(zero && st.M[N.goal_message_state], 'the fifth checkpoint reached on TIME 0 finishes the course');
}
{ const v = open(S.sea); v.go(60); const c = [20, 22, 24].map(r => v.st.rt.colour[40 * r + 38] & 15); check(c.every(x => x === 3), 'type $26 lays the sea on Offroad'); }
{
  const out = [100, 196, 226].map(speed => { const v = open(S.coast, { speed }); reach(v, S.coast); return S.coast.through ? v.st.time : 0; });
  check(out[0] === 0 && out[1] > 60 && out[2] > 60, 'TIME 0 at 100, 196 and 226 km/h: ' + out.join(', ') + ' units after the checkpoint');
}
for (let course = 0; course < 5; course++) {
  const L = BuggyStage.course(stock.ram, course);
  check(L[3].from === L[1].from && L[4].from === L[2].from && L[3].turns === L[1].turns && L[4].turns === L[2].turns, BuggyStage.COURSES[course] + '\'s legs 4 and 5 read the lists of 2 and 3');
}
{
  const a = open(S.leg2), b = open(S.leg4); let apart = 0;
  for (let i = 0; i < 500; i++) { a.go(1); b.go(1); for (let k = 0; k < 8; k++) for (const t of [N.race_sprite_x, N.race_sprite_y, N.race_sprite_shape]) if (a.st.M[t + k] !== b.st.M[t + k]) apart++; }
  check(!apart && a.st.distance > 300, 'legs 2 and 4 side by side, the same sprites on each of 500 frames');
}
{ const v = open(S.bonus); v.go(1500, st => st.done); check(S.bonus.shown === 26000 + 1500 + 250 * 12 && S.bonus.paid - S.bonus.shown === 10 * (55 + 12), 'the bonus screen: ' + v.said); }
for (const [k, what] of [['STOP', 'Paused'], ['N', 'Paused'], ['RETURN', 'Given up'], ['W', 'Given up'], ['SPACE', 'Racing']]) {
  const v = open(S.keys); v.go(20); S.keys.tap(k); v.go(30);
  check(v.said.startsWith(what), k + ': ' + v.said);
}
{ // a joystick in port 1, on the game's own code
  const m = lib.boot(), v = lib.view(m), p = lib.player({ course: 0 }, 3); let n = 0, t = 0;
  for (; t < 2500 && !(n && m.ram[N.time_left] === 0); t++) { p(v); if (m.ram[0xFFFF] !== 0x0C && !m.ram[N.lights_left] && m.ram[N.shown_speed] > 40) { n++; m.joy1 = 0x1D; } m.runCycles(lib.FRAME); }
  check(n > 0 && n < 6, 'a joystick in port 1 pushed down ends the race, on the game\'s own code');
}
{ const v = open(S.units); v.go(500); check(/took off 1[23]\. A unit here lasts 36 frames, or 0\.72/.test(v.said), v.said); }
{
  const v = open(S.flags), order = S.flags.order(v.st), said = [];
  for (const t of [order[1], ...order]) { S.flags.next = t; v.go(70); said.push(v.said); }
  check(/out of turn/.test(said[0]) && /1 of 5/.test(said[1]) && /4 of 5/.test(said[4]) && /2,000/.test(said[5]), 'the flags: ' + said.map(s => s.slice(0, 34)).join(' | '));
}
// ---- Graphics, Levels, Controls
for (const [i, name] of [[2, 'jump_stage'], [3, 'two_wheels'], [4, 'crash_count'], [5, 'kerb_ride_state'], [6, 'buggy_stopped'], [7, 'buggy_stopped']]) {
  S.moves.which = i; const m = BuggyMoves[i], v = open(S.moves, Object.assign({ bare: false }, m.set)); S.moves.t = 0; let n = 0;
  v.go(m.frames - 2, st => { if (st.M[N[name]]) n++; });
  check(n > 60, m.name + ': ' + n + ' of its ' + m.frames + ' frames');
}
{
  const v = open(S.other); let least = 0, jump = 0, last = 1;
  v.go(1500, st => { const x = S.other.side(st); if (x > 100 && last < -100) jump = 1; last = x; least = Math.min(least, x); return jump; });
  check(jump && least <= -121 && !S.other.touched, 'the other buggy, followed: ' + -least + ' pixels to the left, then to the right');
}
{
  const missing = [];
  for (let c = 0; c < 5; c++) for (const t of new Set(BuggyStage.course(stock.ram, c).flatMap(l => l.objects.map(r => r.type)))) {
    const k = BuggyThings.TYPES[t];
    if (!k) missing.push(t); else if (k.group === 'road' && t !== 0x1B && t !== 0x1D && BuggyThings.grow(stock.ram, c, t).steps.length !== 59) missing.push(c + ':' + t);
  }
  const never = Object.keys(BuggyThings.TYPES).filter(t => ![0, 1, 2, 3, 4].some(c => BuggyStage.course(stock.ram, c).some(l => l.objects.some(r => r.type === +t))));
  check(!missing.length && never.join() === '38', 'every type on the lists has a name and its pictures, and type $26 alone is on none');
}
{ const v = open(S.stick); v.st.stick(5); v.go(60); check(v.st.M[N.stick_direction] === 0 && /sharp left/.test(v.said), v.said); }
console.log(fails ? 'FAIL: ' + fails : 'ok');
process.exit(fails ? 1 : 0);
