'use strict';
// Holds the Play tab's port (play.html, /* port/flagman.js */) to the game's own program: the port and
// the program, rebuilt from listing.json, run side by side in the kit's lockstep (kit/gnw/lockstep.js)
// on the kit's SM5A, and at every checkpoint (each wake of the clock, each pass of the time's setting,
// of the wait while Game A or Game B is held, of both games' waits for a button and of the buttons
// after a game) they must agree on all 65 cells, on the cycles since power on and on the segments the
// screen shows. Eight sessions: power on, the setting, the clock and Game A pressed at random; the
// page's own computer player (/* port/auto.js */) through Game A and through Game B, past 100; each
// kind of miss in both games, the end, the buttons after a game, the clock coming back by itself and
// Time after a game; the Infinite Lives pad at power on (the screen test) and held through misses; the
// time set with taps and holds past 9, 12 and :59; and Game A past 60 flags and to 100, by setting the
// score where a round starts. The named states at the end must all be reached. The branches that run
// only when a button bounces inside the 10 ms of debounce (a_wait at $024B, b_wait at $0199, hold_wait
// at $0357, setting_buttons at $03EF, over_buttons at $054D) cannot be: the lockstep changes the
// buttons only at checkpoints.
const path = require('path');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const { lockstep, romFromListing, physical } = require(path.resolve(__dirname, '../../../kit/gnw/lockstep.js'));
const g = game(__dirname);
const { FlagmanPort } = g.run('play.html', 'port/flagman.js', 'FlagmanPort');
globalThis.FlagmanPort = FlagmanPort;
const { FlagmanAuto } = g.run('play.html', 'port/auto.js', 'FlagmanAuto');
const rom = romFromListing(g.listing().ram);
const HZ = 16384, SEEN = new Set();
const CHECKPOINTS = FlagmanPort({}).CHECKPOINTS;
const B1 = 1, B2 = 2, B3 = 4, B4 = 8, TIME = 1, GB = 2, GA = 4;
function session(name, secs, script, initial) {
  let seed = 7; const rnd = () => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return seed / 0x80000000; };
  let P = null, end = false; const done = {};
  const once = (k, f) => { if (done[k]) return; done[k] = true; return f(); };
  const r = lockstep({ seen: SEEN, rom, makePort: io => (P = FlagmanPort(io)), checkpoints: CHECKPOINTS, passes: 5e8, trace: true,
    check: (port, m) => { const a = port.lit().sort().join(), b = m.lit().sort().join(); return a === b ? null : 'the screen differs: port ' + a + ' chip ' + b; },
    initial: Object.assign({ rows: [0, 0, 0], always: 0, alpha: 1, beta: 1 }, initial || {}),
    inputs: (n, s, ram, cyc) => { s.rows = [0, 0, 0]; s.beta = 1; const t = cyc / HZ; if (t > secs) { end = true; return; } return script(t, s, ram, once, rnd, P); },
    stop: () => end });
  console.log((r.ok ? 'ok   ' : 'FAIL ') + name + ': ' + r.passes + ' checkpoints, ' + ((r.cycles || r.gameT || 0) / HZ).toFixed(0) + ' s, score ' + P.M[6] + P.M[7] +
    (r.ok ? '' : '\n  at $' + (r.at || 0).toString(16) + ' ' + JSON.stringify({ why: r.why, gameAt: r.gameAt, portT: r.portT, gameT: r.gameT, diff: r.diff, firstRun: r.firstRun })));
  return r.ok;
}
const at = (t, a, len) => t >= a && t < a + len;
// the flag due at Game A's position (count_tens, count_units), as get_flag finds it, from the cells
const COLS = [4, 1, 7, 9, 2, 6, 3, 8, 0, 5];
function flagOf(ram, p) {
  const t = Math.floor(p / 10), u = p % 10;
  const row = t < 6 ? 1 + (t >> 1) : (t < 8 ? 1 : 2), col = t < 6 ? u : COLS[u];
  const c = ram[row * 16 + col]; return (t & 1) ? c & 3 : c >> 2 & 3;
}
// a player for both games: presses the flag due (Game A) or the lit box (Game B) in the input loops,
// holds it until the game takes it (mode bit 1), and lets go; a wrong or late press on request
function player(o = {}) {
  let phase = 0, key = 0, n = 0, since = 0, holdTo = 0;
  return (t, s, ram) => {
    const inA = !(ram[0x1b] & 1), held = ram[0x1b] & 2;
    if (phase === 1) { if (t < holdTo) { s.rows[1] = key; return; } if (held || t - since > 0.25) { phase = 2; since = t; return; } s.rows[1] = key; return; }
    if (phase === 2) { if (!held || t - since > 0.25) phase = 0; return; }
    if (ram[0x3b] === 0 || ram[0x3b] > 5) return;              // not in an input loop
    if (inA) { if (ram[0x1b] & 4) return; key = 1 << flagOf(ram, ram[0x2a] * 10 + ram[0x2b]); }
    else { key = ram[3]; if (![1, 2, 4, 8].includes(key)) return; }
    n++;
    if (o.late && o.late(n)) return;
    if (o.wrong && o.wrong(n)) key = key === 8 ? 1 : key << 1;
    if (o.both && o.both(n)) key = key | (key === 8 ? 1 : key << 1);
    if (o.hold && o.hold(n)) holdTo = t + 2;
    phase = 1; since = t; s.rows[1] = key;
  };
}
const S = {
  basic: () => session('power on, the setting, the clock, Game A at random', 90, (t, s, ram, once, rnd) => {
    if (at(t, 1, 0.3)) { s.rows[1] = B1; return; } if (at(t, 1.6, 1.4)) { s.rows[1] = B2; return; }
    if (at(t, 3.5, 1.3)) { s.rows[2] = TIME; return; }
    if (at(t, 8, 0.5)) { s.rows[2] = GA; return; }
    if (t > 9) { const r = rnd(); if (r < 0.25) s.rows[1] = [B1, B2, B3, B4][Math.floor(rnd() * 4)]; }
  }),
};
// the page's computer player, deciding from the port as it does on the page
const pageAuto = () => { const ai = FlagmanAuto(); return (t, s, ram, P) => { s.rows[1] = ai.step(P); }; };
S.autoA = () => { const pl = pageAuto(); return session("the page's computer player: Game A", 900, (t, s, ram, once, rnd, P) => {
  if (at(t, 1, 1.3)) { s.rows[2] = TIME; return; } if (at(t, 4, 0.5)) { s.rows[2] = GA; return; } if (t > 5) pl(t, s, ram, P); }); };
