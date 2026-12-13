'use strict';
// Holds the Play tab's port (play.html, /* chef-port */) to the game's own program: the port and the
// program, rebuilt from listing.json, run side by side in the kit's lockstep (kit/gnw/lockstep.js) on
// the kit's SM5A, and at every checkpoint (each pass of the clock's wake-up, of the game's wait, of
// the settings, of the wait for a game's button to be let go, of Time held, and of power on's two
// waits) they must agree on all 65 cells and on the cycles since power on. Six sessions: power on, the
// clock and a game played at random; the page's own computer player (/* chef-auto */) through Game A
// and through Game B; the states play seldom reaches, set in both by writing the game's cells where
// the game would: the time set with taps, holds and both buttons, Time held, the alarm set, ringing,
// stopped and ringing into a game, the bonus at 200 and 500 with misses shown, 900, past 999, the
// Infinite Lives pad held through misses, five minutes after a game over and in the alarm's
// setting, and a game's button held past a second; the hours rolling over at 9, 11 and 12, left in
// the clock and a press of one button while the other is held; and the pad held from power on.
const path = require('path');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const { lockstep, romFromListing, physical } = require(path.resolve(__dirname, '../../../kit/gnw/lockstep.js'));
const g = game(__dirname);
const { ChefPort } = g.run('play.html', 'chef-port', 'ChefPort');
globalThis.ChefPort = ChefPort;
const { ChefAuto } = g.run('play.html', 'chef-auto', 'ChefAuto');
const rom = romFromListing(g.listing().ram);
const HZ = 16384;
const SEEN = new Set();
const CHECKPOINTS = ChefPort({}).CHECKPOINTS;

function session(name, secs, script, initial) {
  let seed = 7; const rnd = () => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return seed / 0x80000000; };
  const decide = ChefAuto();
  let P = null, end = false, phase = 0, until = 0, cur = 0;
  const done = {};
  // the computer player: the first press of its best plan, held PRESS cycles and let go GAP, then again
  const auto = s => {
    if (P.T >= until) {
      if (phase === 1) { phase = 2; until = P.T + decide.GAP; }
      else { const p = decide(P); if (p.length) { cur = p[0]; phase = 1; until = P.T + decide.PRESS; } else { phase = 0; until = P.T + 1600; } }
    }
    if (phase === 1) s.rows[1] = cur;
  };
  const once = (k, f) => { if (done[k]) return; done[k] = true; return f(); };
  const r = lockstep({
    seen: SEEN, rom, makePort: io => (P = ChefPort(io)), checkpoints: CHECKPOINTS, passes: 5e8, trace: true,
    initial: Object.assign({ rows: [0, 0, 0], alpha: 1, beta: 1 }, initial || {}),
    inputs: (n, s, ram, cyc) => {
      s.rows = [0, 0, 0]; s.alpha = 1; s.beta = 1;
      const t = cyc / HZ;
      if (t > secs) { end = true; return; }
      return script(t, s, ram, () => auto(s), once, rnd);
    },
    stop: () => end,
  });
  const score = [0x40, 0x41, 0x42].map(c => P.M[c] % 10).join('');
  console.log((r.ok ? 'ok   ' : 'FAIL ') + name + ': ' + r.passes + ' checkpoints, ' + ((r.cycles || r.gameT || 0) / HZ).toFixed(0) + ' s of the chip, score ' + score +
              (r.ok ? '' : ', at $' + (r.at || 0).toString(16) + ' ' + JSON.stringify({ why: r.why, diff: r.diff, firstRun: r.firstRun && { addr: r.firstRun.addr, T: r.firstRun.T, game: r.firstRun.game } })));
  return r.ok;
}
const at = (t, a, len) => t >= a && t < a + len;
const alarmNext = ram => { const p = {}; for (const c of [0x34, 0x35, 0x36, 0x37]) p[c] = ram[c - 0x10]; p[0x37] = (ram[0x27] + 1) % 10; p[0x36] = p[0x37] ? ram[0x26] : (ram[0x26] + 1) % 6; return p; };
const start = key => (t, s) => { if (t < 2) return true; if (t < 3.3) { s.rows[2] = 1; return true; } if (t < 4) return true; if (t < 4.3) { s.rows[2] = key; return true; } return false; };

