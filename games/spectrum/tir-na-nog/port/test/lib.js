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

// The tape for the options' save and load: the files the game saved, by their 17-byte headers.
// SA-BYTES ($04C6) and LD-BYTES ($0562), where the game enters them, stand in for the cassette:
// each block takes half a second with the interrupts off, as the port's (P.TAPE_T, d-text.js).
// SPACE held saves nothing; a load of a file the tape does not have runs the ROM's own LD-BYTES
// on a silent tape, which waits for SPACE.
const TAPE_T = 25 * 69888;
class Tape {
  constructor(saves = {}) { this.saves = saves; this.head = null; this.log = []; this.copy = false; }
  static key(h) { return Buffer.from(h).toString('hex'); }
  find(h) { return this.saves[Tape.key(h)] || null; }
  save(flag, bytes) {
    if (this.copy) return;
    if (flag === 0) { this.head = Uint8Array.from(bytes); return; }
    this.saves[Tape.key(this.head)] = { header: this.head, bytes: Uint8Array.from(bytes) };
    this.log.push('saved ' + String.fromCharCode(...this.head.subarray(1, 11)).trim());
  }
  shadow() { const t = new Tape(this.saves); t.copy = true; t.head = this.head; return t; }
}
class TNMachine extends Machine {
  constructor(o) {
    super(Object.assign({}, o, { hooks: Object.assign({ 0x04C6: m => m.saBytes(), 0x0562: m => m.ldBytes() }, o.hooks || {}) }));
    this.tape = o.tape || new Tape(); this.want = null;
  }
  get space() { return this.keys.has(KEY.SPACE); }
  saBytes() {
    const c = this.cpu, ix = c.ix, de = c.d << 8 | c.e;
    const ok = !this.space;
    if (ok) this.tape.save(c.a, this.ram.slice(ix, ix + de));
    c.f = ok ? c.f | 1 : c.f & ~1;
    c.iff1 = c.iff2 = 0; c.tstates += TAPE_T;
    this.ret();
  }
  ldBytes() {
    const c = this.cpu, ix = c.ix, de = c.d << 8 | c.e, flag = c.a_;
    const f = flag === 0 ? this.tape.find(this.ram.slice(0x8EAF, 0x8EAF + 17)) : this.want && { bytes: this.want };
    if (!f || this.space) return false;
    if (flag === 0) { for (let i = 0; i < 17; i++) c.wr((ix + i) & 0xFFFF, f.header[i]); this.want = f.bytes; }
    else { for (let i = 0; i < Math.min(de, this.want.length); i++) c.wr((ix + i) & 0xFFFF, this.want[i]); this.want = null; }
    c.f |= 1;
    c.iff1 = c.iff2 = 0; c.tstates += TAPE_T;
    this.ret();
  }
  save() { return Object.assign(super.save(), { tape: this.tape, want: this.want }); }
  static restore(s, o = {}) {
    const m = super.restore(s, o);
    m.tape = s.tape && s.tape.shadow ? s.tape.shadow() : new Tape(); m.want = s.want || null;
    return m;
  }
}

// The machine at the hand-over, from the emulator's snapshot taken there (work/entry.sna).
function boot(opts = {}) {
  const { ram, regs } = loadSna(path.join(GAME, 'work', 'entry.sna'));
  return new TNMachine(Object.assign({ ram, regs, passAt: PASS_AT, rom: rom() }, opts));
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
function teleport(m, area, x, y, cam, o = {}) {
  m.press('6'); m.runFrames(10); m.releaseAll(); m.runFrames(40);
  const w = (a, v) => { m.ram[a] = v & 255; m.ram[a + 1] = (v >> 8) & 255; };
  const rec = ((m.ram[0xE001] | m.ram[0xE002] << 8) + (area - 1) * 26) & 0xFFFF;
  for (let i = 0; i < 26; i++) m.ram[0xDFDF + i] = m.ram[rec + i];
  m.ram[0xDFDD] = area; w(0xDFC3, x); w(0xDFC5, y); m.ram[0xDFD2] = cam & 3;
  if (o.give) give(m, o.give);
  return toPlay(m, { wait: 5 });
}

// The same, through a door: the place, then the door's record taken as the one exits found
// ($89DE, walking right, $89DC 1) and $E004 2, so that the first pass goes through it, the hero
// in the pose he has there (1, facing right).
// give: objects (by shape) taken off the areas' lists and put on the head of the carried list.
function teleportDoor(m, area, door, o = {}) {
  m.press('6'); m.runFrames(10); m.releaseAll(); m.runFrames(40);
  const w = (a, v) => { m.ram[a] = v & 255; m.ram[a + 1] = (v >> 8) & 255; };
  const rec = ((m.ram[0xE001] | m.ram[0xE002] << 8) + (area - 1) * 26) & 0xFFFF;
  for (let i = 0; i < 26; i++) m.ram[0xDFDF + i] = m.ram[rec + i];
  m.ram[0xDFDD] = area; w(0xDFC3, 2 * m.ram[door]); w(0xDFC5, 2 * m.ram[door + 1]);
  m.ram[0xDFD2] = o.cam || 0;
  w(0x89DE, door); m.ram[0x89DC] = 1; m.ram[0x89DD] = (m.ram[0xDFD2] + m.ram[0xDFE9]) & 3;
  m.ram[0xE004] = 2; m.ram[0xDFBD] = 1; m.ram[0xDFD4] = 1;
  if (o.give) give(m, o.give);
  return toPlay(m, { wait: 5 });
}
function give(m, shapes) {
  const r = a => m.ram[a] | m.ram[a + 1] << 8, w = (a, v) => { m.ram[a] = v & 255; m.ram[a + 1] = (v >> 8) & 255; };
  for (const shape of shapes) {
    let found = 0;
    for (let n = 0; n < 23 && !found; n++) {
      let prev = (r(r(0xE001) + n * 26 + 8) - 4) & 0xFFFF;
      for (let k = 0; k < 200; k++) {
        const ix = r(prev + 4);
        if (!ix) break;
        if (m.ram[ix + 2] === shape) { w(prev + 4, r(ix + 4)); found = ix; break; }
        prev = ix;
      }
    }
    if (!found) throw new Error('give: no object of shape ' + shape.toString(16));
    w(found + 4, r(0xDFC7)); w(0xDFC7, found);
    m.ram[0xDFC9]++; m.ram[0xDFCA] = 0;
  }
}

function states(filter = '') {
  if (!fs.existsSync(STATES)) return [];
  return fs.readdirSync(STATES).filter(f => f.endsWith('.json') && f.includes(filter)).sort();
}
const readState = f => JSON.parse(fs.readFileSync(path.join(STATES, f), 'utf8'));
function writeState(name, m, extra = {}) {
  fs.mkdirSync(STATES, { recursive: true });
  const st = m.save();
  delete st.tape; delete st.want;
  fs.writeFileSync(path.join(STATES, name + '.json'), JSON.stringify(Object.assign(st, extra)));
}
const restore = (s, o = {}) => TNMachine.restore(s, Object.assign({ passAt: PASS_AT, rom: rom() }, o));

const hex = (v, n = 4) => '$' + (v >>> 0).toString(16).toUpperCase().padStart(n, '0');
function makeRnd(seed) {
  let s = seed >>> 0 || 1;
  return n => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; const x = s / 4294967296; return n === undefined ? x : Math.floor(x * n); };
}

module.exports = { teleportDoor, give, Tape, TNMachine, TAPE_T, rom, boot, toPlay, teleport, Machine, KEY, ROOT, GAME, STATES, PASS_AT,
  states, readState, writeState, restore, hex, makeRnd };
