#!/usr/bin/env node
// Holds the pages' ported rules and scenes to the game's own code in listing.json.
// - pb-street and pb-spots: the strips, leaned over, against the characters that the game puts in its
//   screen memory, and every kind of square that a throw can land on.
// - pb-box against check_rider_hit, and pb-dent against paper_on_window and paper_on_big_window.
// - pb-rides: the bonus of 3 made into 99, the same ride with the number corrected, two deliveries at
//   one house, and the doorstep that braking reaches and rolling does not.
// - pb-perfect against add_subscriber; pb-news: both newspapers; pb-paths: where a paper goes.
// - The facts of the Levels page: the houses, the obstacles of each day and the length of the course.
// - pb-sound: the register writes of every tune and effect against play_music, called as the game does.
//   node games/c64/paperboy/test_ports.js
'use strict';
const path = require('path'), assert = require('assert');
const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
globalThis.C64Cpu = require(path.join(ROOT, 'kit/cpu/cpu6502.js'));
const g = game(__dirname);
g.lib('c64');
globalThis.C64Machine = require(path.join(ROOT, 'kit/c64/machine.js'));
const L = g.listing(), ram = L.ram, w16 = (m, a) => m[a] | m[a + 1] << 8;
for (const b of ['pb-game', 'pb-street', 'pb-spots', 'pb-ui', 'pb-cast']) g.sameBlock(b);
const HOW = 'how-it-works.html', DIS = 'discoveries.html';
const run = (page, block, ...ids) => Object.assign(globalThis, g.run(page, block, ...ids));
run(HOW, 'pb-game', 'pb'); run(HOW, 'pb-street', 'pbStreet', 'pbCast'); run(HOW, 'pb-spots', 'SPOTS', 'LANDS', 'spots');
run(HOW, 'pb-throwing', 'throwing'); run(HOW, 'pb-paths', 'flight'); run(HOW, 'pb-box', 'crashes');
run(DIS, 'pb-rides', 'ride', 'R99', 'RBOTH', 'THROW'); run(DIS, 'pb-dent', 'dent'); run(DIS, 'pb-perfect', 'reward', 'HOUSE_AT');
run('graphics.html', 'pb-news', 'lastDay');
run('sound.html', 'pb-sound', 'createDriver'); run('sound.html', 'pb-tunes', 'TUNES', 'EFFECTS', 'UNHEARD', 'LOOPS');

