'use strict';
// The whole port beside the game (kit/c64/lockstep.js), from the loader's jump: start-up, title and
// drums, menu, story, escape, play, the attract mode, Doh and the ending. Wherever the port names a
// checkpoint (src/core.js), once a frame of play or more, all of RAM is compared (but the processor
// port and the stack), with colour RAM and the registers written to the video chip and the SID.
//   node port/test/lockstep.js [frames, default 6000] [kind, or all] [seeds, default 1]
// kind is a player of lib.js, or one of the forced sessions below. A forced session changes the
// same bytes of the game's memory and the port's at the start of a frame of play, to reach what
// random play seldom does. SEEN=<file> writes a byte for each address, 1 where the game ran an
// instruction.
const path = require('path');
const lib = require('./lib.js');
const { Lockstep, describe } = require(path.join(lib.REPO, 'kit/c64/lockstep.js'));
const { loadPort } = require('./port.js');
const { N } = lib;

// f(poke, M, r, n): n counts the frames of play
const start = (poke, M, n, round) => { if (n === 1) { poke(N.round_p1, round - 1); poke(N.bricks_left, 0); } };
const never = (poke, M) => { if (!M[N.death_frame]) for (let x = 0; x < 3; x++) if (M[N.ball_active + x] && M[N.ball_y + x] > 0xEE) poke(N.ball_dy + x, 0xFF); };
const give = t => (poke, M, r, n) => { never(poke, M); if (n % 90 === 60 && !M[N.exiting] && !M[N.death_frame]) { poke(N.capsule_type, t(r)); poke(N.capsule_y, 0xD8); poke(N.capsule_x, M[N.vaus_x] + 4); } };
const FORCED = {
  // every capsule by the dozen, and each alone
  capsules: give(r => 1 + r(7)), laser: give(r => 5), breaks: give(r => 6), three: give(r => 4), enlarge: give(r => r(2) ? 3 : 5), caught: give(r => 2), lives: give(r => 7),
  // the rounds one after the other, each left after a while
  rounds(poke, M, r, n) { never(poke, M); if (n % 200 === 199 && M[N.round_p1] < 31) poke(N.bricks_left, 0); },
  // the last round of bricks, Doh, and its end
  doh(poke, M, r, n) { start(poke, M, n, 32); if (M[N.round_p1] === 32) { never(poke, M); if (n % 40 === 0 && M[N.bricks_left] > 1 && M[N.bricks_left] < 0x80) poke(N.bricks_left, 1); } },
  // Doh, its shots left to land, and a life lost there, for one player and for two
  shots(poke, M, r, n) { start(poke, M, n, 32); if (M[N.round_p1] === 32) never(poke, M); },
  shots2(...a) { FORCED.shots(...a); },
  // rounds with silver and gold, the ball at any speed and place
  metal(poke, M, r, n) { start(poke, M, n, 3 + r(28)); never(poke, M); if (n % 50 === 49) { poke(N.ball_speed, 1 + r(11)); poke(N.ball_rate_x, [0x40, 0xF0, 0xFF][r(3)]); } if (n % 400 === 399) { poke(N.round_p1, r(31)); poke(N.bricks_left, 0); } },
  // enemies let in quickly, and scores and lives about to carry
  enemies(poke, M, r, n) { never(poke, M); if (n % 30 === 0) poke(N.enemy_spawn_timer, 0xBE); if (n % 500 === 499) { poke(N.round_p1, r(31)); poke(N.bricks_left, 0); } },
  carry(poke, M, r, n) { never(poke, M); if (n % 70 === 0) { poke(N.score_p1, 0x95); poke(N.score_p1 + 1, 0x99); poke(N.score_p1 + 2, r(2) ? 0x99 : r(10)); } if (n % 160 === 0) poke(N.lives_p1, [0x09, 0x19, 0x87, 0x98, 0x99][r(5)]); },
  // the ball with no brick to break: the angle changed after fifty bounces
  bounces(poke, M, r, n) { never(poke, M); if (n % 60 === 0) for (let x = 0; x < 3; x++) poke(N.ball_loop_count + x, 0x2F); },
  // lives lost quickly
  lost(poke, M, r, n) { if (n % 120 === 119 && !M[N.death_frame]) { for (let x = 0; x < 3; x++) poke(N.ball_active + x, 0); if (r(2)) poke(N.lives_p1 + M[N.current_player], 0); } },
  lost2(...a) { FORCED.lost(...a); },
  // an attract mode whose Vaus catches what falls, the break capsule among it
  // the exit open there, and the Vaus at it: it starts to leave, and the ball calls it back
  escape(poke, M, r, n) { if (n >= 400 && n < 700 && !M[N.exiting] && M[N.round_p1] === 4) { if (n === 400) poke(N.break_state, 1); poke(N.ball_x, 0xE4); poke(N.ball_y, 0xA0); } },
  // a key while the game plays itself
  key(poke, M, r, n) {},
  // Doh beaten by the first of two players, whose turn the second then has
  doh2(...a) { FORCED.doh(...a); },
  // bricks broken in the few frames that give the rarer capsules, in a round with no silver
  window(poke, M, r, n) { start(poke, M, n, 2); never(poke, M); if (n > 60) { poke(N.frame_counter, n % 10); if (n % 20 === 0) poke(N.last_capsule, 0); if (n % 300 === 299) { poke(N.lives_p1, [4, 5, 8, 2][r(4)]); poke(N.frame_counter_hi, r(2) ? 0x12 : 3); } } },
  demo(poke, M, r, n) { if (n % 90 === 60) { poke(N.capsule_type, 1 + r(7)); poke(N.capsule_y, 0xD8); poke(N.capsule_x, M[N.vaus_x] + 4); } },
};
// the mouse reader's nibble: its movement has gone to X by the last one, so what it reads is a register
// of CIA 1's that the movement picks, a timer among them, which the port does not count. Nothing
// reads the nibble after it (../src/g-vaus.js, read_neos_mouse).
const IGNORE = [N.mouse_nibble];
const KIND = { doh: 'joy', shots2: 'two', lost2: 'two', demo: 'idle', key: 'joy', doh2: 'two', escape: 'idle', carry: 'paddles', enemies: 'keys', metal: 'paddles' };