S.autoB = () => { const pl = pageAuto(); return session("the page's computer player: Game B, past 100", 300, (t, s, ram, once, rnd, P) => {
  if (at(t, 1, 1.3)) { s.rows[2] = TIME; return; } if (at(t, 4, 0.5)) { s.rows[2] = GB; return; } if (t > 5) pl(t, s, ram, P); }); };

S.missesA = () => { const pl = player({ wrong: n => n === 3, both: n => n === 6, late: n => n === 9, hold: n => n === 2 }); const pl2 = player({ late: () => true }); return session('Game A: a wrong flag, two at once, too late, the end, the screen after it', 700, (t, s, ram, once) => {
  if (at(t, 1, 1.3)) { s.rows[2] = TIME; return; } if (at(t, 4, 1.6)) { s.rows[2] = GA; return; }
  if (t > 6 && t < 120) { pl(t, s, ram); return; }
  if (at(t, 130, 0.6)) { s.rows[1] = B2; return; } if (at(t, 131, 0.3)) { s.rows[1] = B3; return; } if (at(t, 132, 1.5)) { s.rows[1] = B4; return; }
  if (at(t, 520, 0.6)) { s.rows[2] = GA; return; } if (t > 521 && t < 600) { pl2(t, s, ram); return; }
  if (at(t, 640, 1.3)) { s.rows[2] = TIME; return; } if (at(t, 645, 1.3)) { s.rows[2] = TIME; return; } if (at(t, 650, 0.6)) { s.rows[1] = B1; return; }
}); };
S.missesB = () => { const pl = player({ wrong: n => n === 3, both: n => n === 6, late: n => n === 9, hold: n => n === 2 }); const pl2 = player({ late: () => true }); return session('Game B: a wrong box, two at once, too late, the end, a lower score', 200, (t, s, ram) => {
  if (at(t, 1, 1.3)) { s.rows[2] = TIME; return; } if (at(t, 4, 1.6)) { s.rows[2] = GB; return; }
  if (t > 6 && t < 60) { pl(t, s, ram); return; }
  if (at(t, 62, 1.3)) { s.rows[2] = TIME; return; } if (at(t, 66, 0.6)) { s.rows[2] = GB; return; } if (t > 67 && t < 120) { pl2(t, s, ram); return; }
}); };
S.pad = () => { const pl = player(); return session('the pad at power on (the screen test), and held through misses', 140, (t, s, ram) => {
  if (t < 1.5) { s.beta = 0; return; }
  if (at(t, 2, 1.3)) { s.rows[2] = TIME; return; } if (at(t, 4, 0.6)) { s.rows[2] = GA; return; }
  if (at(t, 5, 40)) { s.beta = 0; return; }
  if (at(t, 46, 0.6)) { return; } if (t > 47 && t < 100) pl(t, s, ram);
}, { beta: 0 }); };
S.setting = () => session('the time set: taps, holds past 9, 12 and :59, buttons 3 and 4, Game B from the setting', 60, (t, s) => {
  if (at(t, 1, 0.3)) { s.rows[1] = B3; return; } if (at(t, 1.6, 0.3)) { s.rows[1] = B4; return; }
  if (at(t, 2.2, 0.3)) { s.rows[1] = B1; return; } if (at(t, 3, 0.3)) { s.rows[1] = B2; return; }
  if (at(t, 4, 3.6)) { s.rows[1] = B1; return; } if (at(t, 8, 16)) { s.rows[1] = B2; return; }
  if (at(t, 25, 0.6)) { s.rows[2] = GB; return; }
});
S.far = () => { const pl = player(); let done58 = false, done99 = false; return session('Game A past 60 flags and to 100, by setting the score', 1100, (t, s, ram, once) => {
  if (at(t, 1, 1.3)) { s.rows[2] = TIME; return; } if (at(t, 4, 0.6)) { s.rows[2] = GA; return; }
  const inputStart = ram[0x3b] === 5 && ram[0x2a] === 0 && ram[0x2b] === 0 && !(ram[0x1b] & 6);
  if (!done58 && t > 30 && inputStart) { done58 = true; return { 6: 5, 7: 8 }; }
  if (done58 && !done99 && t > 480 && inputStart) { done99 = true; return { 6: 9, 7: 9 }; }
  if (t > 5) pl(t, s, ram);
}); };
const want = process.argv.slice(2);
let fails = 0;
for (const k of Object.keys(S)) if (!want.length || want.includes(k)) fails += !S[k]();
const WANT = { 'a right flag': 0x1D2, 'a round done': 0x1EC, 'a new flag at an odd tens': 0x31A, 'a new flag at an even tens': 0x2C0, 'a new flag 1': 0x2D3,
  'position 60 and on': 0x089, 'position 80 and on': 0x08C, 'no new flag past 60': 0x309, 'Game A at 100': 0x58A, 'Game B at 100': 0x588, 'the fanfare': 0x100,
  'a wrong flag': 0x1C8, 'two buttons at once in Game A': 0x1C6, 'too late in Game A': 0x266, 'a wrong box': 0x151, 'too late in Game B': 0x143, 'the pad at a miss': 0x15C,
  'the screen test': 0x5EB, 'a replayed round': 0x565, 'Game A over': 0x268, 'a new best in Game A': 0x26F, 'a lower score in Game A': 0x27A, 'Game B over': 0x168,
  'a new best in Game B': 0x16F, 'a lower score in Game B': 0x16E, 'the best shown, Game A': 0x3B3, 'the best shown, Game B': 0x348, 'a flag raised after a game': 0x554,
  'back to the clock by itself': 0x019, 'Time after a game': 0x023, 'Time in the clock': 0x022, 'a game from the clock': 0x523, 'a game from the setting': 0x3F8,
  'an hour set': 0x38E, 'a minute set': 0x393, 'a held button repeating': 0x389, 'button 3 or 4 in the setting': 0x382, 'nine to ten': 0x427, 'twelve to one': 0x41F,
  'eleven to twelve': 0x41E, 'a minute past :59': 0x416, 'Game B at 10-19': 0x5D9, 'Game B at 20-59': 0x1A9, 'Game B from 60': 0x1A4, 'the clock: flag 2 next': 0x506,
  'the clock: flag 4 next': 0x50A, 'the clock: flag 3 next': 0x50E, 'the clock: flag 1 next': 0x510, 'a button held in Game B': 0x196, 'a held button in Game A': 0x22B,
  'a held button in Game B': 0x14B, 'a held button after a game': 0x553 };
if (!want.length || want.includes('all')) for (const k in WANT) if (!SEEN.has(physical(WANT[k]))) { console.log('FAIL the sessions never reached ' + k + ' ($' + WANT[k].toString(16).padStart(4, '0') + ')'); fails++; }
console.log(fails ? fails + ' FAILED' : 'all ok');
process.exit(fails ? 1 : 0);
