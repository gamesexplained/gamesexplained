'use strict';
// The game's paths that the sessions of play seldom or never reach, forced and run in lockstep
// (kit/skills/core/70-minisite/play.md: "every way out of play, forcing each in turn where play
// seldom reaches it"). Each scenario starts from a moment of play in work/states, or from the
// title, with a few bytes set first, and gives the same input to the game and the port, pass by
// pass and, where the game waits between passes, frame by frame:
//   title      the title left alone for six rounds of its attract mode and score pages (the six
//              colours), left and right pressed on it, then a game started;
//   climb-*    rooms with ladders, Hiro walking to and fro and pressing up and down until he
//              climbs on, up or down, and off;
//   over-*     game over with a high score: the score set high and the last life nearly spent,
//              play until Hiro loses it, the name SLOPPY entered (with a letter rubbed out), then
//              the title, where the cheat starts the game: with key 3 held (row 15, column 14) in
//              over-key, with no key (the usual place) in over-nokey;
//   final      the final room, its big creature with one point of energy: play until Hiro beats
//              it, the end, the high score and the title;
//   door-*     the three rooms where a Medusa-type guards a door, the Medusa with one point of
//              energy: play until it dies and the door opens;
//   last-*     a moment just before Hiro picks something up (found in the sessions, kept in
//              work/forced), the thing changed: the last letter of EXTRA (a life more and its
//              message), the last of BONUS (points and its message), the Fireblade's sixteenth
//              piece (the Fireblade taken).
// Prints each run's result, and how many of the instructions that no session ran (the code map's
// executed list, work/executed-node2.map) the scenarios ran.
//   node forced.js [scenario filter] [--dry]
// --dry runs the game alone, with the same input, and says at which pass each scenario's targets
// were reached. The lockstep gives the game its interrupts where the port's frames end, so play
// under it can go otherwise than --dry's: a scenario passes only when the lockstep reached every
// target, and its seeds and passes were set under the lockstep.
const fs = require('fs'), path = require('path');
const lib = require('./lib.js');
const { run } = require('./lockstep.js');
const { player } = require('./sessions.js');
const { PLAY } = require('./check.js');
const { describe } = require(path.join(lib.ROOT, 'kit/spectrum/lockstep.js'));
const J = lib.JOY;

// a player that walks a while, stops, then holds up or down a while: what finds the ladders
function climber(rnd) {
  let until = 0, joy = 0, phase = 0;
  return (n, m) => {
    m.releaseAll();
    if (n >= until) {
      phase = (phase + 1) % 3;
      if (phase === 0) { joy = rnd(2) ? J.LEFT : J.RIGHT; until = n + 1 + rnd(25); }
      else if (phase === 1) { joy = 0; until = n + 2; }
      else { joy = rnd(3) ? J.UP : J.DOWN; until = n + 10 + rnd(30); }
    }
    m.joy = joy;
  };
}

// Where the game is, from the program counter at a frame (onFrame runs where game and port stand
// at the same place): the name entry ($A861-$A93F, and the delays it calls), the title (its code
// at $5C42-$5C95, the attract mode and score pages at $A6EC-$A805, and the waits), or play.
const inName = pc => pc >= 0xA861 && pc < 0xA940;
const inTitle = pc => (pc >= 0x5C42 && pc < 0x5C96) || (pc >= 0xA6EC && pc < 0xA806);

// The name entry's input: SLOPPY, a letter rubbed out and entered again, and END. The grid is six
// letters to a row (A-F, G-L, M-R, S-X, then Y Z ! space, rub out, END); the cursor starts on END
// (row 4, column 5). Each move is held three frames and let go for 24 (name_cursor waits after
// each move), fire the same.
const U = J.UP, D = J.DOWN, L = J.LEFT, R = J.RIGHT, F = J.FIRE;
const SLOPPY = [D, R,                          // off the grid (nothing happens)
  U, L, L, L, L, L, F,                         // S
  U, U, R, R, R, R, R, F,                      // L
  D, L, L, L, F,                               // O
  R, F, F,                                     // P, P
  D, D, L, L, L, F,                            // Y
  R, R, R, R, F,                               // the rub out: back to Y's place
  L, L, L, L, F,                               // Y again
  R, R, R, R, R, F];                           // END
