'use strict';
// Holds the Play tab's port (play.html, /* port/ball.js */) to the game's own program: the port and the
// program, rebuilt from listing.json, run side by side in the kit's lockstep (kit/gnw/lockstep.js) on
// the kit's SM5A, and at every checkpoint (each wake of the clock, each pass of the game's loop, of
// the time's setting and of the wait after a game) they must agree on all 65 cells, on the cycles
// since power on and on the segments the screen shows. Six sessions: power on, the clock and a game
// played at random; the page's own computer player (/* port/auto.js */) through Game A and through
// Game B; the states play seldom reaches, set in both by writing the game's cells where the game
// would: the time set with taps, holds and both buttons, the hours going round, the scores past 100,
// 400, 1,000 and 9,999, every ball dropped on each side, a new best, the best shown with the test pad
// held as the key is let go, Time after a game and the six minutes after one; the pad held from
// power on; and Game A started from the time's setting.
const path = require('path');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const { lockstep, romFromListing, physical } = require(path.resolve(__dirname, '../../../kit/gnw/lockstep.js'));
const g = game(__dirname);
const { BallPort } = g.run('play.html', 'port/ball.js', 'BallPort');
globalThis.BallPort = BallPort;
const { BallAuto } = g.run('play.html', 'port/auto.js', 'BallAuto');
const rom = romFromListing(g.listing().ram);
const HZ = 16384, SEEN = new Set();
const CHECKPOINTS = BallPort({}).CHECKPOINTS;
const T = 1, GB = 2, GA = 4, PAD = 8;
function session(name, secs, script, initial) {
  let seed = 7; const rnd = () => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return seed / 0x80000000; };
  let P = null, end = false; const done = {};
  const decide = BallAuto(); let phase = 0, until = 0, cur = null;
  const auto = s => {
    if (P.T >= until) {
      if (phase === 1) { phase = 2; until = P.T + decide.GAP; }
      else { const p = decide(P); if (p.length) { cur = p[0]; phase = 1; until = P.T + decide.PRESS; } else { phase = 0; until = P.T + 800; } }
    }
    if (phase === 1) { if (cur === 'l') s.beta = 0; else s.alpha = 0; }
  };
  const once = (k, f) => { if (done[k]) return; done[k] = true; return f(); };
  const r = lockstep({ seen: SEEN, rom, makePort: io => (P = BallPort(io)), checkpoints: CHECKPOINTS, passes: 5e8, trace: true,
    check: (port, m) => { const a = port.lit().sort().join(), b = m.lit().sort().join(); return a === b ? null : 'the screen differs: port ' + a + ' chip ' + b; },
    initial: Object.assign({ rows: [0, 0, 0], always: 0, alpha: 1, beta: 1 }, initial || {}),
    inputs: (n, s, ram, cyc) => { s.always = 0; s.alpha = 1; s.beta = 1; const t = cyc / HZ; if (t > secs) { end = true; return; } return script(t, s, ram, once, rnd, () => auto(s)); },
    stop: () => end });
  const score = [4, 5, 6, 7].map(c => P.M[c] % 10).join('');
  console.log((r.ok ? 'ok   ' : 'FAIL ') + name + ': ' + r.passes + ' checkpoints, ' + ((r.cycles || r.gameT || 0) / HZ).toFixed(0) + ' s, score ' + score +
    (r.ok ? '' : '\n  at $' + (r.at || 0).toString(16) + ' ' + JSON.stringify({ why: r.why, gameAt: r.gameAt, portT: r.portT, gameT: r.gameT, diff: r.diff, firstRun: r.firstRun })));
  return r.ok;
}
const at = (t, a, len) => t >= a && t < a + len;
const want = [];
const S = {
  basic: () => session('power on, the clock, a game played at random', 120, (t, s, ram, once, rnd) => {
    if (at(t, 2, 1.3)) { s.always = T; return; }
    if (at(t, 5, 0.5)) { s.always = GA; return; }
    if (t > 6 && t < 100) { const r = rnd(); if (r < 0.2) s.beta = 0; else if (r < 0.4) s.alpha = 0; }
  }),
  autoA: () => session('the computer player: Game A', 600, (t, s, ram, once, rnd, auto) => { if (at(t, 2, 1.3)) { s.always = T; return; } if (at(t, 5, 0.5)) { s.always = GA; return; } if (t > 6) auto(); }),
  autoB: () => session('the computer player: Game B', 600, (t, s, ram, once, rnd, auto) => { if (at(t, 2, 1.3)) { s.always = T; return; } if (at(t, 5, 0.5)) { s.always = GB; return; } if (t > 6) auto(); }),
  rare: () => session('the time set, the clock, the scores and every way to drop a ball', 1500, (t, s, ram, once, rnd, auto) => {
    // the time's setting: taps, holds, both at once
    if (at(t, 1, 0.3)) { s.alpha = 0; return; } if (at(t, 1.6, 0.3)) { s.beta = 0; return; }
    if (at(t, 2.2, 1.6)) { s.alpha = 0; return; } if (at(t, 4, 1.6)) { s.beta = 0; return; }
    if (at(t, 6, 0.6)) { s.beta = 0; if (t > 6.3) s.alpha = 0; return; } if (at(t, 6.6, 0.4)) { s.alpha = 0; return; }
    if (at(t, 7.4, 0.6)) { s.alpha = 0; if (t > 7.7) s.beta = 0; return; } if (at(t, 8, 0.4)) { s.beta = 0; return; }
    if (at(t, 9, 1.3)) { s.always = T; return; }                         // Time: the clock
    if (at(t, 11, 0.2)) return once('h9', () => ({ 0x48: 0, 0x49: 9, 0x4a: 5, 0x4b: 9, 0x4c: 5, 0x3c: 7 }));
    if (at(t, 16, 0.2)) return once('h12', () => ({ 0x48: 1, 0x49: 2, 0x4a: 5, 0x4b: 9, 0x4c: 5, 0x3c: 7 }));
    if (at(t, 21, 0.2)) return once('h11', () => ({ 0x48: 1, 0x49: 1, 0x4a: 5, 0x4b: 9, 0x4c: 5, 0x3c: 7 }));
    if (at(t, 30, 1.3)) { s.always = T; return; }                        // Time in the clock: nothing
    if (at(t, 34, 0.6)) { s.always = GB; return; }                       // Game B from the clock
    if (at(t, 36, 20)) { auto(); return; }
    // the scores: past the tens, the hundreds, the thousands and 9999, in Game B
    if (at(t, 56, 0.2)) return once('b1', () => ({ 4: 0, 5: 3, 6: 9, 7: 0 })); if (at(t, 56, 15)) { auto(); return; }
    if (at(t, 71, 0.2)) return once('b2', () => ({ 4: 3, 5: 9, 6: 9, 7: 0 })); if (at(t, 71, 15)) { auto(); return; }
    if (at(t, 86, 0.2)) return once('b3', () => ({ 4: 9, 5: 9, 6: 7, 7: 0 })); if (at(t, 86, 25)) { auto(); return; }
    // drop the inner ball on the left: the juggler held leaning left
    if (at(t, 111, 40)) { if (!(ram[0x10] === 0 || ram[0x10] === 9 || ram[0x11] === 0 || ram[0x11] === 11 || ram[0x12] === 0 || ram[0x12] === 13)) { if (ram[0x10] <= 2 && (ram[0x3a] & 1)) return { 0x3b: 2 }; auto(); } return; }
    // after the CRUSH: left and right, Game B held (the best shown), let go with the pad held
    if (at(t, 152, 2)) { s.beta = Math.floor(t * 4) % 2; s.alpha = 1 - s.beta; return; }
    if (at(t, 154, 0.8)) { s.alpha = 0; if (t > 154.4) s.beta = 0; return; }   // right held, then left: only left's flag
    if (at(t, 155, 2)) { s.always = GB; return; }
    if (at(t, 157, 0.6)) { s.always = PAD; return; }
    if (at(t, 158, 30)) { auto(); return; }
    // Game A: the scores near 10, 100, 400, 1000 and 9999
    if (at(t, 190, 0.6)) { s.always = GA; return; } if (at(t, 191, 6)) { auto(); return; }
    if (at(t, 197, 0.2)) return once('a1', () => ({ 4: 0, 5: 0, 6: 9, 7: 7 })); if (at(t, 197, 15)) { auto(); return; }
    if (at(t, 212, 0.2)) return once('a2', () => ({ 4: 0, 5: 3, 6: 9, 7: 7 })); if (at(t, 212, 15)) { auto(); return; }
    if (at(t, 227, 0.2)) return once('a3', () => ({ 4: 0, 5: 9, 6: 9, 7: 7 })); if (at(t, 227, 15)) { auto(); return; }
    if (at(t, 242, 0.2)) return once('a4', () => ({ 4: 9, 5: 9, 6: 9, 7: 7 })); if (at(t, 242, 15)) { auto(); return; }
    // the middle ball dropped: the juggler leaning right
    if (at(t, 257, 30)) { if (ram[0x11] > 0 && ram[0x11] < 11 && ram[0x12] > 0 && ram[0x12] < 13) return { 0x3b: 0 }; return; }
    // Time after the CRUSH: the clock; then a game left to itself, and five to six minutes on
    if (at(t, 288, 1.3)) { s.always = T; return; }
    if (at(t, 292, 0.6)) { s.always = GA; return; }
    if (at(t, 293, 20)) return;
    if (at(t, 313, 380)) return;
    // Game A from the clock with Game A held more than a second, the outer ball dropped on the right
    if (at(t, 700, 2)) { s.always = GA; return; }
    if (at(t, 702, 40)) { if (ram[0x12] >= 10 && !(ram[0x3a] & 4)) return { 0x3b: 1 }; auto(); return; }
    // Game B from the time's setting after an ACL-like power on is not possible here; Game B again, the outer ball dropped on the left
    if (at(t, 745, 0.6)) { s.always = GB; return; }
    if (at(t, 746, 40)) { if (ram[0x12] <= 3 && (ram[0x3a] & 4)) return { 0x3b: 1 }; auto(); return; }
    if (at(t, 790, 0.6)) { s.always = GB; return; }
    if (at(t, 791, 40)) { if (ram[0x11] <= 2 && (ram[0x3a] & 2)) return { 0x3b: 0 }; auto(); return; }
    if (at(t, 835, 0.6)) { s.always = GB; return; }
    if (at(t, 836, 40)) { if (ram[0x10] >= 7 && !(ram[0x3a] & 1)) return { 0x3b: 0 }; auto(); return; }
  }),
  pad: () => session('the Invincibility pad held at power on, a game left to itself', 200, (t, s) => {
    if (t < 1.5) { s.always = PAD; return; }
    if (at(t, 2, 1.3)) { s.always = T; return; }
    if (at(t, 5, 0.5)) { s.always = GB; return; }
    if (at(t, 100, 0.2)) return { 4: 0, 5: 3, 6: 9, 7: 0 };
    if (at(t, 150, 0.6)) { s.always = GA; return; }
  }, { always: PAD }),
  setgame: () => session('Game A from the time setting', 40, (t, s, ram, once, rnd, auto) => {
    if (at(t, 2, 0.8)) { s.always = GA; return; }
    if (t > 4) auto();
  }),
};
let fails = 0;
for (const k of Object.keys(S)) if (!want.length || want.includes(k)) fails += !S[k]();
const WANT = { 'a catch': 0x30C, 'a step': 0x32E, 'a crush': 0x2D1, 'the inner ball on the left': 0x18A, 'the inner ball on the right': 0x1D3,
  'the middle ball on the left': 0x156, 'the middle ball on the right': 0x195, 'the outer ball on the left': 0x12E, 'the outer ball on the right': 0x161,
  'a new best': 0x250, 'a new best in Game B': 0x266, 'the best shown, Game A': 0x643, 'the best shown, Game B': 0x64E, 'the pad held on the release': 0x616,
  'the score past 9999': 0x0B2, 'a carry into the hundreds': 0x0AE, 'the period from 400': 0x527, 'the period at 3 from 460': 0x526, 'the trail': 0x355,
  'the slow start at 5': 0x696, 'nine to ten': 0x576, 'twelve to one': 0x56E, 'a minute set': 0x5A6, 'an hour set': 0x5D5, 'a held right repeating': 0x5A4, 'a held left repeating': 0x5D3,
  'the clock after six minutes': 0x609, 'Time after a game': 0x629, 'Time in the clock': 0x044, 'a game key in the time setting': 0x5F1,
  'the pad catching the inner ball': 0x6CB, 'the pad catching on the right': 0x6D8, 'the pad catching the middle ball': 0x6E6, 'the pad catching the outer ball': 0x70C, 'the pad on the right of the outer': 0x71B,
  "the demo turning at 12": 0x05B, "the demo turning at 1": 0x036, 'a press while the other is held': 0x22A, 'letting go of the held one': 0x208 };
for (const k in WANT) if (!SEEN.has(physical(WANT[k]))) { console.log('FAIL the sessions never reached ' + k + ' ($' + WANT[k].toString(16).padStart(4, '0') + ')'); fails++; }
console.log(fails ? fails + ' FAILED' : 'all ok');
process.exit(fails ? 1 : 0);
