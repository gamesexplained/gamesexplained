'use strict';
// The whole port beside the game (kit/c64/lockstep.js), from the game's cold start: the title, games,
// starmaps, bonus rounds, the pause menu, Off-Duty mode, the high-score table and the ending. At every
// checkpoint the port names (src/core.js), a stop before each routine of the main loop, all of RAM is
// compared (but the processor port and the stack), with colour RAM and the registers written to the
// video chip and the SID.
//   node port/test/lockstep.js [frames, default 4000] [kind, or all] [seeds, default 1]
// kind is a player of lib.js, or one of the forced sessions below. A forced session changes the same
// bytes of the game's memory and the port's at a checkpoint, to reach what random play seldom does.
// SEEN=<file> writes a byte for each address, 1 where the game ran an instruction.
//
// The main program and the interrupt share bytes, and the main program draws random numbers on every
// pass, so nearly every stretch needs what the game read in it. The lockstep gets that from a copy of
// the machine; here the machine itself is run on to its next stop instead (lookahead, below), which
// is the same thing where no stretch ends in a wait, and many times faster.
const path = require('path');
const lib = require('./lib.js');
const { Lockstep, describe } = require(path.join(lib.REPO, 'kit/c64/lockstep.js'));
const { loadPort } = require('./port.js');
const { N } = lib;