function run(o) {
  const F = o.port || loadPort();                  // port: the one a page carries (../../test_play.js)
  const m = o.machine || lib.boot({ steady: true });
  if (o.seen || o.watch) {                         // each instruction the game runs
    const go = m.cpu.run, on = o.watch ? o.watch(m) : a => { o.seen[a] = 1; };
    m.cpu.run = function (q) {
      const other = q && q.executed;
      return go.call(this, Object.assign({}, q, { executed: new Proxy({}, { set(t, k, x) { on(+k); if (other) other[k] = x; return true; } }) }));
    };
  }
  const P = F.makePort(new Uint8Array(65536), {});
  const used = new Set();
  for (const k of Object.keys(P)) if (typeof P[k] === 'function' && /_/.test(k) && !F.GEN.has(k)) { const f = P[k]; P[k] = (...a) => { used.add(k); return f(...a); }; }
  const play = lib.player(FORCED[o.kind] ? KIND[o.kind] || 'joy' : o.kind, o.seed || 1), v = lib.view(m), r = lib.rng((o.seed || 1) * 31 + 7);
  let looks = 0, checked = 0, off = null, due = 0, n = 0;
  P.beam = () => lib.beam(looks++);
  const ls = new Lockstep({ machine: m, port: P, program: Q => Q.main(), entry: lib.START, checkpoints: F.CHECKPOINTS, irqBytes: F.IRQ_BYTES,
    irqs: Object.fromEntries(Object.entries(P.IRQS).map(([a, f]) => [a, () => P[f]()])), nmi: undefined,
    compare: [[2, 0xFF], [0x200, 0xFFFF]], ignore: IGNORE, chips: ['colour', 'vic', 'sid'], maxFrames: 700, timing: st => {
      if (o.timing) o.timing(st, P);
      const d = ls.compare();
      checked++;
      if (d && !off) { off = Object.assign({ at: st.to, frame: m.frames }, d); ls.stopped = true; return; }
      if (st.to === lib.PASS && v.stage === 'play' && FORCED[o.kind] && !m.ram[N.drum_mode]) FORCED[o.kind]((a, x) => { m.ram[a] = x & 255; P.M[a] = x & 255; }, m.ram, r, ++n);
      // these want the attract mode, which waits for the title's tune to end: it ends early
      if (['demo', 'escape', 'key'].includes(o.kind) && m.frames > 300 && m.frames < 340 && v.stage === 'title') for (const M of [m.ram, P.M]) for (const a of [N.v1_playing, N.v2_playing, N.v3_playing, N.v1_life_timer, N.v2_life_timer, N.v3_life_timer]) M[a] = 0;
      // the frames begun since: the controls change here, where both sides stand at one place
      for (; due > 0; due--) if (o.kind !== 'key' || m.frames > 900 || m.frames < 5) play(v);
      if (o.onCheck) o.onCheck(st, m, P);
    } });
  const sid = P.io.sidRead;
  P.io.sidRead = k => ((k & 0x1F) === 0x19 || (k & 0x1F) === 0x1A ? m.pot[(k & 0x1F) - 0x19] : sid(k));
  P.M[0] = m.cpu.pdir; P.M[1] = m.cpu.pdata;
  const res = ls.run({ passes: 1e9, stopOnDiff: true, onFrame: (f, mm) => { due++; if (mm.frames >= o.frames) ls.stopped = true; if (o.onFrame) o.onFrame(f, mm, ls); } });
  if (off) res.ok = false;
  return { res, m, P, used, F, checked, off, looks };
}

