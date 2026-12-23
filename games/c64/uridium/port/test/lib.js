'use strict';
// What the port's tests share: the game on the kit's C64 (kit/c64/machine.js, with the cycles the
// video chip takes), started at its first instruction ($0900) on the listing's memory, and players
// for it.
const path = require('path');
const GAME = path.resolve(__dirname, '../..'), REPO = path.resolve(GAME, '../../..');
const { Machine, KEY, FRAME, LINE, LINES, loadListing } = require(path.join(REPO, 'kit/c64/machine.js'));
const N = require(path.join(GAME, 'port/src/names.js')) && globalThis.UridiumNames;
const START = 0x0900, PASS = 0x0CFD;

// The listing's memory is a moment of play, after the start-up has moved the load about. The load
// is put back where it came from (../../orientation.md, "Steady state"), so that the start-up can
// run: the blocks it copied up, and the status font from the two halves it was spread to. Of the
// load two things are lost and nothing needs them: ten characters of that font, which the start-up
// draws the logo over, and what the variables held. Against the memory VICE holds as the loader
// jumps to $0900, every other byte the game reads is the same.
function memory() {
  const ram = loadListing(path.join(GAME, 'listing.json')), play = ram.slice();
  const back = (from, to, n) => ram.set(play.subarray(from, from + n), to);
  back(0xE000, 0x8000, 0x2000); back(0xC000, 0xA000, 0x1000);
  back(0xD200, 0x7C00, 0x200); back(0xD400, 0x5C00, 0xC00);
  back(0xA600, 0x4800, 0x400); back(0xAA00, 0x7400, 0x400);
  for (let c = 0; c < 128; c++) for (let y = 0; y < 8; y++) ram[0x7000 + 8 * c + y] = play[(y < 4 ? 0x7000 : 0x7400) + 8 * c + 2 * (y & 3)];
  ram[0x3FB0] = 0; ram[0x0F5F] = 0x80;               // two operands the game has changed since
  ram.fill(0, 0x02, 0x900); ram.fill(0, 0xC000, 0x10000);
  return ram;
}
function boot(opts = {}) {
  return new Machine(Object.assign({ ram: memory(), pc: START, passAt: PASS, dma: true, cia: true, sid: '6581' }, opts));
}
function rng(seed) {
  let s = (seed >>> 0) || 1;
  return n => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return Math.floor(s / 4294967296 * n); };
}
// A player: f(view) sets the two sticks and the keys once a frame. view has joy, joy1 (active low),
// keys (a Set of key numbers) and M. kind:
//   idle    nothing at all: the title's round and the demonstration, over and over
//   keys    the title's own keys, and never fire
//   one     a one-player game, flown at random
//   two     two players on one stick; sticks, two players with one each
//   slow    as one, but nothing pressed from a landing on: the fuel rods' countdown runs out
//   patient as one, but nothing pressed from the last life's end on: a name left to time out
//   message as one, the game started from the giant message
//   pause   as one, with RUN/STOP every now and then, and CLR/HOME out of some of the pauses
function player(kind, seed) {
  const r = rng(seed * 7919 + 13);
  let left = 0, n = 0, tap = 0, fire = 0;
  const ways = [15, 14, 13, 11, 7, 11, 7, 10, 9, 6, 5];
  return v => {
    n++;
    const M = v.M, mode = M[N.game_mode];
    if (kind === 'idle') return;
    if (tap > 0) { if (--tap === 0) { v.keys.clear(); v.joy = v.joy1 = 0x1F; } return; }
    const press = (t, ...k) => { v.keys.clear(); for (const x of k) v.keys.add(KEY[x]); tap = t; };
    if (mode < 2) {                                // the title and the demonstration
      v.joy = v.joy1 = 0x1F;
      if (kind === 'keys') {
        if (n % 9 === 0) { const k = ['F1', 'F3', 'F5', 'F7'][r(4)]; if (r(2)) press(2 + r(12), k); else press(2 + r(12), r(2) ? 'LSHIFT' : 'RSHIFT', k); }
        else if (r(40) === 0) { v.joy1 = 0x1F & ~(1 << r(4)); tap = 3; }
        return;
      }
      const want = kind === 'two' ? 2 : kind === 'sticks' ? 0 : 1;
      if (n % 25 || (kind === 'message' && (M[N.level] || M[N.map_pos_hi] < 3))) return;
      if (M[N.players] !== want) { if (want === 2) press(10, 'LSHIFT', 'F1'); else press(10, want ? 'F1' : 'F3'); }
      else { v.joy = 0x0F; tap = 14; }
      return;
    }
    if (mode === 3) {                              // paused
      v.joy = v.joy1 = 0x1F;
      if (r(60) === 0) { if (r(3) === 0) press(8, 'HOME'); else if (r(2)) press(8, 'STOP'); else { v.joy = 0x0F; tap = 8; } }
      return;
    }
    if (kind === 'pause' && r(300) === 0) { v.joy = v.joy1 = 0x1F; press(4, 'STOP'); return; }
    if (kind === 'patient' && M[N.manta_lost] && M[N.lives] < 2) { v.joy = v.joy1 = 0x1F; return; }
    if (kind === 'slow' && M[N.landing] & 0x80) { v.joy = v.joy1 = 0x1F; return; }
    if (left-- <= 0) { left = 3 + r(25); const w = ways[r(ways.length)]; fire = r(4); v.way = w; }
    // fire tapped, held or let go
    const b = fire === 0 ? 0x10 : fire === 1 ? 0 : n % 8 < 4 ? 0 : 0x10;
    if (kind === 'sticks' && r(400) === 0) v.keys.clear();
    v.joy = (v.way || 15) | b;
    v.joy1 = kind === 'sticks' ? (v.way || 15) | b : 0x1F;
  };
}
const view = m => ({ M: m.ram, keys: m.keys, get joy() { return m.joy; }, set joy(x) { m.joy = x; }, get joy1() { return m.joy1; }, set joy1(x) { m.joy1 = x; } });
module.exports = { GAME, REPO, START, PASS, KEY, FRAME, LINE, LINES, Machine, N, memory, boot, rng, player, view };
