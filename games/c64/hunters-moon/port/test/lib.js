'use strict';
// What the port's tests share: the game on the kit's C64 (kit/c64/machine.js, with the cycles the
// video chip takes), started at its cold start ($190C) on the listing's memory, and players for it.
const path = require('path');
const GAME = path.resolve(__dirname, '../..'), REPO = path.resolve(GAME, '../../..');
const { Machine, KEY, FRAME, LINE, LINES, loadListing } = require(path.join(REPO, 'kit/c64/machine.js'));
const N = require(path.join(GAME, 'port/src/names.js')) && globalThis.HunterNames;
const START = 0x190C, PASS = 0x1A5E;

// The listing's memory is a moment of play. The cold start sets the game up again from it, but for
// what a player has changed, which play-level1.vsf had not: the high-score table and the choices kept
// from game to game stand as the disk has them. What the listing leaves blank (screens, the map, the
// free zero page) is 0; the game reads none of it before writing it but cells at a screen's end that
// the stars look at.
function boot(opts = {}) {
  const m = new Machine(Object.assign({ ram: loadListing(path.join(GAME, 'listing.json')), pc: START, passAt: PASS, dma: true, cia: true, sid: '6581' }, opts));
  m.vic[0x11] = 0x1B; m.vic[0x16] = 0x08; m.vic[0x18] = 0x15;     // the chip as the KERNAL leaves it
  return m;
}
function rng(seed) {
  let s = (seed >>> 0) || 1;
  return n => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return Math.floor(s / 4294967296 * n); };
}
// A player: f(view) sets the two sticks and the keys once a frame. view has joy, joy1 (active low),
// keys (a Set of key numbers) and M. kind:
//   idle    nothing at all: the title's round
//   menu    the title's menu, and a game now and then
//   one     a one-player game, flown at random
//   two     two players
//   key2, key3, key4  the start in star systems 2 to 4
//   setup   the pause menu gone through with care, a push at a time, Off-Duty and Q now and then
//   quit    a game with Q held now and then
//   pause   RUN/STOP every now and then, the pause menu, Off-Duty, Q
const WAYS = [0x1E, 0x1D, 0x1B, 0x17, 0x1A, 0x16, 0x19, 0x15, 0x1F, 0x1F];
function player(kind, seed) {
  const r = rng(seed * 7919 + 13);
  let left = 0, n = 0, fire = 0, way = 0x1F;
  return v => {
    n++;
    const M = v.M, title = M[0xFFFF] === 0x8F;
    if (kind === 'idle') return;
    if (kind === 'setup' && !title) {              // a push, and the stick let go
      if (left-- <= 0) { left = 24; way = M[N.paused] & 0x80 || M[N.offduty_on] & 0x80 ? [0x1D, 0x1E, 0x1B, 0x17, 0x0F, 0x0F][r(6)] : M[N.level_frozen] & 0x80 ? 0x0F : 0x1F; fire = r(12);
        v.keys.clear(); if (!(M[N.paused] & 0x80) && fire < 5) v.keys.add(KEY.STOP); else if (fire === 11) v.keys.add(r(6) ? KEY.CBM : KEY.Q); }
      if (left < 14) v.keys.clear();
      v.joy = left < 14 ? 0x1F : way; v.joy1 = 0x1F;
      return;
    }
    if (left-- <= 0) { left = 2 + r(kind === 'pause' ? 12 : 22); way = WAYS[r(WAYS.length)]; fire = r(4); v.keys.clear(); v.joy1 = 0x1F;
      if (kind === 'pause' && !title) { const k = r(30); if (k < 4) v.keys.add(KEY.STOP); else if (k === 4) v.keys.add(KEY.CBM); else if (k === 5 && r(8) === 0) v.keys.add(KEY.Q); }
      if (kind === 'quit' && !title && r(30) === 0) v.keys.add(KEY.Q);
      if (kind === 'menu' && !title && r(12) === 0) v.keys.add(KEY.Q); }
    const b = fire === 0 ? 0x10 : fire === 1 ? 0 : n % 10 < 5 ? 0 : 0x10;
    if (title) {
      v.keys.clear();
      if (/^key/.test(kind)) v.keys.add(KEY[kind[3]]);
      if (kind === 'menu' && n % 900 < 700) { v.joy = way | 0x10; return; }
      if (kind === 'two' && !M[N.two_players]) { v.joy = 0x17; return; }
      if (kind !== 'two' && M[N.two_players]) { v.joy = 0x1B; return; }
      v.joy = n % 40 < 8 ? 0x0F : 0x1F;
      return;
    }
    v.joy = way & (0x0F | b);
  };
}
const view = m => ({ M: m.ram, keys: m.keys, get joy() { return m.joy; }, set joy(x) { m.joy = x; }, get joy1() { return m.joy1; }, set joy1(x) { m.joy1 = x; } });
module.exports = { GAME, REPO, START, PASS, KEY, FRAME, LINE, LINES, Machine, N, boot, rng, player, view };
