#!/usr/bin/env node
'use strict';
// Holds the chase on how-it-works.html to the game's own code. Each case sets the same places, speeds and
// counters on both sides and runs one step: chase_runner ($89AC) with no machine on the picture, check_catch
// ($B9BC) and check_taunt ($ACC4). Then the taunt again as it is played, 200 passes at a time with a stick
// that changes, against runner_runs ($AB39) and runner_taunts ($AB28), and the rocket's height against
// choose_rocket_lane ($9C1A) over runs of heights. Every boundary the routines compare with is among the values tried.
const path = require('path'), ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const { CPU } = require(path.join(ROOT, 'kit/cpu/cpu6502.js'));
const g = game(__dirname), L = g.listing();
const P = g.run('how-it-works.html', 'rr-chase', 'rrStep', 'rrCatch', 'rrTaunt', 'rrNerve', 'rrRocket');
let seed = 1988; const rnd = n => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) % n; };
const cpu = new CPU(L.ram.slice(), { port: 0x35, io: { read() { return 255; }, write() {} } }), m = cpu.m;
let bad = 0, n = { chase: 0, caught: 0, free: 0, taunt: 0, no: 0 };
const fail = (...w) => { if (bad++ < 10) console.log('DIFFERS', ...w); }, sb = v => v & 255;
const near = [0, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 19, 20, 21, 24, 25, 26];
for (let i = 0; i < 60000; i++) {
  const s = { state: rnd(2), rx: 96 + rnd(152), ry: 0x88 + rnd(0x5c), vx: rnd(7) - 3, vy: rnd(5) - 2, pass: rnd(256), count: rnd(20), near: rnd(62) };
  if (rnd(2)) { s.wx = s.rx + (rnd(2) ? 1 : -1) * near[rnd(18)]; s.wy = s.ry + (rnd(2) ? 1 : -1) * near[rnd(18)]; } else { s.wx = rnd(366); s.wy = 0x80 + rnd(0x6b); }
  s.wx &= 511; s.wy = Math.max(0x80, Math.min(0xea, s.wy));
  const put = () => { m[0x32] = s.rx & 255; m[0x33] = s.rx >> 8; m[0x34] = s.ry; m[0x43] = s.wx & 255; m[0x44] = s.wx >> 8; m[0x45] = s.wy; m[0x46] = sb(s.vx); m[0x47] = sb(s.vy); m[0x81] = s.state; m[0x82] = 0; m[0x808c] = 0; m[0x4c] = 0; m[0x7f] = 0; };
  put(); cpu.call(0xb9bc); const caught = m[0x81] === 0x81;
  if (P.rrCatch(s) !== caught) fail('catch', JSON.stringify(s)); n[caught ? 'caught' : 'free']++;
  put(); m[0x8078] = s.near; m[0x8077] = 25; m[0x8079] = 60; m[0x8092] = 1; const q = { ...s }, t = P.rrTaunt(q); cpu.call(0xacc4);
  if (t !== (m[0x82] === 7) || (!t && q.near !== m[0x8078])) fail('taunt', JSON.stringify(s), t, m[0x82], q.near, m[0x8078]); n[t ? 'taunt' : 'no']++;
  put(); m[0x48] = s.state === 1 ? 1 : 3; m[0x7d] = s.pass + 1 & 255; m[0x8010] = s.count + 1; const c = { ...s }; P.rrStep(c); cpu.call(0x89ac); n.chase++;
  const G = [m[0x43] | m[0x44] << 8, m[0x45], m[0x46], m[0x47], m[0x8010]], Q = [c.wx, c.wy, sb(c.vx), sb(c.vy), c.count];
  if (G.join() !== Q.join()) fail('chase', JSON.stringify(s), G.join(), Q.join());
}
n.passes = n.won = n.rocket = n.aimed = 0;
for (let i = 0; i < 400; i++) {
  const s = { state: 0, rx: 150, ry: 0xaa, wx: 150 + near[rnd(18)], wy: 0xaa, near: 0, tongue: 0 }; let stick = 0;
  m[0x32] = 150; m[0x33] = 0; m[0x34] = 0xaa; m[0x43] = s.wx; m[0x44] = 0; m[0x45] = 0xaa; m[0x81] = m[0x82] = 0; m[0x41] = 0; m[0x8078] = 0; m[0x807a] = 0; m[0x8077] = 25; m[0x8079] = 60; m[0x4c] = 0;
  for (let k = 0; k < 200; k++) {
    if (!rnd(40)) stick = [0, 4, 5, 6, 1, 2, 8, 9][rnd(rnd(2) ? 4 : 8)]; m[0x35] = stick;
    const was = m[0x82]; cpu.call(was === 7 ? 0xab28 : 0xab39); const won = P.rrNerve(s, stick); n.passes++; if (won) n.won++;
    if (won !== (was === 0 && m[0x82] === 7) || s.near !== m[0x8078] || (s.tongue > 0) !== (m[0x82] === 7)) { fail('nerve', i, k, stick, won, was, m[0x82], s.near, m[0x8078], s.tongue, m[0x807a]); break; }
  }
}
{ const s = { last: 255, reps: 0 }; let y = 0x90; m[0x8094] = 0; m[0x8095] = 255;
  for (let i = 0; i < 20000; i++) { if (rnd(3) === 0) y = 0x80 + rnd(0x6b); m[0x34] = y; cpu.call(0x9c1a); const w = P.rrRocket(s, y); n.rocket++; if (w === y) n.aimed++; if (w !== m[0x45] || s.reps !== m[0x8094]) fail('rocket', y, w, m[0x45], s.reps, m[0x8094]); } }
if (!n.caught || !n.taunt || !n.won || !n.aimed) fail('no case succeeded');
console.log(JSON.stringify(n) + (bad ? ' ' + bad + ' differences' : ' every case matches'));
process.exit(bad ? 1 : 0);
