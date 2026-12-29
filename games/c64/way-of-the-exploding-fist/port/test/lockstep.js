'use strict';
// The whole port beside the game (kit/c64/lockstep.js), from the hand-over at $1AED: set-up, title,
// games, high scores and all. Every pass of the exchange loop all of RAM is compared (but the
// processor port and the stack), with colour RAM and the registers written to the video chip and
// the SID.
//   node port/test/lockstep.js [frames, default 8000] [kind, or all] [seeds, default 1]
// kind is a player of lib.js, or one of the forced sessions below. A forced session changes the
// same bytes of the game's memory and the port's at the start of a pass, to reach what random play
// seldom does. SEEN=<file> writes a byte for each address, 1 where the game ran an instruction.
const path = require('path');
const lib = require('./lib.js');
const { Lockstep, describe } = require(path.join(lib.REPO, 'kit/c64/lockstep.js'));
const { loadPort } = require('./port.js');
const { N } = lib;

const FORCED = {
  // one player who wins every bout, through every rank, the bulls and past 10th dan
  ace(n, poke, M, r) {
    if (!M[N.game_running] || M[N.is_computer]) return;
    if (n % 40 === 39 && !M[N.hit_state] && !M[N.hit_state_f1]) { poke(N.hit_state_f1, 0x16); poke(N.blow_value, 1 + r(2)); poke(N.scoring_move, [6, 7, 0x0A, 0x0E, 0x18][r(5)]); }
    if (n % 1500 === 1499) poke(0xCC28 + 9 + r(5), 0x39);      // a score about to carry
  },
  // the bull after every rank: a win at the fourth backdrop
  bull(n, poke, M, r) {
    if (M[N.game_running] && !M[N.is_computer]) { poke(N.stage, 3); poke(N.wins_to_rank, 1); if (n % 8 === 7) poke(N.halves, 3); }
    FORCED.ace(n, poke, M, r);
  },
  // two players whose clocks run low, so that bouts end by time
  late(n, poke, M) { if (n % 30 === 29 && M[N.clock_seconds] > 3) { poke(N.clock_seconds, 3); } },
  // the fighters at every height against each other: the raster chain's six orders
  high(n, poke, M, r) { if (n % 7 === 0) { const x = r(2); poke(N.fighter_y + x, 0x50 - r(0x20)); } },
  // games lost with a score for the table, and names typed for it
  names(n, poke, M, r) {
    if (M[N.game_running] && n % 60 === 20) for (let i = 0; i < 6; i++) poke(0xCC28 + 9 + i, i < 2 ? 0x20 : 0x30 + r(10));
  },
  // bouts level when the clock runs out, which are fought again
  ties(n, poke, M, r) {
    if (M[N.clock_seconds] > 2 && n % 20 === 19) poke(N.clock_seconds, 2);
    if (r(3)) { poke(N.halves_f1, M[N.halves]); poke(N.bout_points_f1, M[N.bout_points] ^ (r(4) ? 0 : 1)); }
    if (!M[N.is_computer] && !r(3)) { const same = r(2); for (let i = 0; i < 6; i++) if (same) poke(0xCC28 + 0x19 + i, M[0xCC28 + 9 + i]); }
  },
  tied(n, poke, M, r) { FORCED.ties(n, poke, M, r); },
  // past 10th dan, where the backdrops go round and the level is drawn by lot
  dans(n, poke, M, r) {
    if (M[N.game_running] && M[N.stage] < 0x0A) { poke(N.stage, 0x0A); poke(N.fighter_level_f1, 0x0A); }
    FORCED.ace(n, poke, M, r);
  },
  // the computer at every level, for either fighter, from every distance
  levels(n, poke, M, r) {
    if (n % 200 === 0) { poke(N.fighter_level, r(12)); poke(N.fighter_level_f1, r(12)); }
    if (n % 97 === 0) poke(N.fighter_x + r(2), 0x10 + r(0x78));
    if (n % 61 === 0) poke(N.fighter_facing + r(2), r(2));
    if (n % 150 === 0) poke(N.ai_plan + r(2), 1 + r(9));
    if (n % 9 === 0) poke(N.random_state, 1 + r(255));
  },
};
const KIND = { ace: 'ace', bull: 'ace', late: 'two', high: 'two', names: 'loser', ties: 'one', tied: 'two', dans: 'ace', levels: 'idle' };

