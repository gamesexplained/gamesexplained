'use strict';
// The whole port beside the game (kit/c64/lockstep.js), from the game's first instruction: title, map,
// stages, ending and name entry. Wherever the port names a checkpoint (src/core.js), at each call of
// the loop of play and each wait for a frame, all of RAM is compared (but the processor port, the
// stack and the bytes the interrupts keep the processor's registers in), with colour RAM and the
// registers written to the video chip and the SID.
//   node port/test/lockstep.js [frames, default 6000] [kind, or all] [seeds, default 1]
// kind is a player of lib.js, or one of the forced sessions below. A forced session changes the same
// bytes of the game's memory and the port's as a step of play begins, to reach what random play
// seldom does. SEEN=<file> writes a byte for each address, 1 where the game ran an instruction.
const path = require('path');
const lib = require('./lib.js');
const { Lockstep, describe } = require(path.join(lib.REPO, 'kit/c64/lockstep.js'));
const { loadPort } = require('./port.js');
const { N } = lib;

// f(poke, M, r, n): n counts the steps of play
const driving = M => M[N.actor_type] === 0 && M[N.road_end_flag] === 0;
const fuel = (poke, M) => { if (M[N.fuel_left] < 8) poke(N.fuel_left, 0x20); };
const end = (poke, M) => { if (driving(M) && M[N.road_row_high] > 0x9C) { poke(N.road_row_high, 0x9C); poke(N.road_place_high, 0x9E); poke(N.road_row_low, 0x10); poke(N.road_place_low, 0x10); } };
const FORCED = {
  // fuel without end: whole stages, one after another
  tank(poke, M) { fuel(poke, M); },
  // the same, and nothing knocks the car about
  safe(poke, M) { fuel(poke, M); if (M[N.protection_steps] < 0x20 && driving(M)) poke(N.protection_steps, 0x64); },
  // every stage cut short, one after another, to the ending
  hurry(poke, M, r, n) { fuel(poke, M); if (n % 130 === 129) end(poke, M); },
  // the last stage's end, with the rival behind and with the rival ahead
  win(poke, M, r, n) { last(poke, M, n); if (M[N.road_end_flag]) poke(N.rival_state, 4); },
  lose(poke, M, r, n) { last(poke, M, n); if (M[N.road_end_flag]) poke(N.rival_state, 0x0A); },
  // the fuel gone early, over and over, with scores for every place in the table
  over(poke, M, r, n) { if (driving(M) && n % 60 === 59) { poke(N.fuel_left, 0); poke(N.fuel_step_count, M[N.fuel_interval]); poke(N.fuel_quarters_given, r(4)); poke(N.stage_number, r(9)); for (let i = 0; i < 4; i++) poke(N.score_1 + i, i ? r(10) << 4 | r(10) : r(3) ? 0 : r(3)); } },
};
const last = (poke, M, n) => { if (n === 1) poke(N.stage_number, 8); if (n > 30) end(poke, M); };
// actors of every type, one after another, near the car
FORCED.zoo = (poke, M, r, n) => {
  fuel(poke, M);
  // a type with a frame it never has can take a picture from behind the table, which the game would
  // read from wherever that points, its own counters among it
  for (let x = 2; x < 10; x++) if (M[N.actor_shape + x] >= N.shape_list_high - N.shape_list_low) poke(N.actor_shape + x, 0x20);
  if (!driving(M) || n % 9) return;
  const x = 2 + r(8), t = 2 + Math.floor(n / 9) % 0x51;
  if (t === 2 || t === 3 || t === 0x29 || t === 0x2A) return;
  poke(N.actor_type + x, t); poke(N.actor_frame + x, r(5) + 1); poke(N.actor_x + x, 0x30 + r(0x50)); poke(N.actor_x_high + x, 0); poke(N.actor_y + x, 0x40 + r(0x60)); poke(N.actor_vertical_speed + x, r(5)); poke(N.actor_timer + x, 1 + r(8));
};
// what is rare: falls, jumps, skids and walls under the car and the rival, and the rival in every state
FORCED.trouble = (poke, M, r, n) => {
  fuel(poke, M);
  if (!driving(M) || n % 40) return;
  if (r(3) === 0) poke(N.player_state, 2 * some(r, [1, 2, 3, 4, 7, 8, 9])), poke(N.state_phase, 1 + r(0x14)), poke(N.state_steps, 3), poke(N.change_steps, 9);
  else if (r(2)) poke(N.rival_state, 2 * r(10)), poke(N.rival_timer, 1 + r(9)), poke(N.rival_vertical_speed, r(5));
  else poke(N.frogs_on_car, r(4));
};
const some = (r, a) => a[r(a.length)];
// a stage of its own from the first game on, with every stretch of its road
const STAGE = { zoo: r => r(9), trouble: r => r(9) };
for (let s = 1; s <= 9; s++) { FORCED['stage' + s] = fuel; STAGE['stage' + s] = () => s - 1; }
const KINDS = ['idle', 'play', 'drive', 'pause', 'quit', 'secrets', ...Object.keys(FORCED)];
const ROUTINE = (P, k) => typeof P[k] === 'function' && (/_/.test(k) || k in N);

