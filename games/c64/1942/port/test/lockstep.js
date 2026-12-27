'use strict';
// The whole port beside the game (kit/c64/lockstep.js), from the loader's hand-over at $0A50: title,
// high scores, games, message screens and name entry. Wherever the port names a checkpoint
// (src/core.js), at each frame of play and each row of landscape and at the end of each delay on the
// other screens, all of RAM is compared (but the processor port and the stack), with colour RAM and
// the registers written to the video chip and the SID.
//   node port/test/lockstep.js [frames, default 6000] [kind, or all] [seeds, default 1]
// kind is a player of lib.js, or one of the forced sessions below. A forced session changes the same
// bytes of the game's memory and the port's as a frame of play begins, to reach what random play
// seldom does. SEEN=<file> writes a byte for each address, 1 where the game ran an instruction.
const path = require('path');
const lib = require('./lib.js');
const { Lockstep, describe } = require(path.join(lib.REPO, 'kit/c64/lockstep.js'));
const { loadPort } = require('./port.js');
const { N } = lib;

// f(poke, M, r, n): n counts the frames of play. Pokes fall where the main program begins a frame
// (PASS), on line 86 or so
const alive = M => !M[N.dying] && M[N.controls_on] && !M[N.stage_ending];
const land = (poke, M, r) => {                     // a shot under an enemy that is there
  const x = r(12), e = N.enemy_records + 16 * x;
  if (!M[N.enemy_present + x] || M[N.enemy_exploding + x] || M[e]) return;
  const at = (M[e + 2] | M[e + 3] << 8) - 0x18, row = (M[e + 1] - 0x32 >> 3) + (x < 7 ? 1 : x < 10 ? 3 : x === 10 ? 2 : 5), col = (at >> 3) + 1;
  if (row < 5 || row > 22 || col < 2 || col > 36) return;
  const s = r(8);
  if (M[N.player_shot_on + s]) return;
  poke(N.player_shot_on + s, 1); poke(N.player_shot_drawn + s, 0); poke(N.player_shot_row + s, row + 1); poke(N.player_shot_column + s, col);
};
const immortal = (poke, M) => { if (M[N.lives_left] < 3) poke(N.lives_left, 4); };
const FORCED = {
  // nothing hits the player: whole stages, one after another, and round to the first
  safe(poke, M) { if (alive(M)) { poke(N.rolling, 1); poke(N.roll_timer, 5); if (M[N.roll_frame] > 8) poke(N.roll_frame, 5); } },
  // the same through all twenty-four, each cut short once its waves have come
  tour(poke, M, r, n) { FORCED.safe(poke, M); if (n % 3 === 0) land(poke, M, r); if (alive(M) && n % 500 === 499) skip(poke, M); },
  // sharp shooting: every kind of plane shot down, the pickups and the extra lives
  sharp(poke, M, r, n) { immortal(poke, M); if (alive(M)) { land(poke, M, r); if (n % 60 < 40) FORCED.safe(poke, M); if (n % 700 === 699) skip(poke, M); } },
  // the last waves of a stage, where the giant and the big bomber are
  giants(poke, M, r, n) {
    immortal(poke, M);
    if (!alive(M)) return;
    FORCED.safe(poke, M);
    // stages 17, 9 and 1 in turn, and round to 24
    if (![17, 9, 1].includes(M[N.stages_left])) { poke(N.stages_left, M[N.stages_left] > 18 ? 18 : M[N.stages_left] > 10 ? 10 : 2); skip(poke, M); return; }
    if (n % 4 === 0) land(poke, M, r);
  },
  // pickups under the plane, of all four kinds, and wingmen who are shot
  pickups(poke, M, r, n) {
    immortal(poke, M);
    if (!alive(M)) return;
    if (n % 200 === 0) { poke(N.pickup_out, 1); poke(N.pickup_row, (M[N.player_y] - 0x32 >> 3) - 3); poke(N.pickup_column, ((M[N.player_x] | M[N.player_x_high] << 8) - 0x18 >> 3) + 3); }
    if (n % 30 < 25) { poke(N.rolling, 0); }
    if (n % 400 === 399) skip(poke, M);
    if (n % 150 < 100) FORCED.safe(poke, M);
    land(poke, M, r);
  },
  // enemies that never miss a chance to fire, at their readiest
  hot(poke, M, r, n) { immortal(poke, M); poke(N.fire_bonus, 40); if (alive(M) && n % 500 === 499) skip(poke, M); if (n % 100 < 60) FORCED.safe(poke, M); },
  // lives lost one after another
  deaths(poke, M, r, n) { if (alive(M) && n % 90 === 89) { if (M[N.restart_record_high] > 0xB1 && M[N.restart_wave_high] > 0xB9) poke(N.waves_sent, 1 + r(5)); if (M[N.lives_left] < 2) poke(N.lives_left, r(4)); } },
  // a game over with a score for the table, over and over
  scores(poke, M, r, n) {
    if (alive(M) && n % 200 === 60) { for (let i = 1; i < 6; i++) for (const a of [0x4452 + i]) poke(a, 0x30 + r(10)); poke(N.lives_left, 0); }
  },
  // scores about to carry all the way, and the extra lives that come with them
  carry(poke, M, r, n) { if (alive(M)) { land(poke, M, r); if (n % 40 === 0) { poke(0x4452, 0x30 + r(10)); for (let i = 1; i < 6; i++) poke(0x4452 + i, 0x39); if (r(3)) poke(N.lives_left, r(6)); } } },
};
// the landscape's records run out: the carrier comes next
function skip(poke, M) {
  let p = M[N.record_pointer] | M[N.record_pointer_high] << 8;
  for (let i = 0; i < 60 && !(M[p + 7] & 0x20); i++) p -= 8;
  p += 8;
  if (p < (M[N.record_pointer] | M[N.record_pointer_high] << 8)) { poke(N.record_pointer, p); poke(N.record_pointer_high, p >> 8); poke(N.repeats_left, M[p + 3]); poke(N.map_row, M[p + 2]); }
}
// RESTORE now and then, and the page's stage picker, which goes from there straight to a game: between
// two stretches, the game's side by its NMI, the port's by the jump the page throws into it
const LEAVE = { restore: r => 'title', picker: r => 1 + r(24) };
const KINDS = ['idle', 'play', 'pause', 'select', ...Object.keys(FORCED), ...Object.keys(LEAVE)];
// the port's routines, not the helpers of src/core.js
const ROUTINE = (P, k) => typeof P[k] === 'function' && (/_/.test(k) || ['vibrato', 'divide', 'multiply', 'percentage'].includes(k));

