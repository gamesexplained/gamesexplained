'use strict';
// The whole port beside the game (kit/c64/lockstep.js), from the game's first instruction: the title
// and its pages, games, names. Wherever the port names a checkpoint (src/core.js) all of RAM is
// compared (but the processor port, the stack, and the bytes a handler keeps registers in), with
// colour RAM and the registers written to the video chip, the SID and CIA 1.
// The frame's work is done in an interrupt, which can come in the middle of any step of the main loop
// and move an object the step is looking at. The port runs an interrupt between two steps, so such a
// step may come out otherwise: a race of the game's own. So a session runs in one of two ways:
// - held, the way of every session unless real is asked for: an interrupt that would do the frame's
//   work inside a step waits for the step's end. It is the game's own
//   code all the same, no race can come up, and nothing at all may differ.
// - real (REAL=1): the interrupts come when they fall due. A step may differ only when the frame's
//   work was done inside it; the port then takes the game's memory and goes on, and those are counted.
//   node port/test/lockstep.js [frames, default 6000] [kind, or all] [seeds, default 1]
// kind is a player of lib.js, or one of the forced sessions below. A forced session changes the
// same bytes of the game's memory and the port's at the start of a pass, to reach what random play
// seldom does. SEEN=<file> writes a byte for each address, 1 where the game ran an instruction.
const path = require('path');
const lib = require('./lib.js');
const { Lockstep, describe } = require(path.join(lib.REPO, 'kit/c64/lockstep.js'));
const { loadPort } = require('./port.js');
const { N } = lib;

