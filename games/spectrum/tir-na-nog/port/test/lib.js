'use strict';
// The game's side of the port's tests: the 48K Spectrum (kit/spectrum/machine.js) started where
// the loader hands over ($5E24, work/entry.sna, the system variables and the BASIC loader as the
// ROM left them), with the ROM read at run time from the emulator's own file or SkoolKit's (never
// committed); the moments of play the sessions saved in work/states; and the input that gets the
// game from the hand-over into play (1 at the options).
//   const lib = require('./lib.js');
//   const m = lib.boot();              // a machine at $5E24, passAt the pass's first call ($F507)
//   lib.toPlay(m);                     // the options passed, into play
//   const m2 = lib.restore(lib.readState(lib.states()[0]));
const path = require('path'), fs = require('fs'), cp = require('child_process');
const GAME = path.join(__dirname, '..', '..');
const ROOT = path.join(GAME, '..', '..', '..');
const { Machine, KEY, loadSna } = require(path.join(ROOT, 'kit', 'spectrum', 'machine.js'));
const STATES = path.join(GAME, 'work', 'states');
const PASS_AT = 0xF507;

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

// The machine at the hand-over, from the emulator's snapshot taken there (work/entry.sna).
function boot(opts = {}) {
  const { ram, regs } = loadSna(path.join(GAME, 'work', 'entry.sna'));
  return new Machine(Object.assign({ ram, regs, passAt: PASS_AT, rom: rom() }, opts));
}

// Run a machine from the hand-over into play: the options' 1, then on until the first pass.
function toPlay(m, o = {}) {
  m.runFrames(o.wait || 50);
  m.press(o.key || '1');
  let hit = false;
  const prev = m.onPass;
  m.onPass = () => (hit = true);
  try {
    for (let i = 0; i < 10 && !hit; i++) m.runFrames(1);
    m.releaseAll();
    for (let i = 0; i < 2000 && !hit; i++) m.runFrames(1);
  } finally { m.onPass = prev; }
  if (!hit) throw new Error('toPlay: the pass was not reached');
  return m;
}

// The hero taken to a place in another area, from play: 6 for the options, the place written in
// (the area's record copied in as select_area does, the camera set), then 1 to resume there.
function teleport(m, area, x, y, cam) {
  m.press('6'); m.runFrames(10); m.releaseAll(); m.runFrames(40);
  const w = (a, v) => { m.ram[a] = v & 255; m.ram[a + 1] = (v >> 8) & 255; };
  const rec = ((m.ram[0xE001] | m.ram[0xE002] << 8) + (area - 1) * 26) & 0xFFFF;
  for (let i = 0; i < 26; i++) m.ram[0xDFDF + i] = m.ram[rec + i];
  m.ram[0xDFDD] = area; w(0xDFC3, x); w(0xDFC5, y); m.ram[0xDFD2] = cam & 3;
  return toPlay(m, { wait: 5 });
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
const restore = (s, o = {}) => Machine.restore(s, Object.assign({ passAt: PASS_AT, rom: rom() }, o));

const hex = (v, n = 4) => '$' + (v >>> 0).toString(16).toUpperCase().padStart(n, '0');
function makeRnd(seed) {
  let s = seed >>> 0 || 1;
  return n => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; const x = s / 4294967296; return n === undefined ? x : Math.floor(x * n); };
}

module.exports = { rom, boot, toPlay, teleport, Machine, KEY, ROOT, GAME, STATES, PASS_AT,
  states, readState, writeState, restore, hex, makeRnd };