const inPlay = M => !(M[N.level_frozen] & 0x80) && !(M[N.paused] & 0x80);
const win = poke => { poke(N.level_won, 0xFF); poke(N.frames, 0); };
const alive = (poke, M) => { if (M[N.lives] < 3) poke(N.lives, 5); };
// f(poke, M, r, n): once a frame, n frames into play
const FORCED = {
  // each level for a few seconds, from star system to star system
  levels(poke, M, r, n) { alive(poke, M); if (n % 160 === 159) win(poke); },
  // any of the 128 levels, by its number
  any(poke, M, r, n) { alive(poke, M); if (n % 240 === 239) { poke(N.ship_lost, 0xFF); poke(N.frames, 0); poke(N.level, r(128)); } },
  // on through the bonus rounds, won and lost
  bonus(poke, M, r, n) {
    alive(poke, M);
    if (M[N.bonus] & 0x80) { if (n % 500 === 499) win(poke); else if (n % 40 === 0) poke(N.bonus_workers_hit + r(8), 0xFF); }
    else if (n % 60 === 59) { poke(N.coords_got, 3); win(poke); }
  },
  // starcells taken wherever they are, the flashing one first
  cells(poke, M, r, n) { alive(poke, M); if (n % 70 === 69) { const x = r(3) ? M[N.flash_starcell] : r(4); if (x <= M[N.lvl_starcells] && !(M[N.starcell_taken + x] & 0x80)) poke(N.starcell_touched + x, 0xFF); } },
  // lives lost quickly, with scores for the table, and names entered
  scores(poke, M, r, n) { if (n === 5) { poke(N.score_m, r(10) << 4 | r(10)); poke(N.score_h, r(6)); } if (n > 30 && r(30) === 0) { poke(N.lives, 0); poke(N.ship_lost, 0xFF); poke(N.game_over, 0xFF); poke(N.frames, 0); } },
  // the same, with nobody there to enter a name
  absent(...a) { FORCED.scores(...a); },
  // two players, out one after the other
  second(poke, M, r, n) { if (n > 60 && r(40) === 0) { if (r(3) === 0) { poke(N.lives, 0); poke(N.game_over, 0xFF); } poke(N.ship_lost, 0xFF); poke(N.frames, 0); } },
  // the last level done, and the ending
  ending(poke, M, r, n) { if (n === 40) { poke(N.level, 0x80); poke(N.system, 15); poke(N.ship_lost, 0xFF); poke(N.frames, 0); } },
  // a score about to go up a digit
  carry(poke, M, r, n) { alive(poke, M); if (n % 50 === 0) { poke(N.score_l, 0x99 - r(3)); poke(N.score_m, 0x90 + r(10)); if (r(4) === 0) poke(N.score_h, r(2) ? 0x99 : 0x09); } if (n % 50 === 25) poke(N.starcell_touched + r(4), 0xFF); },
  // the ship at any place on the map
  roam(poke, M, r, n) { alive(poke, M); if (n % 120 === 0) { poke(N.view_col, r(128)); poke(N.view_row, r(64)); poke(N.shield_on, 0xFF); } if (n % 700 === 699) win(poke); },
  // each of the 128 levels in turn, from the seed's own on
  every(poke, M, r, n) { alive(poke, M); if (n % 170 === 169) { poke(N.ship_lost, 0xFF); poke(N.frames, 0); poke(N.level, M[N.level] + 1 & 127); } },
  // a shot's hit on every kind of character at any place on the screen, on levels of every type, and on the
  // bonus rounds on a worker
  hits(poke, M, r, n) {
    alive(poke, M);
    if (n % 350 === 349) { if (r(3)) { poke(N.ship_lost, 0xFF); poke(N.frames, 0); poke(N.level, r(128)); } else { poke(N.coords_got, 3); win(poke); } return; }
    if (n % 4 || M[N.hit_pending] & 0x80) return;
    const row = r(25), col = r(40), o = 40 * row + col, y = r(8), b = M[N.bonus] & 0x80;
    poke(N.hit_ofs_lo, o); poke(N.hit_ofs_hi, o >> 8); poke(N.hit_char, b || r(6) === 0 ? 0x19 : r(4) ? 0x11 + r(0xAF) : 0xB7 + r(9));
    if (b && n % 24 === 0) { poke(N.lvl_worker_cols + y, (M[N.hit_ship_x] + col) & 0x7F); poke(N.lvl_worker_rows + y, (M[N.hit_ship_y] + row + 1) & 0x3F); }
    if (r(3) === 0) poke(N.heading, r(8));
    poke(N.hit_pending, 0xFF);
  },
  // the three engines, the glow and its end, and a crumbling brick in every slot
  engines(poke, M, r, n) {
    alive(poke, M);
    if (n % 200 === 0) { poke(N.engine, r(3)); poke(N.respray, r(4)); poke(N.lvl_flags, M[N.lvl_flags] ^ 0x40); poke(N.dark_flags, M[N.lvl_flags]); }
    if (n % 400 === 50) { poke(N.glowing, 0xFF); poke(N.frames, 0xB0); }
    if (n % 90 === 80) { for (let i = 0; i < 8; i++) poke(N.crumble_live + i, 0xFF); poke(N.brick_broken, 0xFF); poke(N.shot_hit_x, 8 + r(100)); poke(N.shot_hit_y, 4 + r(50)); }
  },
  // levels whose cells' speed swings (flag 16)
  swing(poke, M, r, n) { alive(poke, M); poke(N.shield_on, 0xFF); if (n % 300 === 0) { poke(N.lvl_flags, M[N.lvl_flags] & 0x40 | 0x10 | r(16)); poke(N.lvl_types2, r(256)); for (let x = 0; x < 8; x++) if (r(2)) poke(N.lvl_worker_types + x, 0x10 + r(4)); } if (n % 1500 === 1499) win(poke); },
  // Q on every screen that looks for it
  quit(poke, M, r, n) { FORCED[r(2) ? 'levels' : 'bonus'](poke, M, r, n); },
};
const KIND = { levels: 'one', any: 'one', bonus: 'one', cells: 'one', scores: 'one', absent: 'one', second: 'two', ending: 'one', carry: 'one', roam: 'one', every: 'one', hits: 'one', engines: 'one', quit: 'quit', swing: 'one' };
// the byte worker_aim saves Y in, and the one a hit saves X in: each is written and read back by the
// one routine, and the port has no such register to save
const IGNORE = [0x32BC, 0x2C35];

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
  for (const k of Object.keys(P)) if (typeof P[k] === 'function' && (k === 'title' || k === 'workers' || /^[a-z]\w*_\w+$/.test(k))) {
    const f = P[k]; P[k] = function (...a) { used.add(k); return f.apply(this, a); };
    if (F.GEN.has(k)) Object.setPrototypeOf(P[k], Object.getPrototypeOf(f));
  }
  if (o.setup) o.setup(P);
  const kind = KIND[o.kind] || o.kind;
  const play = lib.player(kind, o.seed || 1), v = lib.view(m), r = lib.rng((o.seed || 1) * 31 + 7);
  let inGame = 0, checked = 0, off = null, due = 0;
  const poke = (a, x) => { m.ram[a] = x & 255; P.M[a] = x & 255; };
  const ls = new Lockstep({ machine: m, port: P, program: Q => Q.main(), entry: lib.START, checkpoints: F.CHECKPOINTS, waits: F.WAITS, irqBytes: F.IRQ_BYTES,
    irqs: Object.fromEntries(Object.entries(P.IRQS).map(([a, f]) => [a, () => P[f]()])), ignore: IGNORE,
    compare: [[2, 0xFF], [0x200, 0xFFFF]], chips: ['colour', 'vic', 'sid'], maxFrames: 700, timing: st => {
      if (o.timing) o.timing(st, P);
      if (o.onStop) o.onStop(st, m, P);
      // fire in the ending leaves by the cold start in the middle of a pass over the stars' colours,
      // which the port had finished: the colours, which the cold start clears, are the game's again
      if (st.to === 0x1913 && st.from === 0x578) ls.chips.colour.set(m.colour);
      const d = ls.compare();
      checked++;
      // the frames begun since: the sticks and keys change here, where both sides stand at one place
      for (; due > 0; due--) {
        if (!(o.kind === 'absent' && m.cpu.pc >= 0x91D7 && m.cpu.pc < 0x9313)) play(v); else { v.joy = 0x1F; v.keys.clear(); }
        if (st.to >= 0x1A5E && st.to <= 0x1A7C && inPlay(m.ram)) { if (FORCED[o.kind]) FORCED[o.kind](poke, m.ram, r, inGame); inGame++; } else if (m.ram[N.level_frozen] & 0x80) inGame = 0;
      }
      if (d && !off) { off = Object.assign({ from: st.from, at: st.to, frame: m.frames }, d); ls.stopped = true; }
    } });
  ls.lookahead = () => { ls.toStop(); return ls.ib.live; };
  P.M[0] = m.cpu.pdir; P.M[1] = m.cpu.pdata;
  const res = ls.run({ passes: 1e9, stopOnDiff: true,
    onFrame: (f, mm) => { due++; if (mm.frames >= o.frames) ls.stopped = true; if (o.onFrame) o.onFrame(f, mm, ls); } });
  if (off) res.ok = false;
  return { res, m, P, used, F, checked, off };
}

