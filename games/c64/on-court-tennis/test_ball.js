#!/usr/bin/env node
'use strict';
// Holds the oct-ball block, which how-it-works.html, discoveries.html and controls.html carry, to
// the game's own code on the listing's memory: draw_result's limits over all 256 random numbers,
// strike_ball for the near player's five strokes (a person's, angle included) and for a person's
// serve, and move_ball frame by frame until the ball rests, with $D41B giving both the same
// numbers. The kind of shot that
// weighs on the limits is the one struck before (before), as in the game. The deeper good result, which draw_result cannot return, is forced in both.
const path = require('path'), ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js')), { CPU } = require(path.join(ROOT, 'kit/cpu/cpu6502.js'));
const g = game(__dirname), L = g.listing();
g.sameBlock('oct-ball', 'how-it-works.html', 'discoveries.html', 'controls.html');
const OCT = g.run('how-it-works.html', 'oct-ball', 'OCT').OCT || g.run('how-it-works.html', 'oct-ball', 'OCT');
let seed = 84; const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed >>> 0 & 255; };
const rand = (n) => (rnd() << 8 | rnd()) % n;
let bad = 0, frames = 0, balls = 0; const seen = {}, fail = (...a) => { if (bad++ < 12) console.log('DIFFERS', ...a); };
function machine(q) {
  const m = L.ram.slice(); m.fill(0, 0x800, 0x8C0);
  return new CPU(m, { port: { dir: 0x2F, data: 0x36 }, io: { read: (a) => { if (a === 0xD41B) return q(); throw new Error('read ' + a.toString(16)); }, write() {} } });
}
// the limits
for (let who = 0; who < 4; who++) for (const bh of [0, 1]) for (const shot of [0, 2, 5, 6]) for (const tired of [0, 7, 30]) {
  const lim = OCT.limits(L.ram, who, bh, shot, tired);
  for (let r = 0; r < 256; r++) {
    const c = machine(() => r); c.m[0x884] = shot; c.call(0xA38E); c.call(0xA2B1, { x: who, y: bh }); c.m[0x882] = tired; c.call(0xA3BC); c.call(0xA276);
    const v = OCT.draw(lim, r); if (c.m[0x88F] !== v) fail('draw', who, bh, shot, tired, r, c.m[0x88F], v); seen['result ' + v] = 1;
  }
}
const same = (c, B) => { const R = c.m, w = (h, l) => R[h] << 8 | R[l];
  return w(0x835, 0x834) === B.x && w(0x839, 0x838) === B.y && w(0x837, 0x836) === B.h && w(0x83B, 0x83A) === B.speed && w(0x83D, 0x83C) === (B.rise & 0xFFFF)
    && R[0x842] === B.angle && (R[0x843] & 128) === (B.dir & 128) && R[0x874] === B.bounce && R[0x8B4] === B.faults && (B.winner === undefined || R[0x8B3] === B.winner); };