function run(o) {
  const F = o.port || loadPort();                  // port: the one a page carries (../../test_play.js)
  const m = lib.boot({ random: o.seed || 1 });
  if (o.seen) { const st = m.cpu.step; m.cpu.step = function () { o.seen[this.pc] = 1; return st.apply(this, arguments); }; }
  if (o.prepare) o.prepare(m);                     // for the pacing (../scripts/time-routines.js)
  const P = F.makePort(new Uint8Array(65536), {});
  const used = new Set();
  for (const k of Object.keys(P)) if (ROUTINE(P, k)) {
    const f = P[k];
    P[k] = function (...a) { used.add(k); if (o.count) o.count(k); return f.apply(this, a); };
    Object.setPrototypeOf(P[k], Object.getPrototypeOf(f));
  }
  const poke = (a, x) => { m.ram[a] = x & 255; P.M[a] = x & 255; return x; };
  const play = lib.player(FORCED[o.kind] ? 'drive' : o.kind, o.seed || 1), v = lib.view(m), r = lib.rng((o.seed || 1) * 31 + 7);
  let off = null, due = 0, n = 0, checked = 0, drawn = 0;
  const irqs = Object.fromEntries(Object.keys(P.IRQS).map(a => [a, P.IRQS[a] ? () => P.interrupt(+a) : null]));
  const ls = new Lockstep({ machine: m, port: P, program: Q => Q.start_game(), entry: lib.START, checkpoints: F.CHECKPOINTS, waits: F.WAITS,
    irqBytes: F.IRQ_BYTES, hooks: lib.HOOKS, irqs, compare: [[2, 0xFF], [0x200, 0xFFFF]],
    ignore: [[0x08, 0x0A], 0x47AA, 0x47AC, 0x47AE], chips: ['colour', 'vic', 'sid'], maxFrames: 900, timing: st => {
      if (o.timing) o.timing(st, P, m);
      const d = ls.compare();
      checked++;
      if (!d && drawn !== m.drawn && !off) { off = { at: st.to, from: st.from, frame: m.frames, bytes: [], drawn: [m.drawn, drawn] }; ls.stopped = true; return; }
      if (d && !off) { off = Object.assign({ at: st.to, from: st.from, frame: m.frames }, d); ls.stopped = true; return; }
      if (st.to === 0x13E0 && STAGE[o.kind]) poke(N.stage_number, STAGE[o.kind](r));
      if (st.to === lib.PASS) { n++; if (FORCED[o.kind]) FORCED[o.kind](poke, m.ram, r, n); }
      // the frames begun since: the stick and the keys change here, where both sides stand at one place
      for (; due > 0; due--) play(v);
    } });
  const rd = ls.chips.ioRead;
  ls.chips.ioRead = function (a) {
    if (ls.replaying === null && (a === 0xDC04 || (ls.seeded ? lib.volatile(a) : a === 0xD012))) { if (a === 0xDC04) ls.seeded = true; return lib.series(m.random, drawn++); }
    return rd.call(this, a);
  };
  const res = ls.run({ passes: 1e9, stopOnDiff: true, onFrame: (f, mm) => {
    due++;
    if (mm.frames >= o.frames) ls.stopped = true; if (o.onFrame) o.onFrame(f, mm, ls, P); } });
  if (off) res.ok = false;
  return { res, m, P, used, F, checked, off };
}
const place = off => 'differs from $' + off.from.toString(16) + ' to $' + off.at.toString(16) + ', frame ' + off.frame + ': ' + (off.drawn ? 'random numbers drawn, game ' + off.drawn[0] + ' port ' + off.drawn[1] : '')
  + off.bytes.slice(0, +(process.env.SHOW || 12)).map(b => (b.chip || '') + '$' + b.address.toString(16) + ' game ' + b.game.toString(16) + ' port ' + b.port.toString(16)).join(', ');

if (require.main === module) {
  const frames = +(process.argv[2] || 6000), want = process.argv[3] || 'all', seeds = +(process.argv[4] || 1);
  const seen = new Uint8Array(65536), used = new Set();
  let ok = 0, n = 0, all = null;
  for (const kind of want === 'all' ? KINDS : want.split(',')) for (let seed = 1; seed <= seeds; seed++) {
    n++;
    let out;
    const t0 = Date.now();
    try { out = run({ kind, seed, frames, seen: process.env.SEEN ? seen : null }); } catch (e) { console.log(kind + ' ' + seed + ': ' + (e.stack || e.message).split('\n').slice(0, 9).join('\n  ')); continue; }
    all = out; for (const u of out.used) used.add(u);
    console.log(kind + ' ' + seed + ': ' + describe(out.res).split('\n').join('\n  ') + '; ' + out.m.frames + ' frames, ' + out.checked + ' comparisons, stage ' + (out.m.ram[N.stage_number] + 1) + ', ' + ((Date.now() - t0) / 1000).toFixed(0) + ' s');
    if (out.off) console.log('  ' + place(out.off));
    if (out.res.ok) ok++;
  }
  if (all) { const left = Object.keys(all.P).filter(k => ROUTINE(all.P, k) && !used.has(k)); console.log('not run: ' + (left.join(' ') || 'none')); }
  if (process.env.SEEN) require('fs').writeFileSync(process.env.SEEN, Buffer.from(seen));
  console.log(ok + '/' + n + ' sessions in step');
  process.exitCode = ok === n ? 0 : 1;
}
module.exports = { run, KINDS, FORCED, place };
