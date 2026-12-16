'use strict';
// A self-test of P.io.irqFlags in kit/c64/lockstep.js: a raster handler that adds the carry it
// finds, with no CLC first, to a running sum, while the main program sets and clears the carry
// in turn. The sum depends on where each interrupt fell, which a port cannot work out: through
// irqFlags it reads the carry the game's handler found, with nest and without; a port that
// takes the carry as 0 differs at the sum; and irqFlags is undefined outside a handler.
// Exits 1 on any failure. node kit/c64/test_lockstep_irqflags.js
const { Machine } = require('./machine.js');
const { Lockstep, describe } = require('./lockstep.js');

let fails = 0;
const check = (what, got, want) => { if (got !== want) { fails++; console.log('FAIL', what, 'got', got, 'want', want); } else console.log('ok  ', what); };

// The program, at $1000: the raster's interrupt at line 64.
const CODE = {
  0x1000: [0x78,                       // sei
    0xA9, 0x35, 0x85, 0x01,            // lda #$35 : sta $01         the I/O in, no ROMs
    0xA9, 0x00, 0x8D, 0xFE, 0xFF,      // lda #$00 : sta $FFFE
    0xA9, 0x11, 0x8D, 0xFF, 0xFF,      // lda #$11 : sta $FFFF       the handler at $1100
    0xA9, 0x40, 0x8D, 0x12, 0xD0,      // lda #$40 : sta $D012       line 64
    0xAD, 0x11, 0xD0, 0x29, 0x7F, 0x8D, 0x11, 0xD0,   // lda $D011 : and #$7F : sta $D011
    0xA9, 0x01, 0x8D, 0x1A, 0xD0,      // lda #$01 : sta $D01A       the raster's interrupt on
    0x58,                              // cli
    0x4C, 0x40, 0x10],                 // jmp main
  0x1040: [0xEE, 0x00, 0x20,           // main: inc $2000            a pass
    0x20, 0x50, 0x10,                  // jsr work
    0x4C, 0x40, 0x10],                 // jmp main
  0x1050: [0x38,                       // work: sec
    0xA2, 0x0D, 0xCA, 0xD0, 0xFD,      // ldx #13 : dex : bne        the carry set for a while
    0x18,                              // clc
    0xA2, 0x0B, 0xCA, 0xD0, 0xFD,      // ldx #11 : dex : bne        and clear for a while
    0x60],                             // rts
  0x1100: [0x48,                       // pha
    0xA9, 0x01, 0x8D, 0x19, 0xD0,      // lda #$01 : sta $D019
    0xAD, 0x10, 0x20,                  // lda $2010
    0x69, 0x00,                        // adc #$00                    the carry it found
    0x8D, 0x10, 0x20,                  // sta $2010
    0x68, 0x40],                       // pla : rti
};
function program() {
  const ram = new Uint8Array(65536);
  for (const [a, bytes] of Object.entries(CODE)) ram.set(bytes, +a);
  return ram;
}

function port(ignore) {
  const M = new Uint8Array(65536), P = { M, outside: [] };
  P.irq = function () {                                    // $1100
    P.io.vicWrite(0x19, 0x01);
    const c = ignore ? 0 : P.io.irqFlags() & 1;
    M[0x2010] = (M[0x2010] + c) & 255;
  };
  P.main_loop = function* () {                             // $1040
    for (;;) {
      yield { cp: 0x1040 }; M[0x2000] = (M[0x2000] + 1) & 255;
      P.outside.push(P.io.irqFlags());
      yield { cp: 0x1043 };                                // work: only the carry, which M does not hold
      yield { cp: 0x1046 };
    }
  };
  return P;
}

function machine(nest) {
  const m = new Machine({ ram: program(), pc: 0x1000, passAt: 0x1040, legacyInterrupts: !nest });
  m.runUntilPass(q => q.passes >= 3);
  return m;
}
const lockstep = (nest, P) => new Lockstep({ machine: machine(nest), port: P, program: p => p.main_loop(),
  checkpoints: [0x1040, 0x1043, 0x1046], irqs: { 0x1100: 'irq' } });
const PASSES = 3000;

// 1. The game's sum takes both carries: some interrupts fall where it is set, some where it is clear.
{
  const m = machine(true), seen = new Set();
  m.hooks[0x1109] = c => { seen.add(c.c); return false; };
  m.runFrames(50);
  check('the handler found the carry set and clear', seen.size, 2);
}

// 2. Through irqFlags the port's sum is the game's, with nest and without.
for (const nest of [true, false]) {
  const P = port(false);
  const r = lockstep(nest, P).run({ passes: PASSES });
  check((nest ? 'with nest' : 'without nest') + ': ' + r.passes + ' passes identical', r.ok && r.passes === PASSES, true);
  if (!r.ok) console.log(describe(r).split('\n').slice(0, 4).join('\n'));
  check((nest ? 'with nest' : 'without nest') + ': irqFlags undefined in the main program', P.outside.every(v => v === undefined), true);
}

// 3. A port that takes the carry as 0 differs at the sum.
{
  const r = lockstep(true, port(true)).run({ passes: PASSES });
  const at = new Set(r.diffs.flatMap(d => d.bytes.map(b => b.address)));
  check('the carry taken as 0: the difference found at $2010', !r.ok && at.has(0x2010), true);
}

console.log(fails ? fails + ' failure(s)' : 'all passed');
process.exitCode = fails ? 1 : 0;
