'use strict';
// The game's side of the port's tests: the 128K machine (kit/spectrum/machine.js, model 128) built
// from the listings at the game's start ($5C4D, where the start-up hands over once the joystick
// menu has been answered with 4, the cursor keys), the moments of play the sessions saved in
// work/states, and the input they give. The cursor keys are 5 left, 6 down, 7 up, 8 right and 0
// fire; the game reads nothing else but P (the pause) and, in the high-score table, the keys it
// types.
//   const lib = require('./lib.js');
//   const m = lib.boot();              // a machine at $5C4D, passAt the main loop ($8DFE)
//   lib.toPlay(m);                     // through the title into play
//   const m2 = lib.restore(lib.readState(lib.states()[0]));
const path = require('path'), fs = require('fs');
const GAME = path.join(__dirname, '..', '..');
const ROOT = path.join(GAME, '..', '..', '..');
const { Machine, KEY } = require(path.join(ROOT, 'kit', 'spectrum', 'machine.js'));
const STATES = path.join(GAME, 'work', 'states');
const MAIN_LOOP = 0x8DFE, START = 0x5C4D;

// The ROM's bytes the game reads (rom-excerpt.json): ROM 1, the 48 BASIC ROM, paged in while the
// game runs, whose bytes build_rubble ($A039) takes as random numbers. The machine holds those and
// stops on a read of any other byte of the ROM.
const EXCERPT = JSON.parse(fs.readFileSync(path.join(GAME, 'rom-excerpt.json'), 'utf8'));
const ROM1 = new Uint8Array(0x4000);
const ROM_RANGES = [];
for (const r of EXCERPT.ranges) {
  const b = Buffer.from(r.hex, 'hex');
  ROM1.set(b, r.from);
  ROM_RANGES.push([0x4000 + r.from, 0x4000 + r.from + b.length]);
}
const romImage = () => { const r = new Uint8Array(0x8000); r.set(ROM1, 0x4000); return r; };

// the stick as the game's reader sees it: bits 1 right, 2 left, 4 down, 8 up, 16 fire, pressed on
// the cursor keys
const JOY = { RIGHT: 1, LEFT: 2, DOWN: 4, UP: 8, FIRE: 16 };
const JOYKEYS = [[JOY.RIGHT, '8'], [JOY.LEFT, '5'], [JOY.DOWN, '6'], [JOY.UP, '7'], [JOY.FIRE, '0']];
// the keys each of the joystick menu's choices reads (1 and 2 the Interface 2's two joysticks, 6 to
// 0 and 1 to 5; 3 the Kempston interface, which reads none; 4 the cursor keys)
const JOYKEYS_BY_MENU = {
  1: [[JOY.RIGHT, '7'], [JOY.LEFT, '6'], [JOY.DOWN, '8'], [JOY.UP, '9'], [JOY.FIRE, '0']],
  2: [[JOY.RIGHT, '2'], [JOY.LEFT, '1'], [JOY.DOWN, '3'], [JOY.UP, '4'], [JOY.FIRE, '5']],
  3: [], 4: JOYKEYS,
};
class SMachine extends Machine {
  constructor(o) { super(o); this.joy = 0; this.joyKeys = JOYKEYS; }
  // the stick held: its keys pressed along with any others the test holds; and the Kempston
  // interface (port $1F), for the joystick menu's third choice
  portIn(port) {
    if ((port & 0x20) === 0 && (port & 1)) return this.joy & 0x1F;
    if (this.joy) {
      const keep = new Set(this.keys);
      for (const [bit, k] of this.joyKeys) if (this.joy & bit) this.keys.add(KEY[k]);
      const v = super.portIn(port);
      this.keys = keep;
      return v;
    }
    return super.portIn(port);
  }
  save() { return Object.assign(super.save(), { joy: this.joy }, this.joyKeys === JOYKEYS ? {} : { joyKeys: this.joyKeys }); }
  static restore(s, o) { const m = super.restore(s, o); m.joy = s.joy || 0; if (s.joyKeys) m.joyKeys = s.joyKeys; return m; }
}

