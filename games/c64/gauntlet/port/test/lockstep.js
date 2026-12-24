'use strict';
// The whole port beside the game (kit/c64/lockstep.js), from where the hero selection hands over:
// the start-up, games for one player and two, levels, treasure rooms and message screens. Wherever
// the port names a checkpoint (src/core.js), before each routine of the play loops and after each
// wait, all of RAM is compared (but the stack and the work bytes below), with colour RAM and the
// registers written to the video chip and the SID.
//   node port/test/lockstep.js [frames, default 6000] [kind, or all] [seeds, default 1]
// kind is a player of lib.js, or one of the forced sessions below. A forced session changes the same
// bytes of the game's memory and the port's at the start of a pass, to reach what random play seldom
// does. SEEN=<file> writes a byte for each address, 1 where the game ran an instruction.
const path = require('path');
const lib = require('./lib.js');
const { Lockstep, describe } = require(path.join(lib.REPO, 'kit/c64/lockstep.js'));
const { loadPort } = require('./port.js');
const { N } = lib;

// The game's work bytes the port keeps in variables: pointers in zero page, the operands of code the
// game rewrites, and names of the listing's whose value is written afresh each time it is used.
// scratch() below shows that on the game's own run.
const WORK = ['scratch', 'scratch_2', 'scratch_3', 'tile_x', 'tile_y', 'probe_x', 'probe_y', 'player_loop', 'wall_hidden', 'wall_neighbour_hidden', 'wall_side_hidden',
  'tiles_x', 'tiles_y', 'probe_cell_x', 'probe_cell_y', 'fire_dist', 'sfx_step_a', 'sfx_step_b', 'arg_9E8F', 'power_name_hi', 'arg_B164', 'hero_name_arg_hi',
  'arg_B7C4', 'poison_name_hi', 'power_reset_target', 'power_reset_target_hi', 'pickup_target', 'pickup_target_hi', 'turn_target', 'turn_target_hi',
  'hidden_glyph_src', 'style_src_lo', 'style_src_hi', 'hero_name_ptr', 'hero_name_ptr_hi', 'music_cmd_lo', 'music_cmd_hi'];
const at = new Map(require('../../parts/game/listing.json').index.map(i => [i.n, i.a]));
const IGNORE = [[0x2A, 0x2B], [0x04, 0x05], [0x80, 0x85], [0x8C, 0x99], [0xB0, 0xBF], [0xF7, 0xFA], [0x8A79, 0x8AF6], [0x8B4D, 0x8BCA], [0x8C03, 0x8C7B],
  ...WORK.map(n => { if (!at.has(n)) throw new Error('no ' + n); return at.get(n); })];

