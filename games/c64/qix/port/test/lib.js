'use strict';
// What the port's tests share: the game on the kit's C64 (kit/c64/machine.js, with its timers and the
// cycles the video chip takes), started at its entry, $8000, on the listing's memory, its loads from
// the disk stood in for, and players for it.
const path = require('path');
const GAME = path.resolve(__dirname, '../..'), REPO = path.resolve(GAME, '../../..');
const { Machine, KEY, FRAME, LINE, LINES, loadListing } = require(path.join(REPO, 'kit/c64/machine.js'));
const START = 0x8000, PASS = 0x8A73;               // the start-up; the first call of level_loop's pass
const LOAD = 0xF4A5, SETNAM = 0xFFBD, SETLFS = 0xFFBA;

// The listing's memory is the title screen eight seconds after the start (../../orientation.md). Zero
// page to $07FF, the screen and the music's copy at $E000 are the start-up's to make, so they start
// empty. $02A6 is the KERNAL's PAL flag, which the start-up reads: the kit's machine is PAL, and with
// 0 there the game would skip one music frame in six as it does on NTSC.
// The title had written 24 bytes of the program by then (variables, tune order, operands): RUNTIME puts
// back what the ALIEN file on the disk holds there, and every other byte of the file is the listing's.
const RUNTIME = { 0x1550: [0], 0x16BD: [0, 0], 0x16C0: [0, 0, 0, 0, 0, 0, 0, 0], 0x1881: [0], 0x1B95: [0],
  0x1FDF: [76, 32, 138], 0x8257: [0, 0], 0x87E4: [0], 0x8836: [0], 0xB830: [0, 0, 0], 0xB895: [255] };
const FILE = loadListing(path.join(GAME, 'listing.json'));
for (const a in RUNTIME) FILE.set(RUNTIME[a], +a);
function memory() {
  const ram = FILE.slice();
  ram.fill(0, 0x02, 0x800); ram.fill(0, 0x2000, 0x4000); ram.fill(0, 0xE000, 0x10000);
  ram[0xBA] = 8; ram[0x02A6] = 1;
  return ram;
}
// The game's three loads (../../facts.md, "Build"): ALIEN after a game, the whole program again,
// whose loader jumps to $8000; SCENE after the demonstration, the title's bitmap; TAITO between
// levels, 134 bytes at $6200 that nothing runs or reads, left out. m.loads lists them by name.
// The high score ($5DF0-$5DF2) and the power-on gaps are not in ALIEN and stay as they are.
const ALIEN = [[0x0800, 0x115F], [0x1180, 0x1FE7], [0x4000, 0x5D50], [0x6000, 0xB6A7], [0xB800, 0xBC38], [0xBD00, 0xC852], [0xCA00, 0xDFFF]];
function boot(opts = {}) {
  const m = new Machine(Object.assign({ ram: memory(), pc: START, passAt: PASS, port: { dir: 0x2F, data: 0x36 }, cia: true, dma: true, sid: '6581' }, opts));
  const rts = c => { const a = m.ram[0x100 + (c.sp + 1 & 255)] | m.ram[0x100 + (c.sp + 2 & 255)] << 8; c.sp = c.sp + 2 & 255; c.pc = a + 1 & 0xFFFF; };
  let name = '';
  m.loads = [];
  m.hooks[SETNAM] = c => { name = String.fromCharCode(...m.ram.subarray(c.x | c.y << 8, (c.x | c.y << 8) + c.a)); rts(c); };
  m.hooks[SETLFS] = rts;
  m.hooks[LOAD] = c => {
    m.loads.push(name);
    if (name === 'ALIEN') { for (const [a, b] of ALIEN) m.ram.set(FILE.subarray(a, b + 1), a); c.pc = START; return; }
    if (name === 'SCENE') m.ram.set(FILE.subarray(0x6000, 0x7F40), 0x6000);
    else if (name !== 'TAITO') throw new Error('a load of ' + JSON.stringify(name));
    c.c = 0; rts(c);
  };
  return m;
}
module.exports = { GAME, REPO, START, PASS, KEY, FRAME, LINE, LINES, Machine, FILE, memory, boot };