function scripted(moves) {
  let i = 0, t = 0;
  return m => {
    m.releaseAll(); m.joy = 0;
    if (i >= moves.length) return;
    if (t < 3) m.joy = moves[i];
    if (++t >= 27) { t = 0; i++; }
  };
}

// The scenarios: from (a state's name, or 'boot' for the title), prep(M) on the machine's memory,
// play (pass input), frame (input between passes, by phase), passes, maxFrames, targets
// (addresses whose reaching --dry reports).
const SC = [];
// the title, six rounds
SC.push({ name: 'title', from: 'boot', passes: 150, maxFrames: 1500, targets: { 0xA6EC: 'title_pages', 0x85A8: 'sound chosen', 0x8DFE: 'play' },
  make() {
    const p = player(lib.makeRnd(11));
    const taps = [[350, L], [520, R], [1100, R], [1480, L], [2200, R], [2600, L]];
    return {
      pass: (n, m, s) => { s.played = true; p(n, m); },
      frame: (f, m, s) => {
        if (s.played) return false;
        m.releaseAll(); m.joy = 0;
        for (const [at, j] of taps) if (f >= at && f < at + 4) m.joy = j;
        if (f > 4300 && f % 40 < 4) m.joy = F;
        return true;
      },
    };
  } });
// climbing, in the rooms where the climber found ladders
// (the climber's seed for each, and the passes it takes, found under the lockstep)
for (const [room, passes, seed] of [['r-02-12', 700, 4], ['r-04-11', 1400, 2], ['r-04-12', 1450, 1], ['r-05-0f', 1100, 4], ['r-0c-0c', 200, 1]]) {
  SC.push({ name: 'climb-' + room.slice(2), from: room + '.json', passes, maxFrames: 600,
    targets: { 0x906C: 'climb_start', 0x9C4A: 'climb_move', 0x9C6F: 'climb_down', 0x9C93: 'climb_off', 0x9078: 'climb_end' },
    make() { const p = climber(lib.makeRnd(seed)); return { pass: p }; } });
}
// game over with a high score, the name, and the cheat
const highScore = (M, bcd) => {
  for (let k = 0; k < 4; k++) M[0x6653 + k] = bcd[k];
  for (let k = 0; k < 4; k++) { M[0x665B + 2 * k] = 0x30 + (bcd[k] >> 4); M[0x665C + 2 * k] = 0x30 + (bcd[k] & 15); }
};
for (const key of [true, false]) {
  SC.push({ name: key ? 'over-key' : 'over-nokey', from: 's3-135000.json', passes: 40000, maxFrames: 2000,
    targets: { 0xA806: 'hiscore', 0xA861: 'name_entry', 0xA8E2: 'name_cursor', 0x5C76: 'SLOPPY matched', 0x5C96: 'start_game' },
    prep(M) { highScore(M, [0x00, 0x20, 0x00, 0x00]); M[0x664D] = 0; M[0x6642] = 1; },
    make() {
      const p = player(lib.makeRnd(3)), name = scripted(SLOPPY);
      return {
        pass: (n, m, s) => { if (s.phase === 'title') s.phase = 'after'; if (s.phase === 'play') p(n, m); else { m.releaseAll(); m.joy = 0; } },
        frame: (f, m, s) => {
          const pc = m.cpu.pc;
          if (inName(pc)) s.phase = 'name';
          else if (inTitle(pc) && s.phase === 'name') { s.phase = 'title'; s.t0 = f; }
          if (s.phase === 'name') { name(m); return true; }
          if (s.phase === 'title') {
            m.releaseAll(); m.joy = 0;
            if (key) m.press('3');
            if (f - s.t0 > 120 && (f - s.t0) % 40 < 4) m.joy = F;
            return true;
          }
          return false;
        },
        init: s => { s.phase = 'play'; },
      };
    } });
}
// the final room
SC.push({ name: 'final', from: 'r-13-14.json', passes: 60000, maxFrames: 2000,
  targets: { 0x97B9: 'enemy_dies (Medusa)', 0x872B: 'big_object', 0x874F: 'big_object fades', 0x9321: 'hiro_still', 0xA806: 'hiscore', 0x5FCB: 'final_room_out' },
  prep(M) {
    M[0x5E13] = 1;                                   // the big creature's energy
    M[0x6642] = 0x20; M[0x664D] = 0x09;              // Hiro's energy and lives
    M[0x6671] = 0x5D; M[0x6672] = 0x5E; M[0x664B] = 1; M[0x6649] = 0x10;   // a weapon to throw
    highScore(M, [0x00, 0x15, 0x00, 0x00]);
  },
  make() {
    const p = player(lib.makeRnd(5)), name = scripted(SLOPPY);
    return {
      pass: (n, m, s) => { if (s.phase === 'play') p(n, m); else { m.releaseAll(); m.joy = 0; } },
      frame: (f, m, s) => {
        const pc = m.cpu.pc;
        if (inName(pc)) s.phase = 'name';
        else if (inTitle(pc) && s.phase === 'name') { s.phase = 'title'; s.t0 = f; }
        if (s.phase === 'name') { name(m); return true; }
        if (s.phase === 'title') { m.releaseAll(); m.joy = 0; if (f - s.t0 > 120 && (f - s.t0) % 40 < 4) m.joy = F; return true; }
        return false;
      },
      init: s => { s.phase = 'play'; },
    };
  } });