{ // the street on the screen is the strips, one character farther along in each row
  const st = pbStreet(L); let cells = 0;
  for (const type of [1, 4, 8]) {
    const order = [type, 0, 2, 0, 11], m = pb.start(ram, 0, { empty: true, street: order });
    st.build(order); pb.ghost(m); m.ram[0x35C1] = 0;
    pb.each(m, (k) => { k.ram[0x35C1] = 100; k.ram[0x35C2] = 1; pb.stick(k, 0); });
    for (const row of [47, 51, 55]) {                         // once the opening screen has rolled away
      while (pb.row(m) < row || m.ram[0x35C4] !== 5) m.runFrames(1);
      const cx = w16(m.ram, 0x35CB), cy = w16(m.ram, 0x35C8);
      for (let r = 0; r < 85; r++) for (let c = 0; c < 65; c++) {
        const x = 35 + (c - 32 + r) * 8 - (cx - 584), y = 36 + (32 - r) * 8 + 0xFCE9 - cy;
        if (x < 48 || x > 290 || y < 60 || y > 190) continue;
        assert.strictEqual(m.ram[0xE000 + ((y >> 3) - 4) * 40 + (x >> 3) - 4], ram[st.rows[r].at + c], `house ${type}, row ${r}, column ${c}`); cells++;
      }
    }
  }
  assert(cells > 2000, cells + ' cells');
}
{ // what a throw does: each design of house, a paper every few rows
  const seen = new Set();
  for (const [type, speed, from] of [[1, 90, 35], [2, 90, 35], [3, 90, 35], [3, 200, 35], [5, 200, 45], [6, 90, 35], [7, 90, 35], [8, 90, 35], [10, 90, 35]]) {
    const m = throwing.make(ram, type, speed); let n = 0;
    while (pb.row(m) < throwing.to) { if (pb.row(m) >= from && n++ % 9 === 0) m.toss = 2; m.runFrames(1); if (m.landed) { seen.add(m.landed); } }
  }
  let n = 0; const m = throwing.make(ram, 1, 128);                        // the bag never empties
  while (pb.row(m) < throwing.to) { if (n++ % 9 === 0) m.toss = 2; m.runFrames(1); }
  assert(m.thrown > 8 && m.ram[0x35AB] === 0, m.thrown + ' papers thrown');
  assert(seen.size >= 5, 'kinds of landing: ' + [...seen].map((a) => a.toString(16)));
  assert(seen.has(0x2068) && seen.has(0x225A));
}
{ // the line of reach: the leftmost column of the street that check_paper_street ever looks at under a paper
  const leftmost = (type, speed, brake) => {
    const m = throwing.make(ram, type, speed), st = pbStreet(L); let min = 99, n = 0, since = 99;
    st.build([type, 0, 2, 0, 11]);
    m.hooks[0x1BE3] = () => {                                   // as throwing.make has it, with the brakes on after each throw
      if (n++ % 30 === 0) since = 0;
      if (!brake || since < 2) { m.ram[0x35C1] = speed & 255; m.ram[0x35C2] = speed >> 8; }
      pb.stick(m, since < 2 ? 16 : brake ? 2 : 0); since++; return false;
    };
    m.hooks[0x2035] = () => {                                   // the character under a paper is in X, its place on the screen in $FB
      const a = (m.ram[0xFB] | m.ram[0xFC] << 8) & 0x3FF, cx = m.ram[0x35CB] | m.ram[0x35CC] << 8, cy = m.ram[0x35C8] | m.ram[0x35C9] << 8;
      for (let r = 0; r < 80; r++) if (((36 + (32 - r) * 8 + 0xFCE9 - cy) >> 3) - 4 === (a / 40 | 0)) for (let c = 0; c < min; c++)
        if (((35 + (c - 32 + r) * 8 - (cx - 584)) >> 3) - 4 === a % 40 && ram[st.rows[r].at + c] === m.cpu.x) min = c;
      return false;
    };
    for (let f = 0; f < 900 && pb.row(m) < throwing.to; f++) m.runFrames(1);
    return min;
  };
  for (const [type, speed] of [[1, 128], [2, 256], [4, 512], [8, 256]]) assert.strictEqual(leftmost(type, speed, false), throwing.reach.steady, `house ${type} at a steady ${speed}`);
  const braked = [1, 4, 8].map((t) => leftmost(t, 512, true));
  assert(Math.min(...braked) >= throwing.reach.brake && Math.min(...braked) < throwing.reach.steady, 'with the brakes: ' + braked);
}
{ // the box of a crash, over every place from well outside it to well outside it
  const X = 150, Y = 160;
  for (let dy = -4; dy < 30; dy++) for (let dx = -20; dx < 18; dx++) {
    const mem = ram.slice(), cpu = new C64Cpu.CPU(mem, { port: 0x34 });
    for (const [a, v] of [[0x359B, 0], [0x3E96, 1], [0x35D3, 2], [0x3EF2, X + dx], [0x3F00, 0], [0x3F70, Y + dy], [0x3F38, 0], [0x3EF3, X], [0x3F01, 0], [0x3F71, Y]]) mem[a] = v;
    cpu.call(0x119B, { p: 0x25 }); assert.strictEqual(mem[0x359B] !== 0, crashes(dx, dy), `${dx}, ${dy}`);
  }
}
{ // the bonus after a customer's window, every bonus from 0 to 99, as released and corrected
  const bcd = (n) => Math.floor(n / 10) << 4 | n % 10, dec = (b) => (b >> 4) * 10 + (b & 15);
  for (const [at, check, stop, big] of [[0x20BC, 0x20C0, 0x20D3, 0], [0x20FC, 0x2101, 0x2114, 1], [0x2148, 0x214C, 0x215F, 1], [0x2172, 0x2176, 0x2189, 0]]) for (const short of [1, 0]) for (let b = 0; b < 100; b++) {
    const mem = ram.slice(), cpu = new C64Cpu.CPU(mem, { port: 0x34 });
    mem[check] += 1 - short; mem[stop] = 0x60; mem[0x35B0] = bcd(b); cpu.call(at, {}, { maxSteps: 60 });
    assert.strictEqual(dec(mem[0x35B0]), dent(b, big, short), `${b}, ${big ? 'big' : 'small'} window at ${at.toString(16)}`);
  }
  assert.strictEqual(dent(3, 0), 99); assert.strictEqual(dent(7, 1), 99);
}
{ // the recorded rides
  const to = (m, at) => { while (m.at < at) m.runFrames(1); return m; };
  assert.strictEqual(pb.bonus(to(ride(ram, R99), 805)), 99);
  const fixed = ride(ram, R99); fixed.ram[0x20C0] = 4; assert.strictEqual(pb.bonus(to(fixed, 805)), 0);
  assert.deepStrictEqual(to(ride(ram, RBOTH), 480).log, ['door', 'box']);
  assert.deepStrictEqual(to(ride(ram, RBOTH, 2, THROW), THROW + 60).log, ['door']);
  assert.deepStrictEqual(to(ride(ram, RBOTH, 0, THROW), THROW + 60).log, []);
}
{ // the reward for a perfect day, twelve times over on a street of cancelled houses
  const mem = ram.slice(), mine = ram.slice(), cpu = new C64Cpu.CPU(mem, { port: 0x34 });
  for (const m of [mem, mine]) for (let x = 0; x < 40; x += 2) if (m[0x3759 + x] < 6) m[0x3759 + x] += 5;
  const first = mem[0x094F], got = [];
  for (let k = 1; k <= 12; k++) {
    cpu.call(0x0921, {}); const h = reward(mine, 1); got.push(mine[0x3759 + HOUSE_AT[h]]);
    assert.deepStrictEqual(mine.slice(0x3759, 0x3785), mem.slice(0x3759, 0x3785)); assert.strictEqual(mine[0x094F], mem[0x094F]);
  }
  assert.strictEqual(first, 0); assert.deepStrictEqual(got.slice(0, 5), [1, 2, 3, 4, 5]); assert(got.slice(5).every((t) => t >= 6 && t <= 10));
}
{ // both newspapers are reached: with every house cancelled, and with the week behind you
  for (const how of ['week', 'fired']) { const m = lastDay(ram, how); assert(m.there, how); }
}
{ // a paper in the air: 4 pixels to the left a frame, level when rolling, down when pedalling, up when braking
  const end = [0, 1, 2].map((hold) => { const m = flight(ram, hold); while (!m.idle) m.runFrames(1); const t = m.trail; for (let k = 6; k < 20; k++) assert.strictEqual(t[k - 1][0] - t[k][0], 4); return t[t.length - 1][1] - t[2][1]; });
  assert.strictEqual(end[0], 0); assert(end[1] > 4 && end[2] < -10, end.join());
}
{ // the week's obstacles
  const c = pbCast(L, C64Cpu), at = (d) => c.pieces.filter((p) => p.day >= 0 && p.day <= d).length;
  assert.deepStrictEqual([0, 1, 2, 3, 4, 5, 6].map(at), [33, 43, 49, 58, 63, 75, 88]);
}
{ // the driver, as the game calls it; the loops come round where the page says
  const FROM = 0xA5FE, END = 0xBFD8, bytes = ram.slice(FROM, END);
  const calls = [...TUNES, ...EFFECTS, ...UNHEARD].map((t) => t[1]);
  const D = createDriver({ bytes, calls }, C64Cpu);
  calls.forEach((call, t) => {
    const mem = ram.slice(), log = [], cpu = new C64Cpu.CPU(mem, { port: 0x35, io: { read: () => 0, write: (a, v) => { if (a >= 0xD400 && a <= 0xD418) log.push(a - 0xD400, v); } } });
    D.init(t);
    if (call.length === 1) { mem[0xB108] = call[0]; log.push(24, 15); } else cpu.call(call[0], {});
    for (let n = 0; n < 60; n++) {
      if (call.length === 1) cpu.call(0xB110, {}); else for (let k = 0; k < call[1]; k++) cpu.call(0xB06A, {});
      D.play(); assert.deepStrictEqual([...D.writes], log, `call ${t}, frame ${n}`); log.length = 0;
    }
  });
  LOOPS.forEach((l, t) => {
    if (!l) return;
    D.init(t); const keep = [], N = 150, key = () => [0, 1, 4, 7, 8, 11, 14, 15, 18].map((r) => D.sid[r]).join();
    for (let n = 0; n < l.from + l.period + N; n++) { D.play(); if (n >= l.from && n < l.from + N) keep.push(key()); if (n >= l.from + l.period) assert.strictEqual(key(), keep[n - l.from - l.period], `tune ${t} at ${n}`); }
  });
}
console.log('ok: the street, the throws, the rides, the bonus, the reward, the papers and the sound all agree with the listing');
