'use strict';
// What the port's tests share: the game on the kit's C64 (kit/c64/machine.js, with its timers, the
// cycles the video chip takes and the sprite collisions), started where BASIC's SYS hands over
// ($1AED) on the listing's memory, and players for it.
const path = require('path');
const GAME = path.resolve(__dirname, '../..'), REPO = path.resolve(GAME, '../../..');
const { Machine, KEY, FRAME, LINE, LINES, loadListing } = require(path.join(REPO, 'kit/c64/machine.js'));
const N = require(path.join(GAME, 'port/src/names.js')) && globalThis.FistNames;
const START = 0x1AED, PASS = 0x1AA3;

// The listing's memory is a moment of play. At the hand-over $C700-$C8FF still held the speech
// periods (the disk's m.prerun, byte for byte), which the set-up copies to $0200 and the sprite
// buffers then overwrite: they go back where they came from. The high-score tables are as loaded.
function memory() {
  const ram = loadListing(path.join(GAME, 'listing.json'));
  ram.copyWithin(0xC700, 0x0200, 0x0400);
  return ram;
}
function boot(opts = {}) {
  return new Machine(Object.assign({ ram: memory(), pc: START, port: { dir: 0x2F, data: 0x36 }, passAt: PASS, cia: true, dma: true, collide: true }, opts));
}
function rng(seed) {
  let s = (seed >>> 0) || 1;
  return n => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return Math.floor(s / 4294967296 * n); };
}
// A player: f(view, tick) sets the two sticks and the keys, called once a pass or, off the exchange
// loop, once a frame. view has joy, joy1 (active low), keys (a Set of key numbers) and M. kind:
//   idle   nothing at all: the demonstration, round and round
//   one    starts a one-player game with fire or F1, and fights
//   two    F3, then a two-player game, both fighting
//   keys   F7 and F3: two players on the keyboard
//   ace    one player who wins: his blows are made to land (lockstep.js, FORCED)
//   loser  one player who only stands there, and loses
const P1 = ['Q', 'W', 'E', 'A', 'D', 'Z', 'X', 'C'], P2 = ['P', '@', '*', 'L', ';', ',', '.', '/'];
function player(kind, seed) {
  const r = rng(seed * 7919 + 13);
  let left = 0, left1 = 0, script = [], tap = 0, n = 0;
  const ways = [15, 14, 13, 11, 7, 10, 9, 6, 5, 7, 7, 11];     // centre, up, down, left, right, the diagonals
  const stick = () => ways[r(ways.length)] | (r(2) ? 0x10 : 0);
  return v => {
    n++;
    const M = v.M, demo = !M[N.game_running];
    if (kind === 'idle') return;
    if (tap > 0) { if (--tap === 0) { v.keys.clear(); left = left1 = 0; } return; }
    if (demo) {
      // the keys on the title, one at a time
      v.joy = v.joy1 = 0x1F;
      const press = k => { v.keys.clear(); v.keys.add(KEY[k]); tap = 6; };
      const want = kind === 'two' || kind === 'keys' ? 1 : 0;
      if (n % 12) { v.keys.clear(); return; }
      if (r(9) === 0) { press('DEL'); return; }
      if (M[N.players_minus_one] !== want) press('F3');
      else if (M[N.keyboard_mode] !== (kind === 'keys' ? 1 : 0)) press('F7');
      else if (r(2)) press('F1');
      else { v.joy = 0x0F; tap = 6; }
      return;
    }
    if (M[N.anim_request_f1] >= 0x1C && seed & 1) {            // the bull, on odd seeds: crouch, then the low punch
      const d = M[N.fighter_x_f1] - M[N.fighter_x];
      v.joy = d <= 28 && d > 0 ? 0x15 : 0x1D;
      return;
    }
    if (M[N.song] === 4) {                                     // a name to type
      v.joy = 0x1F;
      if (n % 9 === 0) { v.keys.clear(); if (r(4)) v.keys.add(r(8) ? r(64) : r(2) ? KEY.DEL : KEY.RETURN); }
      return;
    }
    if (kind === 'loser') { v.joy = 0x1F; return; }
    if (kind === 'keys') {
      if (left-- <= 0) {
        left = 2 + r(16);
        v.keys.clear(); v.joy = v.joy1 = 0x1F;
        for (const row of [P1, P2]) if (r(8)) v.keys.add(KEY[row[r(8)]]);
        if (r(2)) v.keys.add(KEY[r(2) ? 'S' : 'LSHIFT']);
        if (r(2)) v.keys.add(KEY[r(2) ? ':' : 'RSHIFT']);
      }
    } else {
      if (left-- <= 0) { left = 2 + r(16); v.joy = stick(); }
      if (left1-- <= 0) { left1 = 2 + r(16); v.joy1 = kind === 'two' ? stick() : 0x1F; }
    }
    if (r(kind === 'ace' ? 100000 : 4000) === 0) { v.keys.clear(); v.keys.add(KEY.F5); tap = 6; }
  };
}
const view = m => ({ M: m.ram, keys: m.keys, get joy() { return m.joy; }, set joy(x) { m.joy = x; }, get joy1() { return m.joy1; }, set joy1(x) { m.joy1 = x; } });
module.exports = { GAME, REPO, START, PASS, KEY, FRAME, LINE, LINES, Machine, N, memory, boot, rng, player, view };
