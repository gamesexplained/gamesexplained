'use strict';
// What the port's tests share: the game on the kit's C64 (kit/c64/machine.js, with its timers, the
// cycles the video chip takes and the sprite collisions), started at its entry, $1770, on the
// listing's memory, and players for it.
const path = require('path');
const GAME = path.resolve(__dirname, '../..'), REPO = path.resolve(GAME, '../../..');
const { Machine, KEY, FRAME, LINE, LINES, loadListing } = require(path.join(REPO, 'kit/c64/machine.js'));
require(path.join(GAME, 'port/src/vars.js'));
const V = globalThis.DeltaVars;
const START = 0x1770, PASS = 0x17D0;
const memory = () => loadListing(path.join(GAME, 'listing.json'));
const boot = (opts = {}) => new Machine(Object.assign({ ram: memory(), pc: START, passAt: PASS, cia: true, dma: true, collide: true }, opts));
function rng(seed) {
  let s = (seed >>> 0) || 1;
  return n => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return Math.floor(s / 4294967296 * n); };
}
// A player: f(view) sets the stick and the keys once a frame. view has joy, joy1 (active low), keys
// (a Set of key numbers) and M. kind:
//   idle   nothing: the title's pages and the demonstration, round and round
//   one    one player on the stick, with the pause and T among his keys
//   two    F1, then two players in turn
//   keys   F3, then one player on the keyboard
//   music  F5, then one player with the tune of play for its effects
//   poke   nothing but the title's keys, now and then
const PLAY_KEYS = ['RETURN', 'W', 'A', 'D', 'X'];
function player(kind, seed) {
  const r = rng(seed * 7919 + 13);
  let hold = 0, tap = 0, n = 0;
  return v => {
    n++;
    const M = v.M;
    if (kind === 'idle') return;
    if (tap > 0) { if (--tap === 0) { v.keys.clear(); v.joy = v.joy1 = 0x1F; hold = 0; } return; }
    const press = (k, t = 4) => { v.keys.clear(); v.keys.add(KEY[k]); v.joy = 0x1F; tap = t; };
    if (!M[V.IN_STAGE]) {
      v.keys.clear(); v.joy = v.joy1 = 0x1F;
      if (n % 20 || n < 60) return;
      if (kind === 'poke') return press(['F1', 'F3', 'F5', 'SPACE'][r(4)]);
      if (M[V.TWO_PLAYERS] !== (kind === 'two' ? 1 : 0)) return press('F1');
      if (M[V.KEYBOARD] !== (kind === 'keys' ? 1 : 0)) return press('F3');
      if (M[V.EFFECTS] !== (kind === 'music' ? 0 : 1)) return press('F5');
      if (r(3) === 0) return press('SPACE');
      if (kind === 'keys') return press('RETURN');
      if (r(2)) v.joy = 0x0F; else v.joy1 = 0x0F;
      tap = 4;
      return;
    }
    if (M[V.PAUSED]) {
      if (r(12)) { v.joy = v.joy1 = 0x1F; v.keys.clear(); return; }
      if (r(30) === 0) return press('T');
      if (kind === 'keys') return press('RETURN');
      v.joy = 0x0F; tap = 3;
      return;
    }
    if (r(900) === 0) return press('STOP', 1 + r(6));
    if (hold-- > 0) return;
    hold = 1 + r(M[V.NAME_ENTRY] ? 14 : 9);
    const way = r(9), fire = r(3) > 0;
    v.keys.clear(); v.joy = v.joy1 = 0x1F;
    if (kind === 'keys') { if (way < 4) v.keys.add(KEY[PLAY_KEYS[1 + way]]); if (fire) v.keys.add(KEY.RETURN); return; }
    let bits = 0x1F;
    if (way < 4) bits &= ~(1 << way); else if (way < 6) bits &= ~(1 << r(2) | 4 << r(2));
    if (fire) bits &= 0x0F;
    if (r(8)) v.joy = bits; else v.joy1 = bits;
  };
}
const view = m => ({ M: m.ram, keys: m.keys, get joy() { return m.joy; }, set joy(x) { m.joy = x; }, get joy1() { return m.joy1; }, set joy1(x) { m.joy1 = x; } });
module.exports = { GAME, REPO, START, PASS, KEY, FRAME, LINE, LINES, Machine, V, memory, boot, rng, player, view };
