'use strict';
// A self-test of kit/c64/machine.js (#1156): a raster interrupt whose handler resets the stack and
// jumps to a restart in the main program, never returning, as a game that restarts from RESTORE
// does. The interrupt is over at the handler's TXS, whichever way it moves the stack pointer: up
// to $FF, above the handler's frame, or down to $00, where the next push wraps to $01FF and which
// a test of "above the frame" reads as a deeper push. A handler that sets the pointer back to
// where it stood within its frame (TSX, STX, pushes, LDX, TXS) is still under way until its RTI.
// Exits 1 on any failure. node kit/c64/test_machine_stack_reset.js
const { Machine } = require('./machine.js');
let fails = 0;
const check = (what, ok, detail = '') => { if (!ok) fails++; console.log(ok ? 'ok  ' : 'FAIL', what, ok ? '' : detail); };

const START = [0x78,                   // sei
  0xA9, 0x35, 0x85, 0x01,              // lda #$35 : sta $01         the I/O in, no ROMs
  0xA9, 0x00, 0x8D, 0xFE, 0xFF,        // lda #$00 : sta $FFFE
  0xA9, 0x11, 0x8D, 0xFF, 0xFF,        // lda #$11 : sta $FFFF       the handler at $1100
  0xA9, 0x40, 0x8D, 0x12, 0xD0,        // lda #$40 : sta $D012       line 64
  0xAD, 0x11, 0xD0, 0x29, 0x7F, 0x8D, 0x11, 0xD0,   // lda $D011 : and #$7F : sta $D011
  0xA9, 0x01, 0x8D, 0x1A, 0xD0,        // lda #$01 : sta $D01A       the raster's interrupt on
  0xA2, 0xF0, 0x9A,                    // ldx #$F0 : txs             the main program's stack
  0x58,                                // cli
  0x4C, 0x40, 0x10];                   // jmp main
const MAIN = [0xEE, 0x00, 0x20, 0x4C, 0x40, 0x10];          // $1040 main: inc $2000 : jmp main
const RESTART = [0xEE, 0x50, 0x20, 0x58, 0x4C, 0x40, 0x10]; // $1080 restart: inc $2050 : cli : jmp main
const ACK = [0xA9, 0xFF, 0x8D, 0x19, 0xD0];                  // lda #$FF : sta $D019
const HANDLERS = {
  // the stack set to $00 or $FF and a jump to the restart: 17 cycles from the take to the TXS's end
  down: [...ACK, 0xA2, 0x00, 0x9A, 0x4C, 0x80, 0x10],
  up: [...ACK, 0xA2, 0xFF, 0x9A, 0x4C, 0x80, 0x10],
  // the pointer saved, two pushes, the pointer put back, then the RTI
  within: [...ACK, 0xBA, 0x8E, 0x20, 0x20, 0x48, 0x48, 0xAE, 0x20, 0x20, 0x9A, 0x40],
};

function run(kind) {
  const ram = new Uint8Array(65536);
  ram.set(START, 0x1000); ram.set(MAIN, 0x1040); ram.set(RESTART, 0x1080); ram.set(HANDLERS[kind], 0x1100);
  const m = new Machine({ ram, pc: 0x1000 });
  const seen = { taken: 0, returned: [], atRestart: [], atTxs: [] };
  m.onInterrupt = () => { seen.taken++; };
  m.onReturn = (mm, v, cycles) => { seen.returned.push(cycles); };
  m.hooks[0x1080] = () => { seen.atRestart.push(m.depth); return false; };
  const txs = 0x1100 + HANDLERS[kind].indexOf(0x9A);
  m.hooks[txs] = () => { seen.atTxs.push(m.depth); return false; };
  m.runFrames(10);
  return Object.assign(seen, { m });
}

for (const kind of ['down', 'up']) {
  const s = run(kind);
  check(`${kind}: ten interrupts taken, each reset the stack`, s.taken >= 9 && s.atRestart.length === s.taken, JSON.stringify(s));
  check(`${kind}: each is under way at its TXS and over at the restart`, s.atTxs.every(d => d === 1) && s.atRestart.every(d => d === 0), JSON.stringify(s.atRestart));
  check(`${kind}: each ended once, 17 cycles from its take to its TXS's end`, s.returned.length === s.taken && s.returned.every(c => c === 17), JSON.stringify(s.returned));
  check(`${kind}: none under way at the end`, s.m.depth === 0 && s.m.under.length === 0, s.m.depth);
}
{
  const s = run('within');
  check('within: the pointer put back inside the frame leaves the interrupt under way', s.atTxs.length >= 9 && s.atTxs.every(d => d === 1), JSON.stringify(s.atTxs));
  check('within: each ends at its RTI', s.returned.length === s.taken && s.returned.every(c => c === s.returned[0]) && s.m.depth === 0, JSON.stringify(s.returned));
}
console.log(fails ? fails + ' failed' : 'all passed');
process.exitCode = fails ? 1 : 0;
