'use strict';
// What the port's tests share: the machine the port is checked against (kit/c64/machine.js),
// started at the game's first instruction ($8009, cold_start) on the memory listing.json records,
// and a way to run it to a place. The game needs no byte of the machine's own: cold_start clears
// the zero page, writes every register of the video chip, the SID and CIA 1, and fills colour RAM,
// and nothing outside the cartridge image ($8000-$BFFF) is read before the game writes it (a run
// from work/entry.vsf with the rest of memory zeroed reaches the same state, frame for frame).
const path = require('path');
const GAME = path.resolve(__dirname, '../..');
const REPO = path.resolve(GAME, '../../..');
const { Machine, KEY, FRAME, LINE, LINES, loadListing } = require(path.join(REPO, 'kit/c64/machine.js'));
const { loadPort } = require('./port.js');
const PF = loadPort();

// A pass of the main program starts at main_loop ($8478), once a frame.
const PASS = 0x8478;
const ENTRY = 0x8009;
// the raster interrupt's handler, through the KERNAL's IRQ entry and $0314
const IRQS = { 0x9DBC: 'irq_band' };

function listingRam() { return loadListing(path.join(GAME, 'listing.json')); }
// The machine at cold_start, as the disk's loader hands over: the processor port $36 (the KERNAL
// and the chips in, BASIC out), interrupts off.
function boot(opts = {}) {
  return new Machine(Object.assign({ ram: listingRam(), pc: ENTRY, passAt: PASS,
    port: { dir: 0x2F, data: 0x36 }, dma: true, collide: true, vic: { regs: new Uint8Array(0x40), irq: 0 } }, opts));
}

// Run the machine until the processor is at a outside an interrupt, and stop there.
function stopAt(m, a, maxFrames = 6000) {
  const prev = m.hooks[a];
  let hit = false;
  m.hooks[a] = c => { if (m.depth) return prev ? prev(c) : false; hit = true; m.stopFlag = true; return true; };
  try { for (let f = 0; f < maxFrames && !hit; f++) m.runCycles(FRAME); }
  finally { if (prev) m.hooks[a] = prev; else delete m.hooks[a]; }
  if (!hit) throw new Error('stopAt: $' + a.toString(16) + ' not reached in ' + maxFrames + ' frames');
  return m;
}

const UP = 1, DOWN = 2, LEFT = 4, RIGHT = 8, FIRE = 16;
function rng(seed) {
  let s = seed >>> 0 || 1;
  return n => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return Math.floor(s / 4294967296 * n); };
}
const hex = (a, n = 4) => '$' + (a >>> 0).toString(16).toUpperCase().padStart(n, '0');
module.exports = { GAME, REPO, PASS, ENTRY, IRQS, KEY, FRAME, LINE, LINES, Machine, PF, listingRam, boot, stopAt, rng, hex,
  UP, DOWN, LEFT, RIGHT, FIRE };
