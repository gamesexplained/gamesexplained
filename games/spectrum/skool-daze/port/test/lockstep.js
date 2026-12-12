'use strict';
// The whole port beside the game, pass by pass (kit/spectrum/lockstep.js): from the game's start
// ($6900: the tune, the demonstration, a key, the names question, perhaps the control choice and
// the cast, and play), or from the moments of play in work/states, with the sessions' player
// (sessions.js) giving the input, pass by pass in play and frame by frame before it. The game runs
// on the 48K machine with the ROM (lib.js), whose interrupt the port runs as its own.
//   node lockstep.js [passes] [state name filter, or "boot" or "boot:<session>"] [seed]
const path = require('path');
const lib = require('./lib.js');
const { Lockstep, describe } = require(path.join(lib.ROOT, 'kit/spectrum/lockstep.js'));
const standin = require('./standin.js');
const { loadPort } = require('./port.js');
const { makePlayer, SESSIONS } = require('./sessions.js');

// The bytes the ROM's interrupt writes and the main program reads: FRAMES (the main loop's wait,
// the random numbers, Eric's key's timing), LAST_K and FLAGS (the keys).
const IRQ_BYTES = [0x5C78, 0x5C08, 0x5C3B];
// The game's stack, from $5CFD down; the random number routine's XOR (HL), which walks through all
// of memory, the stack too.
const STACK = [0x5CB6, 0x5CFD];
const READS_AT = [0x61AA];

function run(o = {}) {
  const SD = loadPort();
  const boot = !o.state;
  const m = boot ? lib.boot() : lib.restore(lib.readState(o.state));
  const P = SD.makePort(new Uint8Array(65536), {});
  standin.install(P);
  if (o.onPort) o.onPort(P, m);
  const ls = new Lockstep({ machine: m, port: P, program: P => P.program(!boot), checkpoints: P.CHECKPOINTS,
    irqs: { 0x0038: 'interrupt' }, irqBytes: IRQ_BYTES, readsAt: READS_AT, chips: ['border', 'ear'], stack: STACK,
    entry: boot ? lib.START : undefined, ignore: o.ignore || [], maxFrames: o.maxFrames || 3000, timing: o.timing });
  // o.onLockstep(ls, P): the lockstep made, P.io as it will run (../../test_play.js records it)
  if (o.onLockstep) o.onLockstep(ls, P);
  const cfg = Object.assign({}, SESSIONS[o.session || 'play1'], boot ? {} : { demo: 0 }, o.cfg || {});
  const player = makePlayer(cfg, lib.makeRnd((o.seed || 1) * 7919)).attach(m);
  const res = ls.run({ passes: o.passes || 200, stopOnDiff: o.stopOnDiff !== false,
    onPass: (n, mm) => { player.pass(n, mm); if (o.onPass) o.onPass(n, mm, P); },
    onFrame: o.onFrame || ((f, mm) => { player.frame(mm); }) });
  return { res, ls, m, P };
}

if (require.main === module) {
  const passes = +(process.argv[2] || 200), filter = process.argv[3] || 'boot', seed = +(process.argv[4] || 1);
  const list = filter.startsWith('boot') ? [filter] : lib.states(filter);
  let ok = 0, n = 0;
  for (const f of list) {
    n++;
    let out;
    const t = Date.now();
    const o = f.startsWith('boot') ? { passes, seed, session: f.split(':')[1] } : { state: f, passes, seed, session: f.split('-')[0] };
    try { out = run(o); } catch (e) { console.log(f + ': ' + (e.stack || e.message).split('\n').slice(0, 8).join('\n  ')); continue; }
    const used = [...out.P.standInsUsed];
    console.log(f + ' (' + (Date.now() - t) + ' ms, ' + used.length + ' stood in' + (used.length ? ': ' + used.join(' ') : '') + '): ' + describe(out.res).split('\n').join('\n  '));
    if (out.res.ok) ok++;
  }
  console.log(ok + '/' + n + ' runs in step');
  process.exitCode = ok === n ? 0 : 1;
}

module.exports = { run, IRQ_BYTES, STACK, READS_AT };
