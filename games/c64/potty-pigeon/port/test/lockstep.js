'use strict';
// The whole port beside the game, pass by pass (kit/c64/lockstep.js), from the SYS target: the
// title, a game played by an explorer that flies left and right, up and down, drops, pauses and
// goes on, and the games that follow its game overs (cold); the title and its tune alone (title);
// the attract mode (attract); games started at levels 1 to 9 with their keys (level1 ... level9);
// a level finished by its nest (nest); the RESTORE key pressed now and then in play, which goes back
// to the title (restore); and the repaired game, whose main loop calls the in-game tune and the
// twig check, with an explorer that picks twigs up (repaired).
//   node lockstep.js [passes] [session filter] [seed]
const path = require('path');
const lib = require('./lib.js');
const { Lockstep, describe } = require(path.join(lib.REPO, 'kit/c64/lockstep.js'));

const UP = 1, DOWN = 2, LEFT = 4, RIGHT = 8, FIRE = 16;
const IRQS = { 0x1000: 'irq_play', 0x5F6F: 'title_interrupt', 0xCD8B: 'game_over_interrupt', 0x1385: 'on_restore' };
const IRQS_RESTORE = Object.assign({}, IRQS, { 0x1385: null });

function rng(seed) {
  let s = seed >>> 0 || 1;
  return n => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return Math.floor(s / 4294967296 * n); };
}
// The explorer: for each frame, the joystick, and now and then a key. It holds a direction for a
// while (left, right, up, down, a diagonal or none), drops now and then, pauses with S and goes on
// with E, and on the title and the game over presses fire to play again.
function explorer(seed, o = {}) {
  const rnd = rng(seed);
  let hold = 0, dir = 0, key = null, keyFor = 0, resume = 0;
  return (m, f) => {
    const M = m.ram;
    if (key !== null) { if (--keyFor <= 0) { m.release(key); key = null; } }
    else if (resume > 0 && --resume === 0) { key = 'E'; keyFor = 3; m.press(key); }
    else if (!o.noKeys && f > 400 && !rnd(2500)) {
      key = ['S', 'E', 'C', 'X', 'D'][rnd(5)]; keyFor = 2 + rnd(30); m.press(key);
      if (key === 'S') resume = 40 + rnd(400);
    }
    if (--hold <= 0) { hold = 10 + rnd(150); dir = [LEFT, RIGHT, UP, DOWN, LEFT | UP, RIGHT | DOWN, LEFT | DOWN, 0, LEFT, RIGHT][rnd(10)]; }
    let j = dir;
    if (!rnd(o.fireEvery || 40)) j |= FIRE;
    // the title or the game over: fire, now and then, to start
    if (M[0x0315] === 0x5F || M[0x0315] === 0xCD) j = rnd(200) ? 0 : FIRE;
    return j;
  };
}

// The builder, for the repaired game: with no twig carried it flies along the bottom, where the
// twigs lie, dropping now and then; with one it climbs to the nest's height (lines $84-$8B, where
// twig_or_nest_check reads the screen row the nest's $45 is on) and flies the short way round the
// map to the nest's column (13), which turns it round as it scores. Now and then it wanders.
function builder(seed) {
  const rnd = rng(seed);
  let wander = 0, wdir = 0;
  return (m, f) => {
    const M = m.ram;
    if (M[0x0315] === 0x5F || M[0x0315] === 0xCD) return rnd(200) ? 0 : FIRE;
    if (wander > 0) { wander--; return wdir; }
    if (!rnd(3000)) { wander = 50 + rnd(200); wdir = [LEFT, RIGHT, UP, DOWN, 0][rnd(5)]; }
    const y = m.vic[1];
    if (!M[0x5624]) return (y < 0xD0 ? DOWN : 0) | (M[0x17BB] === 2 ? RIGHT : LEFT) | (rnd(60) ? 0 : FIRE);
    const left = ((M[0x0341] | M[0x0342] << 8) - 0x4000) / 14;
    const col = (left + 18) % 402;
    const d = (13 - col + 402) % 402;
    return (y > 0x89 ? UP : y < 0x86 ? DOWN : 0) | (d === 0 ? 0 : d < 201 ? RIGHT : LEFT);
  };
}