function run(o) {
  const F = o.port || loadPort();          // port: the one a page carries (../../test_play.js)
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
  for (const k of Object.keys(P)) if (typeof P[k] === 'function' && /^[a-z]\w*_\w+|^main$/.test(k)) { const f = P[k]; P[k] = function (...a) { used.add(k); return f.apply(this, a); }; if (F.GEN.has(k)) Object.setPrototypeOf(P[k], Object.getPrototypeOf(f)); }
  const kind = KIND[o.kind] || o.kind, play = lib.player(kind, o.seed || 1), v = lib.view(m), r = lib.rng((o.seed || 1) * 31 + 7);
  let passFrame = 0, due = -1;
  const ls = new Lockstep({ machine: m, port: P, program: Q => Q.main(), entry: lib.START, checkpoints: F.CHECKPOINTS,
    irqs: Object.fromEntries(Object.entries(P.IRQS).map(([a, f]) => [a, f === 'nmi_bg_yellow' ? () => P[f]() : () => P.interrupt(f)])), irqBytes: F.IRQ_BYTES, compare: [[2, 0xFF], [0x200, 0xFFFF]], chips: ['colour', 'vic', 'sid'], maxFrames: 1200,
    timing: st => { if (o.timing) o.timing(st, P); if (m.frames - passFrame > 2 && m.frames !== due) { due = m.frames; play(v); } } });
  P.M[0] = m.cpu.pdir; P.M[1] = m.cpu.pdata;
  // the game's last read of the sprite collisions outside its interrupts: the port, stopped just
  // after the read, gets the same
  let touched = 0;
  const rd = m.ioRead;
  m.ioRead = function (a) { const x = rd.call(this, a); if (a === 0xD01E && ls.irq === null) touched = x; return x; };
  const vr = P.io.vicRead;
  P.io.vicRead = q => ((q & 0x3F) === 0x1E ? touched : vr(q));
  const res = ls.run({ passes: 1e9, stopOnDiff: true, onPass: (n, mm) => {
    passFrame = mm.frames;
    if (o.onPass) o.onPass(n, mm, ls);
    if (FORCED[o.kind]) FORCED[o.kind](n, (a, x) => { mm.ram[a] = x; P.M[a] = x; }, mm.ram, r);
    play(v);
    if (mm.frames >= o.frames) ls.stopped = true;
  } });
  return { res, m, P, used, F };
}

if (require.main === module) {
  const frames = +(process.argv[2] || 8000), want = process.argv[3] || 'all', seeds = +(process.argv[4] || 1);
  const kinds = want === 'all' ? ['idle', 'one', 'two', 'keys', 'ace', 'bull', 'late', 'high', 'names', 'loser', 'ties', 'tied', 'dans', 'levels'] : want.split(',');
  const seen = new Uint8Array(65536);
  const used = new Set();
  let ok = 0, n = 0, all = null;
  for (const kind of kinds) for (let seed = 1; seed <= seeds; seed++) {
    n++;
    let out;
    try { out = run({ kind, seed, frames, seen: process.env.SEEN ? seen : null }); } catch (e) { console.log(kind + ' ' + seed + ': ' + (e.stack || e.message).split('\n').slice(0, 7).join('\n  ')); continue; }
    all = out; for (const u of out.used) used.add(u);
    console.log(kind + ' ' + seed + ': ' + describe(out.res).split('\n').join('\n  ') + '; ' + out.m.frames + ' frames, stage ' + out.m.ram[N.stage]);
    if (out.res.ok) ok++;
  }
  if (all) { const left = Object.keys(all.P).filter(k => typeof all.P[k] === 'function' && /_/.test(k) && !used.has(k)); console.log('not run: ' + (left.join(' ') || 'none')); }
  if (process.env.SEEN) require('fs').writeFileSync(process.env.SEEN, Buffer.from(seen));
  console.log(ok + '/' + n + ' sessions in step');
  process.exitCode = ok === n ? 0 : 1;
}
module.exports = { run };
