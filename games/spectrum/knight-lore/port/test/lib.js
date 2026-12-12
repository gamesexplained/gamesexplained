'use strict';
// The game's side of the port's tests: the 48K Spectrum (kit/spectrum/machine.js) started from the
// listing's memory where the loader hands over ($6100), with a Kempston joystick on port $1F; the
// moments of play the sessions saved in work/states; and the input that gets the game from the
// hand-over into play (0 at the menu).
//   const lib = require('./lib.js');
//   const m = lib.boot();              // a machine at $6100, passAt the pass loop ($AFBD)
//   lib.toPlay(m);                     // the menu passed, into play
//   const m2 = lib.restore(lib.readState(lib.states()[0]));
// The game reads the ROM as noise for its sounds and its random numbers, so the machine is given
// the whole 48K ROM, read at run time from the emulator's own file or SkoolKit's (never committed).
const path = require('path'), fs = require('fs'), cp = require('child_process');
const GAME = path.join(__dirname, '..', '..');
const ROOT = path.join(GAME, '..', '..', '..');
const { Machine, KEY } = require(path.join(ROOT, 'kit', 'spectrum', 'machine.js'));
const STATES = path.join(GAME, 'work', 'states');
const PASS_AT = 0xAFBD;

let ROMBYTES = null;
function rom() {
  if (ROMBYTES) return ROMBYTES;
  const tries = [path.join(ROOT, 'tools', 'zesarux', '48.rom')];
  const skl = path.join(ROOT, 'tools', 'skoolkit', 'lib');
  if (fs.existsSync(skl)) for (const d of fs.readdirSync(skl)) tries.push(path.join(skl, d, 'site-packages', 'skoolkit', 'resources', '48.rom'));
  try {
    const dir = cp.execFileSync('python3', ['-c', 'import skoolkit, os; print(os.path.dirname(skoolkit.__file__))'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    if (dir) tries.push(path.join(dir, 'resources', '48.rom'));
  } catch (e) { /* no skoolkit in this python */ }
  for (const f of tries) if (fs.existsSync(f)) { ROMBYTES = new Uint8Array(fs.readFileSync(f)); break; }
  if (!ROMBYTES || ROMBYTES.length !== 0x4000) throw new Error('no 48K ROM: install ZEsarUX (python3 kit/scripts/tools.py --platform spectrum get-zesarux) or SkoolKit');
  return ROMBYTES;
}

// The Kempston interface: port $1F (A5 low, A0 high) reads the stick, right, left, down, up and
// fire in bits 0 to 4, set when held.
const JOY = { RIGHT: 1, LEFT: 2, DOWN: 4, UP: 8, FIRE: 16 };
class KMachine extends Machine {
  constructor(o) { super(o); this.joy = 0; }
  portIn(port) { return (port & 0x20) === 0 && (port & 1) ? this.joy : super.portIn(port); }
  save() { return Object.assign(super.save(), { joy: this.joy }); }
  static restore(s, o) { const m = super.restore(s, o); m.joy = s.joy || 0; return m; }
}

// The game's memory as the loader leaves it: the listing's bytes ($6100-$D8F2).
let cache = null;
function memory() {
  if (cache) return cache;
  const m = new Uint8Array(65536);
  for (const r of JSON.parse(fs.readFileSync(path.join(GAME, 'listing.json'), 'utf8')).records) if (r.b) m.set(r.b, r.a);
  return (cache = m);
}
// The machine at the hand-over: the program counter at $6100, the stack at $60FE, the interrupts
// off in IM 1 (work/entry.sna's registers; the game sets its own stack at once).
function boot(opts = {}) {
  return new KMachine(Object.assign({ ram: memory().slice(), regs: { pc: 0x6100, sp: 0x60FE, i: 0x3F, im: 1, iff1: 0, iff2: 0, iy: 0x5C3A, ix: 0xD900 },
    passAt: PASS_AT, rom: rom() }, opts));
}

// Run a machine from the hand-over into play: 100 frames to the menu, 0 held for 10 frames, then on
// until the pass loop's first pass is about to begin.
function toPlay(m, o = {}) {
  m.runFrames(o.wait || 100);
  m.press(o.key || '0');
  let hit = false;
  const prev = m.onPass;
  m.onPass = () => (hit = true);
  try {
    for (let i = 0; i < 10 && !hit; i++) m.runFrames(1);
    m.releaseAll();
    for (let i = 0; i < 2000 && !hit; i++) m.runFrames(1);
  } finally { m.onPass = prev; }
  if (!hit) throw new Error('toPlay: the pass loop was not reached');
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
const restore = (s, o = {}) => KMachine.restore(s, Object.assign({ passAt: PASS_AT, rom: rom() }, o));

const hex = (v, n = 4) => '$' + (v >>> 0).toString(16).toUpperCase().padStart(n, '0');
function makeRnd(seed) {
  let s = seed >>> 0 || 1;
  return n => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; const x = s / 4294967296; return n === undefined ? x : Math.floor(x * n); };
}

module.exports = { rom, boot, memory, toPlay, JOY, KMachine, Machine, KEY, ROOT, GAME, STATES, PASS_AT,
  states, readState, writeState, restore, hex, makeRnd };
