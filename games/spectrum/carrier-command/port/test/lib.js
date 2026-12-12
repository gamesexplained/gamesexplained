'use strict';
// The game's side of the port's tests: the Spectrum 128 (kit/spectrum/machine.js, model 128)
// started where the tape's loader hands over ($84D0), with every bank as the loader leaves it; the
// moments of play the sessions saved in work/states; and the input that gets the game from the
// hand-over into play (the manual's word, read from the game's own pointer, then A for the action
// game).
//   const lib = require('./lib.js');
//   const m = lib.boot();              // a machine at $84D0, passAt the main loop ($8715)
//   lib.toPlay(m);                     // the word answered, the action game chosen, into play
//   const m2 = lib.restore(lib.readState(lib.states()[0]));
const path = require('path'), fs = require('fs');
const GAME = path.join(__dirname, '..', '..');
const ROOT = path.join(GAME, '..', '..', '..');
const { Machine, KEY, loadSna } = require(path.join(ROOT, 'kit', 'spectrum', 'machine.js'));
const STATES = path.join(GAME, 'work', 'states');
const PASS_AT = 0x8715;

// The 128's ROMs, from the emulator's own file (tools/, never committed): the game pages in ROM 1,
// the 48K BASIC ROM, and reads its character set to print.
const ROM_FILE = path.join(ROOT, 'tools', 'zesarux', '128.rom');
let romCache = null;
const romImage = () => romCache || (romCache = Uint8Array.from(fs.readFileSync(ROM_FILE)));

// The game's memory as the loader leaves it: each bank's 16 KB, from the hand-over snapshot in
// work/ (the listings' bytes once every part has one).
let cache = null;
function memory() {
  if (cache) return cache;
  const s = loadSna(path.join(GAME, 'work', 'entry.sna'));
  return (cache = s);
}
// The machine at the hand-over: the program counter at $84D0, bank 0 paged in with the 48K ROM.
function boot(opts = {}) {
  const s = memory();
  return new Machine(Object.assign({ model: 128, ram: s.ram.slice(), banks: s.banks.map(b => b.slice()), paging: s.paging,
    regs: Object.assign({}, s.regs, { pc: 0x84D0 }), border: s.border, passAt: PASS_AT, rom: romImage() }, opts));
}

// The manual's word the protection asks for: the pointer at $C176 in bank 7 names its letters,
// ending with 0.
function answer(m) {
  const b7 = m.bank(7), ptr = b7[0x0176] | b7[0x0177] << 8;
  let w = '';
  for (let a = ptr; b7[a - 0xC000]; a++) w += String.fromCharCode(b7[a - 0xC000]);
  return w;
}

// Run a machine from the hand-over into play: wait for the protection's key loop ($C15A, bank 7
// paged in), type the word, each letter held 6 frames and let go 10, then ENTER; at the title, A
// for the action game; until the main loop's first pass is about to begin.
function toPlay(m, o = {}) {
  let prompt = false;
  const prev = m.hooks[0xC15A];
  m.hooks[0xC15A] = q => { if (q.mem && q.mem.paged === 7) prompt = true; return prev ? prev(q) : false; };
  try {
    for (let i = 0; i < 3000 && !prompt; i++) m.runFrames(1);
    if (!prompt) throw new Error('toPlay: no protection prompt');
  } finally { if (prev) m.hooks[0xC15A] = prev; else delete m.hooks[0xC15A]; }
  const word = o.word || answer(m);
  const seq = [];
  for (const ch of word) seq.push([ch === ' ' ? 'SPACE' : ch, 6], [null, 10]);
  seq.push(['ENTER', 6], [null, 300], [o.game || 'A', 10], [null, 2]);
  let hit = false;
  const prevPass = m.onPass;
  m.onPass = () => (hit = true);
  try {
    for (const [k, n] of seq) {
      m.releaseAll(); if (k) m.press(k);
      for (let i = 0; i < n && !hit; i++) m.runFrames(1);
      if (hit) break;
    }
    m.releaseAll();
    for (let i = 0; i < 1500 && !hit; i++) m.runFrames(1);
  } finally { m.onPass = prevPass; }
  if (!hit) throw new Error('toPlay: the main loop was not reached');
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
const restore = (s, o = {}) => Machine.restore(s, Object.assign({ passAt: PASS_AT, rom: romImage() }, o));

const hex = (v, n = 4) => '$' + (v >>> 0).toString(16).toUpperCase().padStart(n, '0');
function makeRnd(seed) {
  let s = seed >>> 0 || 1;
  return n => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; const x = s / 4294967296; return n === undefined ? x : Math.floor(x * n); };
}

module.exports = { romImage, boot, memory, answer, toPlay, Machine, KEY, ROOT, GAME, STATES, PASS_AT,
  states, readState, writeState, restore, hex, makeRnd };
