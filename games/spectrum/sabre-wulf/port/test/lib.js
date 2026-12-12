'use strict';
// The game's side of the port's tests: the 48K Spectrum (kit/spectrum/machine.js) at the loader's
// hand-over ($6000), with the ROM read at run time from SkoolKit's own copy (never committed) and a
// Kempston joystick on port $1F. Its memory is the listing's bytes with the system variables the
// game and the ROM's interrupt use: CHARS ($5C36, the font at $3D00) and FRAMES ($5C78, as the
// loader leaves it, its middle byte $7D, which the game checks).
//   const lib = require('./lib.js');
//   const m = lib.boot();              // a machine at $6000, passAt the main loop ($99AA)
const path = require('path'), fs = require('fs'), cp = require('child_process');
const GAME = path.join(__dirname, '..', '..');
const ROOT = path.join(GAME, '..', '..', '..');
const { Machine, KEY } = require(path.join(ROOT, 'kit', 'spectrum', 'machine.js'));
const PASS_AT = 0x99AA;

// The 48K ROM: SkoolKit's copy, under tools/ or wherever pip put it (CI installs it so).
let ROMBYTES = null;
function rom() {
  if (ROMBYTES) return ROMBYTES;
  const tries = [];
  const lib = path.join(ROOT, 'tools', 'skoolkit', 'lib');
  if (fs.existsSync(lib)) for (const d of fs.readdirSync(lib)) tries.push(path.join(lib, d, 'site-packages', 'skoolkit', 'resources', '48.rom'));
  try {
    const dir = cp.execFileSync('python3', ['-c', 'import skoolkit, os; print(os.path.dirname(skoolkit.__file__))'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    if (dir) tries.push(path.join(dir, 'resources', '48.rom'));
  } catch (e) { /* no skoolkit in this python */ }
  for (const f of tries) if (fs.existsSync(f)) { ROMBYTES = new Uint8Array(fs.readFileSync(f)); break; }
  if (!ROMBYTES || ROMBYTES.length !== 0x4000) throw new Error('no 48K ROM: install SkoolKit (python3 kit/scripts/tools.py --platform spectrum get-skoolkit, or pip install skoolkit)');
  return ROMBYTES;
}

// The Kempston interface: a read with A5 low gives the stick, right, left, down, up and fire in
// bits 0 to 4, set when held.
const JOY = { RIGHT: 1, LEFT: 2, DOWN: 4, UP: 8, FIRE: 16 };
class SWMachine extends Machine {
  constructor(o) { super(o); this.joy = 0; }
  portIn(port) { return (port & 0x20) === 0 && (port & 1) ? this.joy : super.portIn(port); }
  save() { return Object.assign(super.save(), { joy: this.joy }); }
  static restore(s, o) { const m = super.restore(s, o); m.joy = s.joy || 0; return m; }
}

// The memory at the hand-over: the listing's bytes and the system variables
let cache = null;
function memory() {
  if (cache) return cache.slice();
  const m = new Uint8Array(65536);
  for (const r of JSON.parse(fs.readFileSync(path.join(GAME, 'listing.json'), 'utf8')).records) if (r.b) m.set(r.b, r.a);
  m[0x5C36] = 0x00; m[0x5C37] = 0x3C;
  m[0x5C78] = 0x34; m[0x5C79] = 0x7D; m[0x5C7A] = 0x00;
  cache = m;
  return m.slice();
}
// The machine at the hand-over: the program counter at $6000, the stack at $5FFE, IY at the system
// variables, the interrupts off in IM 1.
function boot(opts = {}) {
  const m = new SWMachine(Object.assign({ ram: memory(), regs: { pc: 0x6000, sp: 0x5FFE, iy: 0x5C3A, i: 0x3F, im: 1, iff1: 0, iff2: 0 },
    passAt: PASS_AT, rom: rom() }, opts));
  return m;
}
function restore(s, opts = {}) { return SWMachine.restore(s, Object.assign({ rom: rom() }, opts)); }

// A seeded random sequence
function makeRnd(seed) {
  let x = (seed * 2654435761) >>> 0 || 1;
  return () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; };
}

module.exports = { GAME, ROOT, PASS_AT, JOY, KEY, rom, memory, boot, restore, makeRnd, SWMachine };
