'use strict';
// Development lockstep: the port beside the game from a snapshot, every routine the port has not
// written yet stood in by the game's own code.  node port/test/dev.js <state.sna> [passes]
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../../../../..');
const { Machine, loadSna } = require(path.join(ROOT, 'kit/spectrum/machine.js'));
const { Lockstep, describe } = require(path.join(ROOT, 'kit/spectrum/lockstep.js'));
const SRC = path.join(__dirname, '../src');
const ORDER = ['core.js', ...fs.readdirSync(SRC).filter(f => f !== 'core.js' && f.endsWith('.js')).sort()];
for (const f of ORDER) require(path.join(SRC, f));
const TGE = globalThis.TGE;
// every routine the port calls, by name, at the game's address: stood in until written
const SIGS = require('./sigs.js');
const { adapter } = require('./adapt.js');
function port() {
  const M = new Uint8Array(65536);
  const P = TGE.create(M, null);
  const stood = [];
  const force = (process.env.STAND || '').split(',');
  for (const [name, sig] of Object.entries(SIGS)) {
    if (P[name] && !force.includes(name)) continue;
    P[name] = adapter(P, name, sig);
    stood.push(name);
  }
  return { P, stood };
}
const CHECKPOINTS = [0x9D7B, 0x9D7E, 0x9D81, 0x9D84, 0x9D87, 0x9D8A, 0x9D8D, 0x9D90, 0x9D93, 0x9D96, 0x9D99, 0x9D9C,
  0x9D9F, 0x9DA2, 0x9DA5, 0x9DA8, 0x9DAB, 0x9DAE, 0x9DB1, 0x9DB8, 0x9DBF, 0x9DC2, 0x9DCA];
function run(sna, passes, input) {
  const m = sna.endsWith('.json') ? Machine.restore(JSON.parse(fs.readFileSync(sna, 'utf8'))) : (() => {
    const { ram, regs } = loadSna(sna); return new Machine({ ram, regs, passAt: 0x9D7B }); })();
  const { P, stood } = port();
  const calls = {};
  const ls = new Lockstep({ machine: m, port: P, program: p => p.main_loop(true), checkpoints: CHECKPOINTS,
    stack: [0xFF00, 0xFFFE], maxFrames: 2000, timing: st => { for (const [k, v] of Object.entries(st.calls || {})) calls[k] = (calls[k] || 0) + v; } });
  const r = ls.run({ passes, onPass: input || (() => {}) });
  return { r, stood, m, P, calls };
}
module.exports = { run, port, CHECKPOINTS };
// random keys now and then, as states.js presses them: --random [seed]
function randomInput(seed) {
  let rnd = seed || 987654321; const rand = () => (rnd = (rnd * 1103515245 + 12345) & 0x7FFFFFFF) / 0x7FFFFFFF;
  const KEYS = ['O', 'P', 'Q', 'A', 'SPACE'];
  return (n, m) => { if (rand() < 0.15) { m.releaseAll(); for (const k of KEYS) if (rand() < (k === 'SPACE' ? 0.15 : 0.3)) m.press(k); } };
}
module.exports.randomInput = randomInput;
if (require.main === module) {
  const i = process.argv.indexOf('--random');
  const input = i > 0 ? randomInput(+process.argv[i + 1] || 0) : null;
  const { r, stood, calls } = run(process.argv[2], +(process.argv[3] || 50), input);
  console.log('stood in:', stood.length);
  if (process.argv.includes('--calls')) console.log(Object.entries(calls).sort().map(([k, v]) => k + ' ' + v).join(', '));
  console.log(describe(r));
}
