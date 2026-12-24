'use strict';
// The whole port beside the game (kit/c64/lockstep.js), from the game's first instruction: start-up,
// title, menu, demonstration, games and the loads between them. Wherever the port names a checkpoint
// (src/core.js) all of RAM is compared, but the processor port, the stack and the two bytes where
// random_range saves its caller's registers, with colour RAM and what was written to the video chip
// and the SID.
//   node port/test/lockstep.js [frames, default 8000] [kind, or all] [seeds, default 1]
// kind is a player of lib.js, or one of the forced sessions below. A forced session changes the
// same bytes of the game's memory and the port's at the start of a pass, to reach what random play
// seldom does. SEEN=<file> writes a byte for each address, 1 where the game ran an instruction.
const path = require('path');
const lib = require('./lib.js');
const { Lockstep, describe } = require(path.join(lib.REPO, 'kit/c64/lockstep.js'));
const { loadPort } = require('./port.js');

// f(poke, M, r, n, since): n counts the passes, since those of this round
const safe = (poke, M) => { if (M[0x026E] < 3) poke(0x026E, 3); };
const FORCED = {
  // one per cent wins a level: every level, one after another, with the Qix parted or caught in
  levels(poke, M) { safe(poke, M); if (M[0xB8] > 1) poke(0xB8, 1); },
  // the same, with the stick left alone at the end of a level: the hints on levels 2 and 4
  hints(...a) { FORCED.levels(...a); },
  levels2(...a) { FORCED.levels(...a); },
  drill(...a) { FORCED.levels(...a); },
  // the score just short of the next life at every claim
  lives(poke, M, r) { poke(0x026E, 1 + r(2)); if (r(200) === 0) poke(0xB8, r(2) ? 8 : 70); for (const [a, t] of [[0x1560, 0x1F90], [0x1563, 0x1F93]]) { const n = (M[t] | M[t + 1] << 8 | M[t + 2] << 16) - 1; poke(a, n); poke(a + 1, n >> 8); poke(a + 2, n >> 16); } },
  // far levels: two Qix, the Spritz in both pairs, the quick bar
  far(poke, M, r, n) { safe(poke, M); if (n % 300 === 299) poke(0xB7, 5 + r(12)); if (M[0xB8] > 6) poke(0xB8, 6); },
  // the bar run out many times over: more Sparx, and the pair that takes to the line
  sparx(poke, M, r, n) { safe(poke, M); if (M[0xA4] > 1 && M[0xA4] < 0x60) poke(0xA4, 0); if (n % 500 === 1) poke(0xB7, 4 + r(4)); },
  // last lives, and scores about to pass 50,000, for both players
  scores(poke, M, r, n, since) {
    if (since === 5) { for (const a of [0x1560, 0x1563]) { poke(a, r(256)); poke(a + 1, 0xC0 + r(8)); poke(a + 2, r(3)); } }
    if (since > 60 && r(30) === 0) { poke(0x026E, 0); poke(0x1E, 0x80); }
  },
  scores2(...a) { FORCED.scores(...a); },
  // two Qix, the second put inside the box the marker is drawing: the claim parts them
  split(poke, M, r, n) {
    safe(poke, M); poke(0xBB, 0x80);
    const x0 = M[0x29], y0 = M[0x2A], x1 = M[0x31], y1 = M[0x32];
    if (!(M[0x2B] & 0x80) || Math.abs(x1 - x0) < 8 || Math.abs(y1 - y0) < 8) return;
    const x = x0 + x1 >> 1, y = y0 + y1 >> 1;
    for (const a of [0x028B, 0x028C, 0x020C, 0x020E]) poke(a, x);
    for (const a of [0x028D, 0x028E, 0x020D, 0x020F]) poke(a, y);
  },
  // the Sparx of the second pair brought to the foot of the line, to chase the marker up it
  chase(poke, M, r, n) {
    safe(poke, M); poke(0x159B, 0x80);
    if (M[0x2B] & 0x80 && r(12) === 0) { const p = r(2) ? 0x94 : 0x92; poke(0x91D6, 0); poke(p, M[0x29]); poke(p + 1, M[0x2A]); }
  },
  // the walkers of a pair on one pixel, going one way
  meet(poke, M, r, n) {
    safe(poke, M); poke(0xBE, 0); poke(0x91D5, 0); poke(0x91D7, 0);
    if (r(20) === 0) for (const [p, q, d] of [[0x98, 0x96, 0x85], [0x94, 0x92, 0x83], [0x90, 0x8E, 0x81]]) { poke(p, M[q]); poke(p + 1, M[q + 1]); poke(d, M[d + 1]); }
  },
  // a walker facing no way, for the crash screen and the start after it
  crash(poke, M, r, n, since) { if (since === 40) poke(0x83 + r(2), 0); },
};
// the same, once a frame: the crash screen's 11 minutes made short
const FRAMES = { crash(poke, M) { if (M[0x1881] > 1 && M[0x1881] <= 0x80 && M[0xC000] && M[0xC000] < 0x20) poke(0x1881, 1); } };
const KIND = { levels: 'one', levels2: 'two', drill: 'practice', lives: 'one', far: 'one', sparx: 'still', scores: 'one', scores2: 'two', split: 'one', chase: 'one', meet: 'one', crash: 'one', hints: 'patient' };