let fails = 0;
fails += !session('power on, the clock and a game played at random', 260, (t, s, ram, auto, once, rnd) => {
  if (start(4)(t, s)) return;
  if (t < 200) { const r = rnd(); if (r < 0.15) s.rows[1] = 8; else if (r < 0.3) s.rows[1] = 4; }
});
fails += !session('the computer player: Game A', 600, (t, s, ram, auto) => { if (!start(4)(t, s) && ram[0x3c] < 3) auto(); });
fails += !session('the computer player: Game B', 600, (t, s, ram, auto) => { if (!start(2)(t, s) && ram[0x3c] < 3) auto(); });
fails += !session('the settings, the alarm and the rare states of a game', 1140, (t, s, ram, auto, once) => {
  if (at(t, 1, 8)) { const k = Math.floor(t * 2) % 8; s.rows[1] = [8, 0, 4, 0, 8, 8, 12, 1][k]; if (t > 6) s.rows[1] = t < 7 ? 2 : 4; return; }   // the time set
  if (at(t, 10, 1.3)) { s.rows[2] = 1; return; }                       // Time: the clock
  if (at(t, 13, 2.5)) { s.rows[2] = 1; return; }                       // Time held: the alarm shown, a second ticking
  if (at(t, 17, 1.3)) { s.rows[2] = 8; return; }                       // Alarm: the alarm on, its setting
  if (at(t, 19, 4)) { s.rows[1] = Math.floor(t * 3) % 2 ? 8 : 4; return; }
  if (at(t, 23, 2)) { s.rows[1] = 4; return; }                         // held: repeats
  if (at(t, 26, 1.3)) { s.rows[2] = 1; return; }                       // Time: back to the clock
  if (at(t, 28, 0.2)) return once('alarm1', () => alarmNext(ram));     // the alarm one minute on
  if (at(t, 100, 1.3)) { s.rows[2] = 1; return; }                      // stop the ringing
  if (at(t, 102, 0.2)) return once('alarm2', () => alarmNext(ram));
  if (at(t, 165, 1.3)) { s.rows[2] = 4; return; }                      // Game A while it rings
  if (at(t, 170, 0.2)) return once('pts1', () => ({ 0x3c: 1, 0x40: 1, 0x41: 9, 0x42: 8 }));   // the bonus at 200, a miss shown
  if (at(t, 170, 30)) { auto(); return; }
  if (at(t, 200, 0.2)) return once('pts2', () => ({ 0x3c: 2, 0x40: 4, 0x41: 9, 0x42: 8 }));   // at 500, two
  if (at(t, 200, 25)) { auto(); return; }
  if (at(t, 225, 0.2)) return once('pts3', () => ({ 0x40: 8, 0x41: 9, 0x42: 8 }));            // 900
  if (at(t, 225, 15)) { auto(); return; }
  if (at(t, 240, 0.2)) return once('pts4', () => ({ 0x40: 9, 0x41: 9, 0x42: 8 }));            // past 999
  if (at(t, 240, 15)) { auto(); return; }
  if (at(t, 255, 30)) { s.alpha = 0; return; }                         // the pad held: misses not counted
  if (at(t, 285, 460)) return;                                         // misses to the game over, five minutes after it
  if (at(t, 745, 1.3)) { s.rows[2] = 8; return; }                      // the alarm's setting, left five minutes
  if (at(t, 747, 320)) return;
  if (at(t, 1070, 2.5)) { s.rows[2] = 2; return; }                     // Game B, its button held over a second
  if (at(t, 1073, 60)) auto();
});
fails += !session('the hours, left in the clock, one button while the other is held', 40, (t, s, ram, auto, once) => {
  if (at(t, 2, 1.3)) { s.rows[2] = 1; return; }
  if (at(t, 5, 0.2)) return once('h1', () => ({ 0x24: 1, 0x25: 1, 0x26: 5, 0x27: 9, 0x28: 5, 0x29: 7 }));   // 11:59:57 AM
  if (at(t, 10, 0.2)) return once('h2', () => ({ 0x24: 3, 0x25: 2, 0x26: 5, 0x27: 9, 0x28: 5, 0x29: 7 }));  // 12:59:57 PM
  if (at(t, 15, 0.2)) return once('h3', () => ({ 0x24: 2, 0x25: 9, 0x26: 5, 0x27: 9, 0x28: 5, 0x29: 7 }));  // 9:59:57 PM
  if (at(t, 20, 0.2)) return once('h4', () => ({ 0x24: 3, 0x25: 1, 0x26: 5, 0x27: 9, 0x28: 5, 0x29: 7 }));  // 11:59:57 PM
  if (at(t, 25, 1.3)) { s.rows[1] = 8; return; }                       // left in the clock: it wakes the chip, nothing more
  if (at(t, 28, 0.3)) { s.rows[2] = 4; return; }
  if (at(t, 31, 0.4)) { s.rows[1] = 8; return; }                       // left held, right pressed too, left let go
  if (at(t, 31.4, 0.4)) { s.rows[1] = 12; return; }
  if (at(t, 31.8, 0.4)) { s.rows[1] = 4; return; }
  if (at(t, 32.6, 0.4)) { s.rows[1] = 4; return; }                     // and the other way round
  if (at(t, 33, 0.4)) { s.rows[1] = 12; return; }
  if (at(t, 33.4, 0.4)) { s.rows[1] = 8; return; }
});
fails += !session('the Infinite Lives pad held from power on', 10, (t, s) => {
  if (t < 3) { s.alpha = 0; return; }
  if (at(t, 4, 1.3)) s.rows[2] = 1;
}, { alpha: 0 });

