'use strict';
// The game's side of the port's tests: the 48K Spectrum (kit/spectrum/machine.js) started from the
// listing's memory where the security check hands over ($8000), with a Kempston joystick on port
// $1F; the moments of play saved in work/states; and the input that takes the game from the
// hand-over into flight.
//   const lib = require('./lib.js');
//   const m = lib.boot();              // a machine at $8000, passAt the flight loop ($805E)
//   lib.toFlight(m);                   // title, reports, arming, take-off: at the flight loop
//   const m2 = lib.restore(lib.readState(lib.states()[0]));
const path = require('path'), fs = require('fs');
const GAME = path.join(__dirname, '..', '..');
const ROOT = path.join(GAME, '..', '..', '..');
const { Machine, KEY, loadSna } = require(path.join(ROOT, 'kit', 'spectrum', 'machine.js'));
const STATES = path.join(GAME, 'work', 'states');
const PASS_AT = 0x805E;

// The ROM's bytes the game reads (rom-excerpt.json): the machine holds those and stops on a read of
// any other byte of the ROM.
const EXCERPT = JSON.parse(fs.readFileSync(path.join(GAME, 'rom-excerpt.json'), 'utf8'));
const ROM = Uint8Array.from(Buffer.from(EXCERPT.hex, 'hex'));
const ROM_RANGES = [[EXCERPT.from, EXCERPT.from + ROM.length]];
const romImage = () => { const r = new Uint8Array(0x4000); r.set(ROM, EXCERPT.from); return r; };

// The Kempston interface: port $1F reads right, left, down, up and fire in bits 0 to 4, set when held.
const JOY = { RIGHT: 1, LEFT: 2, DOWN: 4, UP: 8, FIRE: 16 };
class AMachine extends Machine {
  constructor(o) { super(o); this.joy = 0; }
  portIn(port) { return (port & 0xFF) === 0x1F ? this.joy : super.portIn(port); }
  save() { return Object.assign(super.save(), { joy: this.joy }); }
  static restore(s, o) { const m = super.restore(s, o); m.joy = s.joy || 0; return m; }
}

// The game's memory as the security check leaves it: the listing's bytes, or, before there is a
// listing, the hand-over snapshot in work/.
let cache = null;
function memory() {
  if (cache) return cache;
  const L = path.join(GAME, 'listing.json');
  const m = new Uint8Array(65536);
  if (fs.existsSync(L)) {
    for (const r of JSON.parse(fs.readFileSync(L, 'utf8')).records) if (r.b) m.set(r.b, r.a);
  } else {
    m.set(loadSna(path.join(GAME, 'work', 'entry.sna')).ram.subarray(0x4000), 0x4000);
  }
  return (cache = m);
}
// The machine at the hand-over: the program counter at $8000, the stack at $FFF0, the interrupts
// off (the security check's DI); the game sets its own interrupt at once ($8301).
function boot(opts = {}) {
  return new AMachine(Object.assign({ ram: memory().slice(), regs: { pc: 0x8000, sp: 0xFFF0, i: 0x3F, im: 1, iff1: 0, iff2: 0, iy: 0x5C3A },
    passAt: PASS_AT, rom: romImage(), romRanges: ROM_RANGES }, opts));
}

// Run until the program counter reaches one of the addresses (a hook), at most n frames.
function runTo(m, addrs, n = 3000) {
  let hit = null;
  const saved = {};
  for (const a of addrs) { saved[a] = m.hooks[a]; m.hooks[a] = () => { hit = a; return true; }; }
  try { for (let i = 0; i < n && hit === null; i++) m.runFrames(1); }
  finally { for (const a of addrs) { if (saved[a]) m.hooks[a] = saved[a]; else delete m.hooks[a]; } }
  return hit;
}
// Hold keys for some frames, then let go for some.
function tap(m, keys, down = 6, up = 6) {
  m.releaseAll(); for (const k of [].concat(keys)) m.press(k);
  m.runFrames(down); m.releaseAll(); m.runFrames(up);
}
// Hold a key until cond() holds, at most max frames; false if it never did.
function holdUntil(m, keys, cond, max = 200) {
  m.releaseAll(); for (const k of [].concat(keys)) m.press(k);
  for (let i = 0; i < max; i++) { m.runFrames(1); if (cond()) { m.releaseAll(); return true; } }
  m.releaseAll(); return false;
}
// Press a key until the program counter reaches addr (a screen that waits for fire), at most max tries.
function pressUntil(m, key, addr, max = 20) {
  for (let i = 0; i < max; i++) {
    m.press(key); const h = runTo(m, [addr], 10); m.releaseAll();
    if (h !== null || runTo(m, [addr], 20) !== null) return true;
  }
  return false;
}
// From the hand-over into flight: the title tune stopped with SPACE (the title then takes it as fire
// on CONTROL, $6A9A = 1), KEYBOARD chosen there, START GAME (7, then 0); the intelligence map
// ($73CD), the status report ($7838) and the arming screen ($8AF5) each reached with 0; the stores
// filled to o.arm (cannon magazines, ASRAAMs, Mavericks, fuel units), then 0 for take-off. Stops at
// the flight loop's first pass ($805E).
function toFlight(m, o = {}) {
  if (m.hooks === undefined) m.hooks = {};
  m.runFrames(30); m.press('SPACE');
  if (runTo(m, [0x7125], 400) === null) throw new Error('toFlight: the title tune went on');
  m.releaseAll(); m.runFrames(30);
  tap(m, '0', 6, 30); tap(m, '7', 6, 30);
  m.press('0'); const h = runTo(m, [0x801C], 60); m.releaseAll();
  if (h === null) throw new Error('toFlight: START GAME not reached');
  if (!pressUntil(m, '0', 0x73CD) || !pressUntil(m, '0', 0x7838) || !pressUntil(m, '0', 0x8AF5)) throw new Error('toFlight: the arming screen not reached');
  const want = o.arm || [6, 4, 3, 20];
  for (let s = 0; s < 4; s++) {
    const a = s < 3 ? 0xFF36 + s : 0xFF21;
    while (m.ram[a] < want[s]) { const v = m.ram[a]; if (!holdUntil(m, '8', () => m.ram[a] !== v, 60)) break; m.runFrames(2); }
    const sel = m.ram[0x8C8B]; holdUntil(m, '6', () => m.ram[0x8C8B] !== sel, 60); m.runFrames(2);
  }
  m.press('0'); runTo(m, [0x8B48], 100); m.releaseAll();
  if (runTo(m, [PASS_AT], 600) === null) throw new Error('toFlight: the flight loop was not reached');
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
const restore = (s, o = {}) => AMachine.restore(s, Object.assign({ passAt: PASS_AT, rom: romImage(), romRanges: ROM_RANGES }, o));

const hex = (v, n = 4) => '$' + (v >>> 0).toString(16).toUpperCase().padStart(n, '0');
function makeRnd(seed) {
  let s = seed >>> 0 || 1;
  return n => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; const x = s / 4294967296; return n === undefined ? x : Math.floor(x * n); };
}

module.exports = { EXCERPT, ROM, ROM_RANGES, boot, memory, runTo, tap, holdUntil, pressUntil, toFlight, JOY, AMachine, Machine, KEY, ROOT, GAME, STATES, PASS_AT,
  states, readState, writeState, restore, hex, makeRnd };
