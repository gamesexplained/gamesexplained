'use strict';
// The whole port beside the game, pass by pass (kit/c64/lockstep.js), from the game's first
// instruction ($8009): the cold start and the attract screen, then a game started with F1 and
// played by an explorer. The sessions:
//   cold       the explorer: it holds a direction for a while, jumps now and then, and every so
//              often sends Harry back to a cross of its choosing (the last cross set anywhere in
//              the cavern and Harry hit, so that the game's own float carries him there)
//   attract    no key: the first screen, then the attract screen after 2,048 frames, and F1 later
//   pause      the explorer, with RUN/STOP pressed now and then
//   idle       a game left alone: the music stops and the screen blanks (the idle counters set
//              near their ends)
//   won        the three treasures' bits set early, so that the next item Harry takes ends the
//              game (check_won), and the end played out
//   restart    F1 pressed again in the middle of a game
//   ladders, river, shaft, rat   the explorer sent to the cells with ladders (most aims spent
//              climbing), the river and the ponds (swimming right, to the bank), the balloons'
//              shaft (bats there turn into balloons), and the rat's screen from the left (walking
//              right more often)
//   states     now and then a standing Harry put into a state play seldom reaches (a balloon, at
//              times right of x $80, a drop after a running jump, a ladder's head, a step onto a
//              ladder), on both sides
//   node lockstep.js [passes] [session filter] [seed]
const path = require('path');
const lib = require('./lib.js');
const { Lockstep, describe } = require(path.join(lib.REPO, 'kit/c64/lockstep.js'));
const { UP, DOWN, LEFT, RIGHT, FIRE, rng } = lib;

// The explorer: for each pass, the joystick (pressed bits). It takes up an aim for a while: to
// wander (a direction held, a jump now and then), to climb (walk to the ladder at x $56 and hold
// up or down, stepping off left or right now and then), or to jump about (fire often).
function explorer(seed, o = {}) {
  const rnd = rng(seed);
  let aim = 0, left = 0, dir = 0, vert = UP;
  return (m, n) => {
    const M = m.ram;
    if (--left <= 0) {
      const w = o.aims || [1, 1, 1];
      let k = rnd(w[0] + w[1] + w[2]);
      aim = k < w[0] ? 0 : k < w[0] + w[1] ? 1 : 2;
      left = aim === 1 ? 150 + rnd(400) : 20 + rnd(200);
      dir = o.right && rnd(2) ? RIGHT : [LEFT, RIGHT, UP, DOWN, 0, LEFT, RIGHT, LEFT | UP, RIGHT | UP, LEFT | DOWN, RIGHT | DOWN][rnd(11)];
      vert = rnd(2) ? UP : DOWN;
    }
    if (aim === 1) {
      const x = M[0x19], st = M[0xA1] & 0x7F;
      if (st === 25 || st >= 28) return rnd(60) ? vert : (rnd(2) ? LEFT : RIGHT);
      if (Math.abs(x - 0x56) > 2 && st !== 8 && st !== 9) return x < 0x56 ? RIGHT : LEFT;
      if (st === 8 || st === 9) return vert | (rnd(2) ? 0 : (x < 0x56 ? RIGHT : LEFT));
      if (!rnd(40)) vert = vert === UP ? DOWN : UP;
      return vert;
    }
    // in the water, swimming right and up to the bank
    if (o.swim && ((M[0xA1] & 0x7F) === 8 || (M[0xA1] & 0x7F) === 9) && rnd(4)) return RIGHT | (rnd(3) ? UP : 0);
    let j = dir;
    if (!rnd(aim === 2 ? 4 : (o.fireEvery || 30))) j |= FIRE;
    return j;
  };
}

const SESSIONS = {
  cold: { travel: 900 },
  attract: { noF1: true },
  pause: { travel: 1500, pause: 400 },
  idle: { idle: true },
  won: { won: 100, travel: 600, places: [[2, 3], [3, 7], [4, 4], [5, 0], [5, 5], [6, 5], [10, 5]] },
  states: { travel: 2500, states: 250 },
  restart: { travel: 1200, restart: 700 },
  ladders: { travel: 700, aims: [1, 4, 1], places: [[1, 0], [2, 7], [5, 3], [6, 5], [9, 1], [10, 0], [13, 6], [14, 5], [17, 3], [20, 0], [22, 5], [25, 7], [26, 7], [0, 5]] },
  river: { travel: 700, aims: [3, 1, 2], swim: true, places: [[2, 2], [2, 3], [3, 4], [3, 5], [4, 4], [28, 0], [28, 3], [28, 6]] },
  shaft: { travel: 900, aims: [2, 1, 3], places: [[6, 4], [9, 4], [12, 4], [15, 4], [18, 4], [21, 4], [24, 4], [26, 4]] },
  rat: { travel: 500, aims: [3, 0, 1], right: true, places: [[1, 0], [1, 0], [1, 1], [0, 0]] },
};
// the map cells (row, column) by what a session looks for, as map_flags and map_things have them:
// ladders (flag bit 6), water (bit 5), the shaft (bit 4), the rat (creature 4)

