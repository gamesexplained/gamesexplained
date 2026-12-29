#!/usr/bin/env node
'use strict';
// Holds the pages' ports against the game's own code, run on the kit's machine from listing.json:
// the drawing block's character sets and sprites against draw_game_screen; the meadow (Ride) and
// the rivers (River) pass by pass against the main loop with a random stick; and the journey on the
// Map tab against the columns the game draws while an autopilot plays level 1.
const path = require('path');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const { Machine } = require(path.resolve(__dirname, '../../../kit/c64/machine.js'));
const g = game(__dirname); g.lib('c64');
let bad = 0;
const ok = (name, n, wrong) => { console.log((wrong ? 'FAIL ' : 'ok   ') + name + ': ' + n + (wrong ? ', ' + wrong + ' wrong' : '')); if (wrong || !n) bad = 1; };
let seed = 20261224; const rand = () => (seed = Math.imul(seed, 1103515245) + 12345 | 0) >>> 16 & 0x7fff;
const A = { level: 0x4000, seven: 0x4014, progress: 0x401a, scene: 0x401b, delay: 0x4024, enemy: 0x402b, turtles: 0x402c, action: 0x4039, timer: 0x403a, y: 0x403b, x: 0x403c, hop: 0x4043, step: 0x4044, ground: 0x404d, over: 0x4054, lava: 0x405d, wait: 0x405e, wheels: 0x120a, running: 0x120f };
// The game after its credits, in the attract mode; the KERNAL's key scan leaves $DC00 at $7F and
// $C5 at 64 (no key).
function boot(level) {
  const ram = g.listing().ram; ram[0xc5] = 64;
  const m = new Machine({ ram, pc: 0x6fbe, port: { dir: 0x2f, data: 0x36 }, passAt: 0x7f78, collide: true, dma: true });
  m.cpu.i = 0; m.onReturn = (q) => { q.pra = 0x7f; };
  let on = 0;
  m.runUntilPass((q) => { const r = q.ram; if (r[A.running]) { q.joy = 0x1f; return r[A.wait] === 0; } if (!r[A.wait] && !on) { r[0x1212] = level; q.joy = 0x0f; on = 1; } return false; });
  return m;
}
module.exports = { boot, A, ok, g };
if (require.main !== module) return;                                  // the other tests want only the above
const { QFT } = g.run('how-it-works.html', 'qft-draw', 'QFT');
for (const b of ['qft-draw', 'qft-ride', 'qft-river', 'qft-bank', 'qft-bird', 'qft-ui']) g.sameBlock(b);
{ // the pictures
  const m = boot(0), mine = QFT.make(g.listing().ram); let wrong = 0, n = 0;
  for (const [a, b] of [[0x800, 0x83e], [0x840, 0xfff], [0x2800, 0x2bff], [0x3000, 0x36ff]]) for (let i = a; i <= b; i++) { n++; if (mine[i] !== m.ram[i]) { if (wrong++ < 4) console.log('picture', i.toString(16), mine[i], m.ram[i]); } }
  ok('character sets and sprites, bytes', n, wrong);
}
{ // the meadow
  const { Ride } = g.run('how-it-works.html', 'qft-ride', 'Ride'); let n = 0, wrong = 0, crashes = 0, cleared = 0;
  for (let run = 0; run < 12; run++) {
    const level = run & 3, m = boot(level), r = m.ram, reads = [], rd = m.ioRead.bind(m);
    m.ioRead = (a, ...z) => { const v = rd(a, ...z); if (a === 0xd41b) reads.push(v); return v; };
    const T = g.listing().ram, p = new Ride(T, level, () => reads.shift());
    r[A.delay] = [39, 24, 14, 6][(run >> 2) % 4]; if (r[A.delay] > T[0x697d + level] + 15) r[A.delay] = T[0x697d + level] + 15;
    p.delay = r[A.delay]; p.seven = r[A.seven]; p.progress = r[A.progress]; p.scroll = r[0x4016]; p.pressure = r[0x4019]; p.action = r[A.action]; p.timer = r[A.timer]; p.ground = [...r.slice(A.ground, A.ground + 7)];
    const s0 = (q) => { const f = (v) => (v >> 4) * 10 + (v & 15); return f(q[0x1203]) + f(q[0x1205]) * 100; };
    let first = false, joy = 0; p.score = s0(r); const wheels = r[A.wheels];
    m.runUntilPass((q) => {
      if (!first) {
        const lost = r[A.wheels] !== wheels;
        p.pass(joy); n++;
        if (lost || p.hit) { if (lost !== p.hit) { wrong++; console.log('crash', run, n, lost, p.hit); } crashes++; return true; }
        if (r[A.scene] !== 0) return true;
        const same = p.progress === r[A.progress] && p.scroll === r[0x4016] && p.pressure === r[0x4019] && p.action === r[A.action] && p.timer === r[A.timer] && p.score === s0(r) && p.ground.every((v, i) => v === r[A.ground + i]);
        if (!same) { if (wrong++ < 4) console.log('meadow', run, n, p.progress, r[A.progress], p.scroll, r[0x4016], p.pressure, r[0x4019], p.action, r[A.action], p.timer, r[A.timer], p.score, s0(r), p.ground.join(), [...r.slice(A.ground, A.ground + 7)].join()); return true; }
        if (p.cleared) cleared++;
      }
      first = false; reads.length = 0;
      // jump late, as a player does, or at random, or duck
      const reach = 156, near = p.ground.some((v) => v >= reach - 4 && v < reach + 34);
      joy = near && rand() % 12 !== 0 ? 1 : rand() % 90 === 0 ? 1 + rand() % 2 : 0; q.joy = 0x1f & ~joy; return false;
    });
  }
  ok(`the meadow, passes (${cleared} obstacles cleared, ${crashes} crashes)`, crashes && cleared > 20 ? n : 0, wrong);
}
{ // the rivers
  const { River } = g.run('how-it-works.html', 'qft-river', 'River'); let n = 0, wrong = 0; const ends = {};
  for (let run = 0; run < 40; run++) {
    const level = run & 3, which = run >> 2 & 1, m = boot(level), r = m.ram, T = g.listing().ram; let p = null, joy = 0;
    r[A.step] = which ? 10 : 2; r[A.progress] = 0xff; const plan = run < 8 ? River.quickest(new River(T, level, which)) : null; const wheels = r[A.wheels];
    m.runUntilPass((q) => {
      if (p) {
        const over = p.over; p.pass(joy); n++;
        const lost = r[A.wheels] !== wheels, crossed = r[A.progress] !== (which ? 0x33 : 0x95) && !lost;
        if (p.over || lost || crossed) { const e = p.over; if ((e === 'lost') !== lost || (e === 'across') !== crossed) { wrong++; console.log('river end', run, e, lost, crossed); } ends[(plan ? 'planned ' : '') + e] = (ends[(plan ? 'planned ' : '') + e] || 0) + 1; return true; }
        const same = p.x === r[A.x] && p.y === r[A.y] && p.hop === r[A.hop] && p.enemy === r[A.enemy] && (r[A.action] === 5) === p.sinking && p.turtles.every((v, i) => v === r[A.turtles + i]);
        if (!same) { if (wrong++ < 4) console.log('river', run, p.at, p.x, r[A.x], p.y, r[A.y], p.hop, r[A.hop], p.enemy, r[A.enemy], p.turtles.join(), [...r.slice(A.turtles, A.turtles + 4)].join()); return true; }
      } else {
        for (let i = 0; i < 14; i++) r[A.ground + i] = 0;               // no crash on the way there
        if (r[A.scene] === (which ? 10 : 7) && r[A.progress] === (which ? 0x33 : 0x95) && r[A.x] === 0x14 && r[A.enemy] === 255) { p = new River(T, level, which); p.y = r[A.y]; p.quarter = r[0x4025]; }
      }
      joy = 0; if (p) { if (plan) joy = plan.plan.includes(p.at) ? 8 : 0; else if (rand() % 25 === 0) joy = rand() % 5 ? 8 : 4; }
      q.joy = 0x1f & ~joy; return q.passes > 6000;
    });
    if (!p) { wrong++; console.log('river', run, 'never reached'); }
    if (plan && p && p.at !== plan.passes) { wrong++; console.log('the quickest crossing took', p.at, 'not', plan.passes); }
  }
  ok('the rivers, passes (' + Object.entries(ends).map((e) => e.join(' ')).join(', ') + ')', n, wrong);
}
{ // the bird over the hilltop, with the throttle at rest and at random
  const { Bird } = g.run('how-it-works.html', 'qft-bird', 'Bird'); let n = 0, wrong = 0; const parked = [];
  for (let run = 0; run < 12; run++) {
    const level = run & 3, m = boot(level), r = m.ram, T = g.listing().ram; let b = null, want = 0, k = 0;
    r[A.step] = 5; r[A.progress] = 0xff; r[A.delay] = run < 4 ? T[0x697d + level] + 10 : run < 8 ? 5 : 12;
    m.hooks[0x7fe4] = () => { if (b) b.throttle(-1); return false; }; m.hooks[0x7fed] = () => { if (b) b.throttle(1); return false; };
    m.runUntilPass((q) => {
      for (let i = 0; i < 14; i++) r[A.ground + i] = 0;
      const x = r[0x404a] | r[0x4072] << 8, on = r[A.scene] === 4 && r[A.step] === 6; q.joy = 0x1f;
      if (on && !b && r[A.progress] < 0xf0) { b = new Bird(T, level, r[A.delay]); if (b.speed !== r[0x4060] || b.urge !== r[0x4061]) wrong++; return false; }
      if (!b) return false; if (!on || r[A.progress] >= 0xf0) { if (run < 8) parked.push(x); return true; }
      b.pass(r[A.progress] >= 0x40); n++;
      if (b.x !== x || b.speed !== r[0x4060] << 24 >> 24) { if (wrong++ < 4) console.log('bird', run, n, b.x, x, b.speed, r[0x4060] << 24 >> 24); return true; }
      if (run >= 8) { if (k++ % 60 === 0) want = rand() % 3; q.joy = 0x1f & ~(want === 1 ? 0x18 : want === 2 ? 0x14 : 0); }
      return false;
    });
  }
  ok(`the bird, passes (it stops at ${parked.join(', ')})`, n, wrong);
}
{ // the rivers' screens: every cell of the rows that Bank draws, on every pass of a crossing
  const { River } = g.run('how-it-works.html', 'qft-river', 'River'), { Bank } = g.run('how-it-works.html', 'qft-bank', 'Bank'); let n = 0, wrong = 0;
  for (const which of [0, 1]) {
    const m = boot(0), r = m.ram, T = g.listing().ram; let p = null, joy = 0, plan, was = n;
    r[A.step] = which ? 10 : 2; r[A.progress] = 0xff;
    m.runUntilPass((q) => {
      if (p) {
        p.pass(joy); if (p.over) return true; const c = Bank.codes(T, p);
        for (let y = 0; y < 10; y++) for (let x = 0; x < 40; x++) { n++; if (r[0x400 + (y + 11) * 40 + x] !== c[y][x]) wrong++; }
      } else {
        for (let i = 0; i < 14; i++) r[A.ground + i] = 0;
        if (r[A.scene] === (which ? 10 : 7) && r[A.progress] === (which ? 0x33 : 0x95) && r[A.x] === 0x14 && r[A.enemy] === 255) { p = new River(T, 0, which); p.y = r[A.y]; p.quarter = r[0x4025]; plan = River.quickest(p.copy()).plan; }
      }
      joy = p && plan.includes(p.at) ? 8 : 0; q.joy = 0x1f & ~joy; return false;
    });
    if (n - was < 400 * 100) wrong++;
  }
  ok("the rivers' screens, cells", n, wrong);
}
{ // a crash: the loose wheel's path, by the arcs of qftCrash, against move_loose_wheel
  const { qftCrash } = g.run('how-it-works.html', 'qft-ui', 'qftCrash'), T = g.listing().ram, m = boot(0), r = m.ram, w = r[A.wheels], game = [], mine = [];
  m.hooks[0x893a] = () => { if (r[A.action] >= 0x11) { const at = (r[0x403e] | r[0x4073] << 8) + ',' + r[0x403f]; if (game[game.length - 1] !== at) game.push(at); } return false; };
  m.runUntilPass((q) => { q.joy = 0x1f; return r[A.wheels] !== w; });
  const real = globalThis.QFT; globalThis.QFT = { SKIN: 0, thor() {}, sprite(b, q, k, x, y) { if (k === 0x38) mine.push(x + ',' + y); } };
  for (let k = 15; k < 15 + 60; k++) qftCrash(null, T, null, k, 160, 154); globalThis.QFT = real;
  ok("a crash, places of the wheel", mine.length, mine.filter((v, i) => v !== game[i]).length); if (mine.some((v, i) => v !== game[i])) console.log(mine.slice(0, 20).join(' '), '|', game.slice(0, 20).join(' '));
}
process.exitCode = bad;
