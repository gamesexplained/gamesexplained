'use strict';
// The title program's port (src/front.js) beside the program itself (kit/c64/lockstep.js), from the
// loader's hand-over ($2800) to its jump to the game ($8000): the title's bars and tune, the two
// pages, and the glove, which a player steers to the number of players and the heroes drawn from
// the seed. All of RAM is compared after every wait, but for the program's work bytes, with colour
// RAM and the registers written to the video chip and the SID.
//   node port/test/front.js [seeds, default 12] [first seed]
// SEEN=<file> writes a byte for each address, 1 where the program ran an instruction.
const path = require('path');
const lib = require('./lib.js');
const { Lockstep, describe } = require(path.join(lib.REPO, 'kit/c64/lockstep.js'));
const { loadPort } = require('./port.js');

// work bytes the port keeps in variables: the copy pointers, their count, the window's text and the player's call of a command
const IGNORE = [[0xB0, 0xB3], [0xF7, 0xFC], 0x2096, 0x2097, 0x387C, 0x38A7, 0x38A8, 0x397A];
const back = c => { c.rts(); return false; };
// the KERNAL's loading: a file goes to its address, and interrupts are allowed after it
const hooks = files => ({
  0xFFBA: back, 0xFFBD: c => { c.nameAt = c.x | c.y << 8; return back(c); },
  0xFFD5: c => {
    const x = [0, 1, 2, 3, 4, 5, 6, 7].find(i => (c.m[0x3925 + 2 * i] | c.m[0x3926 + 2 * i] << 8) === c.nameAt);
    c.m.set(files[x], c.x | c.y << 8);
    c.c = c.d = c.i = 0;
    return back(c);
  },
});

// A player for the title: presses to go on, and steers the glove. want: { wait: frames before each
// press, players: 1 or 2, one, two: the heroes; roam: wanders on the way }
function player(want, seed) {
  const r = lib.rng(seed * 131 + 5);
  let hold = 0, idle = want.wait, last = -1, wander = want.roam || 0, way = 15;
  const AREA = [[0x30, 0x50], [0x30, 0xB0], [0x80, 0xB0], [0x80, 0x50]];
  return (v, pc) => {
    const M = v.M, stage = M[0x2000] || !v.glove ? 'page' : 'glove';
    v.joy1 = v.joy = 0x1F;
    v.keys.clear();
    if (stage === 'page') {
      if (hold > 0) { hold--; if (want.key) v.keys.add(lib.KEY.SPACE); else v.joy1 = 0x0F; } else if (--idle <= 0) { hold = 3 + r(4); idle = want.wait; }
      return;
    }
    const x = M[0x38A3], y = M[0x38A2], step = v.step, stick = step === 2 ? 'joy' : 'joy1';
    if (step !== last) { last = step; wander = want.roam || 0; }
    if (wander > 0) { wander--; if (r(12) === 0) way = r(16); v[stick] = 0x10 | way; return; }
    const [tx, ty] = step === 0 ? (want.players === 1 ? [0x40, 0x85] : [0x78, 0x85]) : AREA[step === 1 ? want.one : want.two];
    let s = 0x1F;
    if (x < tx) s &= ~8; else if (x > tx) s &= ~4;
    if (y < ty) s &= ~2; else if (y > ty) s &= ~1;
    v[stick] = s === 0x1F ? 0x0F : s;
  };
}

