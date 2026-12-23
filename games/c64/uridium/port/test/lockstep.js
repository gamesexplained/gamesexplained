'use strict';
// The whole port beside the game (kit/c64/lockstep.js), from the game's first instruction: start-up,
// title, demonstration, games and hall of fame. Wherever the port names a checkpoint (src/core.js):
// at each frame of play, of the launch, the landing and the take-off, and at the end of each delay
// on the other screens, all of RAM is compared (but the processor port and the stack), with colour
// RAM and the registers written to the video chip and the SID.
//   node port/test/lockstep.js [frames, default 8000] [kind, or all] [seeds, default 1]
// kind is a player of lib.js, or one of the forced sessions below. A forced session changes the
// same bytes of the game's memory and the port's at the start of a pass, to reach what random play
// seldom does. SEEN=<file> writes a byte for each address, 1 where the game ran an instruction.
const path = require('path');
const lib = require('./lib.js');
const { Lockstep, describe } = require(path.join(lib.REPO, 'kit/c64/lockstep.js'));
const { loadPort } = require('./port.js');
const { N } = lib;

// f(poke, M, r, n): n counts the passes
const safe = (poke, M) => { if (M[N.manta_lost]) poke(N.manta_lost, 0); };
const land = (poke, M) => {                        // the runway under a Manta flying right, all waves gone
  if (M[N.landing] === 0) poke(N.landing, 1);
  if (M[N.landing] === 1 && M[N.manta_state] === 1) { const p = M[N.under_manta] + 256 * M[N.under_manta_hi] + 1; for (let i = -3; i < 40; i++) poke(p + i, 0x6F); }
};
const FORCED = {
  // a Manta that flies into nothing: whole wave lists, and "Land now!"
  whole(poke, M) { safe(poke, M); },
  // the same on each Dreadnought in turn, by its number
  levels(poke, M, r, n) { safe(poke, M); if (n % 400 === 399) { poke(N.manta_lost, 1); poke(N.next_level, M[N.level] % 15 + 1); } },
  // mines and bullets by the dozen
  hot(poke, M, r, n) { poke(N.fire_chance, 0xFF); if (r(40)) safe(poke, M); if (n % 700 === 699) { poke(N.manta_lost, 1); poke(N.next_level, 1 + r(15)); } },
  // a landing soon after each start, the chamber, the bonuses and the take-off
  land(poke, M, r, n, since) { safe(poke, M); if (since > 260) land(poke, M); },
  // the same, and the countdown left to run out
  late(...a) { FORCED.land(...a); },
  // the fifteenth Dreadnought, round to the first and harder
  round(poke, M, r, n, since) { if (M[N.level] < 14) { poke(N.level, 14); poke(N.next_level, 14); } FORCED.land(poke, M, r, n, since); },
  // lives lost quickly with scores for the table
  scores(poke, M, r, n, since) {
    if (since === 3) { for (let i = 1; i < 4; i++) poke(N.score + i, r(10) << 4 | r(10)); if (r(2)) poke(N.score + 1, r(3)); }
    if (since > 40 && r(20) === 0) { poke(N.manta_lost, r(2) ? 0x80 : 1); poke(N.lives, 1); }
  },
  // the same, with nobody there to enter a name
  absent(...a) { FORCED.scores(...a); },
  // two players, the second out first
  second(poke, M, r, n, since) { if (since > 40 && r(20) === 0) { poke(N.manta_lost, 0x80); if (M[N.player] === 2) poke(N.lives, 1); } },
  // a score about to carry, all the way at times, and lives by the dozen
  carry(poke, M, r, n) {
    safe(poke, M);
    if (n % 50 === 0) { poke(N.score_3, r(100) < 50 ? 0x95 : 0x80); poke(N.score_2, 0x99); if (r(6) === 0) { poke(N.score + 1, 0x99); poke(N.score, 0x99); } }
    if (n % 90 === 0) poke(N.lives, [0x09, 0x19, 0x99, 0x98, 0x03][r(5)]);
  },
  // the Manta anywhere and at any speed, moved only while it flies level (edge-on at the ends of
  // the map, where play cannot take it, the game animates it from zero page)
  flight(poke, M, r, n) {
    safe(poke, M);
    if (n % 60 === 0 && (M[N.manta_state] & 0x83) === 1) { poke(N.map_pos_hi, 1 + r(12)); poke(N.manta_y, 0x62 + r(0x75)); }
    if (n % 45 === 0 && (M[N.manta_state] & 0x83) === 1 && M[N.map_pos_hi] > 0 && M[N.map_pos_hi] < 14) poke(N.speed, M[N.manta_state] & 4 ? 1 + r(8) : -1 - r(8));
  },
};
const KIND = { land: 'one', late: 'slow', round: 'one', tour: 'idle', scores: 'one', absent: 'patient', second: 'two', carry: 'one', whole: 'one', levels: 'one', hot: 'one', flight: 'one' };

