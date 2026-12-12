'use strict';
// Development lockstep: the port beside the game from a snapshot, every routine the port has not
// written yet stood in by the game's own code.  node port/test/dev.js <state.sna> [passes]
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../../../../..');
const { Machine, loadSna } = require(path.join(ROOT, 'kit/spectrum/machine.js'));
const { Lockstep, describe } = require(path.join(ROOT, 'kit/spectrum/lockstep.js'));
const { standIn } = require('./standin.js');
const SRC = path.join(__dirname, '../src');
const ORDER = ['core.js', ...fs.readdirSync(SRC).filter(f => f !== 'core.js' && f.endsWith('.js')).sort()];
for (const f of ORDER) require(path.join(SRC, f));
const TGE = globalThis.TGE;
// every routine the port calls, by name, at the game's address: stood in until written
const ROUTINES = require('./routines.js');
function port() {
  const M = new Uint8Array(65536);
  const P = TGE.create(M, null);
  const stood = [];
  for (const [name, a] of Object.entries(ROUTINES)) {
    if (P[name]) continue;
    const s = standIn(P, a);
    P[name] = a === 'gen' ? s : s;
    P[name].standIn = true;
    stood.push(name);
  }
  // routines the main loop runs as generators: a stand-in is a plain call wrapped as one
  for (const g of ['check_break', 'ring_bell', 'indoor_delay']) if (P[g].standIn) { const f = P[g]; P[g] = function* () { f(); }; P[g].standIn = true; }
  return { P, stood };
}
const CHECKPOINTS = [0x9D7B, 0x9D7E, 0x9D81, 0x9D84, 0x9D87, 0x9D8A, 0x9D8D, 0x9D90, 0x9D93, 0x9D96, 0x9D99, 0x9D9C,
  0x9D9F, 0x9DA2, 0x9DA5, 0x9DA8, 0x9DAB, 0x9DAE, 0x9DB1, 0x9DB4, 0x9DBB, 0x9DC2, 0x9DC5];
function run(sna, passes, input) {
  const m = sna.endsWith('.json') ? Machine.restore(JSON.parse(fs.readFileSync(sna, 'utf8'))) : (() => {
    const { ram, regs } = loadSna(sna); return new Machine({ ram, regs, passAt: 0x9D7B }); })();
  const { P, stood } = port();
  const ls = new Lockstep({ machine: m, port: P, program: p => p.main_loop(), checkpoints: CHECKPOINTS,
    stack: [0xFF00, 0xFFFE], maxFrames: 2000 });
  const r = ls.run({ passes, onPass: input || (() => {}) });
  return { r, stood, m, P };
}
module.exports = { run, port, CHECKPOINTS };
if (require.main === module) {
  const { r, stood } = run(process.argv[2], +(process.argv[3] || 50));
  console.log('stood in:', stood.length);
  console.log(describe(r));
}
