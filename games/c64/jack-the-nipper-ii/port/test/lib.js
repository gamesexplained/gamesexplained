'use strict';
// What the port's tests share: the machine the port is checked against (kit/c64/machine.js, with
// the CIAs' timers, the video chip's stolen cycles, the sprite collisions and interrupts taken
// inside a handler), started at the loader's hand-over ($8010) from listing.json and
// port/handover.json alone, or from a moment of play saved in work/states (never committed); and
// the input that drives it, a joystick byte a frame.
const fs = require('fs'), path = require('path');
const GAME = path.resolve(__dirname, '../..');
const REPO = path.resolve(GAME, '../../..');
const WORK = path.join(GAME, 'work');
const STATES = path.join(WORK, 'states');
const { Machine, FRAME, loadListing } = require(path.join(REPO, 'kit/c64/machine.js'));

// A pass of the main program starts at main_loop ($8B9F).
const PASS = 0x8B9F;
const ENTRY = 0x8010;

// The machine at the hand-over: the listing's memory, and what BASIC, the KERNAL and the loader
// left that the game reads as it starts (port/handover.json, port/scripts/handover.js)
function boot(opts = {}) {
  const H = JSON.parse(fs.readFileSync(path.join(GAME, 'port/handover.json'), 'utf8'));
  const ram = loadListing(path.join(GAME, 'listing.json'));
  for (const [a, hex] of H.ram) for (let i = 0; i < hex.length / 2; i++) ram[a + i] = parseInt(hex.substr(2 * i, 2), 16);
  const m = new Machine(Object.assign({ ram, pc: H.pc, port: H.port, vic: { regs: H.vic, irq: H.vicIrq }, cia: true, collide: true, dma: true, passAt: PASS }, opts));
  m.cpu.setRegs(H.regs);
  const c = m.cia[0];
  c.lat = H.cia1.lat.slice(); c.cnt = H.cia1.cnt.slice(); c.cr = H.cia1.cr.slice(); c.mask = H.cia1.mask;
  m.pra = H.cia1.pra; m.ddra = H.cia1.ddra; m.ddrb = H.cia1.ddrb;
  m.pra2 = H.cia2.pra; m.ddra2 = H.cia2.ddra;
  return m;
}
function save(m, name, frame) {
  const s = m.save();
  s.inputFrame = frame;
  fs.mkdirSync(STATES, { recursive: true });
  fs.writeFileSync(path.join(STATES, name + '.json'), JSON.stringify(s));
  return s;
}
function readState(name) { return JSON.parse(fs.readFileSync(path.join(STATES, name.endsWith('.json') ? name : name + '.json'), 'utf8')); }
function restore(name, opts = {}) {
  const s = typeof name === 'string' ? readState(name) : name;
  const m = Machine.restore(s, Object.assign({ collide: true }, opts));
  m.inputFrame = s.inputFrame;
  return m;
}
function states(filter = '') { return fs.existsSync(STATES) ? fs.readdirSync(STATES).filter(f => f.endsWith('.json') && f.includes(filter)).sort() : []; }

// Joystick bits as the input keeps them: 1 up, 2 down, 4 left, 8 right, 16 fire (pressed = 1).
const UP = 1, DOWN = 2, LEFT = 4, RIGHT = 8, FIRE = 16;
// A scripted run: the credits for a while, fire to start, then a pattern of moves, a byte a frame.
function script(frames, seed = 1) {
  const out = new Uint8Array(frames);
  let s = seed >>> 0;
  const rnd = n => { s = (s * 1103515245 + 12345) >>> 0; return (s >>> 16) % n; };
  const moves = [RIGHT, RIGHT, RIGHT, LEFT, UP, UP | RIGHT, UP | LEFT, DOWN, DOWN | FIRE, FIRE, 0, DOWN | RIGHT, RIGHT | FIRE];
  let f = 0;
  for (; f < 120 && f < frames; f++) out[f] = 0;
  for (; f < 126 && f < frames; f++) out[f] = FIRE;
  for (; f < 140 && f < frames; f++) out[f] = 0;
  while (f < frames) {
    const mv = moves[rnd(moves.length)], n = 4 + rnd(40);
    for (let i = 0; i < n && f < frames; i++) out[f++] = mv;
  }
  return out;
}

const hex = (a, n = 4) => '$' + (a >>> 0).toString(16).toUpperCase().padStart(n, '0');
module.exports = { GAME, REPO, WORK, STATES, PASS, ENTRY, FRAME, Machine, boot, save, readState, restore, states, script, hex, UP, DOWN, LEFT, RIGHT, FIRE };