function run(o) {
  loadPort();
  const F = o.port || globalThis.GauntletFront, { ram, files, vic } = lib.frontMemory();
  const m = new lib.Machine({ ram, vic, pc: F.START, passAt: 0x3837, dma: true, cia: true, random: 1 + o.seed * 91 });
  m.cpu.pdata = 0x36;
  Object.assign(m.hooks, hooks(files));
  let drawn = 0;
  const P = F.makePort(new Uint8Array(65536), { timer: () => lib.series(m.random, drawn++) });
  P.disk = files;
  const v = lib.view(m), play = player(o.want, o.seed);
  if (o.seen || o.watch) {
    const go = m.cpu.run, on = o.watch ? o.watch(m) : a => { o.seen[a] = 1; };
    m.cpu.run = function (q) {
      const other = q && q.executed;
      return go.call(this, Object.assign({}, q, { executed: new Proxy({}, { set(t, k, x) { on(+k); if (other) other[k] = x; return true; } }) }));
    };
  }
  const used = new Set(), at = new Map(require('../../parts/front/listing.json').index.map(i => [i.n, i.a]));
  for (const k of Object.keys(P)) if (typeof P[k] === 'function' && at.has(k)) {
    const f = P[k]; P[k] = function (...a) { used.add(k); return f.apply(this, a); };
    if (F.GEN.has(k)) Object.setPrototypeOf(P[k], Object.getPrototypeOf(f));
  }
  let off = null, checked = 0, due = 0, closed = 0;
  v.glove = false; v.step = 0;
  const ls = new Lockstep({ machine: m, port: P, program: Q => Q.main(), entry: F.START, checkpoints: F.CHECKPOINTS, irqBytes: [0x2000],
    irqs: { 0x2803: () => P.title_irq() }, ignore: IGNORE, compare: [[2, 0xFF], [0x200, 0xFFFF]], chips: ['colour', 'vic', 'sid'], maxFrames: 3000,
    timing: st => {
      if (o.timing) o.timing(st, P);
      const d = ls.compare();
      checked++;
      v.glove = (m.vic[0x15] & 0x0F) === 0x0F && m.vic[0x1C] === 0x0F;
      // which question the glove is answering: the heroes chosen so far
      if (v.glove && m.ram[0x3850] !== undefined) v.step = m.ram[0xCFFE] === 0xEE ? (closed ? 1 : 0) : 2;
      if (!v.glove && (m.vic[0x1C] === 0x0F) && m.ram[0xFD] !== 0xFF) closed = 1;
      if (due) { due = 0; play(v); }
      if (d && !off) { off = Object.assign({ at: st.to, from: st.from, frame: m.frames }, d); ls.stopped = true; }
      if (st.to === 0x34E2) ls.stopped = true;
    } });
  m.ram[0xCFFE] = P.M[0xCFFE] = 0xEE;
  P.M[0] = m.cpu.pdir; P.M[1] = m.cpu.pdata;
  const res = ls.run({ passes: 1e9, stopOnDiff: true, onFrame: () => { due++; if (o.onFrame) o.onFrame(m, P); if (ls.ib.list === null || !m.ram[0x2000]) { due = 0; play(v); } } });
  if (off) res.ok = false;
  return { res, off, m, P, used, checked, at };
}
// What player() is told of the screen: whether the glove shows, and which question it answers, from
// the message window's last text ($387C on would say no more than the texts' order does)
function look(v, m) {
  const M = m.M || m.ram;
  v.glove = (m.vic[0x15] & 0x0F) === 0x0F && m.vic[0x1C] === 0x0F && (m.vic[0x11] & 0x20) !== 0;
  // the buffer's upper line holds the question: ONE OR TWO, PLAYER ONE or PLAYER TWO
  const upper = [...M.subarray(0x84D0, 0x84D0 + 160)].join(), key = v.asks = v.asks || [];
  if (v.glove && !key.includes(upper)) { if (key.length === 3) key.length = 0; key.push(upper); }
  v.step = Math.max(0, key.indexOf(upper));
}
const wants = seed => ({ wait: [2, 40, 150][seed % 3], key: seed % 2, players: 1 + (seed >> 1 & 1), one: seed & 3, two: ((seed & 3) + 1 + (seed >> 2) % 3) & 3, roam: seed % 4 === 3 ? 500 : 0 });

if (require.main === module) {
  const seeds = +(process.argv[2] || 12), first = +(process.argv[3] || 0), seen = new Uint8Array(65536), used = new Set();
  let ok = 0, all;
  for (let seed = first; seed < first + seeds; seed++) {
    const want = wants(seed);
    if (seed === 7) want.wait = 1200;              // the tune played to its end, which ends the title too
    let out;
    try { out = all = run({ seed, want, seen: process.env.SEEN ? seen : null }); } catch (e) { console.log(seed + ': ' + e.stack.split('\n').slice(0, 8).join('\n  ')); continue; }
    for (const u of out.used) used.add(u);
    const heroes = [out.m.ram[0xCFFE], out.m.ram[0xCFFF]], good = out.res.ok && out.P.M[0xCFFE] === want.one && (want.players === 1 || heroes[1] === want.two);
    console.log(seed + ': ' + describe(out.res).split('\n').join('\n  ') + '; ' + out.m.frames + ' frames, ' + out.checked + ' comparisons, ' + want.players + ' player' + (want.players > 1 ? 's' : '') + ', heroes ' + heroes);
    if (out.off) console.log('  differs at $' + out.off.at.toString(16) + ' from $' + out.off.from.toString(16) + ', frame ' + out.off.frame + ': ' + out.off.bytes.slice(0, 14).map(b => (b.chip || '') + '$' + b.address.toString(16) + ' game ' + b.game.toString(16) + ' port ' + b.port.toString(16)).join(', '));
    if (good) ok++;
  }
  if (all) console.log('not run: ' + (Object.keys(all.P).filter(k => typeof all.P[k] === 'function' && all.at.has(k) && !used.has(k)).join(' ') || 'none'));
  if (process.env.SEEN) require('fs').writeFileSync(process.env.SEEN, Buffer.from(seen));
  console.log(ok + '/' + seeds + ' sessions in step');
  process.exitCode = ok === seeds ? 0 : 1;
}
module.exports = { run, wants, player, look, hooks, IGNORE };
