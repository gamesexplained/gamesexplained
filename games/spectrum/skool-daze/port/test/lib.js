'use strict';
// The game's side of the port's tests: the 48K Spectrum (kit/spectrum/machine.js) started from the
// listing's memory where the game starts ($6900, the stack at $5CFE, the interrupts on in IM 1),
// with the ROM, whose interrupt counts FRAMES and reads the keyboard into LAST_K, and a Kempston
// joystick on port $1F; the moments of play the sessions saved in work/states.
//   const lib = require('./lib.js');
//   const m = lib.boot();              // a machine at $6900, passAt the main loop ($6767)
//   const m2 = lib.restore(lib.readState(lib.states()[0]));
// The ROM is not the game's and is never committed: it is read at run time from SkoolKit's
// resources (48.rom), installed under tools/ (kit/INSTALL.md) or by pip, as CI installs it. With
// none, lib.ROM is null and a test says it skipped, or fails when KIT_REQUIRE_TOOLS is set.
const path = require('path'), fs = require('fs');
const GAME = path.join(__dirname, '..', '..');
const ROOT = path.join(GAME, '..', '..', '..');
const { Machine, KEY } = require(path.join(ROOT, 'kit', 'spectrum', 'machine.js'));
const STATES = path.join(GAME, 'work', 'states');
const PASS_AT = 0x6767, START = 0x6900;

function findRom() {
  const lib = path.join(ROOT, 'tools/skoolkit/lib');
  const local = (fs.existsSync(lib) ? fs.readdirSync(lib) : []).filter(n => n.startsWith('python'))
    .map(n => path.join(lib, n, 'site-packages/skoolkit/resources/48.rom')).find(fs.existsSync);
  if (local) return local;
  const p = require('child_process').spawnSync('python3', ['-c', "import importlib.util,pathlib; s=importlib.util.find_spec('skoolkit'); print(pathlib.Path(s.origin).parent/'resources'/'48.rom' if s else '')"], { encoding: 'utf8' });
  const found = (p.stdout || '').trim();
  return p.status === 0 && found && fs.existsSync(found) ? found : null;
}
const ROM_PATH = findRom();
const ROM = ROM_PATH ? new Uint8Array(fs.readFileSync(ROM_PATH)) : null;
// A test that needs the ROM: with none it prints why and exits, or throws when CI requires tools.
function needRom(what) {
  if (ROM) return;
  if (process.env.KIT_REQUIRE_TOOLS) throw new Error(what + ' needs the 48K ROM from SkoolKit (48.rom)');
  console.log('SKIP: ' + what + ' needs the 48K ROM from SkoolKit (48.rom), not installed');
  process.exit(0);
}

// What the loader leaves that the listing does not hold: the ROM's system variables
// ($5C00-$5CB5: the keyboard's state, FRAMES, FLAGS) and the page of variables $7F00-$7FFF as the
// tape left it, which the game clears when it sets up a game, all but the random number routine's
// pointer ($7FFE) and the lesson index ($7FF9) it starts the first demonstration with.
const SYSVARS = 'ff000000ff000f0d0d0f050000000000010006000b000100010006001000000000000000000000000000000000000000000000000000003c4000ffcc00db5e0000000500ff0600013800004b5d4b5db65cbb5ccb5c4b5dca5c5f5d625d4a5ddb5d645d645d645d2d925c000200000000000061c2b61a000022310058ff000021005b2117c040e050211221170338003800008943ff6a73000000000000000000000000000000000000000000000000000000de5effff';
const VARS = '00dfd5ffd5d5d5dbd680fe8080ff55555050ff55000055557f01010101ff5543435567ff017165c08081bfff5f55010055ffff558080d5ff5500f000f5f555ffff030357fe5fc0c0c0c000007ffff55f570303033f7e00ff15e3ffff5820ff7effd57e00ff10ffff55d5015518faf8ffd5000100ff55d58180ff55555500ffff555faaffe0e16060ffaaaaffd5ffbc80aaaa55ff55ff540100bf557fff00a8fff0505580808080ff00ff0060555500000000405f0000000000005555000000d5d5ff00007f57000000000000000000000000ff5f000000a0fe000041ffffffffffffffffffffffffffffffffffffff81318181818181818c4000000000000002';

// The Kempston interface: port $1F reads the stick, right, left, down, up and fire in bits 0 to 4,
// set when held.
const JOY = { RIGHT: 1, LEFT: 2, DOWN: 4, UP: 8, FIRE: 16 };
class SDMachine extends Machine {
  constructor(o) { super(o); this.joy = 0; }
  portIn(port) { return (port & 0xFF) === 0x1F ? this.joy : super.portIn(port); }
  save() { return Object.assign(super.save(), { joy: this.joy }); }
  static restore(s, o) { const m = super.restore(s, o); m.joy = s.joy || 0; return m; }
}

// The game's memory at the start: the listing's bytes and what the loader left.
let cache = null;
function memory() {
  if (cache) return cache;
  const m = new Uint8Array(65536);
  for (const r of JSON.parse(fs.readFileSync(path.join(GAME, 'listing.json'), 'utf8')).records) if (r.b) m.set(r.b, r.a);
  m.set(Buffer.from(SYSVARS, 'hex'), 0x5C00);
  m.set(Buffer.from(VARS, 'hex'), 0x7F00);
  return (cache = m);
}
function boot(opts = {}) {
  needRom('the game');
  return new SDMachine(Object.assign({ ram: memory().slice(), regs: { pc: START, sp: 0x5CFE, i: 0x3F, im: 1, iff1: 1, iff2: 1, iy: 0x5C3A,
    ix: 0x80D1, a: 0x7F, f: 0x08, h: 0x5E, l: 0xFF, d: 0x5F, e: 0xFF, bc_: 0x17, de_: 0x07, hl_: 0x5D00, af_: 0x7E6D },
    passAt: PASS_AT, rom: ROM }, opts));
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
const restore = (s, o = {}) => { needRom('the game'); return SDMachine.restore(s, Object.assign({ passAt: PASS_AT, rom: ROM }, o)); };

const hex = (v, n = 4) => '$' + (v >>> 0).toString(16).toUpperCase().padStart(n, '0');
function makeRnd(seed) {
  let s = seed >>> 0 || 1;
  return n => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; const x = s / 4294967296; return n === undefined ? x : Math.floor(x * n); };
}

module.exports = { ROM, ROM_PATH, needRom, boot, memory, JOY, SDMachine, Machine, KEY, ROOT, GAME, STATES, PASS_AT, START,
  states, readState, writeState, restore, hex, makeRnd };
