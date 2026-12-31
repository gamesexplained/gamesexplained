'use strict';
// The driving on How it works against the game's own routines, run on the listing's bytes in the kit's
// 6502: the computer driver's stick for 40,000 random states and the edges of every comparison
// (src/robo.js against computer_driver), and a frame of steering for every speed across the road and
// every stick (step_controls_ready and step_steering_centres), and two cars touching (test_car_crash).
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
console.log('ok: ' + n + ' choices of the computer driver, ' + k + ' frames of steering, ' + hits + ' touches of two cars');
