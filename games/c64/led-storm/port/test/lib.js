'use strict';
// What the port's tests share: the game on the kit's C64 (kit/c64/machine.js), started at its first
// instruction, $0400, on the listing's memory, and players for it. The KERNAL routine it calls there,
// $FF84, only sets the input and output chips, which the game then sets itself, so a return stands in.
const path = require('path');
const GAME = path.resolve(__dirname, '../..'), REPO = path.resolve(GAME, '../../..');
const { Machine: Kit, KEY, FRAME, LINE, LINES, loadListing } = require(path.join(REPO, 'kit/c64/machine.js'));
require(path.join(GAME, 'port/src/names.js'));
const N = globalThis.LedStormNames;
const START = 0x0400, PASS = 0x13EB;
const memory = () => loadListing(path.join(GAME, 'listing.json'));
const HOOKS = { 0xFF84: c => { c.rts(); return false; } };

// The machine, whose random numbers a test can choose. The game stirs its own with CIA 1's timer A,
// which runs with the processor's cycles, and a port has none: both sides draw the timer from one
// series, and the raster line that seeds the game's generator ($04A6) too.
const series = (seed, i) => { let x = Math.imul(seed ^ i * 0x9E3779B1, 0x85EBCA6B); x ^= x >>> 13; x = Math.imul(x, 0xC2B2AE35); return (x ^ x >>> 16) & 255; };
// The chips' registers that change by themselves. The game reads them by mistake, as the ground under an
// actor below the screen (find_ground in ../src/g-actors.js), and those come from the series as well.
const volatile = a => (a < 0xD400 ? [0x11, 0x12, 0x19].includes(a & 0x3F) : a < 0xD800 || (a >= 0xDC00 && a < 0xDE00 && (a & 15) >= 4));
class Machine extends Kit {
  constructor(o) { super(o); this.random = o.random || 1; this.drawn = o.drawn || 0; }
  ioRead(a) {
    if (!this.depth && (a === 0xDC04 || (a === 0xD012 && this.cpu.opc === 0x04A6) || (volatile(a) && this.ram[this.cpu.opc] === 0xB1))) return series(this.random, this.drawn++);
    return super.ioRead(a);
  }
  save() { return Object.assign(super.save(), { random: this.random, drawn: this.drawn }); }
  static restore(s, o) {
    const m = Object.setPrototypeOf(super.restore(s, o), Machine.prototype);
    m.random = s.random; m.drawn = s.drawn;
    return m;
  }
}
function boot(o = {}) {
  const m = new Machine(Object.assign({ ram: memory(), pc: START, passAt: PASS, cia: true, dma: true }, o));
  m.cpu.sp = 0xFF;
  Object.assign(m.hooks, HOOKS);
  return m;
}
function rng(seed) {
  let s = (seed >>> 0) || 1;
  return n => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return Math.floor(s / 4294967296 * n); };
}
// A player: f(view) sets the stick and the keys once a frame. view has joy (port 2, active low), keys
// (a Set of key numbers) and M. kind:
//   idle    nothing: the title's pages by turns
//   play    games at random, in and out of the map, the name entered at random
//   drive   a player who keeps the stick up and steers by chance
//   pause   the same, with the Commodore key, and Q now and then
//   secrets the keys of the title that the game does not mention
function player(kind, seed) {
  const r = rng(seed * 7919 + 13);
  let naming = 0, hold = 0, n = 0, way = 15, fire = 0;
  return v => {
    n++;
    const M = v.M;
    if (kind === 'idle') return;
    v.keys.clear();
    if (kind === 'secrets') {
      v.joy = 0x1F;
      const t = n % 400;
      if (t < 60) v.keys.add(r(2) ? KEY['+'] : KEY['-']);
      else if (t > 100 && t < 200) for (const k of 'SEFTKO') v.keys.add(KEY[k]);
      else if (t > 380 && r(3) === 0) v.keys.add(KEY.S);
      return;
    }
    const playing = M[N.hold_play_irq] === 0;
    if (!playing && M[N.score_place] < 10 && M[N.road_fine_column] !== 0x3B) {   // a name to enter, letter by letter
      if (naming++ < 200) { if (hold-- <= 0) { hold = 4 + r(20); way = [0x1F, 0x1B, 0x17, 0x17, 0x0F, 0x0F][r(6)]; } v.joy = way; }
      else v.joy = [0x1B, 0x1F, 0x0F, 0x1F][(naming >> 2) & 3];   // every letter down to END
      return;
    }
    naming = 0;
    if (!playing) { v.joy = n % 50 < 40 ? [0x1F, 0x1B, 0x17, 0x1F][n >> 3 & 3] : 0x0F; return; }
    if (hold-- <= 0) { hold = 2 + r(22); way = (kind === 'play' ? [15, 14, 13, 11, 7, 10, 6, 9, 5, 14] : [14, 14, 14, 10, 6, 14, 10, 6, 14, 13])[r(10)]; fire = r(5); }
    v.joy = way | (fire === 0 ? 0 : fire === 1 && n % 8 < 4 ? 0 : 0x10);
    if (kind === 'pause') { if (r(300) < (v.held ? 40 : 2)) v.held = !v.held; if (v.held) v.keys.add(KEY.CBM); }
    if (kind === 'quit' && n % 400 > 390) { v.joy = 0x1F; v.keys.add(KEY.Q); }
  };
}
const view = m => ({ M: m.ram, keys: m.keys, get joy() { return m.joy; }, set joy(x) { m.joy = x; } });
module.exports = { GAME, REPO, START, PASS, HOOKS, KEY, FRAME, LINE, LINES, Machine, N, memory, boot, rng, player, view, series, volatile };