// f(poke, M, r, n, since): r(n) a random number below n, n counts the passes, since those of the
// level; f.at(poke, M, r, a) runs at every other checkpoint a, for what a level's start decides
const around = (M, p) => 0x0C00 + ((M[N.player_world_y + p] >> 3) << 5) + (M[N.player_world_x + p] >> 3);
const alive = (poke, M) => { for (const p of [0, 1]) if (M[N.player_state + p]) { if (M[N.health_hi + p] < 5 || M[N.health_hi + p] > 0x99) poke(N.health_hi + p, 0x20); poke(N.dead_p1 + p, 0); } };
// a tile put on the grid and drawn in the maps, as the game's own routines leave one
const tile = (poke, M, a, t) => {
  // not where a player last touched something: the game would take it from afar, and for a wall it
  // has no routine and runs into its own data
  if ([0xC0, 0xC2].some(z => (M[z] | M[z + 1] << 8) === a)) return;
  poke(a, t);
  const c = 0x3000 | (a & 0x3E0) << 2 | (a & 31) << 1, k = 4 * (t & 0x7F);
  [0, 1, 0x40, 0x41].forEach((o, i) => { poke(c + o, M[N.tile_chars + k + i]); poke((c & 0x2FFF) + o, M[N.tile_colours + k + i]); });
};
// something put beside a player, where the grid is floor and no monster stands
const beside = (poke, M, r, p, t) => {
  if (!M[N.player_state + p]) return;
  const way = { 14: -32, 7: 1, 13: 32, 11: -1, 5: 33, 6: -31, 9: 31, 10: -33 }[M[N.stick_p1 + p] & 15];
  const a = around(M, p), d = way && r(5) ? way : [-32, 1, 32, -1][r(4)], b = 0x0C00 | (a + d & 0x3FF), c = 0x3000 | (b & 0x3E0) << 2 | (b & 31) << 1;
  if (M[b] === 0 && ![0, 1, 0x40, 0x41].some(o => M[c + o])) tile(poke, M, b, t);
};
const leave = (poke, M) => { for (const p of [0, 1]) if (M[N.player_state + p] && !(M[N.player_state + p] & 0xC0)) poke(N.player_state + p, M[N.player_state + p] | 0x80), poke(N.exit_count + p, 2); };
const HERE = 0x80B2;                               // before level_start, which picks the level's file
let next = 0;
// the level after this one is the file wanted: level_pick gives level 8 the file in level8_file
const file = (poke, M, n) => { poke(N.level_number, 8); poke(N.rooms_countdown, 3); poke(N.level8_file, n); };
const FORCED = {
  // every kind of thing to pick up, and transporters, traps and crumbling walls, beside the players
  things(poke, M, r, n) {
    alive(poke, M);
    if (n % 60 === 0) for (const p of [0, 1]) { poke(N.keys_held + p, r(4)); poke(N.potions_held + p, r(8)); }
    if (n % 12 === 0) beside(poke, M, r, r(2), [0x11, 0x12, 0x13, 0x14, 0x15, 0x16, 0x17, 0x18, 0x1F, 0x1F, 0x2F, 0x30, 0x30, 0x31, 0x33, 0x34, 0x35][r(17)]);
    if (n % 37 === 0) {                            // a door to run along, and a wall a trap takes
      const row = 0x0C00 + 32 * (3 + r(26)) + 3 + r(12);
      for (let i = 0; i < 8; i++) if (M[row + i] === 0) tile(poke, M, row + i, [0x12, 0x11, 0x8A][n % 3]);
    }
  },
  // the special powers and poison, one after another
  powers(poke, M, r, n) { alive(poke, M); if (n % 14 === 0) beside(poke, M, r, r(2), r(3) ? 0x19 + r(6) : 0x31); if (n % 200 === 0) for (const p of [0, 1]) poke(N.player_powers + p, r(64)); },
  // potions by the dozen, used and shot
  magic(poke, M, r, n) { alive(poke, M); if (n % 25 === 0) for (const p of [0, 1]) poke(N.potions_held + p, 1 + r(9)); if (n % 20 === 0) beside(poke, M, r, r(2), [0x16, 0x20 + r(15)][r(2)]); if (n % 90 === 0) poke(N.score_lo + r(2), [0x06, 0x86, 0x90, 0x95][r(4)]); if (n % 120 === 0) poke(N.score_mid + r(2), [0x15, 0x17, 0x18, 0x99][r(4)]); },
  // all the monsters' kinds round the players
  fight(poke, M, r, n) {
    alive(poke, M);
    if (n % 6 === 0 && M[N.monster_count] !== 0xFF) {
      const i = r(M[N.monster_count] + 1), kind = r(6), p = r(2);
      if (M[N.player_state + p]) { poke(0x0580 + i, (kind === 5 ? 0xC0 : r(3) << 6) | kind << 3 | r(8)); if (kind === 5) poke(0x0700 + i, 1 + r(50)); }
    }
  },
  // health and scores at their limits, deaths and new players
  dying(poke, M, r, n) { for (const p of [0, 1]) if (M[N.player_state + p] && r(150) === 0) { poke(N.health_hi + p, 0); poke(N.health_lo + p, r(20)); if (r(2)) poke(N.keys_held + p, r(3)); } if (n % 70 === 0) for (const a of [N.score_lo, N.score_mid, N.score_hi]) poke(a + r(2), 0x99); },
  // the idle timer run out, both stages
  idle(poke, M, r, n, since) { alive(poke, M); if (since % 40 === 39 && M[N.idle_stage] < 2) poke(N.idle_count, 1); if (since > 260) leave(poke, M); },
  // a level left a few seconds after it starts, by its exits or not: the first eight in turn
  early(poke, M, r, n, since) { alive(poke, M); if (since > 12) leave(poke, M); },
  // the level files, eight to a session, each for a few seconds
  levels(poke, M, r, n, since) { alive(poke, M); if (since > 34) leave(poke, M); },
  // treasure rooms, left and run out
  rooms(poke, M, r, n, since) { alive(poke, M); if (n % 9 === 0) for (const p of [0, 1]) if (M[N.player_state + p]) poke(N.treasures_got + p, r(4) ? r(40) : 0); if (since === 50 && r(3)) leave(poke, M); else if (since === 60) poke(N.treasure_time, 1 + r(2)); },
  // a maze that wraps both ways, with its monsters at the seams
  wraps(poke, M, r, n, since) {
    alive(poke, M);
    if (since === 1) poke(N.level_flags, M[N.level_flags] | 0xC0 | r(4));
    if (n % 10 === 0 && M[N.monster_count] !== 0xFF) { const i = r(M[N.monster_count] + 1); poke(0x0400 + i, r(2) ? 0x7E : 2 * r(64)); poke(0x04C0 + i, r(2) ? 0x7E : 2 * r(64)); }
    if (since > 400) leave(poke, M);
  },
};
FORCED.early.at = (poke, M, r, a) => { if (a === HERE) for (const z of [0xC0, 0xC2]) { const e = [0x0C3F, 0x0FFF, 0x0E3F, 0x0D21][r(4)]; poke(z, e & 255); poke(z + 1, e >> 8); } if (a === HERE && M[N.level_number] > 8) poke(N.level_number, 1 + r(8)); };
FORCED.levels.at = (poke, M, r, a) => { if (a === HERE) file(poke, M, 1 + (next++ & 127)); };
FORCED.rooms.at = (poke, M, r, a) => { if (a === HERE) { poke(N.level_number, 9); poke(N.rooms_countdown, 0); } };
FORCED.wraps.at = (poke, M, r, a) => { if (a === HERE) file(poke, M, 8 + r(110)); };
FORCED.fight.at = FORCED.magic.at = FORCED.dying.at = (poke, M, r, a) => { if (a === HERE) file(poke, M, 8 + r(110)); };
const KIND = Object.fromEntries(Object.keys(FORCED).map(k => [k, k === 'idle' ? 'shy' : 'two']));

