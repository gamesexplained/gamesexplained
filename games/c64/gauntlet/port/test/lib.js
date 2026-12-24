'use strict';
// What the port's tests share: the game on the kit's C64 (kit/c64/machine.js, with the cycles the
// video chip takes and the CIAs' timers), started where the hero selection hands over ($8000), on
// memory made from what the repository holds; and players for it.
const fs = require('fs'), path = require('path');
const GAME = path.resolve(__dirname, '../..'), REPO = path.resolve(GAME, '../../..');
const { Machine: Kit, KEY, FRAME, LINE, LINES, loadListing } = require(path.join(REPO, 'kit/c64/machine.js'));
const N = require(path.join(GAME, 'port/src/names.js')) && globalThis.GauntletNames;
const START = 0x8000, PASS = 0x818B;

// ---- the disk's files, from the pages that show them: the 128 levels (levels.html) and the four
// heroes' shapes (graphics.html), 24 of each walking (PLYRS.SPR) and 8 shots (GAUNT CHR $4800)
const page = (file, name) => JSON.parse(fs.readFileSync(path.join(GAME, file), 'utf8').match(new RegExp('^const ' + name + ' = (\\[".*?\\]);', 'm'))[1])
  .map(s => Uint8Array.from(Buffer.from(s, 'base64')));
const LEVELS = page('levels.html', 'LEVELS'), HEROES = page('graphics.html', 'HEROES');

// The memory as it stands once load_files has run: the listing's bytes, with the game's variables
// and changed operands as the files have them (loaded.js), and the heroes' shapes where their files
// load. The game copies those of the two heroes chosen and writes over the rest.
function memory(heroes = [0, 1]) {
  const ram = loadListing(path.join(GAME, 'parts/game/listing.json'));
  for (const run of require('./loaded.js').trim().split(/\s+/)) { const [a, b] = run.split(':'); ram.set(Buffer.from(b, 'hex'), parseInt(a, 16)); }
  ram.fill(0, 0, 0x0A00); ram.fill(0, 0x0A00, 0x1000); ram.fill(0, 0x1800, 0x4800); ram.fill(0, 0x7000, 0x8000);
  HEROES.forEach((h, i) => { ram.set(h.subarray(0, 0x600), 0x2000 + 0x800 * i); ram.set(h.subarray(0x600), 0x7000 + 0x200 * i); });
  ram[N.heroes_loaded] = 0;
  ram[N.selected_heroes] = heroes[0]; ram[N.selected_heroes + 1] = heroes[1];
  return ram;
}

// The title program's memory as its loader starts it ($2800), and its files by their place in its
// list of names: the pictures and sprites, the tune, the font, and none for the game itself, whose
// place in memory stays empty
function frontMemory() {
  const ram = loadListing(path.join(GAME, 'parts/front/listing.json')), F = require('./front-files.js');
  for (const run of F.loaded.trim().split(/\s+/)) { const [a, b] = run.split(':'); ram.set(Buffer.from(b, 'hex'), parseInt(a, 16)); }
  const file = (a, n) => ram.slice(a, a + n), b64 = s => Uint8Array.from(Buffer.from(s, 'base64'));
  const files = [b64(F[0]), b64(F[1]), b64(F[2]), b64(F[3]), file(0x1000, 0x1FC), null, new Uint8Array(0), file(0x7000, 0x1000)];
  ram.fill(0, 0, 0x2000); ram.fill(0, 0x3B00, 0x10000);
  // the video chip as the loader leaves it, read in VICE at $2800: the display off
  const regs = new Uint8Array(0x40);
  for (const [r, v] of [[0x11, 0x0B], [0x12, 0x37], [0x16, 0x08], [0x18, 0x14]]) regs[r] = v;
  return { ram, files, vic: { regs, irq: 0 } };
}

// The KERNAL's routines the game calls for its disk, as hooks: SETLFS, SETNAM, CLOSE and PLOT do
// nothing, and LOAD puts a level's file at its address; the other files are in memory already
const back = c => { c.rts(); return false; };
const HOOKS = {
  0xFFBA: back, 0xFFC3: back, 0xFFF0: back,
  0xFFBD: c => { c.nameAt = c.x | c.y << 8; return back(c); },
  0xFFD5: c => {
    if ((c.x | c.y << 8) === 0x0A00) c.m.set(LEVELS[100 * (c.m[N.level_digit_1] & 15) + 10 * (c.m[N.level_digit_2] & 15) + (c.m[N.level_digit_3] & 15) - 1], 0x0A00);
    c.c = c.n = c.z = c.d = c.i = 0; c.v = 1;
    return back(c);
  },
};

