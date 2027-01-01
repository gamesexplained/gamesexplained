'use strict';
// The driving on How it works against the game's own routines, run on the listing's bytes in the kit's
// 6502: the computer driver's stick for 40,000 random states and the edges of every comparison
// (src/robo.js against computer_driver), and a frame of steering for every speed across the road and
// every stick (step_controls_ready and step_steering_centres), two cars touching (test_car_crash), and a car
// touching the traffic (test_traffic_crash).
const path = require('path'), assert = require('assert');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const { CPU } = require(path.resolve(__dirname, '../../../kit/cpu/cpu6502.js'));
const g = game(__dirname), L = g.listing(), S = n => { const a = L.sym(n); assert(a !== undefined, n); return a; };
const { Robo } = g.run('how-it-works.html', 'src/robo.js', 'Robo');
const cpu = new CPU(L.ram.slice(), { port: 0x35, io: { read: () => 0, write() {} } }), m = cpu.m || cpu.mem;
let seed = 7; const rnd = n => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) % n; };
const A = Object.fromEntries(['pits_used_2', 'drawn_bend_2', 'front_left_wear_2', 'rear_left_wear_2', 'front_right_wear_2', 'rear_right_wear_2', 'fuel_level_2',
  'other_car_row_2', 'traffic_car_row_2', 'side_place_high_2', 'side_place_2', 'side_place', 'side_place_high', 'bend_push', 'bend_push_low', 'speed_high', 'steering_speed', 'steering_low'].map(n => [n, S(n)]));