// the doors
for (const [room, slot] of [['r-06-0c', 0x5F], ['r-08-12', 0x5F], ['r-0c-1b', 0x5F]]) {
  SC.push({ name: 'door-' + room.slice(2), from: room + '.json', passes: 3000, maxFrames: 1000,
    targets: { 0x97B9: 'enemy_dies (Medusa)', 0x8F22: 'door_clear' },
    prep(M) { M[slot << 8 | 0x13] = 1; M[0x6642] = 0x20; M[0x664D] = 0x09; M[0x6671] = 0x5D; M[0x6672] = 0x5E; M[0x664B] = 1; M[0x6649] = 0x10; },
    make() { const p = player(lib.makeRnd(5)); return { pass: p }; } });
}
// the last letter or piece: the moments were found by playing on from the sessions' states as
// check.js's mix player does (seed k0), the state kept at the start of the pass in which Hiro picks
// the thing up (frame i0 of that play); the play goes on the same way.
const pickTemplate = (M, t) => M[0x7200 + t * 2] | M[0x7201 + t * 2] << 8;
for (const [name, file, k0, i0, slot, type, word] of [
  ['last-extra', 'pick-letter', 85, 329, 0x5E, 0x07, 0x5AE9],
  ['last-bonus', 'pick-letter', 85, 329, 0x5E, 0x10, 0x5AF2],
  ['last-blade', 'pick-blade', 88, 19, 0x5F, 0x18, 0]]) {
  SC.push({ name, from: path.join('..', 'forced', file + '.json'), passes: 2500, maxFrames: 600,
    targets: Object.assign({ 0x98AD: 'pick_up' }, type === 0x07 ? { 0x99AA: 'EXTRA spelt', 0x66B6: 'show_message' }
      : type === 0x10 ? { 0x99CB: 'BONUS spelt', 0x66B6: 'show_message' } : { 0x9919: 'the Fireblade' }),
    prep(M) {
      M[slot << 8 | 0x1C] = type;
      if (word) {
        // the word's other four letters lit, its own place not; the other word left as it was
        const own = 0x5A00 | M[pickTemplate(M, type) + 3];
        for (let k = 0; k < 5; k++) M[word + k] = word + k === own ? 0x42 : M[0x5C3D + k];
      } else M[0x664E] = 15;
    },
    make() {
      return { frame: (f, m) => { PLAY.mix(m, i0 + f - 1, k0); return true; } };
    } });
}
// A frame's input: the scenario's (frame returns true), else, when no pass has started for 50
// frames, the waits answered as the sessions answer them: P tapped in the pause ($669C-$66A9, which
// looks for P every fifth frame), fire tapped anywhere else (a message, the title).
function frameInput(io, f, m, s) {
  if (io.frame && io.frame(f, m, s)) return;
  const idle = f - (s.passFrame || 0);
  if (idle <= 50) return;
  m.releaseAll(); m.joy = 0;
  if (m.cpu.pc >= 0x669C && m.cpu.pc <= 0x66A9) { if (idle % 60 < 6) m.press('P'); }
  else if (idle % 40 < 4) m.joy = F;
}
const passInput = (io, n, m, s, f) => { s.passFrame = f; if (io.pass) io.pass(n, m, s); else { m.releaseAll(); m.joy = 0; } };