function run(o) {
  const F = o.port || loadPort();                  // port: the one a page carries (../../test_play.js)
  const seed = o.seed || 1, log = lib.newLog(), m = lib.boot();
  if (o.prepare) o.prepare(m);
  if (o.seen) {
    const go = m.cpu.run;
    m.cpu.run = function (q) {
      const other = q && q.executed;
      return go.call(this, Object.assign({}, q, { executed: new Proxy({}, { set(t, k, x) { o.seen[k] = 1; if (other) other[k] = x; return true; } }) }));
    };
  }
  let now = null;                                  // what the handler being run read of the keys, if it paused
  const CRASHED = {};                              // the crash screen's end, where the port leaves the game
  const io = { crashed: () => { throw CRASHED; }, beam: () => lib.beam(P.M, seed), levelWaited: () => log.waited, runstop: () => (now.keys.length ? now.keys.shift() : false), pausedStick: () => (now.stick.length ? now.stick.shift() : 1) };
  const P = F.makePort(new Uint8Array(65536), io, o.disk || lib.FILE);
  const used = new Set();
  for (const k of Object.keys(P)) if (typeof P[k] === 'function' && /_/.test(k)) {
    const f = P[k]; P[k] = function (...a) { used.add(k); if (o.count) o.count(k); return f.apply(this, a); };
    if (F.GEN.has(k)) Object.setPrototypeOf(P[k], Object.getPrototypeOf(f));
  }
  const irqs = {};
  for (const [a, name] of Object.entries(P.IRQS)) irqs[a] = () => {
    if (name === 'irq_play') now = log.irqs.shift();
    const wait = P[name]();
    if (wait) while (!wait.next().done);           // a pause, played through on what the game read
  };
  const play = lib.player(KIND[o.kind] || o.kind, seed), v = lib.view(m), r = lib.rng(seed * 31 + 7);
  let start = 0, last = -99, checked = 0, off = null;
  const ls = new Lockstep({ machine: m, port: P, program: Q => Q.main(), entry: lib.START, checkpoints: F.CHECKPOINTS, irqs, hooks: lib.hooks(seed, log),
    irqBytes: [0x2E, 0x159E, 0x8813, 0xB895, 0x1B96], compare: [[2, 0xFF], [0x200, 0xFFFF]], ignore: [0xA5EF, 0xA5F1], chips: ['colour', 'vic', 'sid'], maxFrames: 20000, timing: st => {
      if (o.timing) o.timing(st, P);
      const d = ls.compare();
      checked++;
      if (d && !off) { off = Object.assign({ at: st.to, from: st.from, frame: m.frames }, d); ls.stopped = true; }
    } });
  Object.assign(P.io, io);
  P.M[0] = m.cpu.pdir; P.M[1] = m.cpu.pdata;
  let res;
  try { res = ls.run({ passes: 1e9, stopOnDiff: true,
    onFrame: (f, mm) => { play(v); if (FRAMES[o.kind]) FRAMES[o.kind]((a, x) => { mm.ram[a] = x & 255; P.M[a] = x & 255; }, mm.ram); if (mm.frames >= o.frames) ls.stopped = true; if (o.onFrame) o.onFrame(f, mm, ls); },
    onPass: (n, mm) => {
      if (mm.frames - last > 20) start = n;        // the main loop has been away
      last = mm.frames;
      if (FORCED[o.kind]) FORCED[o.kind]((a, x) => { mm.ram[a] = x & 255; P.M[a] = x & 255; }, mm.ram, r, n, n - start);
    } }); } catch (e) { if (e !== CRASHED) throw e; res = { ok: !off, passes: m.passes, crashed: true }; }
  if (off) res.ok = false;
  return { res, m, P, used, F, checked, off, log };
}

if (require.main === module) {
  const frames = +(process.argv[2] || 8000), want = process.argv[3] || 'all', seeds = +(process.argv[4] || 1);
  const kinds = want === 'all' ? ['idle', 'cut', 'one', 'two', 'practice', 'pause', 'still', ...Object.keys(FORCED)] : want.split(',');
  const seen = new Uint8Array(65536), used = new Set();
  let ok = 0, n = 0, all = null;
  for (const kind of kinds) for (let seed = 1; seed <= seeds; seed++) {
    n++;
    let out;
    try { out = run({ kind, seed, frames, seen: process.env.SEEN ? seen : null }); } catch (e) { console.log(kind + ' ' + seed + ': ' + (e.stack || e.message).split('\n').slice(0, 9).join('\n  ')); continue; }
    all = out; for (const u of out.used) used.add(u);
    console.log(kind + ' ' + seed + ': ' + (out.res.crashed ? 'identical to the end of the crash screen' : describe(out.res)).split('\n').join('\n  ') + '; ' + out.m.frames + ' frames, ' + out.checked + ' comparisons, level ' + out.m.ram[0xB7] + ', loads ' + out.log.loads.join(' '));
    if (out.off) console.log('  differs at $' + out.off.at.toString(16) + ' from $' + (out.off.from || 0).toString(16) + ', frame ' + out.off.frame + ': ' + out.off.bytes.slice(0, 12).map(b => (b.chip || '') + '$' + b.address.toString(16) + ' game ' + b.game.toString(16) + ' port ' + b.port.toString(16)).join(', '));
    if (out.res.ok) ok++;
  }
  if (process.env.SEEN) require('fs').writeFileSync(process.env.SEEN, seen);
  if (all) {
    const names = Object.keys(all.P).filter(k => typeof all.P[k] === 'function' && /_/.test(k) && !used.has(k));
    if (names.length && want === 'all') console.log('never called: ' + names.join(' '));
  }
  console.log(ok === n ? 'ok: ' + n + ' sessions in step' : 'FAIL: ' + (n - ok) + ' of ' + n + ' sessions');
  process.exitCode = ok === n ? 0 : 1;
}
module.exports = { run, FORCED, KIND };
