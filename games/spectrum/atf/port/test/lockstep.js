'use strict';
// The whole port beside the game, pass by pass (kit/spectrum/lockstep.js): from the hand-over,
// through the title, the reports and the arming screen into flight, or from the moments of play in
// work/states, with the sessions' input (sessions.js's player) given pass by pass and the menus'
// driver frame by frame between sorties. The game runs on the 48K machine (lib.js); routines the
// port has not written are the game's own code (standin.js).
//   node lockstep.js [passes] [state name filter or "boot"] [seed]
const path = require('path');
const lib = require('./lib.js');
const { Lockstep, describe } = require(path.join(lib.ROOT, 'kit/spectrum/lockstep.js'));
const standin = require('./standin.js');
const { loadPort } = require('./port.js');
const { player, menuDriver } = require('./sessions.js');

// The interrupt's vector is $FFFF (setup_interrupt): a JR to $FFF4, JP $831F.
// The bytes the interrupt writes and the main program reads in the middle of a stretch: the frame
// counter ($FF54-$FF55), the view's shake (the operand at $BF3C, read by copy_view), the hit
// counter ($FF52), the warning ($FF6E), the sortie's clock ($FF72-$FF73), the effects asked for
// and playing ($FF58, $FF59)
const IRQ_BYTES = [0xFF54, 0xFF55, 0xBF3C, 0xFF52, 0xFF6E, 0xFF72, 0xFF73, 0xFF58, 0xFF59];
// the game's stack: $FFEF down; the variables end at $FF99
const STACK = [0xFF9A, 0xFFEF];
// LD A,R in the main program: the seed ($8302), the SAMs ($B0C9)
const READS_R = [0x8302, 0xB0C9];

// The refresh register as the interrupt's alarm click read it ($83E1): the machine's hook after the
// LD A,R queues A, and the port's interrupt takes them in turn (P.io.irqR).
function irqRQueue(m) {
  const q = [];
  const prev = m.hooks[0x83E3];
  m.hooks[0x83E3] = mm => { if (mm === m) q.push(mm.cpu.a); return prev ? prev(mm) : false; };
  return () => (q.length ? q.shift() : 0);
}

function run(o) {
  const AT = loadPort();
  const boot = !o.state;
  const m = boot ? lib.boot() : lib.restore(lib.readState(o.state));
  const P = AT.makePort(new Uint8Array(65536), {});
  standin.install(P);
  P.io = { irqR: irqRQueue(m) };
  if (o.onPort) o.onPort(P, m);
  const ls = new Lockstep({ machine: m, port: P, program: P => P.program(boot), checkpoints: P.CHECKPOINTS,
    irqs: { 0xFFFF: 'interrupt' }, irqBytes: IRQ_BYTES, readsR: READS_R, chips: ['border', 'ear'], stack: STACK,
    ignore: o.ignore || [], maxFrames: o.maxFrames || 6000, timing: o.timing, entry: boot ? 0x8000 : undefined });
  P.M.set(lib.ROM, lib.EXCERPT.from);
  const input = player(lib.makeRnd(o.seed || 1), boot ? 70 : 0), menu = menuDriver(m);
  let since = 0;
  const res = ls.run({ passes: o.passes || 200, stopOnDiff: o.stopOnDiff !== false,
    onPass: o.onPass || ((n, mm) => { since = 0; menu.reset(); input(n, mm); }),
    onFrame: o.onFrame || ((f, mm) => { if (++since > 40) menu.frame(); }) });
  return { res, ls, m, P };
}

if (require.main === module) {
  const passes = +(process.argv[2] || 200), filter = process.argv[3] || 'boot', seed = +(process.argv[4] || 1);
  const list = filter === 'boot' ? [null] : lib.states(filter).filter(f => {
    if (lib.restore(lib.readState(f)).cpu.pc === lib.PASS_AT) return true;
    console.log(f + ': in the middle of a pass, left out');
    return false;
  });
  let ok = 0, n = 0;
  for (const f of list) {
    n++;
    let out;
    const t = Date.now();
    try { out = run({ state: f, passes, seed }); } catch (e) { console.log((f || 'boot') + ': ' + (e.stack || e.message).split('\n').slice(0, 8).join('\n  ')); continue; }
    const used = [...out.P.standInsUsed];
    console.log((f || 'boot') + ' (' + (Date.now() - t) + ' ms, ' + used.length + ' routines stood in): ' + describe(out.res).split('\n').join('\n  '));
    if (out.res.ok) ok++;
  }
  console.log(ok + '/' + n + ' runs in step');
  process.exitCode = ok === n ? 0 : 1;
}

module.exports = { run, IRQ_BYTES, STACK, READS_R };