// f(poke, M, r, frames), at the first pass of a frame in play
const inPlay = M => !(M[N.leaving_level] & 0x80) && !(M[N.game_paused] & 0x80) && !(M[N.entering_level] & 0x80);
const safe = (poke, M) => { if (M[N.energy] < 9) poke(N.energy, 0x10); };
// as the shaft does it, the stick and the keys off
const leave = poke => { poke(N.leaving_by_shaft, 0xFF); poke(N.leaving_level, 0xFF); poke(N.frame_count, 0); };
const FORCED = {
  // energy that never runs out
  long(poke, M) { safe(poke, M); },
  // every city in turn, by the game's own way out of one
  cities(poke, M, r, f) { safe(poke, M); if (inPlay(M) && f % 700 === 0) { poke(N.next_city_flag, 0xFF); leave(poke); } },
  // to and fro between a city's two levels, and on to the next
  lifts(poke, M, r, f) { safe(poke, M); if (inPlay(M) && f % 350 === 0) { poke(N.next_city_flag, r(4) ? 0 : 0xFF); leave(poke); } },
  // the last city, its end, and the deeper levels
  deeper(poke, M, r, f) { FORCED.cities(poke, M, r, f); if (inPlay(M) && M[N.current_level] < 14 && !(M[N.deeper_level] & 0x80)) poke(N.current_level, 14); },
  // Monitors lost quickly, with a score for the table
  scores(poke, M, r, f) {
    if (!inPlay(M)) return;
    if (r(40) === 0) { poke(N.score_middle, r(10) << 4 | r(10)); poke(N.score_high, r(12) === 0 ? 0x25 : r(9)); poke(N.monitors_left, r(2)); poke(N.energy, 1); }
    if (r(60) === 0 && !(M[N.monitor_dying] & 0x80)) { poke(N.monitor_animation_delay, 0); poke(N.monitor_dying, 0xFF); poke(N.monitor_animation, 0xFF); }
  },
  absent(...a) { FORCED.scores(...a); },
  // all the weapons, by turns, and their ammunition running out
  weapons(poke, M, r, f) { safe(poke, M); if (inPlay(M) && f % 200 === 0) { poke(N.weapon, r(5)); poke(N.ammunition, r(3) ? 6 + r(30) : 0xF0); } },
  // every trap of a level given another content, so that each kind of thing comes in every city
  dealt(poke, M, r, f) {
    FORCED.cities(poke, M, r, f);
    if (inPlay(M) && f % 100 === 50) { const S = P16(M, N.trap_status), y = r(38), s = M[S + y]; if (s && !(s & 0xA0)) poke(S + y, s & 0x60 | [0x10, 0x11, 0x12, 0x13, 0x14, 0x15, 0x16, 0x17, 0x18, 0x19, 0x1A, 0x1B, 0x0A, 0x0C, 0x0D, 0x0E, 0x0F, 7][r(18)]); }
  },
  // the hatches near empty, and the clock in its eighth second
  empty(poke, M, r, f) { safe(poke, M); if (inPlay(M) && f % 50 === 0) { const S = P16(M, N.guards_in_hatch), y = r(38); if (!(M[S + y] & 0x80)) poke(S + y, r(2)); if (M[N.current_level] < 2) poke(N.current_level, M[N.current_level] + 2); } },
  // the captured robot fixed and let go, with little armour
  robot(poke, M, r, f) { safe(poke, M); if (inPlay(M) && f % 90 === 0) for (let x = 0; x < 16; x++) if (M[N.object_captured + x] & 0x80) { poke(N.robot_locked, r(2) * 255); poke(N.locked_direction, r(8)); if (r(4) === 0) poke(N.object_strength + x, 1 + r(3)); }
    else if (M[N.object_type + x] >= 0x18 && M[N.object_type + x] < 0x28 && r(20) === 0) { let any = false; for (let i = 0; i < 16; i++) any = any || M[N.object_captured + i] & 0x80; if (!any) { poke(N.object_captured + x, 0xFF); poke(N.object_strength + x, 5); } } },
  // the capture probe put over something it can use, of every kind, with the energy for it or without
  aim(poke, M, r, f) {
    if (!inPlay(M)) return;
    if (!(M[N.probe_active] & 0x80)) { if (f % 40 === 0) poke(N.energy, r(3) ? 0x10 : r(17)); return; }
    if (!(M[N.probe_out] & 0x80) || !(M[N.probe_target] & 0x80) || r(6)) return;
    const x = r(16), type = M[N.object_type + x];
    if (type < 4) { if (type === 1) poke(P16(M, N.trap_status) + M[N.object_trap + x], M[P16(M, N.trap_status) + M[N.object_trap + x]] | 0x80); return; }
    if (type < 0x18 && r(2)) poke(N.object_type + x, [4, 6, 0x0A, 0x0C, 0x0D, 0x0E, 0x0F][r(7)]);
    poke(N.lid_x, M[N.object_x + x]); poke(N.lid_x_high, M[N.object_x_high + x] * 2); poke(N.lid_y, M[N.object_y + x]);
  },
  // a captured robot, near the Monitor or not, taken along by lift
  carried(poke, M, r, f) {
    safe(poke, M);
    if (!inPlay(M) || f % 260) return;
    const x = r(16);
    poke(N.object_type + x, 0x18 + r(16)); poke(N.object_captured + x, 0xFF); poke(N.object_trap + x, 0xFF); poke(N.object_strength + x, 1 + r(12)); poke(N.object_moves + x, 0);
    poke(N.object_cell_x + x, M[N.monitor_cell_x] + r(5) - 2); poke(N.object_cell_y + x, M[N.monitor_cell_y] + r(5) - 2);
    poke(N.next_city_flag, r(6) ? 0 : 0xFF); leave(poke);
  },
  // nobody at the stick on the screen before a city, or at the end of the game: the tunes go round
  linger(poke, M, r, f) { FORCED.deeper(poke, M, r, f); },
  // a score about to carry, and Monitors past nine
  carry(poke, M, r, f) { safe(poke, M); if (inPlay(M) && f % 120 === 0) { poke(N.score_middle, 0x99); poke(N.score_low, r(2) ? 0x99 : 0x50); if (r(3) === 0) poke(N.score_high, 0x99); poke(N.monitors_left, r(12)); } },
};
const P16 = (M, a) => M[a] | M[a + 1] << 8;
const KIND = { long: 'play', cities: 'play', lifts: 'play', deeper: 'play', scores: 'name', absent: 'patient', weapons: 'play', dealt: 'probe', empty: 'play', robot: 'play', carry: 'play', aim: 'probe', carried: 'play', linger: 'linger' };
// Where the handlers save the registers, which a port has not got (nmi_saved_a, irq_saved_a, irq_saved_x,
// irq_saved_y), and the sort its stack pointer (saved_stack)
// What the interrupts change that the main program looks at more than once in a stretch
const SHARED = [N.game_paused, N.leaving_level, N.frame_count, N.frame_phase, N.quarter_0_drawn, N.quarter_0_drawn + 1, N.quarter_0_drawn + 2, N.quarter_0_drawn + 3,
  N.traps_searched, N.guards_done];
