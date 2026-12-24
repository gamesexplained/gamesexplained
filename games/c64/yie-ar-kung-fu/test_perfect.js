'use strict';
// Holds the PERFECT table's sum (yar-perfect) to check_bout_end's own code at $A19F, run from
// listing.json in the kit's simulator, for every stage and every ten-thousands digit, and to the
// score it leaves.
const path = require('path'), assert = require('assert');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const { CPU } = require(path.resolve(__dirname, '../../../kit/cpu/cpu6502.js'));
const g = game(__dirname), { yarPerfectLives, yarPerfectDue } = g.run('discoveries.html', 'yar-perfect', 'yarPerfectLives', 'yarPerfectDue');
const base = g.listing().ram; let short = 0;
for (let stage = 1; stage <= 10; stage++) for (let digit = 0; digit < 10; digit++) {
  const ram = base.slice(), cpu = new CPU(ram, { port: 0x35, io: { read: () => 0, write: () => {} } });
  ram[0xA07E] = stage - 1; ram[0xA080] = 0; ram[0x380] = ram[0x381] = 0; ram[0x382] = digit;
  // from the bonus at $A191 to $A1CD, where the energy left is counted
  cpu.setRegs({ sp: 0xF0 }); cpu.pc = 0xA191; cpu.run({ until: 0xA1CD, hooks: { 0x8000: c => { const s = c.sp; c.sp = (s + 2) & 0xFF; c.pc = ((ram[0x101 + s] | ram[0x102 + s] << 8) + 1) & 0xFFFF; } } });
  const after = parseInt(ram[0x382].toString(16), 10);
  assert.strictEqual(after, digit + stage, 'the bonus is the stage number times 10,000');
  assert.strictEqual(ram[0xA080], yarPerfectLives(stage, digit), `stage ${stage}, digit ${digit}`);
  if (yarPerfectLives(stage, digit) < yarPerfectDue(stage, digit)) { short++; assert(stage % 2 === 0 && digit % 2 === 1); }
}
assert.strictEqual(short, 25);
console.log('ok - 100 cases agree; ' + short + ' come out one life short, on even stages from an odd ten-thousands');
