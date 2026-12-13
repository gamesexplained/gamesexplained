'use strict';
// One session of the port beside the game (kit/spectrum/lockstep.js): from the loader's hand-over
// (work/entry.sna, through the menu) or from a moment of play in work/states, made ready first if
// the session says how (prep), with keys pressed by frame (script) and at random by pass (random).
// force.js, cover.js and ../scripts/time-stretches.js run their sessions through it.
//
//   run(sc, { timing, onPort }) -> { r, calls, missing, frames }
//   sc: { entry: true } or { state: 'day-04501' }; passes; prep(Q, M), on the machine's memory
//       before the port is made (Q, the port's routines run on that memory); script, [frame,
//       keys] held from that frame of the session, [frame] let go; random, a seed or { from:
//       frame, seed }; expect, the routines the session must reach; seen(M), a moment it must
//       reach, tried on the machine's memory as each pass starts
//   timing(stretch, P), each stretch the lockstep times; onPort(P, m), once both are made
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../../../../..');
const { Machine, loadSna } = require(path.join(ROOT, 'kit/spectrum/machine.js'));
const { Lockstep } = require(path.join(ROOT, 'kit/spectrum/lockstep.js'));
const { port, CHECKPOINTS, randomInput } = require('./dev.js');
const TGE = globalThis.TGE;
const WORK = path.join(__dirname, '../../work');
const MENU = [0xF4B7, 0xF4BA];

function machine(sc) {
  if (sc.entry) {
    const { ram, regs } = loadSna(path.join(WORK, 'entry.sna'));
    return new Machine({ ram, regs, passAt: 0x9D7B });
  }
  return Machine.restore(JSON.parse(fs.readFileSync(path.join(WORK, 'states', sc.state + '.json'), 'utf8')));
}

// the session's machine, made ready
function ready(sc) {
  const m = machine(sc);
  if (sc.prep) sc.prep(TGE.create(m.ram, { in: () => 0xFF, out() {}, spend() {} }), m.ram);
  return m;
}

function run(sc, o = {}) {
  const m = ready(sc);
  const { P } = port();
  if (o.onPort) o.onPort(P, m);
  const calls = {};
  const f0 = m.frames;
  let seen = false;
  const script = sc.script || [];
  const rnd = sc.random ? randomInput(typeof sc.random === 'number' ? sc.random : sc.random.seed) : null;
  const from = sc.random && sc.random.from ? f0 + sc.random.from : 0;
  const ls = new Lockstep({ machine: m, port: P, program: sc.entry ? p => p.start() : p => p.main_loop(true),
    checkpoints: sc.entry ? [...MENU, ...CHECKPOINTS] : CHECKPOINTS, entry: sc.entry ? 0xF068 : undefined,
    stack: [0xFF00, 0xFFFE], maxFrames: 4000,
    timing: st => {
      for (const [k, v] of Object.entries(st.calls || {})) calls[k] = (calls[k] || 0) + v;
      if (o.timing) o.timing(st, P);
    } });
  const r = ls.run({ passes: sc.passes,
    onFrame: (f, mm) => { for (const [at, keys] of script) if (f - f0 === at) { mm.releaseAll(); for (const k of keys || []) mm.press(k); } },
    onPass: (n, mm) => { if (sc.seen && sc.seen(mm.ram)) seen = true; if (rnd && mm.frames >= from) rnd(n, mm); } });
  const missing = (sc.expect || []).filter(k => !calls[k]);
  if (sc.seen && !seen) missing.push('its moment (' + sc.seen.toString().replace(/^M => /, '') + ')');
  return { r, calls, missing, frames: m.frames - f0, m, P };
}
module.exports = { run, ready, MENU };