function run(o) {
  const F = o.port || loadPort();                  // port: the one a page carries (../../test_play.js)
  const m = o.after ? lib.after(o.after, { random: 1 + (o.seed || 1) * 77 }) : lib.boot({ random: 1 + (o.seed || 1) * 77, heroes: o.heroes || [(o.seed || 1) & 3, (o.seed || 1) >> 2 & 3] });
  if (o.seen || o.watch) {                         // each instruction the game runs
    const go = m.cpu.run, on = o.watch ? o.watch(m) : a => { o.seen[a] = 1; };
    m.cpu.run = function (q) {
      const other = q && q.executed;
      return go.call(this, Object.assign({}, q, { executed: new Proxy({}, { set(t, k, x) { on(+k); if (other) other[k] = x; return true; } }) }));
    };
  }
  next = o.first !== undefined ? o.first : 8 * ((o.seed || 1) - 1);
  let drawn = 0;
  const draw = () => lib.series(m.random, drawn++);
  const P = F.makePort(new Uint8Array(65536), { timer: draw, seedLine: draw });
  P.files = lib.LEVELS;
  const used = new Set();
  for (const k of Object.keys(P)) if (typeof P[k] === 'function' && at.has(k)) {
    const f = P[k]; P[k] = function (...a) { used.add(k); return f.apply(this, a); };
    if (F.GEN.has(k)) Object.setPrototypeOf(P[k], Object.getPrototypeOf(f));
  }
  const play = o.play || lib.player(KIND[o.kind] || o.kind, o.seed || 1), v = lib.view(m), r = lib.rng((o.seed || 1) * 31 + 7);
  let level = false, start = 0, checked = 0, off = null, due = 0, n = 0;
  const poke = (a, x) => { m.ram[a] = x & 255; P.M[a] = x & 255; };
  const irqBytes = [];
  for (const [a, len] of F.SHARED) for (let i = 0; i < len; i++) irqBytes.push(a + i);
  const ls = new Lockstep({ machine: m, port: P, program: Q => Q.main(), entry: lib.START, checkpoints: F.CHECKPOINTS, hooks: lib.HOOKS, irqBytes,
    irqs: Object.fromEntries(Object.entries(P.IRQS).map(([a, f]) => [a, () => P[f]()])), ignore: IGNORE,
    compare: [[2, 0xFF], [0x200, 0xFFFF]], chips: ['colour', 'vic', 'sid'], maxFrames: 700, timing: st => {
      if (o.timing) o.timing(st, P);
      const d = ls.compare();
      checked++;
      if (st.to === HERE) level = true;
      // the frames begun since: the sticks and keys change here, where both sides stand at one place
      for (; due > 0; due--) play(v);
      if (st.to === 0x818B || st.to === 0x8120) {
        n++;
        if (level) { level = false; start = n; }
        if (FORCED[o.kind]) FORCED[o.kind](poke, m.ram, r, n, n - start);
      } else if (FORCED[o.kind] && FORCED[o.kind].at) FORCED[o.kind].at(poke, m.ram, r, st.to);
      if (d && !off) { off = Object.assign({ at: st.to, from: st.from, frame: m.frames }, d); ls.stopped = true; }
    } });
  P.M[0] = m.cpu.pdir; P.M[1] = m.cpu.pdata;
  const res = ls.run({ passes: 1e9, stopOnDiff: true, onFrame: (f, mm) => {
    // in a wait too, unless the lockstep has run a copy of the machine on with the sticks as they were
    // (the wait for a first player reads nothing more that such a copy could have wrong)
    due++;
    if (ls.ib.list === null || P.waiting) for (; due > 0; due--) play(v);
    if (mm.frames >= o.frames) ls.stopped = true; if (o.onFrame) o.onFrame(f, mm, ls); } });
  if (off) res.ok = false;
  return { res, m, P, used, F, checked, off, passes: n };
}

