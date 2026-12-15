'use strict';
// The game's side of the port's tests: the 48K Spectrum (kit/spectrum/machine.js) started where the
// BASIC loader hands over to the game (RANDOMIZE USR 26888, $6908), its memory rebuilt from the
// listing with the ROM's system variables and channels as LOAD "" CODE leaves them, the ROM read at
// run time from SkoolKit's or ZEsarUX's own copy under tools/ (never committed). The game runs in
// interrupt mode 1, so the ROM's own interrupt routine runs every frame: FRAMES and the keyboard.
//   const lib = require('./lib.js');
//   const m = lib.boot();                 // a machine at $6908
//   lib.play(m, frames, seed, onFrame)    // option 1, then a seeded player
const path = require('path'), fs = require('fs'), cp = require('child_process');
const GAME = path.join(__dirname, '..', '..');
const ROOT = path.join(GAME, '..', '..', '..');
const { Machine, KEY, loadSna } = require(path.join(ROOT, 'kit', 'spectrum', 'machine.js'));
const ENTRY = 0x6908, PASS_AT = 0x7A3D;

// The 48K ROM: ZEsarUX's or SkoolKit's copy, under tools/ or wherever pip put SkoolKit (CI installs
// it so). Never committed: the page carries only the bytes the game reads (../rom-excerpt.json).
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

// The ROM's system variables and the channel table ($5C00-$5CCA) as the loader leaves them: the
// machine's state, not the game's, which the game's printing through RST $10 depends on.
const SYSVARS = 'FF0020EF0D02200D0D23050000001600010006000B000100010006001000000000000000000000000000000000000000000000000000003C4000FFCD00046954FF000A00FF0A000A070000345D0000B65CBB5CCB5C345DCA5C355D385D335D8F5D3A5D3A5D3A5D2D925C00020000000000000000B61A000035000058FF000021005B21174040E05021162117031B001B000000000000000000000000000000000000000000000000000000000000000000000769FFFFF409A8104BF409C41553810FC41552F409C4155080';
// The memory at the hand-over: the game ($6908-$FFFF) as the listing holds it, and the system
// variables. Everything else is as zeros: the screen still holds the loading picture on the
// machine, which the options screen clears before anything reads it.
let cache = null;
function memory() {
  if (cache) return cache;
  const ram = new Uint8Array(65536);
  const L = JSON.parse(fs.readFileSync(path.join(GAME, 'listing.json'), 'utf8'));
  for (const r of L.records) if (r.b) ram.set(r.b, r.a);
  for (let i = 0; i < SYSVARS.length / 2; i++) ram[0x5C00 + i] = parseInt(SYSVARS.substr(2 * i, 2), 16);
  return (cache = ram);
}
// The machine as USR 26888 leaves it at $6908: interrupts on in IM 1, IY at the system variables
// ($5C3A, as the ROM's interrupt routine needs), the stack where BASIC had it. With work/entry.sna
// present the whole of memory is taken from it instead (the loading picture included).
function boot(opts = {}) {
  const work = path.join(GAME, 'work', 'entry.sna');
  if (opts.sna !== false && fs.existsSync(work)) {
    const s = loadSna(work);
    return new Machine(Object.assign({ ram: s.ram, regs: s.regs, rom: rom(), passAt: PASS_AT }, opts));
  }
  return new Machine(Object.assign({ ram: memory().slice(), rom: rom(), passAt: PASS_AT,
    regs: { pc: ENTRY, sp: 0x68F0, iy: 0x5C3A, im: 1, iff1: 1, iff2: 1, i: 0x3F } }, opts));
}

