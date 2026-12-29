'use strict';
// The whole port beside the game (kit/c64/lockstep.js), from the game's first instruction: the
// options, the demonstration, games for one and two on every level and at every IQ, the airport, and
// the next game. Wherever the port names a checkpoint (src/core.js), the top of each pass and the
// start and end of each busy wait, all of RAM is compared but the stack, the processor port and the
// scratch bytes below, with colour RAM and the registers written to the video chip and the SID.
//   node port/test/lockstep.js [frames, default 8000] [kind, or all] [seeds, default 1]
// kind is a player of lib.js, or one of the forced sessions below, which change the same bytes of the
// game's memory and the port's at the start of a pass, to reach what random play seldom does.
// SEEN=<file> writes a byte for each address, 1 where the game ran an instruction.
const path = require('path');
const lib = require('./lib.js');
const { Lockstep, describe } = require(path.join(lib.REPO, 'kit/c64/lockstep.js'));
const { loadPort } = require('./port.js');

// Zero page and two more the game uses inside a routine, or to save its registers, and writes again
// before it reads them: a pointer to the line being drawn, a shape's byte on its way. The port keeps
// them in variables of its own.
const SCRATCH = [0x08, 0x09, 0x0E, 0x10, 0xB6, 0xB7, 0xB8, 0xB9, 0xBA, 0xBB, 0xD1, 0xD9, 0xDB, 0xDF, 0xE0, 0xE5, 0xE6, 0xE7, 0xE8, 0xE9, 0x24D, 0x24E];
// f(poke, M, r, n): n counts the passes, r(k) is a random number below k
const both = (poke, a, v) => { poke(a, v); poke(a + 1, v); };
const FORCED = {
  // something in their hands: remedies, traps, and the gun with its string to tie
  armed(poke, M, r, n) {
    both(poke, 0x85, 0);
    if (n % 25 === 0) { const x = r(2); if (M[0x7B + x] === 0xFF && !M[0x83 + x]) poke(0x7B + x, r(8)); }
  },
  // the rooms they are in full of traps, with the remedies about
  trapped(poke, M, r, n) {
    FORCED.armed(poke, M, r, n);
    if (n % 40) return;
    const a = 0xE000 + 41 * M[0x5B + r(2)], s = r(4);
    if (M[a + 0x18]) poke(a + 0x1D + 5 * r(M[a + 0x18]), [0x84, 0x85, 0][r(3)]);
    if (M[a + 4 * s] !== 0xFF) poke(a + 4 * s + 3, M[a + 4 * s + 3] & 15 | [0x60, 0x80, 0][r(3)]);
  },
  // the briefcase and all it wants, held by one or the other
  escape(poke, M, r, n) {
    if (M[0x2C1] || n % 50 !== 49) return;
    const x = n % 500 < 250 ? 0 : 1;
    if (M[0x83 + x] || M[0x20C + x]) return;
    poke(0x210, 0); poke(0x215, 0x80 | x); poke(0x7B + x, 0x0A); poke(0x79 + x, 15); poke(0x7A - x, 0);
    for (let i = 1; i < 5; i++) { poke(0x21A + i, 1); poke(0x210 + i, 0); poke(0x215 + i, 0x80 | x); }
    if (M[0x7C - x] !== 0xFF && M[0x7C - x] >= 0x0A) poke(0x7C - x, 0xFF);
    // and the back door of the room he is in made the way out, open, with him in front of it
    const a = 0xE000 + 41 * M[0x5B + x];
    if (M[a + 8] === 0xFF) { poke(a + 9, 0xFE); poke(a + 11, 0); }   // made here, and drawn when the room is next
    poke(0x243, M[0x5B + x]); poke(a + 8, M[0x5B + x] | 0x80); poke(0x53 + x, M[a + 9] + 2); poke(0x57 + x, 3);
  },
  // the same in the last minutes, with scores at their ends and penalties to pay
  late(poke, M, r, n) {
    if (M[0x2C1]) return;
    if (n % 400 === 20) for (let x = 0; x < 2; x++) if (M[0x93 + x] > 1) { poke(0x93 + x, r(2)); poke(0x91 + x, r(4) << 4 | r(10)); }
    if (n % 90 === 0) { const x = r(2); poke(0x2BB + x, r(2) ? 0x95 : 0x15); poke(0x2BD + x, [0x99, 0, 0x09][r(3)]); poke(0x2BF + x, r(2) << 7); }
    if (n % 130 === 0) poke(0x95 + r(2), [0x05, 0x85, 0x14, 0x94][r(4)]);
    FORCED.escape(poke, M, r, n);
  },
  // fights, with hits taken
  fight(poke, M, r, n) { if (!(M[0xF8] & 0x80) && n % 60 === 0) poke(0x20E + r(2), 3 + r(7)); },
  // time bombs, one spy after the other out of time
  bombs(poke, M, r, n) {
    if (n % 300 === 0) { const x = r(2); poke(0x228 + x, M[0x5B + r(2)]); poke(0x22A + x, 2 + r(40)); }
    if (n % 3000 === 2999) { const x = r(2); if (!M[0x25F + x]) { poke(0x93 + x, 0); poke(0x91 + x, 1); } }
  },
  // the computer at a loss: items and doors shifted under him, tries run out
  lost(poke, M, r, n) {
    if (n % 30 === 0 && M[0x292] > 1 && r(3) === 0) poke(0x292, 1);
    if (n % 200 === 0) { const i = r(5); if (M[0x215 + i] < 0x80) { poke(0x210 + i, r(M[0x225] + 1)); } }
    if (n % 170 === 0) { const a = 0xE000 + 41 * r(M[0x225] + 1); if (M[a + 0x18] > 1) poke(a + 0x18, 1); }
    if (n % 120 === 0) poke(0x94, r(9));
    FORCED.armed(poke, M, r, n);
  },
  // the computer with items and the briefcase to think about
  rich(poke, M, r, n) {
    if (n % 120 || !(M[0xF8] & 0x80) || M[0x83] || M[0x84] || M[0x20C] || M[0x20D]) return;
    const have = r(5), who = r(3);
    for (let i = 1; i < 5; i++) { const y = i <= have; poke(0x21A + i, y ? 1 : 0xFF); if (y) { poke(0x210 + i, M[0x210]); poke(0x215 + i, M[0x215]); } }
    if (who < 2) { poke(0x215, 0x80 | who); poke(0x7B + who, 0x0A); if (M[0x7C - who] === 0x0A) poke(0x7C - who, 0xFF); for (let i = 1; i <= have; i++) poke(0x215 + i, 0x80 | who); }
    // and now and then a loose item in the other hand
    const loose = [1, 2, 3, 4].filter(i => i > have);
    if (loose.length && r(2)) { const x = who < 2 ? 1 - who : r(2), i = loose[r(loose.length)]; if (M[0x7B + x] !== 0x0A) { poke(0x7B + x, 0x0A + i); poke(0x215 + i, 0x80 | x); } }
    FORCED.trapped(poke, M, r, 0);
  },
  // the ladders and the holes: a spy put beside one, open more often than not
  climb(poke, M, r, n) {
    if (n % 60) return;
    const x = r(2), s = 4 + r(2), a = 0xE000 + 41 * M[0x5B + x] + 4 * s;
    if (M[a] === 0xFF && M[0x225] > 2) {           // a way up or down made here, drawn when the room is next
      const to = (M[0x5B + x] + 1 + r(M[0x225] - 1)) % (M[0x225] + 1), t = 0xE000 + 41 * to + 4 * (9 - s);
      if (M[t] !== 0xFF) return;
      poke(a, to); poke(a + 1, 0); poke(a + 3, 0); poke(t, M[0x5B + x]); poke(t + 1, 0); poke(t + 3, 0);
    }
    if (M[a] === 0xFF || M[0x83 + x] || M[0x20C + x] || M[0x99 + x]) return;
    if (r(4)) poke(a, M[a] | 0x80);
    poke(0x53 + x, M[a + 1] + r(3) - 1); poke(0x57 + x, s === 4 ? 1 + r(3) : 1 + r(5)); poke(0x55 + x, 0);
    if (r(2)) return;                              // and the other on his way up or down it
    const o = 1 - x, b = 0xE000 + 41 * M[0x5B + o];
    if (M[0x5B + o] === M[0x5B + x] || M[a] % 128 === M[0x5B + o]) { const t = M[0x5B + o] === M[0x5B + x] ? s : 9 - s; if (M[b + 4 * t] !== 0xFF && !M[0x83 + o] && !M[0x20C + o]) { poke(b + 4 * t, M[b + 4 * t] | 0x80); poke(0x99 + o, t); poke(0x6B + o, t); poke(0x53 + o, M[b + 4 * t + 1]); poke(0x57 + o, 0); } }
  },
  // the Trapulator opened with the level's traps used up, and penalties at the top of the clock
  limit(poke, M, r, n) {
    if (n % 70) return;
    const x = r(2);
    if ((M[0xF8] & 0x80) && M[0x7B + x] === 0xFF && !M[0x83 + x] && !M[0x20C + x]) { poke(0x81 + x, 0x80); poke(0x85 + x, 0x7F + r(2)); }
    if (r(3) === 0) { poke(0x93 + x, 0x59); poke(0x91 + x, 0x58); poke(0x95 + x, 5); }
  },
  // the way out without everything it takes: the guard, at the open door and at the shut one, and
  // scores that go below zero
  guard(poke, M, r, n) {
    if (n % 80 || M[0x2C1]) return;
    const x = r(2), a = 0xE000 + 41 * M[0x5B + x];
    if (M[a + 8] === 0xFF || M[0x83 + x] || M[0x20C + x]) return;
    poke(0x243, M[0x5B + x]); poke(a + 8, M[0x5B + x] | r(2) << 7); poke(0x53 + x, M[a + 9] + 2); poke(0x57 + x, 3); poke(0x45 + x, 2);
    poke(0x7B + x, [0xFF, 0x0A, 0x0B][r(3)]);
    poke(0x2BB + x, 0x10); poke(0x2BD + x, 0); poke(0x2BF + x, r(2) << 7);
  },
};
const KIND = { armed: 'two', trapped: 'two', escape: 'two', late: 'two', bombs: 'two', fight: 'one', lost: 'one', rich: 'one', climb: 'two', guard: 'two', limit: 'two' };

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
  for (const k of Object.keys(P)) if (typeof P[k] === 'function' && !['ptr', 'setPtr', 'point', 'inc', 'dec', 'rec', 'rec2', 'irq', 'store', 'count', 'wr', 'sei', 'cli', 'makePort'].includes(k)) {
    const f = P[k]; P[k] = function (...a) { used.add(k); return f.apply(this, a); };
    if (F.GEN.has(k)) Object.setPrototypeOf(P[k], Object.getPrototypeOf(f));
  }
  const play = lib.player(KIND[o.kind] || o.kind, o.seed || 1), v = lib.view(m), r = lib.rng((o.seed || 1) * 31 + 7);
  let checked = 0, off = null, due = 0;
  const skip = o.scratch || SCRATCH;
  const ls = new Lockstep({ machine: m, port: P, program: Q => Q.main(), entry: lib.START, checkpoints: F.CHECKPOINTS,
    irqs: { 0x8FA6: 'irq_handler' }, irqBytes: F.IRQ_BYTES, ignore: skip,
    compare: [[2, 0xFF], [0x200, 0xFFFF]], chips: ['colour', 'vic', 'sid'], maxFrames: 700, timing: st => {
      if (o.timing) o.timing(st, P);
      const d = ls.compare();
      checked++;
      // the frames begun since: the sticks and keys change here, where both sides stand at one place
      for (; due > 0; due--) play(v);
      if (d && !off) { off = Object.assign({ at: st.to, frame: m.frames }, d); ls.stopped = true; }
    } });
  // the line the game read for its random seed: a read near a line's end can fall on either
  let line = 0;
  const read = m.ioRead;
  m.ioRead = function (a) { const b = read.call(this, a); if (a === 0xD012) line = b; return b; };
  P.io.lineRead = () => line;
  P.M[0] = m.cpu.pdir; P.M[1] = m.cpu.pdata;
  const res = ls.run({ passes: 1e9, stopOnDiff: true,
    onFrame: (f, mm) => { if (++due > 3 && mm.ram[0x25D] === 0 && mm.ram[0x257] === 2) for (; due > 0; due--) play(v);   // paused
      if (mm.frames >= o.frames) ls.stopped = true; if (o.onFrame) o.onFrame(f, mm, ls); },
    onPass: (n, mm) => {
      if (o.onPass) o.onPass(n, mm, ls);
      if (FORCED[o.kind]) FORCED[o.kind]((a, x) => { mm.ram[a] = x & 255; P.M[a] = x & 255; }, mm.ram, r, n);
    } });
  if (off) res.ok = false;
  return { res, m, P, used, F, checked, off };
}