const show = (c) => [0x835, 0x839, 0x837, 0x83B, 0x83D, 0x842, 0x843, 0x874, 0x8B4, 0x8B3].map((a) => c.m[a]).join(' ');
const STICK = { flat: [0x1E, 2], lob: [0x1D, 0], slice: [0x1B, 6], topspin: [0x17, 0], drop: [0x0F, 5] };
for (let n = 0; n < 3000; n++) {
  let q = [], qi = 0, qj = 0; const next = (i) => { while (q.length <= i) q.push(rnd()); return q[i]; };
  const c = machine(() => next(qi++)), R = c.m, y = 0x97 + rand(0x34), S = y - 0x92 >> 1;
  Object.entries({ 0x80B: 0x4F - S, 0x80E: y, 0x80F: 0x90, 0x810: 0xA8, 0x808: rand(127), 0x840: 15, 0x83E: 8, 0x846: 0xAF - S, 0x863: 0x4F - S, 0x8B5: 0x8A - S, 0xFF: 0x66 - S, 0x8B6: 0xB9, 0x89D: 0xA2, 0x858: n % 3, 0x859: 1, 0x851: 1, 0x876: n >> 1 & 1, 0x8B3: 255, 0xB00D: 255, 0xB00C: 255, 0x842: 0 }).forEach(([a, v]) => { R[+a] = v; });
  const serve = n % 4 === 3, x = 0x30 + rand(0x60), who = rand(4); R[0x835] = x; R[0x834] = rnd(); R[0x85A] = R[0x85B] = who;
  const B = { x: x << 8 | R[0x834], y: 0, h: 0, speed: 0, rise: 0, grav: 8, angle: 0, dir: 128, bounce: 0, winner: 255, faults: 2, surface: n % 3, side: 1, net: 0xAF - S, top: 0x66 - S, service: 0x8A - S, centre: 0xB9, sx: R[0x808], served: serve };
  if (serve) {
    const height = 42 + rand(23), fast = rnd() & 1; R[0x822] = 3; R[0x837] = height; B.side = R[0x854] = rnd() & 1 ? 1 : 3; B.faults = R[0x8B4] = rnd() & 1;
    R[0x839] = y + 0x26; R[0x88C] = R[0x88D] = [0x0E, 0x0B, 0x07][rand(3)] | (fast ? 0 : 0x10);
    c.call(0xA000); OCT.serve(L.ram, B, { height, fast, angle: R[0x842] }); B.y = y + 0x26 << 8; B.result = R[0x88F];
    qj = qi;
  } else {
    const kind = Object.keys(STICK)[rand(5)], moment = rand(16), result = n % 5 === 0 ? 2 : -1; R[0x822] = 1 + (rnd() & 1); R[0x8B4] = 2; R[0x843] = 128; R[0x854] = 1;
    const backhand = R[0x822] === 1, before = R[0x884] = [0, 2, 5, 6][rand(4)]; R[0x88C] = R[0x88D] = STICK[kind][0]; R[0x837] = 20; R[0x839] = y + 0x35 - moment * 2;
    R[0x888] = rand(31); R[0x889] = rand(31); const tired = R[0x876] ? R[0x888] : R[0x889];
    c.call(0xA000, {}, { hooks: result === 2 ? { 0xA278: (p) => { p.x = 2; p.pc = 0xA28D; return false; } } : {} });
    const angle = OCT.aim(L.ram, backhand, moment), lim = OCT.limits(L.ram, who, backhand, before, tired);
    const res = result === 2 ? 2 : OCT.draw(lim, next(0)); if (result !== 2) qj = 1;
    B.angle = angle; OCT.strike(L.ram, B, { y, who, backhand, shot: STICK[kind][1], lob: kind === 'lob', result: res });
    if (res !== R[0x88F]) fail(kind, 'result', res, R[0x88F]); seen[kind] = 1;
  }
  if (!same(c, B)) { fail(n, serve ? 'serve' : 'stroke', show(c), JSON.stringify(B)); continue; }
  balls++; qi = qj;
  for (let f = 0; f < 700; f++) {
    let ended = false;
    c.call(0x3B35, {}, { hooks: { 0x3D90: (p) => { ended = true; const lo = p.pull(), hi = p.pull(); p.pc = (hi << 8 | lo) + 1; return false; } } });
    const on = OCT.step(L.ram, B, () => next(qj++)); frames++;
    if (R[0x897]) { if (!B.gone) fail(n, 'gone', f); break; }
    if (ended || !on) { if (ended === on) fail(n, 'end', f, ended, on); break; }
    if (!same(c, B)) { fail(n, serve ? 'serve' : 'stroke', 'frame', f, show(c), JSON.stringify(B)); break; }
    if (B.bounce === 1) seen.in = 1; if (B.bounce === 255) seen.dead = 1;
  }
}
for (const k of ['result 0', 'result 1', 'result 3', 'flat', 'lob', 'slice', 'topspin', 'drop', 'in', 'dead']) if (!seen[k]) fail('no case of', k);
if (seen['result 2']) fail('draw_result returned 2');
console.log(`${balls} balls, ${frames} frames: ${bad ? bad + ' differences' : 'every variable matches'}`);
process.exit(bad ? 1 : 0);
