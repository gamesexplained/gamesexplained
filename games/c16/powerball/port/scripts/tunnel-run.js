'use strict';
// The run the Play tab's Skip to the tunnel plays: level 9 from its start to the tunnel at its
// end, on the game's own code (the kit's C16, from the loader's hand-over with the level picker's
// pokes for level 9), with no ball lost. The stick is held from one bounce to the next, one of
// six: 0 right and fire, 1 right, 2 fire, 3 still, 4 left and fire, 5 left. A bounce is the frame
// the ball's speed (ball_dy) turns from falling to rising. The search is depth first over the
// bounces, the furthest along first, from saved states of the machine; a state met before is not
// searched again, and a line of play that has not moved the ball on in 14 bounces is dropped. It
// prints the run as the page's levels block keeps it (PowerLevels.TUNNEL).
//   node tunnel-run.js [until]      until: level_cols to stop at (239: the ball at the tunnel, about 30 s)
const path = require('path');
const lib = require('../test/lib.js');
const lockstep = require('../test/lockstep.js');
const { Machine } = require(path.join(lib.REPO, 'kit/c16/machine.js'));
const { Z, ROM_BYTES } = globalThis.PowerPort;
const STICK = [0x07, 0x17, 0x0F, 0x1F, 0x0B, 0x1B];
const UNTIL = +(process.argv[2] || 239), MAX_BOUNCES = 150, STALL = 14;

// a saved machine back, reading the ROM bytes the game reads as lockstep.machine does
function restore(s) {
  const m = Machine.restore(s);
  const romOrRam = Machine.prototype.romOrRam.bind(m);
  m.romOrRam = a => (m.romIn && ROM_BYTES[a] !== undefined ? ROM_BYTES[a] : romOrRam(a));
  return m;
}
const lost = r => r[Z.lives] < 4 || r[Z.death_flag] !== 0;
const there = r => r[Z.level_cols] >= UNTIL && r[Z.level_cols] < 0xF3;
const xOf = r => r[Z.level_cols] - 40 + r[Z.ball_col];
// what is the same in two states that play on the same: the ball, the scroll and the objects
const KEY = ['level_cols', 'ball_col', 'ball_row', 'ball_x_shift', 'ball_y_shift', 'ball_dx', 'ball_dy', 'big_bounce',
  'fall_gravity', 'gravity_tick', 'fine_scroll', 'missile_on', 'missile_col', 'missile_row', 'meanie_on', 'meanie_col',
  'meanie_row', 'meanie_falling', 'meanie_shift', 'faller_on', 'faller_line', 'faller_row', 'riser_on', 'riser_line',
  'riser_row', 'sinker_on', 'sinker_line', 'sinker_row'];
const keyOf = r => KEY.map(k => r[Z[k]]).join(',');

// from a state, the stick held until the next bounce: the machine then, or null if a ball is lost
function next(state, a) {
  const m = restore(state);
  let prev = m.ram[Z.ball_dy];
  for (let f = 0; f < 250; f++) {
    m.joy = STICK[a];
    m.runFrames(1);
    if (lost(m.ram)) return null;
    if (there(m.ram)) return m;
    const dy = m.ram[Z.ball_dy];
    if (!(prev & 0x80) && (dy & 0x80)) return m;
    prev = dy;
  }
  return null;
}

const ram = lib.boot();
for (const [a, v] of lockstep.levelPokes(9)) ram[a] = v;
const start = lockstep.machine(ram);
const seen = new Set(), best = [];
let tried = 0, end = null;
function search(state, run) {
  if (run.length >= MAX_BOUNCES) return null;
  const kids = [];
  for (let a = 0; a < STICK.length; a++) {
    const m = next(state, a); tried++;
    if (!m) continue;
    const r = run + a;
    if (there(m.ram)) { end = m; return r; }
    const k = keyOf(m.ram);
    if (seen.has(k)) continue;
    seen.add(k);
    kids.push({ state: m.save(), run: r, x: xOf(m.ram) });
  }
  kids.sort((p, q) => q.x - p.x);
  for (const c of kids) {
    best[c.run.length] = Math.max(c.x, best[c.run.length - 1] || 0);
    if (c.run.length > STALL && best[c.run.length] <= best[c.run.length - STALL]) continue;
    const got = search(c.state, c.run);
    if (got) return got;
  }
  return null;
}
const run = search(start.save(), '');
if (!run) { console.log('no run found after', tried, 'bounces tried'); process.exit(1); }
const r = end.ram;
console.log(JSON.stringify({ level: 9, until: UNTIL, run }));
console.log(run.length + ' bounces, ' + end.frames + ' frames; level_cols ' + r[Z.level_cols] + ', the ball at column ' +
  r[Z.ball_col] + ' of row ' + r[Z.ball_row] + ', ' + r[Z.lives] + ' spare balls; ' + tried + ' bounces tried');
