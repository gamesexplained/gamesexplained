'use strict';
// What the port's tests share: the game on the kit's C64 (kit/c64/machine.js, an NTSC machine with
// the cycles the video chip takes), started at its first instruction ($6600) on the listing's
// memory, and players for it.
const path = require('path');
const GAME = path.resolve(__dirname, '../..'), REPO = path.resolve(GAME, '../../..');
const { Machine, KEY, loadListing } = require(path.join(REPO, 'kit/c64/machine.js'));
const START = 0x6600, PASS = 0x66DC;

// The listing's memory is a moment of play. The start-up rebuilds what it needs, but for what is put
// back here as the loader leaves it: the spies' shapes the game had mirrored by then, the operand
// that keeps the first game from turning them back, and the operands and leftovers play writes over.
// The table of the shapes' facings ($EA00) is not in the listing, so the shapes are named here, from
// the disk's file S4. The memory is then the disk's, byte for byte: ../../test_play.js holds it to
// the files' checksums in media.json.
const TURNED = [13, 14, 15, 16, 47, 48, 49, 50, 51, 52];
const BLANK = [[0x7962, 2], [0x7967, 2], [0x7985, 2], [0x799B, 1], [0x7D46, 2], [0x8428, 2], [0x8493, 2], [0x8498, 2], [0x84B7, 2], [0x84C8, 2], [0x85BA, 2], [0x8A72, 2], [0x8A75, 2],
  [0x8B2C, 2], [0x8B2F, 2], [0x8B32, 2], [0x8B35, 2], [0x8B59, 2], [0x92EA, 2], [0x92FC, 2], [0x92FF, 2], [0x9498, 2], [0x949B, 2]];   // operands, $FF on the disk
const LEFT = [16, 255, 31, 23, 108, 62, 1, 1, 75, 17];   // $CFF6, the end of file S5
function memory() {
  const ram = loadListing(path.join(GAME, 'listing.json')), at = (a, i) => ram[a + i];
  const rev = v => (v & 3) << 6 | (v & 12) << 2 | (v & 48) >> 2 | v >> 6;
  for (const s of TURNED) {
    const a = at(0xB9E8, s) | at(0xBA2A, s) << 8, w = (at(0xBA6C, 2 * s) >> 2) + 1, rows = at(0xBA6D, 2 * s) + 1;
    for (let r = 0; r < rows; r++) { const row = Array.from(ram.subarray(a + r * w, a + r * w + w), rev).reverse(); ram.set(row, a + r * w); }
  }
  ram[0x6637] = 0;
  for (const [a, n] of BLANK) ram.fill(0xFF, a, a + n);
  ram.set(LEFT, 0xCFF6);
  ram.fill(0, 0x02, 0x900); ram.fill(0, 0x2E00, 0x4000); ram.fill(0, 0x6000, 0x6600); ram.fill(0, 0xE000, 0xF700); ram.fill(0, 0xFC00, 0xFFFA);
  return ram;
}
// The video chip as the loader leaves it: the KERNAL's text screen, on, no sprites
function boot(opts = {}) {
  const regs = new Uint8Array(0x40);
  regs[0x11] = 0x1B; regs[0x16] = 0xC8; regs[0x18] = 0x15; regs[0x20] = regs[0x21] = 1;
  return new Machine(Object.assign({ ram: memory(), pc: START, passAt: PASS, ntsc: true, dma: true, cia: true, vic: { regs, irq: 0 } }, opts));
}
function rng(seed) {
  let s = (seed >>> 0) || 1;
  return n => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return Math.floor(s / 4294967296 * n); };
}
const pick = (r, a) => a[r(a.length)];
// A player: f(view) sets the two sticks (joy, port 2, the white spy; joy1, port 1, the black) and the
// keys once a frame. kind: idle, nothing pressed; one and two, a game for one or two played at
// random, seeds taking the levels and the computer's IQ in turn; keys, as two with F5, RUN/STOP and S;
// fiddle, the options changed every way, and F5 there, before a game; still, a game for two started
// and left alone until it goes back to the options
function player(kind, seed) {
  const r = rng(seed * 7919 + 13), ways = [15, 14, 13, 11, 7, 10, 9, 6, 5], hand = [{ left: 0, way: 15, fire: 0 }, { left: 0, way: 15, fire: 0 }];
  let n = 0, tap = 0;
  const set = { 0x22F: kind === 'one' ? 1 : 2, 0x22D: 1 + (seed - 1) % 8, 0x231: 1 + (seed - 1) % 5, 0x233: 1 + (seed >> 1 & 1) };
  const press = (v, joy, frames) => { v.joy = joy; tap = frames; };
  return v => {
    n++;
    const M = v.M;
    if (kind === 'idle') return;
    if (tap > 0) { if (--tap === 0) { v.keys.clear(); v.joy = v.joy1 = 0x1F; } return; }
    if (M[0x257] !== 2) {                          // the options: each to its value, then fire
      v.joy = v.joy1 = 0x1F;
      if (M[4] || n % 14) return;
      if (kind === 'fiddle' && n < 3000) { if (r(12) === 0) { v.keys.add(KEY.F5); tap = 6; return; } const w = 0x1F & ~pick(r, [1, 2, 4, 8, 1, 4]); if (r(2)) v.joy = w; else v.joy1 = w; tap = 3; return; }
      const want = [0x22F, 0x22D, 0x231, 0x233].findIndex(a => M[a] !== set[a]);
      if (want < 0) return press(v, 0x0F, 5);
      return press(v, M[0x0F] === want ? 0x17 : 0x1D, 3);
    }
    if (kind === 'still') { v.joy = v.joy1 = 0x1F; return; }
    if (kind === 'keys' && r(M[0x25D] || M[0x25E] ? 400 : 25) === 0) {
      v.joy = v.joy1 = 0x1F;
      v.keys.add(KEY[['STOP', 'STOP', 'STOP', 'S', 'F5'][r(5)]]); tap = 3 + r(20);
      return;
    }
    for (let p = 0; p < 2; p++) {
      const h = hand[p];
      if (h.left-- <= 0) { h.left = 4 + r(50); h.way = ways[r(ways.length)]; h.fire = r(5); }
      const b = h.fire === 0 ? 0x10 : h.fire === 1 ? 0 : h.fire === 2 ? (n % 16 < 8 ? 0 : 0x10) : h.fire === 3 ? (h.left > 3 ? 0x10 : 0) : 0x10;
      v[p ? 'joy1' : 'joy'] = h.way | b;
    }
  };
}
const view = m => ({ M: m.ram, keys: m.keys, get joy() { return m.joy; }, set joy(x) { m.joy = x; }, get joy1() { return m.joy1; }, set joy1(x) { m.joy1 = x; } });
module.exports = { GAME, REPO, START, PASS, KEY, Machine, memory, boot, rng, player, view };
