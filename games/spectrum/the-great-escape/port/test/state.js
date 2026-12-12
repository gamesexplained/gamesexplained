'use strict';
// Advance a .sna to the start of a pass of the main loop ($9D7B) and save the machine as JSON
// (work/, gitignored: it holds the game).  node port/test/state.js <in.sna> <out.json> [passes]
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../../../../..');
const { Machine, loadSna } = require(path.join(ROOT, 'kit/spectrum/machine.js'));
function toPass(sna, n = 1) {
  const { ram, regs } = loadSna(sna);
  const m = new Machine({ ram, regs, passAt: 0x9D7B });
  let k = 0;
  m.runUntilPass(() => ++k >= n);
  return m;
}
module.exports = { toPass };
if (require.main === module) {
  const m = toPass(process.argv[2], +(process.argv[4] || 1));
  fs.writeFileSync(process.argv[3], JSON.stringify(m.save()));
  console.log('pc', m.cpu.pc.toString(16), 'passes', m.passes);
}