const REGISTERS = [0x29, 0x61, 0x62, 0x63, 0x64];

function run(o) {
  const F = o.port || loadPort();                  // port: the one a page carries (../../test_play.js)
  const m = o.machine || lib.boot();
  if (o.seen || o.watch) {                         // each instruction the game runs
    const go = m.cpu.run, on = o.watch ? o.watch(m) : a => { o.seen[a] = 1; };
    m.cpu.run = function (q) {
      const other = q && q.executed;
      return go.call(this, Object.assign({}, q, { executed: new Proxy({}, { set(t, k, x) { on(+k); if (other) other[k] = x; return true; } }) }));
    };
  }
  const P = F.makePort(new Uint8Array(65536), {});
  const used = new Set();
  for (const k of Object.keys(P)) if (typeof P[k] === 'function' && (k === 'main' || k === 'fire' || k === 'launch' || k === 'vibrate' || /^[a-z]\w*_\w+$/.test(k))) {
    const f = P[k]; P[k] = function (...a) { used.add(k); return f.apply(this, a); };
    if (F.GEN.has(k)) Object.setPrototypeOf(P[k], Object.getPrototypeOf(f));
  }
  const play = lib.player(KIND[o.kind] || o.kind, o.seed || 1), v = lib.view(m), r = lib.rng((o.seed || 1) * 31 + 7);
  let checked = 0, off = null, last = -1;
  const races = [];
  const ls = new Lockstep({ machine: m, port: P, program: Q => Q.main(), entry: lib.START, checkpoints: F.CHECKPOINTS,
    irqs: Object.fromEntries(Object.entries(P.IRQS).map(([a, f]) => [a, () => P[f]()])), irqBytes: SHARED,
    compare: [[2, 0xFF], [0x200, 0xFFFF]], ignore: REGISTERS, chips: ['colour', 'vic', 'sid', 'cia'], maxFrames: 20000, timing: st => {
      if (o.timing) o.timing(st, P);
      const d = ls.compare();
      checked++;
      if (d && !off) {
        off = Object.assign({ from: st.from, at: st.to, frame: m.frames, irqs: st.irqs }, d);
        if (o.real && worked) { races.push(off); off = null; ls.resync(); } else ls.stopped = true;
      }
      worked = false;
    } });
  P.M[0] = m.cpu.pdir; P.M[1] = m.cpu.pdata;
  // the clock, as the game's stands: the port's chips do not count
  const cia = P.io.ciaRead;
  P.io.ciaRead = a => (a === 8 || a === 9 ? m.cia[0].tod.t[a - 8] : cia(a));
  const LOOP = new Set([0x11D8, 0x11EA, 0x11ED, 0x11F0, 0x11F3, 0x11F8, 0x217F, 0x219B, 0x219E, 0x21BF, 0x21C2, 0x287F, 0x2882, 0x2B48, 0x2B4B, 0x2B51, 0x2B54, 0x2B5A, 0x2B5D, 0x2B63, 0x2B66, 0x2B6C]);
  const stops = new Set(F.CHECKPOINTS), frameWork = () => m.ram[0xFFFE] === 0x26 && m.ram[0xFFFF] === 0x13 && m.ram[N.interrupt_index] === 1;
  if (!o.real) {
    // the interrupt comes as the game arrives at a checkpoint, before the port goes on from it
    const tick = m.tick, toStop = ls.toStop;
    let now = false;
    m.tick = function () {
      if (now || this.depth || !LOOP.has(ls.last) || !frameWork()) return tick.call(this);
      const e = this.enable;
      this.enable = 0; try { return tick.call(this); } finally { this.enable = e; }
    };
    ls.toStop = function () {
      const at = toStop.call(this);
      if (at < 0 || this.matched || !LOOP.has(this.last) || !(m.latch & m.enable & 1) || !frameWork()) return at;
      this.at = -1; now = true;                    // through its handler and back, or off to the title
      try { while (this.at < 0) m.runCycles(lib.FRAME); } finally { now = false; }
      return this.at;
    };
    P.io.irqByte = a => P.M[a];
  } else {
    // The lockstep runs a copy of the game on to learn what the main program will read of a byte an
    // interrupt changes. The reads are all in stretches of a few instructions, so it need not when no
    // interrupt can come in the next six lines
    const far = P.io.irqByte;
    P.io.irqByte = a => (m.latch & m.enable || m.cia[1].cr[0] & 1 || (m.cmp - m.line + 311) % 312 < 6 ? far(a) : P.M[a]);
  }
  let worked = false;                              // the frame's work done since the last checkpoint
  m.onInterrupt = (mm, v) => { if (v === 0xFFFE && frameWork()) worked = true; };
  const res = ls.run({ passes: 1e9, stopOnDiff: true,
    // only the interrupts read the stick and the keys, but for one wait for fire
    onFrame: (f, mm) => { play(v); if (mm.frames >= o.frames) ls.stopped = true; if (o.onFrame) o.onFrame(f, mm, ls); },
    onPass: (n, mm) => {
      if (o.onPass) o.onPass(n, mm, ls);
      if (mm.frames !== last && FORCED[o.kind]) FORCED[o.kind]((a, x) => { mm.ram[a] = x & 255; P.M[a] = x & 255; }, mm.ram, r, mm.frames);
      last = mm.frames;
    } });
  if (off) res.ok = false;
  return { res, m, P, used, F, checked, off, races };
}

