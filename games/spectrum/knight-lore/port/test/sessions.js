'use strict';
// The input for the moments of play and the lockstep: a seeded player that holds a key or two for a
// few passes at a time, walking, turning, jumping and picking things up, and the script that saves
// moments of play to work/states from it. Each session starts a game of its own from the
// hand-over, waiting a different time at the menu, which seeds the game differently (its start
// room, where its charms lie).
//   node sessions.js [sessions] [passes] [every]     saves work/states/s<k>-p<n>.json
const lib = require('./lib.js');

// [keys, weight]: A forward, Z and X turn, Q jump, 1 picks up or drops, 0 starts a game at the menu
// (and picks up in play)
const ACTIONS = [
  [['A'], 16], [['Z'], 4], [['X'], 4], [['Q'], 3], [['A', 'Q'], 5], [['A', 'Z'], 3], [['A', 'X'], 3], [['1'], 2],
  [['0'], 1], [['Z', 'Q'], 1], [[], 4],
];
const TOTAL = ACTIONS.reduce((s, a) => s + a[1], 0);
function pick(rnd) {
  let x = rnd(TOTAL);
  for (const [k, w] of ACTIONS) { if (x < w) return k; x -= w; }
  return [];
}
// onPass(n, m): the keys for pass n.
function player(rnd) {
  let keys = [], left = 0;
  return (n, m) => {
    if (left <= 0) { keys = pick(rnd); left = 1 + rnd(6); }
    left--;
    m.releaseAll();
    for (const k of keys) m.press(k);
  };
}

if (require.main === module) {
  const sessions = +(process.argv[2] || 6), passes = +(process.argv[3] || 400), every = +(process.argv[4] || 10);
  const first = +(process.argv[5] || 1);
  for (let s = first; s < first + sessions; s++) {
    const m = lib.toPlay(lib.boot(), { wait: 100 + s * 13 });
    if (s === 1) lib.writeState('s0-p0', m);
    const input = player(lib.makeRnd(s * 7919));
    const t = Date.now();
    let saved = 0, stuck = 0;
    for (let n = 0; n < passes; n++) {
      input(n, m);
      // a pass that does not end (the game over's screens, the menu) is played on frame by frame
      while (!m.runPasses(1, 50)) { if (++stuck > 400) break; input(n, m); }
      if (n % every === every - 1 && m.cpu.pc === lib.PASS_AT) { lib.writeState('s' + s + '-p' + String(n + 1).padStart(4, '0'), m); saved++; }
    }
    console.log('session ' + s + ': ' + passes + ' passes, ' + m.frames + ' frames, ' + saved + ' states, room $' + m.ram[0x5C08 + 0].toString(16) + ', lives ' + m.ram[0x5BBA] + ', ' + (Date.now() - t) + ' ms');
  }
}

module.exports = { player, ACTIONS };
