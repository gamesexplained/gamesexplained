'use strict';
// The start in lockstep: from the loader's hand-over ($F068, work/entry.sna) through the menu, the
// keys chosen and the question, into the game.  node port/test/start.js [passes] [--menu]
// --menu compares at every turn of the menu ($F4B7) instead of every pass of the main loop.
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../../../../..');
const { Machine, loadSna } = require(path.join(ROOT, 'kit/spectrum/machine.js'));
const { Lockstep, describe } = require(path.join(ROOT, 'kit/spectrum/lockstep.js'));
const { port, CHECKPOINTS, randomInput } = require('./dev.js');
const MENU = [0xF4B7, 0xF4BA];
// what is held, by frame: a control chosen and changed back, 0, the five keys (Q again in the
// middle, which is taken already), a pause, N, the five again, Y
const SCRIPT = [[60, '2'], [90, '4'], [120, '1'], [150, '0'], [220, 'Q'], [260, 'W'], [300, 'Q'], [330, 'P'],
  [370, 'L'], [410, 'SPACE'], [500, 'N'], [560, 'O'], [600, 'P'], [640, 'Q'], [680, 'A'], [720, 'M'], [820, 'Y']];
function script(f, m) {
  for (const [at, k] of SCRIPT) {
    if (f === at) m.press(k);
    if (f === at + 8) m.releaseAll();
  }
}
function run(passes, menu, seed) {
  const sna = path.join(__dirname, '../../work/entry.sna');
  const { ram, regs } = loadSna(sna);
  const m = new Machine({ ram, regs, passAt: menu ? 0xF4B7 : 0x9D7B });
  const { P } = port();
  const rnd = seed ? randomInput(seed) : null;
  const ls = new Lockstep({ machine: m, port: P, program: p => p.start(), checkpoints: [...MENU, ...CHECKPOINTS],
    stack: [0xFF00, 0xFFFE], maxFrames: 2000, entry: 0xF068 });
  return ls.run({ passes, onFrame: (f, mm) => script(f, mm), onPass: rnd || (() => {}) });
}
module.exports = { run, SCRIPT };
if (require.main === module) {
  const menu = process.argv.includes('--menu');
  const i = process.argv.indexOf('--random');
  const r = run(+(process.argv[2] || 100), menu, i > 0 ? +process.argv[i + 1] : 0);
  console.log(describe(r));
}