let cache = null;
function memory() {
  if (cache) return cache;
  const read = p => {
    const L = JSON.parse(fs.readFileSync(path.join(GAME, 'parts', p, 'listing.json'), 'utf8'));
    const m = new Uint8Array(65536);
    for (const r of L.records) if (r.b) m.set(r.b, r.a);
    return m;
  };
  const ram = read('main');
  const banks = [];
  for (let n = 0; n < 8; n++) banks.push(new Uint8Array(0x4000));
  banks[0].set(ram.subarray(0xC000)); banks[5].set(ram.subarray(0x4000, 0x8000)); banks[2].set(ram.subarray(0x8000, 0xC000));
  banks[4].set(read('bank-04').subarray(0xC000));
  return (cache = { ram, banks });
}
// The machine as the start-up leaves it at $5C4D: bank 0 paged in with the 48K ROM ($7FFD = $10),
// IM 2 with I = $FE, the interrupts off, the stack at $5C00 (work/entry.sna's registers).
function boot(opts = {}) {
  const { ram, banks } = memory();
  return new SMachine(Object.assign({ ram: ram.slice(), banks, model: 128, paging: 0x10,
    regs: { pc: START, sp: 0x5C00, i: 0xFE, im: 2, iff1: 0, iff2: 0, iy: 0x5C3A, ix: 0xA0F9 }, passAt: MAIN_LOOP,
    rom: romImage(), romRanges: ROM_RANGES }, opts));
}

// The machine as the loader hands over to the start-up ($5CFA), before the joystick menu: the
// listings' memory with what the start-up wrote over put back where it reads it again. The start-up
// copies the tails of the object pages ($82-$FF of pages $5D-$66) from $6B5C-$7047, and then
// builds its tables over part of that ($6F00-$7047) and clears the room cells $DC-$FF of pages
// $67-$6C ($6BDC-$6BFF, $6CDC-$6CFF among them), so the tails hold the only whole copy left in the
// listings: the 1,260 bytes go back from them to $6B5C (among them page $66's tail, $6682-$66FF,
// the pause, the messages' code and a table). The cells' clearing also takes the middle of the
// joystick menu's text ($6ADC-$6AFF, after the menu has printed it), which is put back from
// MENU_TEXT. The word at $83C6 (the operand the text's line feed reads) is $0000 at the
// hand-over (work/loader-entry.sna), and the menu's text writes it before reading it. Everything
// else the start-up and the menu write (the screen, the tails, the tables, the controls' code and
// operands) they write whole whatever was there.
// $6ADC-$6AFF at the hand-over: the menu's lines 2 to 4 up to "OR CURSOR" (work/loader-entry.sna),
// each line ended by $FF
const MENU_TEXT = '\xFF2.JOYSTICK 2\xFF\xFF3.KEMPSTON\xFF\xFF4.PROTEK ';
function handover(opts = {}) {
  const m = boot(Object.assign({ regs: { pc: 0x5CFA, sp: 0x5C00, i: 0xFE, im: 2, iff1: 0, iff2: 0, iy: 0x5C3A, ix: 0xA0F9 } }, opts));
  for (let k = 0; k < 1260; k++) m.ram[0x6B5C + k] = m.ram[(0x5D + Math.floor(k / 126)) << 8 | (0x82 + k % 126)];
  for (let i = 0; i < MENU_TEXT.length; i++) m.ram[0x6ADC + i] = MENU_TEXT.charCodeAt(i);
  m.ram[0x83C6] = 0; m.ram[0x83C7] = 0;
  return m;
}

// Run a machine from the start into play: fire held for a few frames once the title is up, until
// the main loop's first pass is about to begin (the program counter at passAt).
function toPlay(m, o = {}) {
  const prev = m.onPass;
  let hit = false;
  m.onPass = () => (hit = true);
  try {
    for (let i = 0; i < (o.frames || 6000) && !hit; i++) {
      m.joy = (i % 50) < 3 ? JOY.FIRE : 0;
      m.runFrames(1);
    }
  } finally { m.onPass = prev; }
  if (!hit) throw new Error('toPlay: the main loop was not reached');
  m.joy = 0; m.releaseAll();
  return m;
}

function states(filter = '') {
  if (!fs.existsSync(STATES)) return [];
  return fs.readdirSync(STATES).filter(f => f.endsWith('.json') && f.includes(filter)).sort();
}
const readState = f => JSON.parse(fs.readFileSync(path.join(STATES, f), 'utf8'));
function writeState(name, m, extra = {}) {
  fs.mkdirSync(STATES, { recursive: true });
  fs.writeFileSync(path.join(STATES, name + '.json'), JSON.stringify(Object.assign(m.save(), extra)));
}
const restore = (s, o = {}) => SMachine.restore(s, Object.assign({ passAt: MAIN_LOOP, rom: romImage(), romRanges: ROM_RANGES }, o));

const hex = (v, n = 4) => '$' + (v >>> 0).toString(16).toUpperCase().padStart(n, '0');
function makeRnd(seed) {
  let s = seed >>> 0 || 1;
  return n => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; const x = s / 4294967296; return n === undefined ? x : Math.floor(x * n); };
}

module.exports = { boot, handover, memory, EXCERPT, ROM1, toPlay, JOY, JOYKEYS, JOYKEYS_BY_MENU, SMachine, Machine, KEY, ROOT, GAME, STATES, MAIN_LOOP, START,
  states, readState, writeState, restore, hex, makeRnd, MENU_TEXT };
