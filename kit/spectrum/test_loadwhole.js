#!/usr/bin/env node
'use strict';
// loadWhole() in kit/spectrum/tapeload.js on a tape made here: a BASIC program of one line,
// 10 POKE 23296,42, saved to start at line 10, its header a standard block and its data written as a
// tone, a pulse sequence and pure data (TZX blocks $12, $13 and $14, as many protected tapes write
// their blocks), with a block that stops the tape and one after it that must not play. On the 48K,
// LOAD "" loads it and the program puts 42 at $5B00; on the 128, the menu's Tape Loader does the same.
// A run that left out a kind of block loaded nothing (games/spectrum/knight-lore, kit-feedback.md).
// Needs a ROM (tools/zesarux, or SkoolKit's): without one it says so and passes, unless
// KIT_REQUIRE_TOOLS is set.
//   node kit/spectrum/test_loadwhole.js
const { loadWhole, romFor } = require('./tapeload.js');
let bad = 0;
const check = (what, ok, more = '') => { if (ok) console.log('ok  ', what); else { bad++; console.log('FAIL', what, more); } };

const le = (v, n) => Array.from({ length: n }, (_, i) => (v >> (8 * i)) & 0xFF);
const xor = (b) => b.reduce((a, x) => a ^ x, 0);
const num = (v) => [...Buffer.from(String(v)), 0x0E, 0, 0, ...le(v, 2), 0];    // a number in a BASIC line
const line = [0xF4, ...num(23296), 0x2C, ...num(42), 0x0D];                      // POKE 23296,42
const prog = [0, 10, ...le(line.length, 2), ...line];
const header = [0x00, 0x00, ...Buffer.from('loadwhole '), ...le(prog.length, 2), ...le(10, 2), ...le(prog.length, 2)];
const data = [0xFF, ...prog];
const tape = Buffer.from([
  ...Buffer.from('ZXTape!\x1a'), 1, 20,
  0x10, ...le(1000, 2), ...le(header.length + 1, 2), ...header, xor(header),
  0x12, ...le(2168, 2), ...le(3223, 2),                                          // the data block's pilot,
  0x13, 2, ...le(667, 2), ...le(735, 2),                                         // its sync pulses
  0x14, ...le(855, 2), ...le(1710, 2), 8, ...le(1000, 2), ...le(data.length + 1, 3), ...data, xor(data),
  0x20, 0, 0,                                                                    // stop the tape
  0x10, ...le(1000, 2), ...le(3, 2), 0xFF, 0x00, 0xFF]);                        // never played

for (const model of [48, 128]) {
  if (!romFor(model)) {
    const say = `no ${model}K ROM (tools.py --platform spectrum get-zesarux download, or get-skoolkit)`;
    if (process.env.KIT_REQUIRE_TOOLS) check(`a ${model}K ROM`, false, say); else console.log('SKIP', say);
    continue;
  }
  const r = loadWhole(tape, { model, after: 1 });
  const at5B00 = model === 128 ? r.m.bank(5)[0x1B00] : r.m.ram[0x5B00];
  check(`${model}K: the program loaded and ran: 42 at $5B00`, at5B00 === 42, `(${at5B00})`);
  check(`${model}K: the tape stopped at block 5, after 4 played`, r.stoppedAt === 5 && r.blocks === 4, JSON.stringify([r.stoppedAt, r.blocks]));
}
console.log(bad ? `${bad} failed` : 'all passed');
process.exitCode = bad ? 1 : 0;
