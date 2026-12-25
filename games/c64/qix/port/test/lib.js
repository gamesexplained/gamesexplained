'use strict';
// What the port's tests share: the game on the kit's C64 (kit/c64/machine.js, with its timers and the
// cycles the video chip takes), started at its entry, $8000, on the listing's memory, its loads from
// the disk stood in for, and players for it.
const path = require('path');
const GAME = path.resolve(__dirname, '../..'), REPO = path.resolve(GAME, '../../..');
const { Machine, KEY, FRAME, LINE, LINES, loadListing } = require(path.join(REPO, 'kit/c64/machine.js'));
const START = 0x8000, PASS = 0x8A73;               // the start-up; the first call of level_loop's pass
const LOAD = 0xF4A5, SETNAM = 0xFFBD, SETLFS = 0xFFBA;

// The listing's memory is the title screen eight seconds after the start (../../orientation.md). Zero
// page to $07FF, the screen and the music's copy at $E000 are the start-up's to make, so they start
// empty. $02A6 is the KERNAL's PAL flag, which the start-up reads: the kit's machine is PAL, and with
// 0 there the game would skip one music frame in six as it does on NTSC.
// The title had written 24 bytes of the program by then (variables, tune order, operands): RUNTIME puts
// back what the ALIEN file on the disk holds there, and every other byte of the file is the listing's.
const RUNTIME = { 0x1550: [0], 0x16BD: [0, 0], 0x16C0: [0, 0, 0, 0, 0, 0, 0, 0], 0x1881: [0], 0x1B95: [0],
  0x1FDF: [76, 32, 138], 0x8257: [0, 0], 0x87E4: [0], 0x8836: [0], 0xB830: [0, 0, 0], 0xB895: [255] };