function makeRnd(seed) {
  let s = seed >>> 0 || 1;
  return n => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; const x = s / 4294967296; return n === undefined ? x : Math.floor(x * n); };
}
// The player's moves, each a set of keys held: walk right (X) or left (Z), turn (A, S), offer
// (SPACE), pick up (Q), drop (W), select (2), go through a door (ENTER), and standing still.
const MOVES = [[], ['X'], ['X'], ['X'], ['Z'], ['Z'], ['Z'], ['A'], ['S'], ['ENTER'], ['X', 'ENTER'], ['Q'], ['W'], ['2'], ['SPACE']];
// The player: 1 at the options screen after 40 frames, then a new move every 10 to 60 frames,
// chosen by the seed (opts.moves replaces MOVES)
function player(seed, opts = {}) {
  const rnd = makeRnd(seed);
  const moves = opts.moves || MOVES;
  let next = 60;
  return (f, m) => {
    if (f < 40) return;
    if (f < 46) { m.releaseAll(); m.press(opts.option || '1'); return; }
    if (f === 46) { m.releaseAll(); return; }
    if (f >= next) {
      m.releaseAll();
      for (const key of moves[rnd(moves.length)]) m.press(key);
      next = f + 10 + rnd(51);
    }
  };
}
// A player that goes places: in the streets it walks one way for a long stretch (100 to 600
// frames), turns the camera when it stops at a street's end, and when one of the six doors in
// reach ($B182) is within the game's distance of it (fewer than 4 steps along the way it faces)
// presses ENTER, more often than not; between stretches, and often inside a room, it picks up,
// drops, selects or offers. opts.start ({ x, y, hd }) puts the player somewhere else before the
// game starts, written at the options screen into the machine and into each of opts.mirrors (a
// port's memory, which must stay the game's)
function explorer(seed, opts = {}) {
  const rnd = makeRnd(seed * 7919 + 1);
  const base = player(seed, opts);
  let hold = 0, until = 0, keys = [], last = -1;
  const ACTS = [['A'], ['S'], ['Q'], ['W'], ['2'], ['SPACE'], ['Q'], ['W']];
  return (f, m) => {
    if (f === 30 && opts.start) {
      const { x, y, hd } = opts.start;
      for (const M of [m.ram].concat(opts.mirrors || [])) {
        M[0xB15A] = x & 255; M[0xB15B] = x >> 8; M[0xB15C] = y & 255; M[0xB15D] = y >> 8;
        M[0xB160] = hd; M[0xB162] = 1; M[0xB158] = 1; M[0xB16D] = 0;
      }
    }
    if (f < 60) return base(f, m);
    const M = m.ram, w = a => M[a] | M[a + 1] << 8;
    if (hold > 0) { hold--; if (!hold) { m.releaseAll(); for (const k of keys) m.press(k); } return; }
    const pos = M[0xB160] & 1 ? w(0xB15A) : w(0xB15C);
    const inRoom = M[0xB158] !== 1;
    for (let k = 0; k < 6; k++) {
      const d = (w(0xB182 + 4 * k) - pos) & 0xFFFF;
      if (w(0xB182 + 4 * k) && (d < 4 || d > 0xFFFC) && rnd() < (inRoom ? 0.01 : 0.3)) { m.releaseAll(); m.press('ENTER'); hold = 6; return; }
    }
    // stopped at a street's end: turn the camera and walk on
    if (keys.length && f % 40 === 0) {
      if (pos === last) { m.releaseAll(); m.press(rnd() < 0.5 ? 'A' : 'S'); hold = 8; return; }
      last = pos;
    }
    if (f >= until) {
      m.releaseAll();
      if (rnd() < (inRoom ? 0.6 : 0.35)) { keys = []; for (const k of ACTS[rnd(ACTS.length)]) m.press(k); hold = 8; until = f + 8; return; }
      keys = [rnd() < 0.5 ? 'X' : 'Z'];
      for (const k of keys) m.press(k);
      until = f + (inRoom ? 10 + rnd(60) : 100 + rnd(500));
    }
  };
}
// The player's keys reach the game only outside a tick, from the pass's start at $7A3D to the wait
// for the frame at $79D7: the port reads its keys when it runs a stretch, before the game does, so a
// key the player presses part way through a tick would reach the game's read of the keys and miss
// the port's. A key pressed during a tick waits for the first frame's end after it. Returns the
// machine as the player sees it (its ram, press, release and releaseAll), and flush(), called at
// each frame's end once the player has had its turn; hooks on the lookahead copy (q.lookahead) do
// nothing
function gateKeys(m) {
  const want = new Set();
  let busy = false, dirty = false;
  const hook = (a, f) => { const prev = m.hooks[a]; m.hooks[a] = q => { if (!q.lookahead) f(); return prev ? prev(q) : false; }; };
  hook(PASS_AT, () => { busy = true; });
  hook(0x79D7, () => { busy = false; });
  const key = k => (typeof k === 'string' ? KEY[k] : k);
  return {
    get ram() { return m.ram; },
    press(k) { want.add(key(k)); dirty = true; },
    release(k) { want.delete(key(k)); dirty = true; },
    releaseAll() { want.clear(); dirty = true; },
    flush() { if (dirty && !busy) { m.keys.clear(); for (const k of want) m.keys.add(k); dirty = false; } },
  };
}
// Run a machine frames frames with the player, onFrame(f, m) after each
function play(m, frames, seed = 1, onFrame, opts) {
  const p = (opts && opts.explore ? explorer : player)(seed, opts);
  for (let f = 0; f < frames; f++) { p(f, m); m.runFrames(1); if (onFrame) onFrame(f, m); }
  return m;
}
const hex = (v, n = 4) => '$' + (v >>> 0).toString(16).toUpperCase().padStart(n, '0');
module.exports = { boot, memory, rom, play, player, explorer, gateKeys, makeRnd, Machine, KEY, ROOT, GAME, ENTRY, PASS_AT, MOVES, hex };
