'use strict';
// The game's side of the port's tests: the 48K Spectrum (kit/spectrum/machine.js) started where the
// loader hands over ($6075), with the ROM read at run time from SkoolKit's own copy (never
// committed) and a cassette in place of the ROM's tape routines: SA-BYTES ($04C2) and LD-BYTES
// ($0556), which the game calls to save, verify and load its state. No ZX Printer is attached: the
// ROM's COPY-BUFF finds none and only clears the printer buffer, as on a Spectrum without one.
// The moments of play the sessions saved are in work/states.
//   const lib = require('./lib.js');
//   const m = lib.boot();              // a machine at $6075, the game's memory from listing.json
//   const m2 = lib.restore(lib.readState(lib.states()[0]));
const path = require('path'), fs = require('fs'), cp = require('child_process');
const GAME = path.join(__dirname, '..', '..');
const ROOT = path.join(GAME, '..', '..', '..');
const { Machine, KEY, loadSna } = require(path.join(ROOT, 'kit', 'spectrum', 'machine.js'));
const STATES = path.join(GAME, 'work', 'states');
// get_key: every read of the keyboard is a checkpoint
const GET_KEY = 0xFD6A;
// look: a pass starts each time the view is drawn
const PASS_AT = 0x6283;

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

// The system variables as the BASIC loader leaves them at the hand-over ($5C00-$5CAF): the ROM's
// keyboard state, its repeat delays, FLAGS, FRAMES and the rest, and below $5C35 the loader's
// stack. They are the machine's, not the game's, and the port starts from the same.
const SYSVARS = 'ff0020ef0d05200d0d23050000000000010006000b00010001000600100000000000000000000000000000000000000000a30f756000003c4000ffcd0054ff54ff006400ff640002380000ef5c0000b65cbb5ccb5cef5cca5cf05cf35cee5c285df55cf55cf55c2d925c00020000000000000000b61a000032000058ff000021005b21178040e05021142117033800380000000000000000000000000000000000000000000000000000000000000000';

// The game's bytes, from its listing ($5CB0-$FFFF).
let LISTING = null;
function listing() {
  if (!LISTING) {
    const M = new Uint8Array(65536);
    for (const r of JSON.parse(fs.readFileSync(path.join(GAME, 'listing.json'), 'utf8')).records) if (r.b) M.set(r.b, r.a);
    LISTING = M;
  }
  return LISTING;
}
// The memory at the hand-over: the game as its listing holds it, the system variables, and a blank
// screen and printer buffer (the loading picture and the loader there are not the game's, and the
// game draws over the one and builds its text in the other).
function memory() {
  const M = new Uint8Array(65536);
  M.set(listing().subarray(0x5CB0), 0x5CB0);
  M.set(Buffer.from(SYSVARS, 'hex'), 0x5C00);
  return M;
}

// The cassette: the one block the game saves (flag $FF, 6,290 bytes from $676E), which every load
// and verify after it plays, as a player who rewinds the tape to it each time. block is null until
// a save.
class Tape {
  constructor(block = null) { this.block = block ? { flag: block.flag, bytes: Uint8Array.from(block.bytes) } : null; }
  next() { return this.block; }
  save(flag, bytes) { this.block = { flag, bytes: Uint8Array.from(bytes) }; }
  save_() { return { block: this.block && { flag: this.block.flag, bytes: Buffer.from(this.block.bytes).toString('base64') } }; }
  static from(s) { return new Tape(s.block && { flag: s.block.flag, bytes: Buffer.from(s.block.bytes, 'base64') }); }
}

// SA-BYTES and LD-BYTES as the game calls them: IX the address, DE the length, A the flag; LD-BYTES
// loads with the carry set and verifies with it clear. Each returns with the carry set when it
// worked, the border put back from BORDCR as SA/LD-RET does, and the interrupts on. A load or a
// verify before any save would wait in the ROM's loop for a tape that never plays; the tests never
// ask for one, and stop if they do.
function tapeHook(m, at) {
  const cpu = m.cpu, tape = m.tape;
  const ix = cpu.ix, de = cpu.d << 8 | cpu.e;
  let ok;
  if (at === 0x04C2) {
    tape.save(cpu.a, m.ram.slice(ix, ix + de));
    ok = true;
  } else {
    const b = tape.next();
    if (!b) throw new Error('LD-BYTES with no saved game on the tape');
    const load = cpu.f & 1;
    ok = b.flag === cpu.a && b.bytes.length === de;
    if (b.flag === cpu.a) {
      const k = Math.min(de, b.bytes.length);
      for (let i = 0; i < k; i++) {
        const a = (ix + i) & 0xFFFF;
        if (load) { if (a >= 0x4000) m.ram[a] = b.bytes[i]; }
        else if (m.ram[a] !== b.bytes[i]) { ok = false; break; }
      }
    }
  }
  m.portOut(0xFE, (m.ram[0x5C48] >> 3) & 7);
  cpu.iff1 = cpu.iff2 = 1;
  cpu.f = ok ? cpu.f | 1 : cpu.f & ~1;
  m.ret();
}

class LMachine extends Machine {
  constructor(o) {
    super(o);
    this.tape = o.tape || new Tape();
    for (const at of [0x04C2, 0x0556]) {
      const prev = this.hooks[at];
      if (prev && prev.tape) continue;
      const h = mm => { if (prev && prev(mm) === true) return true; return tapeHook(mm, at); };
      h.tape = true;
      this.hooks[at] = h;
    }
  }
  save() { return Object.assign(super.save(), { tape: this.tape.save_() }); }
}
const baseRestore = Machine.restore;
LMachine.restore = function (s, o = {}) {
  const m = baseRestore.call(this, s, o);
  m.tape = s.tape ? Tape.from(s.tape) : new Tape();
  return m;
};

// The machine at the hand-over: $6075, the stack at $5C35 (the loader's, inside the system
// variables), IM 1 with I = $3F and the interrupts on, IY = $5C3A, the border white.
function boot(opts = {}) {
  return new LMachine(Object.assign({ ram: memory(), regs: { pc: 0x6075, sp: 0x5C35, i: 0x3F, im: 1, iff1: 1, iff2: 1, iy: 0x5C3A, ix: 0xFFFF },
    passAt: PASS_AT, rom: rom(), border: 7 }, opts));
}
const restore = (s, o = {}) => LMachine.restore(s, Object.assign({ passAt: PASS_AT, rom: rom() }, o));

function states(filter = '') {
  if (!fs.existsSync(STATES)) return [];
  return fs.readdirSync(STATES).filter(f => f.endsWith('.json') && f.includes(filter)).sort();
}
const readState = f => JSON.parse(fs.readFileSync(path.join(STATES, f), 'utf8'));
function writeState(name, m, extra = {}) {
  fs.mkdirSync(STATES, { recursive: true });
  fs.writeFileSync(path.join(STATES, name + '.json'), JSON.stringify(Object.assign(m.save(), extra)));
}

const hex = (v, n = 4) => '$' + (v >>> 0).toString(16).toUpperCase().padStart(n, '0');
function makeRnd(seed) {
  let s = seed >>> 0 || 1;
  return n => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; const x = s / 4294967296; return n === undefined ? x : Math.floor(x * n); };
}

module.exports = { rom, listing, memory, SYSVARS, Tape, boot, restore, LMachine, Machine, KEY, loadSna, ROOT, GAME, STATES,
  PASS_AT, GET_KEY, states, readState, writeState, hex, makeRnd };