if (require.main === module) {
  const frames = +(process.argv[2] || 4000), want = process.argv[3] || 'all', seeds = +(process.argv[4] || 1);
  const kinds = want === 'all' ? ['idle', 'menu', 'one', 'two', 'key2', 'key3', 'key4', 'pause', 'setup', ...Object.keys(FORCED)] : want.split(',');
  const seen = new Uint8Array(65536), used = new Set(), t0 = Date.now();
  let ok = 0, n = 0, all = null;
  for (const kind of kinds) for (let seed = 1; seed <= seeds; seed++) {
    n++;
    let out;
    try { out = run({ kind, seed, frames, seen: process.env.SEEN ? seen : null }); } catch (e) { console.log(kind + ' ' + seed + ': ' + (e.stack || e.message).split('\n').slice(0, 9).join('\n  ')); continue; }
    all = out; for (const u of out.used) used.add(u);
    console.log(kind + ' ' + seed + ': ' + describe(out.res).split('\n').join('\n  ') + '; ' + out.m.frames + ' frames, ' + out.checked + ' comparisons, level ' + out.m.ram[N.level] + ', ' + ((Date.now() - t0) / 1000).toFixed(0) + ' s');
    if (out.off) console.log('  differs at $' + out.off.at.toString(16) + ' after $' + out.off.from.toString(16) + ', frame ' + out.off.frame + ', ' + out.off.count + ': ' + out.off.bytes.slice(0, 12).map(b => (b.chip || '') + '$' + b.address.toString(16) + ' game ' + b.game.toString(16) + ' port ' + b.port.toString(16)).join(', '));
    if (out.res.ok) ok++;
  }
  if (all) { const left = Object.keys(all.P).filter(k => typeof all.P[k] === 'function' && /_/.test(k) && !used.has(k)); console.log('not run: ' + (left.join(' ') || 'none')); }
  if (process.env.SEEN) require('fs').writeFileSync(process.env.SEEN, Buffer.from(seen));
  console.log(ok + '/' + n + ' sessions in step');
  process.exitCode = ok === n ? 0 : 1;
}
module.exports = { run };
