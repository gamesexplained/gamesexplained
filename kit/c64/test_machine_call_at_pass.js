'use strict';
// A self-test of kit/c64/machine.js's callAtPass (#1162): a game's routine called at the start of
// a main-loop pass, the registers put back after. The main loop here keeps a count in A from one
// pass to the next, as some games keep a value in a register across their loop, and the routine
// changes A, X and Y; the main program's stack holds two bytes the call must leave as they were.
// Exits 1 on any failure. node kit/c64/test_machine_call_at_pass.js
const { Machine } = require('./machine.js');
let fails = 0;
const check = (what, ok, detail = '') => { if (!ok) fails++; console.log(ok ? 'ok  ' : 'FAIL', what, ok ? '' : detail); };

const CODE = {
  0x1000: [0x78,                       // sei
    0xA2, 0xFF, 0x9A,                  // ldx #$FF : txs
    0xA9, 0xAB, 0x48, 0xA9, 0xCD, 0x48,   // lda #$AB : pha : lda #$CD : pha   two bytes on the stack
    0xA9, 0x00],                       // lda #0                     the count, kept in A
  0x100C: [0x18, 0x69, 0x01,           // main: clc : adc #1
    0x8D, 0x00, 0x20,                  // sta $2000
    0xA2, 0x00, 0xCA, 0xD0, 0xFD,      // ldx #0 : dex : bne         a pass a few lines long
    0x4C, 0x0C, 0x10],                 // jmp main
  0x1100: [0xA9, 0x77, 0x8D, 0x01, 0x20,   // routine: lda #$77 : sta $2001
    0x8C, 0x02, 0x20,                  // sty $2002                  the Y it was given
    0xA2, 0x09, 0xA0, 0x33,            // ldx #9 : ldy #$33
    0x48, 0x68,                        // pha : pla                  a push of its own
    0x60],                             // rts
};
function machine() {
  const ram = new Uint8Array(65536);
  for (const [a, b] of Object.entries(CODE)) ram.set(b, +a);
  const m = new Machine({ ram, pc: 0x1000, passAt: 0x100C });
  m.runUntilPass(q => q.passes >= 5);
  return m;
}

const m = machine(), c = m.cpu, before = m.ram[0x2000];
const r = m.callAtPass(0x1100, { y: 0x42 });
check('the routine ran: $2001 = $77, $2002 the Y given', m.ram[0x2001] === 0x77 && m.ram[0x2002] === 0x42, [m.ram[0x2001], m.ram[0x2002]]);
check('it returns the registers the routine returned with', r.a === 0x77 && r.x === 9 && r.y === 0x33 && r.steps === 8, JSON.stringify(r));
check('the machine stands at the pass, its registers as the pass left them', c.pc === 0x100C && c.a === m.ram[0x2000] && c.sp === 0xFD,
  JSON.stringify({ pc: c.pc, a: c.a, sp: c.sp }));
check('the main program\'s stack as it was', m.ram[0x01FF] === 0xAB && m.ram[0x01FE] === 0xCD, [m.ram[0x01FF], m.ram[0x01FE]]);
const p0 = m.passes;
m.runPasses(3);
check('called at the pass the machine stood at, the main loop goes on with its count: three passes, three more',
  m.passes === p0 + 3 && m.ram[0x2000] === ((before + 3) & 255), [before, m.ram[0x2000], m.passes - p0]);
// from the middle of a pass, it runs on to the next
{
  const g = machine();
  g.runCycles(100);
  const pc = g.cpu.pc, n = g.passes;
  g.callAtPass(0x1100);
  check('from the middle of a pass, at the next one', pc !== 0x100C && g.cpu.pc === 0x100C && g.passes === n + 1 && g.ram[0x2001] === 0x77, [pc, g.passes - n]);
}
// the routine run straight from cpu.call, as a test may write it: the stack set to $FF, the count
// in A lost, so the loop jumps
{
  const g = machine();
  g.runUntilPass(() => true);
  const n = g.ram[0x2000];
  g.cpu.call(0x1100, {}, { maxSteps: 1000 });
  g.cpu.pc = 0x100C;
  g.runPasses(1);
  check('by hand, without the registers put back, the count jumps and the stack is overwritten',
    g.ram[0x2000] !== ((n + 1) & 255) && g.ram[0x01FF] !== 0xAB, [n, g.ram[0x2000], g.ram[0x01FF]]);
}
// a routine a hook stops before it returns is refused, the registers put back all the same
{
  const g = machine();
  g.hooks[0x1108] = () => true;
  let msg = '';
  try { g.callAtPass(0x1100); } catch (e) { msg = e.message; }
  check('a routine stopped by a hook before its RTS is refused', /stopped the routine at \$1100 at \$1108/.test(msg) && g.cpu.pc === 0x100C, msg);
}
console.log(fails ? fails + ' failed' : 'all passed');
process.exitCode = fails ? 1 : 0;