const edges = [0, 0x2F, 0x30, 0x4B, 0x4C, 0x4F, 0x50, 0x57, 0x58, 0x7F, -1, -0x30, -0x31, -0x4C, -0x4D, -0x50, -0x51, -0x58, -0x59, -0x80];
const pick = a => a[rnd(a.length)];
let n = 0;
for (; n < 40000; n++) {
  const side = rnd(2) ? pick(edges) : rnd(256) - 128, p = rnd(2) ? pick([0, 15, 16, 63, 64, 255, 256, -1, -16, -17, -64, -65, -256]) : rnd(1024) - 512;
  const q = { used: rnd(4) === 0, bend: rnd(50), worst: rnd(8), fuel: pick([0, 0x23, 0x24, 72, rnd(73)]), side, push: p, speed: pick([0, 0x27, 0x28, 0x29, rnd(42)]),
    other: { row: rnd(80) - 8, side: rnd(256) - 128 }, traffic: { row: rnd(80) - 8, side: rnd(256) - 128 } };
  m[A.pits_used_2] = q.used ? 1 : 0; m[A.drawn_bend_2] = q.bend; m[A.front_left_wear_2] = q.worst; m[A.rear_left_wear_2] = m[A.front_right_wear_2] = m[A.rear_right_wear_2] = 0;
  m[A.fuel_level_2] = q.fuel; m[A.other_car_row_2] = q.other.row & 255; m[A.traffic_car_row_2] = q.traffic.row & 255;
  m[A.side_place_2] = side & 255; m[A.side_place_high_2] = side >> 8 & 255;
  m[A.side_place_high] = q.other.side >> 8 & 255; m[A.side_place_high + 3] = q.traffic.side >> 8 & 255;   // Y picks the nearer car: 0 or 3
  m[A.bend_push + 1] = p >> 8 & 255; m[A.bend_push_low + 1] = p & 255; m[A.speed_high + 1] = q.speed;
  cpu.call(S('computer_driver'), { x: 1 });
  assert.strictEqual(Robo.stick(q), cpu.a, JSON.stringify(q));
}
let k = 0; const stop = a => ({ [a]: () => true });
for (let s = -17 * 256; s <= 17 * 256; s += 16) for (let b = 0; b < 4; b++) {
  m[A.speed_high] = 20; m[S('speed_low')] = 0; m[A.steering_speed] = s >> 8 & 255; m[A.steering_low] = s & 255; m[S('empty_tank_mask')] = 0; m[S('crash_state')] = 0; m[S('forced_controls')] = 255;
  cpu.pc = 0; cpu.call(S('step_controls_ready'), { a: 0x1F & ~(b & 1 ? 4 : 0) & ~(b & 2 ? 8 : 0), x: 0 }, { hooks: stop(S('move_sideways')) });
  const v = (m[A.steering_speed] << 24 >> 24) * 256 + m[A.steering_low];
  const mine = Robo.steer(s, b & 1, b & 2);
  assert(Math.abs(v - mine) <= 2, 'steer ' + s + ' ' + b + ': ' + v + ' ' + mine);
  m[A.steering_speed] = s >> 8 & 255; m[A.steering_low] = s & 255; m[S('knocked_frames')] = 1;
  cpu.call(S('step_steering_centres'), { x: 0 }, { hooks: stop(S('step_knocked_wait')) });
  const c = (m[A.steering_speed] << 24 >> 24) * 256 + m[A.steering_low];
  assert(Math.abs(c - Robo.centre(s)) <= 2, 'centre ' + s + ': ' + c + ' ' + Robo.centre(s)); k++;
}
// Two cars against each other: test_car_crash from every gap, row and way of being turned
let hits = 0; const now = { m, own: S('own_car_across'), other: S('other_car_across'), oh: S('own_car_across_high'), th: S('other_car_across_high'), row: S('other_car_row'), turned: S('driver_turned'), wear: S('tyre_wear_fraction') };
for (let row = 0; row < 20; row++) for (let gap = -90; gap <= 90; gap++) for (let front = 0; front < 3; front++) for (let behind = 0; behind < 3; behind++) {
  const a = 20 + gap, b = 20; m[now.own] = a & 255; m[now.oh] = a >> 8 & 1; m[now.other] = b; m[now.th] = 0;
  m[now.row] = row - 19 & 255; m[now.row + 1] = 19 - row; m[now.turned] = front; m[now.turned + 1] = behind;
  m.fill(0, now.wear, now.wear + 8); m[S('knock_wear')] = 16; m.fill(0, S('tyre_wear'), S('tyre_wear') + 8);
  for (const s of ['side_place', 'side_place_high', 'speed_low', 'speed_high']) m[S(s)] = m[S(s) + 1] = 0;
  cpu.call(S('test_car_crash'), {});
  const t = Robo.touch(m, { gap, row, front, behind }), worn = [2, 6].filter((i) => m[now.wear + i]), at = [0, 1].map((x) => (m[S('side_place_high') + x] << 24 >> 24) * 256 + m[S('side_place') + x]), say = JSON.stringify([row, gap, front, behind, t, worn, at]);
  assert.strictEqual(worn.length, t ? 1 : 0, say); if (!t) continue; hits++;
  assert.strictEqual(worn[0], t.side === 'left' ? 2 : 6, say);
  if (t.over) assert.deepStrictEqual(at, t.side === 'left' ? [t.push, 0 - t.push] : [0 - t.push, t.push], say);
}
// A driver against the traffic: test_traffic_crash from 60,000 places, turns and speeds
let bumps = 0;
for (let i = 0; i < 60000; i++) {
  const row = rnd(40) - 20, gap = rnd(181) - 90, turned = rnd(3), its = rnd(3), side = rnd(256) - 128, speed = rnd(0x2A00), flow = rnd(0x2000), knocked = rnd(3), put = (n, v) => { m[S(n)] = v & 255; };
  const b = 100, a = b + gap; put('traffic_car_row', row); put('traffic_turned', its); put('driver_turned', turned); put('traffic_car_across', b); put('traffic_car_across_high', 0); put('own_car_across', a); put('own_car_across_high', a >> 8);
  put('speed_low', speed); put('speed_high', speed >> 8); put('traffic_speed_low', flow); put('traffic_speed_high', flow >> 8); put('knocked_frames', knocked); put('traffic_waits', 0);
  put('side_place', side); put('side_place_high', side >> 8); put('forced_controls', 255); put('knock_wear', 16); put('traffic_slot', 5); put('traffic_shifts', 0); m[S('traffic_shifts') + 5] = 0; m.fill(0, now.wear, now.wear + 8);
  cpu.call(S('test_traffic_crash'), { x: 0 });
  const t = Robo.traffic(m, { gap, row, turned, its, side, speed, flow, knocked }), worn = [0, 2, 4, 6].filter((k) => m[now.wear + k]), say = JSON.stringify([row, gap, turned, its, side, speed, flow, knocked, t]);
  assert.strictEqual(worn.length, t ? 1 : 0, say); if (!t) continue; bumps++;
  assert.deepStrictEqual({ tyre: worn[0], speed: m[S('speed_high')] << 8 | m[S('speed_low')], knocked: m[S('knocked_frames')], waits: m[S('traffic_waits')] === 3, push: (m[S('side_place_high')] << 24 >> 24) * 256 + m[S('side_place')] - side, shift: m[S('traffic_shifts') + 5] << 24 >> 24 }, { ...t }, say);
}
// The Opponent tab's model of the blind spot, by the run of the game's own code in facts.md: 180 mph and 8
// knocks alone, 104 to 124 mph and 164 to 273 knocks with a car just behind
const Duel = require('vm').runInNewContext(['pit2', 'ride', 'robo', 'duel'].map(f => g.block('opponents.html', `src/${f}.js`).text).join('\n') + '\nglobalThis.Duel', {});
const drive = (d, side) => { const u = new Duel(L.ram, 0, 14); u.you = { d, side }; let v = 0; for (let i = 0; i < 24000; i++) { u.step(); v += u.R.speed; } return [v / 24000 * 6 / 256, u.bumps]; };
const alone = drive(-90, 80), right = drive(-16, 80), left = drive(-16, -80);
assert(alone[0] > 170 && alone[1] < 25, 'alone: ' + alone); for (const t of [right, left]) assert(t[0] > 100 && t[0] < 130 && t[1] > 150, 'followed: ' + t);
// The Opponent tab's model of two cars side by side: a touch wears both alike, so new tyres burst together,
// the kerb wears the front tyre on its side, and a burst car leaves the road on the left (step_crash_stop)
const Lean = require('vm').runInNewContext(['pit2', 'ride', 'robo', 'lean'].map(f => g.block('opponents.html', `src/${f}.js`).text).join('\n') + '\nglobalThis.Lean', {});
for (const level of [0, 1, 2]) for (const [yours, its] of [[0, 0], [0, 3], [3, 0]]) {
  const u = new Lean(L.ram, level), say = [level, yours, its].join(); u.fresh(yours, its); u.want = -60; let i = 0; while (i++ < 2000 && !u.step());
  assert(i < 2000, 'a tyre bursts: ' + say); assert.strictEqual(u.you.burst, its > yours ? -1 : 1, say); assert.strictEqual(u.robo.burst, yours > its ? -1 : 3, say);
  assert(u.you.wear[0] + u.you.wear[2] + u.you.wear[3] + u.robo.wear[1] + u.robo.wear[2] === 0, 'only the tyres that meet, and the kerb on the left: ' + say);
  for (const q of [u.you, u.robo]) if (q.burst >= 0) { let j = 0; while (!q.stopped && j++ < 200) u.step(); assert(q.stopped && q.side < -200, 'off the road on the left: ' + say); }
}
{ const u = new Lean(L.ram, 2); for (let i = 0; i < 2000; i++) u.step(); assert([...u.you.wear, ...u.robo.wear].every(w => w === 0), 'apart, they wear nothing'); }
console.log('ok: ' + n + ' choices of the computer driver, ' + k + ' frames of steering, ' + hits + ' touches of two cars, ' + bumps + ' with the traffic');