// o.PF: the port to hold (default the one in port/src; test_play.js passes the page's own)
function run(o) {
  const PF = o.PF || lib.PF;
  const S = SESSIONS[o.session];
  if (!S) throw new Error('no session ' + o.session);
  const m = lib.boot();
  const P = PF.makePort(new Uint8Array(65536), {});
  if (o.onPort) o.onPort(P, m);
  const ls = new Lockstep({ machine: m, port: P, program: P => P.main(), checkpoints: P.CHECKPOINTS, waits: [],
    irqs: lib.IRQS, irqBytes: PF.IRQ_BYTES, chips: ['colour', 'vic', 'sid'], ignore: o.ignore || [],
    maxFrames: o.maxFrames || 400, timing: o.timing, entry: lib.ENTRY });
  if (o.onLockstep) o.onLockstep(ls);
  const seed = o.seed || 1;
  const rnd = rng(seed * 31 + 7);
  const joy = explorer(seed, S);
  const poke = (a, v) => { m.ram[a] = v; P.M[a] = v; };
  let started = -1;
  const res = ls.run({ passes: o.passes || 300, stopOnDiff: o.stopOnDiff !== false,
    onPass: (n, mm) => {
      const M = mm.ram;
      if (M[0x02] === 0x80 && started < 0) started = n;
      const g = started >= 0 ? n - started : -1;
      // the cross moved and Harry hit: the game's float takes him there
      if (S.travel && g > 0 && g % S.travel === S.travel - 1 && (M[0xA1] & 0x7F) !== 0x18 && !M[0x51] && !(M[0x4C] & 0x80)) {
        const [row, col] = S.places ? S.places[rnd(S.places.length)] : [rnd(27), rnd(8)];
        poke(0x4F, col);
        poke(0x1B, 3 + row);
        poke(0xA1, 0x98);
      }
      if (S.idle && g === 30) { poke(0x4A, 0x7F); poke(0x44, 0xF0); }
      if (S.idle && g === 600) { poke(0x4A, 0xFF); poke(0x49, 0x03); poke(0x44, 0xF0); }
      if (S.won && g === S.won) { poke(0x78, M[0x78] | 1); poke(0x7C, M[0x7C] | 8); poke(0x85, M[0x85] | 2); }
      if (S.states && g > 0 && g % S.states === 0 && (M[0xA1] & 0x7E) === 0 && !M[0x99] && !M[0x51]) {
        const st = [16, 17, 18, 19, 10, 11, 12, 13, 28, 29, 18, 19][rnd(12)];
        if (st >= 10 && st <= 13 || st >= 28) poke(0x19, 0x56);
        if (st === 18 || st === 19) poke(0x19, rnd(2) ? 0x80 + rnd(0x18) : M[0x19]);
        poke(0xA1, 0x80 | st);
      }
      // the input, given here where both sides read the same (keys and stick are read once a pass)
      const f1 = S.noF1 ? 2600 : 50;
      const restart = S.restart && g > 10 && g % S.restart < 4;
      if ((n >= f1 && n < f1 + 4) || restart) mm.press('F1'); else mm.release('F1');
      if (S.pause && g > 50 && g % S.pause < 3) mm.press('STOP'); else mm.release('STOP');
      const j = started >= 0 && !S.idle ? joy(mm, n) : 0;
      mm.joy1 = 0x1F & ~j;
      if (o.onPass) o.onPass(n, mm, ls);
    },
    onFrame: o.onFrame || (() => {}) });
  return { res, ls, m, P };
}

// The won game, as check_won ($88CF) leaves it when the third treasure is taken: run by the test
// at a pass, on both sides, so that the end of the game plays out in lockstep
function win(m, P) {
  for (const M of [m.ram, P.M]) {
    M[0x0A] = 0x1F;
    let a = (M[0xA1] & 1) | 2;
    if (M[0xA4] & 0x80) a |= 0x80;
    M[0xA1] = a;
    M[0x4C] = (M[0x4C] - 1) & 255;
  }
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

module.exports = { run, explorer, SESSIONS, win };
