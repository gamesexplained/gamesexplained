'use strict';
// Moments of play for the tests: the game run from a state for a number of passes, saved every
// so many passes into work/states/<name>-<pass>.json. Input: none (the game steers the hero), or
// --random for keys pressed at random.  node port/test/states.js <state> <name> <passes> <every> [--random]
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../../../../..');
const { Machine, loadSna } = require(path.join(ROOT, 'kit/spectrum/machine.js'));
const [state, name, passes, every] = process.argv.slice(2);
const random = process.argv.includes('--random');
const m = state.endsWith('.json') ? Machine.restore(JSON.parse(fs.readFileSync(state, 'utf8'))) :
  (() => { const { ram, regs } = loadSna(state); return new Machine({ ram, regs, passAt: 0x9D7B }); })();
const dir = path.join(__dirname, '../../work/states');
fs.mkdirSync(dir, { recursive: true });
let rnd = 987654321; const rand = () => (rnd = (rnd * 1103515245 + 12345) & 0x7FFFFFFF) / 0x7FFFFFFF;
const KEYS = ['O', 'P', 'Q', 'A', 'SPACE'];
m.onPass = mm => {
  if (!random) return;
  if (rand() < 0.15) { mm.releaseAll(); for (const k of KEYS) if (rand() < (k === 'SPACE' ? 0.15 : 0.3)) mm.press(k); }
};
for (let n = 0; n < +passes; n += +every) {
  m.runPasses(+every);
  const f = path.join(dir, `${name}-${String(m.passes).padStart(5, '0')}.json`);
  fs.writeFileSync(f, JSON.stringify(m.save()));
  console.log(f.split('/').pop(), 'clock', m.ram[0xA13D], 'room', m.ram[0x68A0], 'morale', m.ram[0xA13C]);
}