// The sessions: where a pass starts (passAt), the key pressed on the title, and what is poked.
const SESSIONS = {
  cold: {},
  title: { passAt: 0x6029, idle: true },
  attract: { passAt: 0x60B5, idle: true },
  nest: { level: '3', nest: true },
  restore: { restore: true },
  repaired: { repaired: true, builder: true },
};
for (let l = 1; l <= 9; l++) SESSIONS['level' + l] = { level: String(l) };

// RESTORE's handler empties the stack with LDX #$00, TXS ($6308): the stack pointer at 0, one place
// round the ring from $FF, where the next push lands at $0100 and the one after at $01FF. The
// machine and the lockstep take an interrupt as left when the stack pointer rises above its frame,
// and 0 is below it, so the handler would never end for them. The hook puts the pointer at $FF
// instead: the pushes and pulls that follow pair up as before, one place round, and the stack
// page is not compared.
const RING = { 0x6308: c => { c.sp = 0xFF; c.cycles += 2; c.pc = 0x6309; return false; } };

// The repaired game: its main loop calls $9C72 (ingame_tune, then the pause check)
function repair(ram) { ram[0xC001] = 0x72; }

function run(o) {
  const PP = lib.PP;
  const S = SESSIONS[o.session];
  if (!S) throw new Error('no session ' + o.session);
  const m = lib.boot({ passAt: S.passAt || lib.PASS });
  if (S.repaired) repair(m.ram);
  const P = PP.makePort(new Uint8Array(65536), {}, { game: { repaired: !!S.repaired } });
  if (o.onPort) o.onPort(P, m);
  const ls = new Lockstep({ machine: m, port: P, program: P => P.main({ at: 0x6499 }), checkpoints: P.CHECKPOINTS, waits: P.WAITS,
    irqs: S.restore ? IRQS_RESTORE : IRQS, irqBytes: PP.IRQ_BYTES, chips: ['colour', 'vic', 'sid'], ignore: o.ignore || [],
    maxFrames: o.maxFrames || 4000, timing: o.timing, hooks: S.restore ? Object.assign({}, lib.HOOKS, RING) : lib.HOOKS, entry: 0x6499 });
  if (o.onLockstep) o.onLockstep(ls);
  P.M[0] = m.cpu.pdir; P.M[1] = m.cpu.pdata;
  const joy = S.builder ? builder(o.seed || 1) : explorer(o.seed || 1, S);
  const poke = (a, v) => { m.ram[a] = v; P.M[a] = v; };
  const res = ls.run({ passes: o.passes || 300, stopOnDiff: o.stopOnDiff !== false,
    onPass: (n, mm) => {
      if (S.nest && n % 400 === 399 && mm.ram[0x40C9] !== 0x51) poke(0x40C9, 0x51);
      // RESTORE: the NMI, which reaches the game's handler once start_play_interrupt has set $0318
      // at the start of a pass, as the page gives it between two stretches: the port's handler is run
      // at once, and the game's is followed (IRQS_RESTORE)
      if (S.restore && n % 700 === 650 && mm.ram[0x0318] === 0x85 && mm.ram[0x0319] === 0x13) { mm.take(0xFFFA); P.on_restore(); }
      if (o.onPass) o.onPass(n, mm, ls);
    },
    onFrame: o.onFrame || ((f, mm) => {
      if (S.idle) return;
      if (S.level) { if (f === 60) mm.press(S.level); else if (f === 64) mm.release(S.level); }
      mm.joy = 0x1F & ~(f < 80 ? 0 : joy(mm, f));
    }) });
  return { res, ls, m, P };
}

if (require.main === module) {
  const passes = +(process.argv[2] || 300), filter = process.argv[3] || '', seed = +(process.argv[4] || 1);
  const sessions = Object.keys(SESSIONS).filter(s => s.includes(filter));
  let ok = 0;
  for (const s of sessions) {
    let out;
    const t0 = Date.now();
    try { out = run({ session: s, passes, seed }); } catch (e) { console.log(s + ': ' + (e.stack || e.message).split('\n').slice(0, 8).join('\n  ')); continue; }
    console.log(s + ' (' + ((Date.now() - t0) / 1000).toFixed(1) + ' s, ' + out.m.frames + ' frames): ' + describe(out.res).split('\n').join('\n  '));
    if (out.res.ok) ok++;
  }
  console.log(ok + '/' + sessions.length + ' sessions in step');
  process.exitCode = ok === sessions.length ? 0 : 1;
}

module.exports = { run, explorer, builder, IRQS, SESSIONS, repair, RING };