if (require.main === module) {
  const frames = +(process.argv[2] || 6000), want = process.argv[3] || 'all', seeds = +(process.argv[4] || 1), first = +(process.argv[5] || 1);
  const kinds = want === 'all' ? ['one', 'two', 'shy', 'still', ...Object.keys(FORCED)] : want.split(',');
  const seen = new Uint8Array(65536), used = new Set();
  let ok = 0, n = 0, all = null;
  for (const kind of kinds) for (let seed = first; seed < first + seeds; seed++) {
    n++;
    let out;
    const t = Date.now();
    try { out = run({ kind, seed, frames, seen: process.env.SEEN ? seen : null }); } catch (e) { console.log(kind + ' ' + seed + ': ' + (e.stack || e.message).split('\n').slice(0, 9).join('\n  ')); continue; }
    all = out; for (const u of out.used) used.add(u);
    console.log(kind + ' ' + seed + ': ' + describe(out.res).split('\n').join('\n  ') + '; ' + out.m.frames + ' frames, ' + out.passes + ' passes, ' + out.checked + ' comparisons, level ' + (out.m.ram[N.level_number] - 1) + ', file ' + out.m.ram[N.level_file] + ', ' + ((Date.now() - t) / 1000).toFixed(0) + ' s');
    if (out.off) {
      const name = a => { let b = null; for (const [k, x] of at) if (x <= a && (!b || x > b[1])) b = [k, x]; return b && a >= 0x4000 ? b[0] + (a - b[1] ? '+' + (a - b[1]) : '') : ''; };
      console.log('  differs at $' + out.off.at.toString(16) + ' from $' + out.off.from.toString(16) + ', frame ' + out.off.frame + ': ' + out.off.count + ': ' + out.off.bytes.slice(0, 14).map(b => (b.chip || '') + '$' + b.address.toString(16) + ' ' + name(b.address) + ' game ' + b.game.toString(16) + ' port ' + b.port.toString(16)).join(', '));
    }
    if (out.res.ok) ok++;
  }
  if (all) { const left = Object.keys(all.P).filter(k => typeof all.P[k] === 'function' && at.has(k) && !used.has(k)); console.log('not run: ' + (left.join(' ') || 'none')); }
  if (process.env.SEEN) require('fs').writeFileSync(process.env.SEEN, Buffer.from(seen));
  console.log(ok + '/' + n + ' sessions in step');
  process.exitCode = ok === n ? 0 : 1;
}
module.exports = { run, IGNORE };
