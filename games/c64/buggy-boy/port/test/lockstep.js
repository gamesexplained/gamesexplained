'use strict';
// The whole port beside the game (kit/c64/lockstep.js), from the game's first instruction: title,
// menu, races on the five courses, the bonuses, the tables and names. Wherever the port names a
// checkpoint (src/core.js), in a race at each routine of the main loop and at each row of the road,
// all of RAM is compared (but the processor port and the stack), with colour RAM and the registers
// written to the video chip and the SID.
//   node port/test/lockstep.js [frames, default 6000] [session, or all] [seeds, default 1]
// A forced session changes the same bytes of the game's memory and the port's at the start of a
// pass, to reach what a plain race seldom does. SEEN=<file> writes a byte for each address, 1 where
// the game ran an instruction.
const path = require('path');
const lib = require('./lib.js');
const { Lockstep, describe } = require(path.join(lib.REPO, 'kit/c64/lockstep.js'));
const { loadPort } = require('./port.js');
const { N } = lib;

const lights = (poke, M) => { if (M[N.lights_left] && M[N.light_timer] > 2) poke(N.light_timer, 1); };   // over sooner: a standing buggy makes thirty passes a frame
const plenty = (poke, M) => { lights(poke, M); if (M[N.time_left] < 8 && !M[N.objects_off]) poke(N.time_left, 0x46); };   // of time
// nothing stops it: whole courses, to the goal
const whole = (poke, M) => {
  if (M[N.crash_count]) poke(N.crash_count, 0);
  if (!M[N.buggy_stopped]) return;
  poke(N.buggy_stopped, 0); poke(N.stop_stage, 0);
  for (const a of [N.wall_stage, N.structure_stage, N.ramp_stage]) if (M[a] === 6) poke(a, 7);
  for (const a of [N.shown_speed, N.target_speed]) if (M[a] < 0x60) poke(a, 0x60);
};
// what the main program's drawing writes: its temporaries and tables, the road, the panel's screen
const DRAWING = [[0x4D, 0x5E], [0xFB, 0xFC], [0x02A8, 0x02F0], [0x0400, 0x071F], [0x3502, 0x3507], [0x3DE1, 0x3F1F], [0x3F72, 0x3F76], [0x3FA1, 0x3FC8], [0x4400, 0x47FF], [0x7400, 0x7F3F], [0x8F46, 0x8F47],
  [0x909C, 0x909C], [0x90AF, 0x90AF], [0x96E0, 0x96E8], [0xFB25, 0xFB2B], [0xFBB2, 0xFBB2], [0xFBC3, 0xFBC3], [0xFCC0, 0xFCC3]];
const drawing = b => b.chip === 'colour' || (!b.chip && DRAWING.some(([lo, hi]) => b.address >= lo && b.address <= hi));
const SESSIONS = { title: { how: { still: true } }, tour: { how: { tour: true, wild: 3, name: true } }, wild: { how: { tour: true, wild: 60, name: true }, force: lights },
  pause: { how: { course: 2, wild: 20, pause: true, quit: true, backward: true, name: true }, force: lights } };
// a race that ends soon, with a score for the table and a name; and one on its last leg, to the goal
SESSIONS.short = { how: { course: 2, name: true }, force: (poke, M, r, n) => { lights(poke, M); if (n === 40) { poke(0x44DE, 0x39); poke(N.leg_number, 3); poke(N.time_flag_column, 4); poke(N.time_left, 1); } } };
SESSIONS.goal = { how: { course: 0, name: true }, force: (poke, M, r, n) => {
  plenty(poke, M); whole(poke, M);
  if (n === 5) { poke(N.leg_index, 8); poke(0x44DB, 0x35); poke(N.leg_number, 4); poke(N.object_stream_lo, M[0x9F94]); poke(N.object_stream_hi, M[0x9F95]); poke(N.distance_lo, 0); poke(N.distance_hi, 0); }
} };
['offroad', 'north', 'east', 'west', 'south'].forEach((name, course) => {
  SESSIONS[name] = { how: { course, wild: 6, name: true }, force: plenty };
  SESSIONS[name + '-clean'] = { how: { course, wild: 2, name: true }, force: (p, M) => { plenty(p, M); whole(p, M); } };
});