if (require.main === module) {
  const frames = +(process.argv[2] || 6000), want = process.argv[3] || 'all', seeds = +(process.argv[4] || 1);
  const kinds = want === 'all' ? ['idle', 'joy', 'keys', 'paddles', 'mouse', 'mice', 'two', 'sticks', 'both', 'absent', 'menu', ...Object.keys(FORCED)] : want.split(',');
  const seen = new Uint8Array(65536), used = new Set();
  let ok = 0, n = 0, all = null;
  for (const kind of kinds) for (let seed = 1; seed <= seeds; seed++) {
    n++;
    let out;
    try { out = run({ kind, seed, frames, seen: process.env.SEEN ? seen : null }); } catch (e) { console.log(kind + ' ' + seed + ': ' + (e.stack || e.message).split('\n').slice(0, 9).join('\n  ')); continue; }
    all = out; for (const u of out.used) used.add(u);
    const M = out.m.ram;
    console.log(kind + ' ' + seed + ': ' + describe(out.res).split('\n').join('\n  ') + '; ' + out.m.frames + ' frames, ' + out.checked + ' comparisons, ' + lib.stage(M, out.m.vic) + ', round ' + (M[N.round_p1] + 1) + ', lives ' + M[N.lives_p1].toString(16) + ', score ' + [2, 1, 0].map(k => M[N.score_p1 + k].toString(16).padStart(2, '0')).join('') + '0' + (out.looks ? ', ' + out.looks + ' looks at the beam' : ''));
    if (out.off) console.log('  differs at $' + out.off.at.toString(16) + ', frame ' + out.off.frame + ': ' + out.off.bytes.slice(0, 10).map(b => (b.chip || '') + '$' + b.address.toString(16) + ' game ' + b.game.toString(16) + ' port ' + b.port.toString(16) + (b.restored ? ' (restored)' : '')).join(', '));
    if (out.res.ok) ok++;
  }
  if (all) { const left = Object.keys(all.P).filter(k => typeof all.P[k] === 'function' && /_/.test(k) && !all.F.GEN.has(k) && !used.has(k)); console.log('not run: ' + (left.join(' ') || 'none')); }
  if (process.env.SEEN) require('fs').writeFileSync(process.env.SEEN, Buffer.from(seen));
  console.log(ok + '/' + n + ' sessions in step');
  process.exitCode = ok === n ? 0 : 1;
}
module.exports = { run, FORCED };