if (require.main === module) {
  const frames = +(process.argv[2] || 6000), want = process.argv[3] || 'all', seeds = +(process.argv[4] || 1);
  const kinds = want === 'all' ? ['idle', 'keys', 'play', 'probe', 'still', 'pause', 'name', 'patient', ...Object.keys(FORCED)] : want.split(',');
  const seen = new Uint8Array(65536), used = new Set();
  let ok = 0, n = 0, all = null;
  for (const kind of kinds) for (let seed = 1; seed <= seeds; seed++) {
    n++;
    let out;
    const t0 = Date.now();
    try { out = run({ kind, seed, frames, real: !!process.env.REAL, seen: process.env.SEEN ? seen : null }); } catch (e) { console.log(kind + ' ' + seed + ': ' + (e.stack || e.message).split('\n').slice(0, 9).join('\n  ')); continue; }
    all = out; for (const u of out.used) used.add(u);
    console.log(kind + ' ' + seed + ': ' + describe(out.res).split('\n').join('\n  ') + '; ' + out.m.frames + ' frames, ' + out.checked + ' comparisons, ' + (process.env.REAL ? out.races.length + ' races, ' : '') + 'level ' + out.m.ram[N.current_level] + ', ' + (Date.now() - t0) + ' ms');
    if (out.off) console.log('  differs from $' + out.off.from.toString(16) + ' to $' + out.off.at.toString(16) + ', frame ' + out.off.frame + ', ' + out.off.irqs + ' interrupts: ' + out.off.bytes.slice(0, 10).map(b => (b.chip || '') + '$' + b.address.toString(16) + ' game ' + b.game.toString(16) + ' port ' + b.port.toString(16)).join(', '));
    if (out.res.ok) ok++;
  }
  if (all) { const left = Object.keys(all.P).filter(k => typeof all.P[k] === 'function' && /_/.test(k) && !used.has(k)); console.log('not run: ' + (left.join(' ') || 'none')); }
  if (process.env.SEEN) require('fs').writeFileSync(process.env.SEEN, Buffer.from(seen));
  console.log(ok + '/' + n + ' sessions in step');
  process.exitCode = ok === n ? 0 : 1;
}
module.exports = { run, FORCED };