function run(o) {
  const F = o.port || loadPort();                  // port: the one a page carries (../../test_play.js)
  const m = lib.boot();
  if (o.seen || o.watch) {                         // each instruction the game runs
    const go = m.cpu.run, on = o.watch ? o.watch(m) : a => { o.seen[a] = 1; };
    m.cpu.run = function (q) {
      const other = q && q.executed;
      return go.call(this, Object.assign({}, q, { executed: new Proxy({}, { set(t, k, x) { on(+k); if (other) other[k] = x; return true; } }) }));
    };
  }
  const P = F.makePort(new Uint8Array(65536), {});
  const used = new Set();
  for (const k of Object.keys(P)) if (typeof P[k] === 'function' && (k === 'main' || k === 'title' || k === 'game' || k === 'demo' || /^[a-z]\w*_\w+$/.test(k))) {
    const f = P[k]; P[k] = function (...a) { used.add(k); return f.apply(this, a); };
    if (F.GEN.has(k)) Object.setPrototypeOf(P[k], Object.getPrototypeOf(f));
  }
  const play = lib.player(KIND[o.kind] || o.kind, o.seed || 1), v = lib.view(m), r = lib.rng((o.seed || 1) * 31 + 7);
  let start = 0, last = -99, checked = 0, off = null, due = 0;
  const ls = new Lockstep({ machine: m, port: P, program: Q => Q.main(), entry: lib.START, checkpoints: F.CHECKPOINTS,
    irqs: Object.fromEntries(Object.entries(P.IRQS).map(([a, f]) => [a, () => P[f]()])),
    compare: [[2, 0xFF], [0x200, 0xFFFF]], chips: ['colour', 'vic', 'sid'], maxFrames: 700, timing: st => {
      if (o.timing) o.timing(st, P);
      const d = ls.compare();
      checked++;
      // a demonstration whose time runs out before it crashes
      if (o.kind === 'tour' && m.ram[N.game_mode] === 1 && st.to === 0x221A && m.ram[N.counter] > 1) for (const M of [m.ram, P.M]) M[N.counter] = 1;
      // the frames begun since: the sticks and keys change here, where both sides stand at one place
      for (; due > 0; due--) play(v);
      if (d && !off) { off = Object.assign({ at: st.to, frame: m.frames }, d); ls.stopped = true; }
    } });
  P.M[0] = m.cpu.pdir; P.M[1] = m.cpu.pdata;
  const res = ls.run({ passes: 1e9, stopOnDiff: true,
    onFrame: (f, mm) => {
      due++;
      if (mm.frames >= o.frames) ls.stopped = true;
      if (o.onFrame) o.onFrame(f, mm, ls);
    },
    onPass: (n, mm) => {
      if (o.onPass) o.onPass(n, mm, ls);
      if (mm.frames - last > 20) start = n;        // the play loop has been away
      last = mm.frames;
      if (FORCED[o.kind]) FORCED[o.kind]((a, x) => { mm.ram[a] = x & 255; P.M[a] = x & 255; }, mm.ram, r, n, n - start);
    } });
  if (off) res.ok = false;
  return { res, m, P, used, F, checked, off };
}

if (require.main === module) {
  const frames = +(process.argv[2] || 8000), want = process.argv[3] || 'all', seeds = +(process.argv[4] || 1);
  const kinds = want === 'all' ? ['idle', 'tour', 'message', 'keys', 'one', 'two', 'sticks', 'pause', ...Object.keys(FORCED)] : want.split(',');
  const seen = new Uint8Array(65536), used = new Set();
  let ok = 0, n = 0, all = null;
  for (const kind of kinds) for (let seed = 1; seed <= seeds; seed++) {
    n++;
    let out;
    try { out = run({ kind, seed, frames, seen: process.env.SEEN ? seen : null }); } catch (e) { console.log(kind + ' ' + seed + ': ' + (e.stack || e.message).split('\n').slice(0, 9).join('\n  ')); continue; }
    all = out; for (const u of out.used) used.add(u);
    console.log(kind + ' ' + seed + ': ' + describe(out.res).split('\n').join('\n  ') + '; ' + out.m.frames + ' frames, ' + out.checked + ' comparisons, level ' + out.m.ram[N.level]);
    if (out.off) console.log('  differs at $' + out.off.at.toString(16) + ', frame ' + out.off.frame + ': ' + out.off.bytes.slice(0, 8).map(b => (b.chip || '') + '$' + b.address.toString(16) + ' game ' + b.game.toString(16) + ' port ' + b.port.toString(16)).join(', '));
    if (out.res.ok) ok++;
  }
  if (all) { const left = Object.keys(all.P).filter(k => typeof all.P[k] === 'function' && /_/.test(k) && !used.has(k)); console.log('not run: ' + (left.join(' ') || 'none')); }
  if (process.env.SEEN) require('fs').writeFileSync(process.env.SEEN, Buffer.from(seen));
  console.log(ok + '/' + n + ' sessions in step');
  process.exitCode = ok === n ? 0 : 1;
}
module.exports = { run };
