'use strict';
// What the port's tests share: the game on the kit's C64 (kit/c64/machine.js, with the cycles the
// video chip takes and the sprites' collisions), started at its first instruction ($0800) on the
// listing's memory, which is the memory as the loader hands over; and players for it.
const path = require('path');
const GAME = path.resolve(__dirname, '../..'), REPO = path.resolve(GAME, '../../..');
const { Machine, KEY, FRAME, LINE, LINES, loadListing } = require(path.join(REPO, 'kit/c64/machine.js'));
const N = require(path.join(GAME, 'port/src/names.js')) && globalThis.BuggyNames;
const START = 0x0800, PASS = 0x2861;

// the listing's routines, by name
const ROUTINES = Object.fromEntries(JSON.parse(require('fs').readFileSync(path.join(GAME, 'listing.json'), 'utf8')).index.filter(i => i.k === 'routine').map(i => [i.n, i.a]));
const memory = () => loadListing(path.join(GAME, 'listing.json'));
// A race ends inside its first interrupt, which jumps to the end of the game and never returns: the
// main program is the interrupt's from there on. The machine is told, as by a stack reset
const hooks = () => ({ 0xBF7E: c => { if (c.onTxs) c.onTxs(c, 0x100); return false; } });
function boot(opts = {}) {
  const m = new Machine(Object.assign({ ram: memory(), pc: START, passAt: PASS, dma: true, cia: true, collide: true, sid: '6581' }, opts));
  Object.assign(m.hooks, hooks());
  return m;
}
function rng(seed) {
  let s = (seed >>> 0) || 1;
  return n => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return Math.floor(s / 4294967296 * n); };
}
const UP = 1, DOWN = 2, LEFT = 4, RIGHT = 8, FIRE = 16;
// A player: f(view) sets the stick and the keys once a frame. view has joy (active low), keys (a Set
// of key numbers) and M. how: { course, still (touch nothing on the title), wild (0 to 100, how
// often the stick goes its own way), pause, quit, name (enter letters) }
function player(how, seed) {
  const r = rng(seed * 7919 + 13);
  let n = 0, hold = 0, way = 0, races = 0, was = false, want = how.course || 0;
  return v => {
    n++;
    const M = v.M, race = M[0xFFFF] !== 0x0C;
    if (was && !race) { races++; if (how.tour) want = (want + 1) % 5; }
    was = race;
    if (hold > 0) { if (--hold === 0) { v.keys.clear(); v.joy = 31; } return; }
    const push = (bits, t) => { v.joy = 31 & ~bits; hold = t; };
    if (!race) {
      if (how.still) return;
      const menu = M[0x4411] === 0x1C && M[0x45F1] === 0x1C && M[0x4662] !== 0x20;
      const naming = M[N.ptr_hi] && M[0x4405] === M[N.table_91D6] && M[0x4406] === M[N.table_91D6 + 1];
      if (naming && how.name) { if (n % 9 === 0) push([LEFT, RIGHT, RIGHT, FIRE][r(4)], 6 + r(20)); return; }
      if (menu && M[N.course] !== want) { if (n % 45 === 0) push(how.backward ? UP : DOWN, 34); return; }
      if (n % 50 === 0) push(FIRE, 8);
      return;
    }
    if (how.pause && r(400) === 0) { v.joy = 31; v.keys.add(KEY.STOP); hold = 4 + r(10); return; }
    if (how.pause && M[N.pause_state] && M[N.pause_state] < 3 && r(30) === 0) { v.joy = 31; v.keys.add(KEY.STOP); hold = 4; return; }
    if (how.quit && r(2500) === 0) { v.joy = 31; v.keys.add(KEY.RETURN); hold = 6; return; }
    if (n % 4) return;
    let bits = M[N.gear_high] || M[N.shown_speed] < 0xA0 ? UP : UP | (r(3) ? 0 : FIRE);
    const h = M[N.road_heading];
    if (how.wild && r(100) < how.wild) { way = [0, LEFT, RIGHT, LEFT | FIRE, RIGHT | FIRE, DOWN, DOWN | LEFT, UP | LEFT, UP | RIGHT][r(9)]; hold = 5 + r(40); bits = way; }
    else if (h > 0x8A) bits |= LEFT; else if (h < 0x76) bits |= RIGHT;
    v.joy = 31 & ~bits;
  };
}
const view = m => ({ M: m.ram, keys: m.keys, get joy() { return m.joy; }, set joy(x) { m.joy = x; } });
module.exports = { GAME, REPO, START, PASS, KEY, FRAME, LINE, LINES, Machine, N, ROUTINES, memory, hooks, boot, rng, player, view };