// every state the sessions are there for must have run on the machine
const WANT = { 'a catch': 0x240, 'a step': 0x257, 'a miss': 0x200, 'a miss counted': 0x225, 'the game over': 0x22B, 'a miss not counted, the pad held': 0x224,
  'a new ten': 0x502, 'the period at its floor': 0x515, 'a new hundred': 0x51B, '900': 0x51E, 'past 999': 0x24F, 'the bonus': 0x550, 'a bonus step': 0x55F, 'the bonus ending': 0x573,
  'a new best': 0x543, 'the best shown': 0x307, 'the cat holding the sausage': 0x654, 'the cat passing food 1 over': 0x6B4, 'food 4': 0x58B, 'a food lands and waits': 0x3F7,
  'the start folding the chefs': 0x265, "a game's button held a second": 0x2C6, 'the alarm ringing': 0x1AD, "the alarm's buzz": 0x49C, 'the steam': 0x1B4,
  "the alarm's setting": 0x6D0, 'the alarm turned off': 0x6D8, 'a first press of the setting': 0x349, 'a held press repeating': 0x3B2, 'an hour set': 0x344,
  'a minute set': 0x346, '11 to 12': 0x4E1, '12 to 1': 0x4DD, '9 to 10': 0x4F4, 'Time held': 0x700, 'back to the clock after five minutes': 0x389,
  "the clock's second": 0x00F, 'the clock after another mode': 0x1F7, 'the demo restarting': 0x1C5, "the demo's mice": 0x726, "the demo's chef picking at random": 0x722,
  'a press while the other is held': 0x0CA, 'letting go of the held one': 0x0CE, 'the power-on wait for the pad': 0x3CB, 'a wake with nothing to do': 0x007 };
// read_r4's second reading coming back empty ($0466) needs the button let go between two readings
// inside read_r4's own debounce, with no checkpoint between them; the lockstep changes the buttons
// only at checkpoints, so no session can reach it
for (const k in WANT) if (!SEEN.has(physical(WANT[k]))) { console.log('FAIL the sessions never reached ' + k + ' ($' + WANT[k].toString(16).padStart(4, '0') + ')'); fails++; }
console.log(fails ? fails + ' FAILED' : 'all ok');
process.exit(fails ? 1 : 0);