if (require.main === module) {
  const frames = +(process.argv[2] || 8000), want = process.argv[3] || 'all', seeds = +(process.argv[4] || 1), first = +(process.env.FROM || 1);
  const kinds = want === 'all' ? ['idle', 'one', 'two', 'keys', 'fiddle', 'still', ...Object.keys(FORCED)] : want.split(',');
  const seen = new Uint8Array(65536), used = new Set();
  let ok = 0, n = 0, all = null;
  for (const kind of kinds) for (let seed = first; seed < first + (kind === 'idle' ? 1 : seeds); seed++) {
    n++;
    let out;
    try { out = run({ kind, seed, frames, seen: process.env.SEEN ? seen : null }); } catch (e) { console.log(kind + ' ' + seed + ': ' + (e.stack || e.message).split('\n').slice(0, 9).join('\n  ')); continue; }
    all = out; for (const u of out.used) used.add(u);
    console.log(kind + ' ' + seed + ': ' + describe(out.res).split('\n').join('\n  ') + '; ' + out.m.frames + ' frames, ' + out.checked + ' comparisons, level ' + (out.m.ram[0x22C] + 1) + ', IQ ' + out.m.ram[0x230]);
    if (out.off) console.log('  differs at $' + out.off.at.toString(16) + ', frame ' + out.off.frame + ': ' + out.off.bytes.slice(0, 40).map(b => (b.chip || '') + '$' + b.address.toString(16) + ' game ' + b.game.toString(16) + ' port ' + b.port.toString(16)).join(', '));
    if (out.res.ok) ok++;
  }
  if (all) { const left = Object.keys(all.P).filter(k => typeof all.P[k] === 'function' && /_/.test(k) && !used.has(k)); console.log('not run: ' + (left.join(' ') || 'none')); }
  if (process.env.SEEN) require('fs').writeFileSync(process.env.SEEN, Buffer.from(seen));
  console.log(ok + '/' + n + ' sessions in step');
  process.exitCode = ok === n ? 0 : 1;
}
module.exports = { run, FORCED, SCRATCH };
