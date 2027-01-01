#!/usr/bin/env node
// Compare every bike entry with the listing, including both invisible papers,
// the operand bytes used for fractional motion and the next animation phase.
'use strict';
const assert = require('assert');
const { game, differ } = require('../../../kit/scripts/port_check.js');
globalThis.C64Cpu = require('../../../kit/cpu/cpu6502.js');
globalThis.C64Machine = require('../../../kit/c64/machine.js');
const g = game(__dirname);
const { bikePort } = g.run('play.html', 'port/bike.js', 'bikePort');
const { pb } = g.run('how-it-works.html', 'pb-game', 'pb');
const machine = pb.start(g.listing().ram);
const samples = [];
for (const bits of [0, 17, 4, 9, 18, 0, 5, 16]) {
  pb.stick(machine, bits);
  machine.runFrames(11);
  samples.push(machine.ram.slice());
}
const actual = new Uint8Array(65536), expected = actual.slice();
const oracle = new C64Cpu.CPU(expected, { port: 0x34 });
const panel = new C64Cpu.CPU(actual, { port: 0x34 });
const io = {
  input: 0,
  call(a) {
    // Isolate the bike from the separate paper counter on the panel.
    assert(a === 0x286b || a === 0x28b2);
    panel.call(a, { sp: 255, p: 0x25 });
  }
};
const bike = bikePort(actual, io);
let seed = 0x1aa5;
function rand(limit) {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return Math.floor(seed / 4294967296 * limit);
}
const ranges = [[0, 255], [0x200, 0xffff]]; // the processor alone leaves return addresses on the stack
let cases = 0;
for (const [key, run] of Object.entries(bike)) {
  const entry = Number(key);
  for (let i = 0; i < 2048; i++) {
    expected.set(samples[rand(samples.length)]);
    io.input = i & 31;
    expected[0xdc00] = 255 ^ io.input;
    const setWord = (a, v) => { expected[a] = v; expected[a + 1] = v >> 8; };
    setWord(0x35c1, [19, 20, 21, 255, 256, 511, 512, rand(521)][rand(8)]);
    setWord(0x3708, rand(1051) - 525);
    setWord(0x36fb, rand(305));
    for (const a of [0x3712, 0x3714]) setWord(a, rand(2049) - 1024);
    for (const a of [0x3718, 0x3719, 0x3710, 0x35a1, 0x35ee]) expected[a] = rand(256);
    for (const a of [0x35ec, 0x35bf, 0x3711, 0x36f4, 0x36f5, 0x3591, 0x35a7, 0x371c]) expected[a] = rand(2);
    if (rand(2)) expected.copyWithin(0x371d, 0x35c5, 0x35c7);
    if (rand(2)) expected.copyWithin(0x35f4, 0x35c5, 0x35c7);
    expected[0x35aa] = rand(5);
    expected[0x35ab] = rand(9);
    expected[0x35fd] = rand(6);
    expected[0x35f3] = rand(26);
    expected[0x35f6] = rand(56);
    expected[0x35f0] = rand(30);
    expected[0x359d] = rand(2) ? rand(4) : 0;
    expected[0x359e] = rand(2) ? rand(31) : 0;
    expected[0x36ff] = 130 + rand(35);
    expected[0x359a] = rand(7);
    expected[0x2b1e] = rand(5);
    actual.set(expected);
    oracle.call(entry, { x: expected[0xdc00], sp: 255, p: 0x25 });
    run();
    if (Buffer.compare(actual.subarray(0x200), expected.subarray(0x200)) ||
        Buffer.compare(actual.subarray(0, 256), expected.subarray(0, 256))) {
      const a = differ(expected, actual, ranges);
      assert.fail('Entry $' + entry.toString(16) + ', case ' + i + ', $' + a.toString(16) +
        ': expected ' + expected[a] + ', got ' + actual[a]);
    }
    cases++;
  }
}
console.log('Paperboy bike, papers, jumps and crashes agree with the listing in ' + cases + ' cases');
