'use strict';
// What the port's tests share: the machine the port is checked against (kit/c64/machine.js),
// started at the game's first instruction ($6499, the SYS target) with the memory listing.json
// records and the few bytes of the machine's own the game reads; the KERNAL routine it calls,
// which the kit holds no ROM for; and a way to run the machine to a place.
const path = require('path');
const GAME = path.resolve(__dirname, '../..');
const REPO = path.resolve(GAME, '../../..');
const { Machine, KEY, FRAME, LINE, LINES, loadListing } = require(path.join(REPO, 'kit/c64/machine.js'));
const { loadPort } = require('./port.js');
const PP = loadPort();

// A pass of the main program starts at main_loop ($C000), once a frame.
const PASS = 0xC000;

// The machine's own bytes the game reads, as they stand when it starts (work/entry.vsf, saved at
// $6499 after the load and SYS): the screen's page ($0288) and the cursor's colour ($0286), which
// the KERNAL's clear screen uses, and the stack page's bytes the falling bird's tone reads
// ($0064 plus the frame, bird_fall_tone): the pattern VICE powers its RAM on with.
const MACHINE_BYTES = { 0x0286: 0x06, 0x0288: 0x04, 0x012C: 0xFF, 0x013B: 0xFF, 0x013C: 0xFF, 0x013D: 0xFF, 0x013E: 0x00, 0x013F: 0x00 };

// The KERNAL's CHROUT ($FFD2), which the game calls once, with CHR$(147) (game_start, $5E5F):
// core.js's clearScreen, with about the ROM's cycles. And entry's loop at $64A5, which reads the
// KERNAL's CBM80 signature at $FD10 and writes it nowhere: A is reloaded after each read, so the
// hook passes over the loop with its cycles and leaves A, X and the flags as it would.
const CLEAR_CYCLES = 20000;
const HOOKS = {
  0x64A5: c => {
    c.a = c.m[0x8008]; c.x = 6; c.z = 1; c.c = 1; c.n = 0;
    c.cycles += 6 * 15 - 1; c.pc = 0x64B0; return false;
  },
  0xFFD2: c => {
    if ((c.a & 0xFF) === 0x93) PP.clearScreen({ M: c.m, colourWrite: (i, v) => c.io.write(0xD800 + i, v, c) });
    c.cycles += CLEAR_CYCLES;
    c.rts(); return false;
  },
};
function hook(m) { Object.assign(m.hooks, HOOKS); return m; }

function listingRam() {
  const ram = loadListing(path.join(GAME, 'listing.json'));
  for (const [a, v] of Object.entries(MACHINE_BYTES)) ram[+a] = v;
  return ram;
}
// The video chip as the loader and BASIC leave it (work/entry.vsf): the screen on, 25 rows, the
// character set at $1000 of bank 0, blue border and background.
const VIC = new Uint8Array(0x40);
Object.assign(VIC, { 0x11: 0x1B, 0x16: 0x08, 0x18: 0x14, 0x20: 0x06, 0x21: 0x06, 0x22: 0x01, 0x23: 0x02, 0x24: 0x03,
  0x25: 0x04, 0x27: 0x01, 0x28: 0x02, 0x29: 0x03, 0x2A: 0x04, 0x2B: 0x05, 0x2C: 0x06, 0x2D: 0x07, 0x2E: 0x0C });
function boot(opts = {}) {
  return hook(new Machine(Object.assign({ ram: listingRam(), pc: 0x6499, passAt: PASS,
    port: { dir: 0x2F, data: 0x37 }, dma: true, collide: true, vic: { regs: VIC, irq: 0 } }, opts)));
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

const hex = (a, n = 4) => '$' + (a >>> 0).toString(16).toUpperCase().padStart(n, '0');
module.exports = { GAME, REPO, PASS, HOOKS, MACHINE_BYTES, KEY, FRAME, LINE, LINES, Machine, PP, listingRam, boot, hook, stopAt, hex };