function run(o) {
  const F = o.port || loadPort();                  // port: the one a page carries (../../test_play.js)
  const m = lib.boot();
  if (o.seen) { const st = m.cpu.step; m.cpu.step = function () { o.seen[this.pc] = 1; return st.apply(this, arguments); }; }
  if (o.prepare) o.prepare(m);                     // for the pacing (../scripts/time-routines.js)
  const P = F.makePort(new Uint8Array(65536), {});
  const used = new Set();
  for (const k of Object.keys(P)) if (ROUTINE(P, k)) {
    const f = P[k];
    P[k] = function (...a) { used.add(k); if (o.count) o.count(k); return f.apply(this, a); };
    if (F.GEN.has(k)) Object.setPrototypeOf(P[k], Object.getPrototypeOf(f));
  }
  const poke = (a, x) => { m.ram[a] = x & 255; P.M[a] = x & 255; return x; };
  const play = lib.player(FORCED[o.kind] || LEAVE[o.kind] ? 'play' : o.kind, o.seed || 1), v = lib.view(m, poke), r = lib.rng((o.seed || 1) * 31 + 7);
  let off = null, due = 0, n = 0, checked = 0, left = 0;
  const program = function* (Q) {
    const it = Q.main();
    for (let y = it.next(); ; ) {
      yield y.value;
      if (LEAVE[o.kind] && y.value && y.value.cp !== undefined && m.frames - left > 400 && ls.at >= 0 && ls.matched && r(40) === 0) {
        left = m.frames;
        const go = LEAVE[o.kind](r);
        m.take(0xFFFA); ls.at = -1;
        if (go !== 'title') { for (const M of [m.ram, Q.M]) M[N.start_stage_operand_source] = M[N.start_stage_operand] = go; m.cpu.pc = N.new_game; m.cpu.sp = 0xFF; }
        y = it.throw(Q.jump(go === 'title' ? 'title' : 'game'));
      } else y = it.next();
    }
  };
  const ls = new Lockstep({ machine: m, port: P, program, entry: lib.START, checkpoints: F.CHECKPOINTS, irqBytes: F.IRQ_BYTES,
    irqs: Object.fromEntries(Object.keys(P.IRQS).map(a => [a, () => P.interrupt(+a)]).concat([[N.nmi_restore, null]])),
    compare: [[2, 0xFF], [0x200, 0xFFFF]], chips: ['colour', 'vic', 'sid'], maxFrames: 900, timing: st => {
      if (o.timing) o.timing(st, P, m);
      const d = ls.compare();
      checked++;
      if (d && !off) { off = Object.assign({ at: st.to, from: st.from, frame: m.frames }, d); ls.stopped = true; return; }
      if (st.to === lib.PASS) { n++; if (FORCED[o.kind]) FORCED[o.kind](poke, m.ram, r, n); }
      // as a name is taken: now and then one of the two sets of initials that unlock something
      if (o.kind === 'scores' && st.to === 0x8B81) { const a = [N.pause_initials, N.stage_select_initials, 0][r(3)]; if (a) for (let x = 0; x < 3; x++) poke(N.name_entry_initials + x, m.ram[a + x]); }
      // the frames begun since: the stick and the keys change here, where both sides stand at one place
      for (; due > 0; due--) play(v);
    } });
  // the main program's one read of the collisions, at the checkpoint before it: what the game's will find
  const rd = ls.chips.ioRead;
  ls.chips.ioRead = function (a) { return a === 0xD01E && ls.replaying === null ? m.collide.peek(0x1E, m.cpu.cycles + 3) : rd.call(this, a); };
  const res = ls.run({ passes: 1e9, stopOnDiff: true, onFrame: (f, mm) => {
    // a paused game and the name entry reach no checkpoint: both sides turn in a loop that waits
    if (mm.ram[N.paused] || mm.ram[N.entering_name]) play(v); else due++;
    if (mm.frames >= o.frames) ls.stopped = true; if (o.onFrame) o.onFrame(f, mm, ls, P); } });
  if (off) res.ok = false;
  return { res, m, P, used, F, checked, off };
}
const place = off => 'differs from $' + off.from.toString(16) + ' to $' + off.at.toString(16) + ', frame ' + off.frame + ': ' + off.bytes.slice(0, 10).map(b => (b.chip || '') + '$' + b.address.toString(16) + ' game ' + b.game.toString(16) + ' port ' + b.port.toString(16)).join(', ');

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
    console.log(kind + ' ' + seed + ': ' + describe(out.res).split('\n').join('\n  ') + '; ' + out.m.frames + ' frames, ' + out.checked + ' comparisons, LAST ' + out.m.ram[N.stages_left] + ' STAGE, ' + ((Date.now() - t0) / 1000).toFixed(0) + ' s');
    if (out.off) console.log('  ' + place(out.off));
    if (out.res.ok) ok++;
  }
  if (all) { const left = Object.keys(all.P).filter(k => ROUTINE(all.P, k) && !used.has(k)); console.log('not run: ' + (left.join(' ') || 'none')); }
  if (process.env.SEEN) require('fs').writeFileSync(process.env.SEEN, Buffer.from(seen));
  console.log(ok + '/' + n + ' sessions in step');
  process.exitCode = ok === n ? 0 : 1;
}
module.exports = { run, KINDS, FORCED, place };
