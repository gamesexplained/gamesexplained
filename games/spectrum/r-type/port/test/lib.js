'use strict';
// The game's side of the port's tests: the kit's 48K Spectrum (kit/spectrum/machine.js) with the
// ROM read at run time from SkoolKit's or ZEsarUX's own copy under tools/ (never committed), and a
// Kempston joystick on port $1F.
//   const lib = require('./lib.js');
//   const m = lib.atLevel(n)              // a machine a few seconds into level n
//   lib.play(m, frames, seed, onFrame)    // a seeded player on the Sinclair joystick keys
const path = require('path'), fs = require('fs'), cp = require('child_process');
const GAME = path.join(__dirname, '..', '..');
const ROOT = path.join(GAME, '..', '..', '..');
const WORK = path.join(GAME, 'work');
const { Machine, KEY } = require(path.join(ROOT, 'kit', 'spectrum', 'machine.js'));

let ROMBYTES = null;
function rom() {
  if (ROMBYTES) return ROMBYTES;
  const tries = [path.join(ROOT, 'tools', 'zesarux', '48.rom')];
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
class JMachine extends Machine {
  constructor(o) { super(o); this.joy = 0; }
  portIn(port) { return (port & 0xFF) === 0x1F ? this.joy : super.portIn(port); }
  save() { return Object.assign(super.save(), { joy: this.joy }); }
  static restore(s, o = {}) { const m = super.restore(s, o.rom ? o : Object.assign({ rom: rom() }, o)); m.joy = s.joy || 0; return m; }
}
function fromState(name) { return JMachine.restore(JSON.parse(fs.readFileSync(path.join(WORK, name + '.json'), 'utf8'))); }
function atLevel(n) { return fromState('level-' + n + '-play'); }
function makeRnd(seed) {
  let s = seed >>> 0 || 1;
  return n => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; const x = s / 4294967296; return n === undefined ? x : Math.floor(x * n); };
}
// The player: a new direction every 25 frames, fire held in bursts, now and then a long hold (the
// beam) and the Force key (sent off or called back). The controls are the Sinclair joystick's
// keys 6 to 0 unless ctl names others: each of left, right, down, up, fire and force a key's name
// or a Kempston bit ({ joy: n })
const SINCLAIR = { left: '6', right: '7', down: '8', up: '9', fire: '0', force: 'SPACE' };
function player(seed, ctl = SINCLAIR) {
  const rnd = makeRnd(seed);
  let vy = 0, vx = 0, hold = 0;
  return (f, m) => {
    if (f % 25 === 0) { vy = rnd() < 0.33 ? -1 : rnd() < 0.5 ? 1 : 0; vx = rnd() < 0.3 ? 1 : rnd() < 0.4 ? -1 : 0; }
    if (hold > 0) hold--; else if (rnd() < 0.004) hold = 70;
    m.releaseAll(); m.joy = 0;
    const press = c => { if (typeof c === 'object') m.joy |= c.joy; else m.press(c); };
    if (vy < 0) press(ctl.up); if (vy > 0) press(ctl.down); if (vx > 0) press(ctl.right); if (vx < 0) press(ctl.left);
    if (hold > 0 || (f & 4)) press(ctl.fire);
    if (rnd() < 0.002) press(ctl.force);
  };
}
function play(m, frames, seed = 1, onFrame, steer) {
  const p = player(seed);
  for (let f = 0; f < frames; f++) { p(f, m); if (steer) steer(f, m); m.runFrames(1); if (onFrame) onFrame(f, m); }
  return m;
}
const hex = (v, n = 4) => '$' + (v >>> 0).toString(16).toUpperCase().padStart(n, '0');
module.exports = { atLevel, fromState, rom, play, player, SINCLAIR, makeRnd, JMachine, Machine, KEY, ROOT, GAME, WORK, hex };