function run(o) {
  const F = o.port || loadPort();                  // port: the one a page carries (../../test_play.js)
  const S = SESSIONS[o.kind];
  const m = lib.boot();
  if (o.seen) {                                    // each instruction the game runs
    const go = m.cpu.run;
    m.cpu.run = function (q) {
      const other = q && q.executed;
      return go.call(this, Object.assign({}, q, { executed: new Proxy({}, { set(t, k, x) { o.seen[+k] = 1; if (other) other[k] = x; return true; } }) }));
    };
  }
  const P = F.makePort(new Uint8Array(65536), {});
  const used = new Set();
  for (const k of Object.keys(P)) if (typeof P[k] === 'function' && k in lib.ROUTINES) {
    const f = P[k]; P[k] = function (...a) { used.add(k); return f.apply(this, a); };
  }
  const play = lib.player(S.how, o.seed || 1), v = lib.view(m), r = lib.rng((o.seed || 1) * 31 + 7);
  let checked = 0, ends = 0, off = null, due = 0;
  const ls = new Lockstep({ machine: m, port: P, program: Q => Q.main(), entry: lib.START, checkpoints: F.CHECKPOINTS, hooks: lib.hooks(),
    irqs: Object.fromEntries(Object.entries(P.IRQS).map(([a, f]) => [a, () => P[f]()])), irqBytes: F.IRQ_BYTES || [],
    compare: [[2, 0xFF], [0x200, 0xFFFF]], ignore: o.ignore || [], chips: ['colour', 'vic', 'sid'], maxFrames: 700, timing: st => {
      if (o.timing) o.timing(st, P);
      let d = ls.compare();
      checked++;
      // The interrupt that ends a race leaves the main program in the middle of a row, which the port
      // has drawn whole or not begun: the drawing's own bytes may differ then, and nothing else
      if (d && st.to === 0x0903 && d.bytes.every(drawing)) { ls.resync(); d = null; ends++; }
      // the frames begun since: the stick and keys change here, where both sides stand at one place
      for (; due > 0; due--) play(v);
      if (d && !off) { off = Object.assign({ at: st.to, from: st.from, frame: m.frames }, d); ls.stopped = true; }
    } });
  const res = ls.run({ passes: 1e9, stopOnDiff: true,
    onFrame: (f, mm) => { due++; if (mm.frames >= o.frames) ls.stopped = true; if (o.onFrame) o.onFrame(f, mm, ls); },
    onPass: (n, mm) => {
      if (o.onPass) o.onPass(n, mm, ls);
      if (S.force) S.force((a, x) => { mm.ram[a] = x & 255; P.M[a] = x & 255; }, mm.ram, r, n);
    } });
  if (off) res.ok = false;
  return { res, m, P, used, F, checked, ends, off };
}

if (require.main === module) {
  const frames = +(process.argv[2] || 6000), want = process.argv[3] || 'all', seeds = +(process.argv[4] || 1);
  const kinds = want === 'all' ? Object.keys(SESSIONS) : want.split(',');
  const seen = new Uint8Array(65536), used = new Set();
  let ok = 0, n = 0;
  for (const kind of kinds) for (let seed = 1; seed <= seeds; seed++) {
    n++;
    let out;
    try { out = run({ kind, seed, frames, seen: process.env.SEEN ? seen : null }); } catch (e) { console.log(kind + ' ' + seed + ': ' + (e.stack || e.message).split('\n').slice(0, 9).join('\n  ')); continue; }
    for (const u of out.used) used.add(u);
    console.log(kind + ' ' + seed + ': ' + describe(out.res).split('\n').join('\n  ') + '; ' + out.m.frames + ' frames, ' + out.checked + ' comparisons, course ' + out.m.ram[N.course] + ', leg ' + (out.m.ram[N.leg_number] + 1));
    if (out.off) console.log('  differs from $' + out.off.from.toString(16) + ' at $' + out.off.at.toString(16) + ', frame ' + out.off.frame + ', ' + out.off.count + ' bytes: ' + out.off.bytes.slice(0, 12).map(b => (b.chip || '') + '$' + b.address.toString(16) + ' game ' + b.game.toString(16) + ' port ' + b.port.toString(16)).join(', '));
    if (out.res.ok) ok++;
  }
  const left = Object.keys(lib.ROUTINES).filter(k => !used.has(k));
  if (want === 'all') console.log('not run: ' + (left.join(' ') || 'none'));
  if (process.env.SEEN) require('fs').writeFileSync(process.env.SEEN, Buffer.from(seen));
  console.log(ok + '/' + n + ' sessions in step');
  process.exitCode = ok === n ? 0 : 1;
}
module.exports = { run, SESSIONS };