function machineFor(o) {
  const m = o.from === 'boot' ? lib.boot() : lib.restore(lib.readState(o.from));
  if (o.prep) o.prep(m.ram);
  return m;
}

// the game alone, the same input: at which pass each target was first reached
function dry(o) {
  const m = machineFor(o), io = o.make(), s = {};
  if (io.init) io.init(s);
  const first = {};
  let n = 0, f = 0, last = m.frames;
  for (const a of Object.keys(o.targets)) {
    const k = +a, prev = m.hooks[k];
    m.hooks[k] = mm => { if (first[o.targets[k]] === undefined) first[o.targets[k]] = n; return prev ? prev(mm) : false; };
  }
  m.onPass = mm => { n++; last = mm.frames; passInput(io, n, mm, s, f); return false; };
  while (n < o.passes && m.frames - last < o.maxFrames * 4) { frameInput(io, ++f, m, s); m.runFrames(1); }
  return { passes: n, first };
}

// what ran: every address the game's processor ran, below $C000
function recorder(seen) {
  return (P, m) => {
    const step = m.step.bind(m);
    m.step = () => { const pc = m.cpu.pc; if (pc < 0xC000) seen[pc] = 1; return step(); };
  };
}

if (require.main === module) {
  const args = process.argv.slice(2), isDry = args.includes('--dry');
  const filter = args.find(a => !a.startsWith('--')) || '';
  const list = SC.filter(o => o.name.includes(filter));
  const seen = new Uint8Array(0xC000);
  let ok = 0;
  for (const o of list) {
    const t = Date.now();
    if (isDry) { const r = dry(o); console.log(o.name + ': ' + r.passes + ' passes, ' + JSON.stringify(r.first) + ' (' + (Date.now() - t) + ' ms)'); continue; }
    const io = o.make(), s = {}, mine = new Uint8Array(0xC000);
    if (io.init) io.init(s);
    const out = run({ machine: machineFor(o), start: o.from === 'boot' ? 0x5C4D : undefined, passes: o.passes, maxFrames: o.maxFrames,
      onPort: recorder(mine),
      onPass: (n, m) => passInput(io, n, m, s, s.frame || 0),
      onFrame: (f, m) => { s.frame = f; frameInput(io, f, m, s); } });
    for (let a = 0; a < 0xC000; a++) if (mine[a]) seen[a] = 1;
    // the lockstep runs the game with its interrupts where the port's frames end, so a scenario's
    // play can go otherwise than --dry's: it passes only when it reached every target here too
    const missed = Object.keys(o.targets).filter(a => !mine[+a]).map(a => o.targets[a]);
    console.log(o.name + ' (' + (Date.now() - t) + ' ms): ' + describe(out.res).split('\n').join('\n  ') +
      (missed.length ? '; targets missed: ' + missed.join(', ') : '; every target reached'));
    if (out.res.ok && !missed.length) ok++;
  }
  if (isDry) process.exit(0);
  console.log(ok + '/' + list.length + ' scenarios in step, every target reached');
  // the instructions no session ran, and how many of them the scenarios ran
  const mapFile = path.join(lib.GAME, 'work', 'executed-node2.map');
  if (fs.existsSync(mapFile)) {
    const ran = new Set(fs.readFileSync(mapFile, 'utf8').split(/\s+/).filter(x => x.startsWith('$')).map(x => parseInt(x.slice(1), 16)));
    const L = JSON.parse(fs.readFileSync(path.join(lib.GAME, 'parts', 'main', 'listing.json'), 'utf8'));
    const never = L.records.filter(r => r.t === 'code' && r.a < 0xC000 && !ran.has(r.a)).map(r => r.a);
    const now = never.filter(a => seen[a]);
    console.log(now.length + ' of the ' + never.length + ' instructions below $C000 that no session ran, ran here');
    if (process.env.SHOW_LEFT) console.log(never.filter(a => !seen[a]).map(a => lib.hex(a)).join(' '));
  }
  process.exitCode = ok === list.length ? 0 : 1;
}
module.exports = { SC, climber, frameInput, passInput, machineFor };