// The machine, whose random numbers a test can choose. The game takes them from CIA 1's timers,
// which run with the processor's cycles, and a port has none: with random set (a seed), both sides
// draw from one series, the main program's reads of $DC04-$DC07 and of the raster line that seeds
// the game's own generator ($A535).
const series = (seed, i) => { let x = Math.imul(seed ^ i * 0x9E3779B1, 0x85EBCA6B); x ^= x >>> 13; x = Math.imul(x, 0xC2B2AE35); return (x ^ x >>> 16) & 255; };
class Machine extends Kit {
  constructor(o) { super(o); this.random = o.random || 0; this.drawn = o.drawn || 0; }
  ioRead(a) {
    if (this.random && !this.depth && ((a >= 0xDC04 && a <= 0xDC07) || (a === 0xD012 && this.cpu.opc === 0xA535))) return series(this.random, this.drawn++);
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
  const m = new Machine(Object.assign({ ram: memory(o.heroes), pc: START, passAt: PASS, dma: true, cia: true }, o));
  if (!o.bare) Object.assign(m.hooks, HOOKS);
  return m;
}
// The game started on the machine as the title program left it (front.js's, stopped at its jump to
// $8000): its chips and its heroes, with the game's memory as the disk's loading leaves it
function after(front, o = {}) {
  const s = front.save();
  s.ram = Buffer.from(memory([front.ram[N.selected_heroes], front.ram[N.selected_heroes + 1]])).toString('base64');
  const m = Machine.restore(s, { passAt: PASS });
  m.cpu.pc = START; m.passAt = PASS; m.passes = 0;
  m.random = o.random || 0; m.drawn = 0;
  m.joy = m.joy1 = 0x1F; m.keys.clear();
  for (const a of Object.keys(m.hooks)) delete m.hooks[a];
  Object.assign(m.hooks, HOOKS);
  return m;
}
function rng(seed) {
  let s = (seed >>> 0) || 1;
  return n => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return Math.floor(s / 4294967296 * n); };
}
// A player for each stick: f(view) sets joy1 (player one), joy (player two) and the keys, once a
// frame. view has those (the sticks active low, keys a Set of key numbers) and M. kind:
//   one, two  a game for one or for two, played at random: runs, shots and the magic keys
//   shy       two who never fire but to join, so that the idle timer runs out
//   still     two who stand where they start
function player(kind, seed) {
  const r = rng(seed * 7919 + 13), who = [0, 1].map(() => ({ left: 0, way: 15, fire: 0x10 }));
  const ways = [14, 13, 11, 7, 14, 13, 11, 7, 10, 9, 6, 5, 15];
  let key = 0;
  return v => {
    const M = v.M;
    if (key > 0 && --key === 0) v.keys.clear();
    if (key === 0 && r(90) === 0) { v.keys.add([KEY.SPACE, KEY.F1, KEY.F3, KEY.F5, KEY.F7][r(5)]); key = 2 + r(20); }
    who.forEach((p, i) => {
      let stick = 0x1F;
      if (kind === 'one' && i === 1) { v.joy = 0x1F; return; }
      if (!M[N.player_state + i]) stick = (kind === 'one' || M[N.pass_count] >= 20 * i) && r(4) === 0 ? 0x0F : 0x1F;
      else if (kind !== 'still') {
        if (p.left-- <= 0) { p.left = 6 + r(50); p.way = ways[r(ways.length)]; p.fire = kind !== 'shy' && r(3) === 0 ? 0 : 0x10; }
        stick = p.way | p.fire;
      }
      if (i === 0) v.joy1 = stick; else v.joy = stick;
    });
  };
}
const view = m => ({ M: m.ram, keys: m.keys, get joy() { return m.joy; }, set joy(x) { m.joy = x; }, get joy1() { return m.joy1; }, set joy1(x) { m.joy1 = x; } });
module.exports = { player, view, GAME, REPO, START, PASS, KEY, FRAME, LINE, LINES, Machine, N, LEVELS, HEROES, HOOKS, memory, frontMemory, boot, after, rng, series };
