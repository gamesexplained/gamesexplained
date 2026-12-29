'use strict';
// What the port's tests share: the game on the kit's C64 (kit/c64/machine.js, with its timers, the
// cycles the video chip takes and the sprite collisions), started where the loader hands over, $0A50,
// on the listing's memory, and players for it.
const path = require('path');
const GAME = path.resolve(__dirname, '../..'), REPO = path.resolve(GAME, '../../..');
const { Machine, KEY, FRAME, LINE, LINES, loadListing } = require(path.join(REPO, 'kit/c64/machine.js'));
require(path.join(GAME, 'port/src/names.js'));
const N = globalThis.Play1942Names;
const START = 0x0A50, PASS = 0x166C;
const memory = () => loadListing(path.join(GAME, 'listing.json'));
// CIA 1's timer A runs as the KERNAL left it: latch $4025, its interrupt on
// (kit/skills/c64/c64-reference). The game reads it for its random numbers.
function boot(opts = {}) {
  const m = new Machine(Object.assign({ ram: memory(), pc: START, passAt: PASS, cia: true, dma: true, collide: true }, opts));
  for (const [r, v] of [[4, 0x25], [5, 0x40], [13, 0x81], [14, 0x11]]) m.ioWrite(0xDC00 | r, v);
  return m;
}
function rng(seed) {
  let s = (seed >>> 0) || 1;
  return n => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return Math.floor(s / 4294967296 * n); };
}
// A player: f(view) sets the stick and the keys once a frame. view has joy (port 2, active low), keys
// (a Set of key numbers) and M. kind:
//   idle   nothing: the title and the high scores by turns
//   play   a game flown at random, and a new one after it; the name entered at random
//   pause  the same with the hidden pause unlocked, and its key among his
//   select the hidden stage select unlocked, its key held on the high scores, then a game
function player(kind, seed) {
  const r = rng(seed * 7919 + 13);
  let hold = 0, n = 0, way = 15, fire = 0;
  return v => {
    n++;
    const M = v.M;
    if (kind === 'idle') return;
    v.keys.clear();
    const irq = M[0xFFFF], title = irq >= 0x88 && irq < 0x8A;
    if (kind === 'pause') M[N.pause_unlocked] = v.also(N.pause_unlocked, 1);
    if (kind === 'select') M[N.stage_select_unlocked] = v.also(N.stage_select_unlocked, 1);
    if (title) { v.joy = n % 90 < 80 || kind === 'select' ? 0x1F : 0x0F; return; }
    if (kind === 'select' && irq >= 0x82 && !M[N.controls_on]) { if (n % 700 < 600) { v.keys.add(KEY.LEFT); v.joy = 0x1F; } else v.joy = 0x0F; return; }
    if (hold-- <= 0) { hold = 2 + r(22); way = [15, 14, 13, 11, 7, 11, 7, 10, 6, 9, 5][r(11)]; fire = r(4); }
    v.joy = way | (fire === 0 ? 0x10 : fire === 1 ? 0 : n % 8 < 4 ? 0 : 0x10);
    if (r(170) === 0) v.keys.add(KEY.SPACE);
    if (kind === 'pause' && (M[N.paused] ? r(40) === 0 : r(400) === 0)) v.keys.add(KEY.CBM);
  };
}
// also(a, x): a byte set on both sides, by whoever makes the view
const view = (m, also) => ({ M: m.ram, keys: m.keys, also: also || ((a, x) => x), get joy() { return m.joy; }, set joy(x) { m.joy = x; } });
module.exports = { GAME, REPO, START, PASS, KEY, FRAME, LINE, LINES, Machine, N, memory, boot, rng, player, view };
