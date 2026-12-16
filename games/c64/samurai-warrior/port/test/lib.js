'use strict';
// What the port's tests share: the machine the port is checked against (kit/c64/machine.js, with its
// timers, which move the sprite pairs, and the video chip's stolen cycles), started at the game's own
// cold start ($3800) on the listing's memory, or from a moment of play saved in work/states
// (port/scripts/gen-states.js, never committed); and a player to drive it.
//
// Why the cold start: the release resumes a picture of memory taken at the title (orientation.md),
// and the listing leaves out the bytes the game builds as it runs (zero page, the stack, the sprite
// buffers, the figures' variables). The cold start, which the developers' boot code reaches, sets
// every one of those itself and arrives at the same title, but for the random seed (taken from the
// raster line), the stack and the sound driver's place in the title tune.
const fs = require('fs'), path = require('path');
const GAME = path.resolve(__dirname, '../..');
const REPO = path.resolve(GAME, '../../..');
const WORK = path.join(GAME, 'work');
const STATES = path.join(WORK, 'states');
const { Machine, KEY, FRAME, LINE, LINES, loadListing } = require(path.join(REPO, 'kit/c64/machine.js'));

// A pass of the main loop starts where it has seen the frame count ($16) move: main_loop's test of
// the count, after its wait ($386D).
const PASS = 0x386D;
const START = 0x3800;

function boot(opts = {}) {
  const ram = loadListing(path.join(GAME, 'listing.json'));
  return new Machine(Object.assign({ ram, pc: START, passAt: PASS, cia: true, dma: true }, opts));
}
function save(m, name, extra = {}) {
  const s = Object.assign(m.save(), extra);
  fs.mkdirSync(STATES, { recursive: true });
  fs.writeFileSync(path.join(STATES, name + '.json'), JSON.stringify(s));
  return s;
}
function readState(name) { return JSON.parse(fs.readFileSync(path.join(STATES, name.endsWith('.json') ? name : name + '.json'), 'utf8')); }
function restore(name, opts = {}) {
  const s = typeof name === 'string' ? readState(name) : name;
  const m = Machine.restore(s, opts);
  m.meta = s;
  return m;
}
function states(filter = '') { return fs.existsSync(STATES) ? fs.readdirSync(STATES).filter(f => f.endsWith('.json') && f.includes(filter)).sort() : []; }

// A player: a seeded random stick in port 2, held 4 to 40 frames at a time. Mostly forward (right),
// with fire held for strokes of every length (the length of a press picks the stroke), bows
// (down with fire), jumps and turns. bot(seed) gives f(machine) to call once a frame, which sets
// the machine's joy and returns the stick's bits (1 up, 2 down, 4 left, 8 right, 16 fire).
const UP = 1, DOWN = 2, LEFT = 4, RIGHT = 8, FIRE = 16;
const pool = list => list.flatMap(([a, w]) => Array(w).fill(a));
const PLAY = pool([[RIGHT, 40], [0, 12], [FIRE, 14], [RIGHT | FIRE, 4], [DOWN, 4], [DOWN | FIRE, 6], [UP, 5], [UP | FIRE, 4],
  [LEFT, 6], [LEFT | FIRE, 3], [UP | RIGHT, 2], [UP | LEFT, 2]]);
function rng(seed) {
  let s = (seed >>> 0) || 1;
  return n => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return n === undefined ? s / 4294967296 : Math.floor(s / 4294967296 * n); };
}
function bot(seed) {
  const r = rng(seed);
  let left = 0, stick = 0;
  return m => {
    if (left-- <= 0) { stick = PLAY[r(PLAY.length)]; left = 4 + r(36); }
    m.joy = 0x1F & ~stick;
    return stick;
  };
}

const hex = (a, n = 4) => '$' + (a >>> 0).toString(16).toUpperCase().padStart(n, '0');
module.exports = { GAME, REPO, WORK, STATES, PASS, START, KEY, FRAME, LINE, LINES, Machine, boot, save, readState, restore, states, bot, rng, hex };