const FILE = loadListing(path.join(GAME, 'listing.json'));
for (const a in RUNTIME) FILE.set(RUNTIME[a], +a);
function memory() {
  const ram = FILE.slice();
  ram.fill(0, 0x02, 0x800); ram.fill(0, 0x2000, 0x4000); ram.fill(0, 0xE000, 0x10000);
  ram[0xBA] = 8; ram[0x02A6] = 1;
  return ram;
}
// The game's three loads (../../facts.md, "Build"): ALIEN after a game, the whole program again,
// whose loader jumps to $8000; SCENE after the demonstration, the title's bitmap; TAITO between
// levels, 257 bytes at $6200 that nothing runs or reads, left out.
// The high score ($5DF0-$5DF2) and the power-on gaps are not in ALIEN and stay as they are.
const ALIEN = [[0x0800, 0x115F], [0x1180, 0x1FE7], [0x4000, 0x5D50], [0x6000, 0xB6A7], [0xB800, 0xBC38], [0xBD00, 0xC852], [0xCA00, 0xDFFF]];
// The game's hooks: the loads, and the numbers it makes from chance. random_range takes one from the
// raster line at $A5B9 and shuffle_tunes at $16D7, which a port that does not run on the game's cycles
// cannot know: both take it here from beam(), a number worked out of the game's own memory at that
// moment, so that the port gets the same one. $D41B is a number made from the clock, which the
// lockstep hands on. A pause waits inside the play interrupt for keys and the stick: what it read
// is kept by handler, for the port's handler to go by.
const beam = (M, seed) => (M[0x1571] * 31 + M[0x1572] * 17 + M[0x1574] * 7 + M[0x0210] + 3 * M[0x0287] + 5 * M[0x0289] + 11 * M[0x0A] + seed) & 255;
const noise = n => { n = Math.imul(n ^ n >>> 15, 0x2C1B3C6D); n = Math.imul(n ^ n >>> 12, 0x297A2D39); return (n ^ n >>> 15) >>> 8 & 255; };
class QixMachine extends Machine {
  save() { return Object.assign(super.save(), { up: this.cpu.up, pausing: this.cpu.pausing }); }
  static restore(s, o) { const m = Object.setPrototypeOf(Machine.restore(s, o), QixMachine.prototype); m.cpu.up = s.up; m.cpu.pausing = s.pausing; return m; }
  ioRead(a) {
    if ((a & 0xFC1F) === 0xD41B) return noise(this.cpu.cycles);
    // in a pause, which no checkpoint interrupts, RUN/STOP comes up and the stick moves in their own
    // time; the key then stays up until the player has let it go
    const c = this.cpu, pc = c.pc;
    if (c.up && !this.keys.has(KEY.STOP)) c.up = false;
    if (pc >= 0x81BB && pc < 0x81C4 && (c.up || c.pausing > 40)) return 0xFF;
    if (c.pausing) {
      if (pc >= 0x81EB && pc < 0x81F1) return a === 0xDC00 && c.pausing++ > 3000 ? 0xEF : 0xFF;
    }
    return super.ioRead(a);
  }
}
function hooks(seed, log) {
  const rts = c => { const a = c.m[0x100 + (c.sp + 1 & 255)] | c.m[0x100 + (c.sp + 2 & 255)] << 8; c.sp = c.sp + 2 & 255; c.pc = a + 1 & 0xFFFF; };
  const open = [];
  return {
    [SETNAM]: c => { c.loadName = String.fromCharCode(...c.m.subarray(c.x | c.y << 8, (c.x | c.y << 8) + c.a)); rts(c); },
    [SETLFS]: rts,
    [LOAD]: c => {
      const name = c.loadName;
      if (!c.lookahead) log.loads.push(name);
      if (name === 'ALIEN') { for (const [a, b] of ALIEN) c.m.set(FILE.subarray(a, b + 1), a); c.pc = START; return; }
      if (name === 'SCENE') c.m.set(FILE.subarray(0x6000, 0x7F40), 0x6000);
      else if (name !== 'TAITO') throw new Error('a load of ' + JSON.stringify(name));
      c.c = 0; rts(c);
    },
    0xA5B9: c => { const v = c.a - beam(c.m, seed) - (1 - c.c); c.c = v >= 0 ? 1 : 0; c.a = v & 255; c.pc = 0xA5BC; },
    0x16D7: c => { c.a = beam(c.m, seed); c.pc = 0x16DA; },
    0x16DD: c => { c.pc = 0x16E3; },
    0x1630: c => { if (!c.lookahead) log.waited = false; },
    0x1651: c => { if (!c.lookahead && c.y === 1) log.waited = true; },
    0x8392: c => { if (!c.lookahead) open.push({ keys: [], stick: [] }); },
    0x81E3: c => { c.pausing = (c.pausing || 0) + 1; },
    0x81F3: c => { c.pausing = 0; c.up = true; },
    0x81D8: c => { if (!c.lookahead && open.length) open[open.length - 1].keys.push(!c.a); },
    0x81F1: c => { if (!c.lookahead && open.length) open[open.length - 1].stick.push(c.a); },
    0x83DE: c => { if (!c.lookahead && open.length) log.irqs.push(open.pop()); },
  };
}
const newLog = () => ({ loads: [], irqs: [], waited: false });
function boot(opts = {}) {
  const m = new QixMachine(Object.assign({ ram: memory(), pc: START, passAt: PASS, port: { dir: 0x2F, data: 0x36 }, cia: true, dma: true, sid: '6581' }, opts));
  return m;
}
function rng(seed) {
  let s = (seed >>> 0) || 1;
  return n => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return Math.floor(s / 4294967296 * n); };
}
// A player: f(view) sets the stick and the keys once a frame. view has joy, joy1 (active low), keys (a
// Set of key numbers) and M. kind:
//   idle      nothing at all: the title and the demonstration, round and round
//   one, two, practice   that choice of the menu, and the stick at random with boxes drawn
//   pause     as one, with RUN/STOP now and then
//   still     as one, but the stick let go for long in the middle of a line: the Fuse
//   cut       the demonstration, cut short by fire, then the menu left alone past the end of its tune
function player(kind, seed) {
  const r = rng(seed * 7919 + 13), WAY = [14, 13, 11, 7];
  let hold = 0, tap = 0, n = 0, way = 15, fire = 0, box = null, shown = false, idled = false, wait = 0;
  return v => {
    const M = v.M;
    n++;
    if (kind === 'idle') return;
    const title = M[0xFFFF] === 0x82, demo = M[0xFFFF] === 0xC4;
    if (tap > 0) { if (--tap === 0) { v.joy = v.joy1 = 0x1F; v.keys.clear(); hold = 0; } return; }
    if (title || demo) {
      v.joy = v.joy1 = 0x1F;
      if (kind === 'cut' && !shown) {               // the title and the demonstration, some of it, before fire
        if (!demo) return;
        shown = true; wait = 200 + r(1500);
      }
      if (wait > 0) { wait--; return; }
      if (kind === 'cut' && M[0x8256] === 0x0A && !idled) { if (M[0x1881]) return; idled = true; wait = 300; return; }   // the menu, until its tune has ended
      if (n % 40) return;
      if (demo && r(3)) return;
      const want = kind === 'two' || kind === 'cut' && idled ? 1 : kind === 'practice' ? 2 : 0;
      if (M[0x8256] === 0x0A && M[0x8259] !== want) v.joy = r(2) ? 0x1D : 0x1E; else v.joy = 0x0F;
      tap = 5;
      return;
    }
    if (kind === 'pause' && r(400) === 0) { v.joy = v.joy1 = 0x1F; v.keys.add(KEY.STOP); tap = 3 + r(60); return; }
    if (kind === 'patient' && M[0xFFFF] === 0x16) { v.joy = v.joy1 = 0x1F; return; }
    // a box: in from the edge, along, and back out until there is edge again
    const px = (x, y) => { const p = (M[0x123B + y] | M[0x1303 + y] << 8) + (M[0x13CB + x] | M[0x146B + x] << 8) | 0xE000; return x < 160 && y < 200 ? M[p] >> 6 - 2 * (x & 3) & 3 : 3; };
    const x = M[0x31], y = M[0x32], STEP = [[0, -1], [0, 1], [-1, 0], [1, 0]];
    if (box) {
      if (--box.time < 0 || (box.leg === 2 && px(x, y) === 3) || M[0x1E]) { box = null; return; }
      if (Math.abs(x - box.x) + Math.abs(y - box.y) >= box.len[box.leg]) { box.leg++; box.x = x; box.y = y; if (box.leg > 2) { box = null; return; } }
      if (kind === 'still' && r(60) === 0) { v.joy = v.joy1 = 0x1F; tap = 40 + r(200); return; }
      v.joy = 0x1F & ~(1 << box.way[box.leg]) & (box.fast && box.moved++ > 12 ? 0x1F : 0x0F);
      return;
    }
    if (hold-- > 0) return;
    const open = [0, 1, 2, 3].filter(d => px(x, y) === 3 && !px(x + 2 * STEP[d][0], y + 2 * STEP[d][1]) && !px(x + STEP[d][0], y + STEP[d][1]));
    if (open.length && r(3)) {
      const d = open[r(open.length)], side = (d < 2 ? 2 : 0) + r(2);
      box = { way: [d, side, d ^ 1], len: [4 + r(r(2) ? 60 : 20), 4 + r(r(2) ? 90 : 20), 200], leg: 0, x, y, time: 900, fast: r(2), moved: 0 };
      return;
    }
    hold = 6 + r(50);
    const w = WAY[r(4)];
    way = r(12) ? w : [10, 9, 6, 5][r(4)];
    fire = r(4) ? 0x10 : 0;
    if (kind !== 'two' || r(3)) { v.joy = way | fire; v.joy1 = 0x1F; } else { v.joy = 0x1F; v.joy1 = way | fire; }
  };
}
const view = m => ({ M: m.ram, keys: m.keys, get joy() { return m.joy; }, set joy(x) { m.joy = x; }, get joy1() { return m.joy1; }, set joy1(x) { m.joy1 = x; } });
module.exports = { GAME, REPO, START, PASS, KEY, FRAME, LINE, LINES, Machine, FILE, ALIEN, memory, boot, hooks, newLog, beam, rng, player, view };
