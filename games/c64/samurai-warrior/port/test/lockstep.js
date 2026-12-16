'use strict';
// The whole port beside the game, pass by pass (kit/c64/lockstep.js): from the moments of play in
// work/states, or from the cold start ("cold": the title, then the demo, which plays itself), each
// driven by the test player (lib.bot) seeded from the moment's frame. The game runs on
// kit/c64/machine.js with its timers; routines the port has not written are the game's own code
// (standin.js).
//   node port/test/lockstep.js [passes, default 600] [state name filter, or "cold"] [seed]
const path = require('path');
const lib = require('./lib.js');
const { Lockstep, describe } = require(path.join(lib.REPO, 'kit/c64/lockstep.js'));
const standin = require('./standin.js');
const { loadPort } = require('./port.js');

// Memory compared at the start of each pass: all but the processor port and the stack page.
const COMPARE = [[0x02, 0xFF], [0x200, 0xFFFF]];
// The interrupt handlers, by the address the vectors at $FFFE and $FFFA point to: the bare RTI the
// cold start sets, the title's raster interrupt and its NMI, play's IRQ and NMI and its RESET.
const IRQS = { 0x3820: 'rti_only', 0x3980: 'title_irq', 0x39A9: 'nmi_ack', 0x4076: 'irq_play', 0x409A: 'nmi_play', 0x40B3: 'rti_reset' };

function run(o) {
  const SW = loadPort();
  const cold = o.state === 'cold';
  const s = cold ? null : lib.readState(o.state);
  const m = cold ? lib.boot() : lib.restore(s);
  const P = SW.makePort(new Uint8Array(65536), {});
  standin.install(P, SW.IRQ_BYTES);
  if (o.onPort) o.onPort(P, m);
  // The player moves the stick at the start of each pass. Where no pass starts (the title, the
  // high scores) it moves once a frame at the next checkpoint both reach (timing is called there).
  const play = lib.bot((o.seed || 1) * 7919 + (cold ? 0 : s.frame || 0));
  let passFrame = m.frames, due = false;
  const timing = st => { if (o.timing) o.timing(st); if (due) { due = false; if (!cold) play(m); } };
  const irqs = {};
  for (const [a, n] of Object.entries(IRQS)) irqs[a] = n;
  const ls = new Lockstep({ machine: m, port: P, program: P => (cold ? P.main('cold_start') : P.resume()),
    checkpoints: P.CHECKPOINTS, irqs, irqBytes: SW.IRQ_BYTES, compare: COMPARE,
    chips: ['colour', 'vic', 'sid'], ignore: o.ignore || [], maxFrames: o.maxFrames || 1500, timing,
    entry: cold ? lib.START : undefined });
  P.M[0] = m.cpu.pdir; P.M[1] = m.cpu.pdata;
  if (o.onLockstep) o.onLockstep(ls, P, m);
  const res = ls.run({ passes: o.passes || 600, stopOnDiff: o.stopOnDiff !== undefined ? o.stopOnDiff : true,
    onPass: (n, mm, l) => {
      if (o.onPass) o.onPass(n, mm, l); else { passFrame = mm.frames; due = false; if (!cold) play(mm); }
    },
    onFrame: o.onFrame || ((f, mm) => { if (f - passFrame > 2) due = true; }) });
  res.ok = !res.diverged && !res.diffs.length;
  return { res, ls, m, P };
}

if (require.main === module) {
  const passes = +(process.argv[2] || 600), filter = process.argv[3] || '', seed = +(process.argv[4] || 1);
  const list = filter === 'cold' ? ['cold'] : lib.states(filter);
  let ok = 0, n = 0;
  for (const f of list) {
    n++;
    let out;
    try { out = run({ state: f, passes, seed }); } catch (e) { console.log(f + ': ' + (e.stack || e.message).split('\n').slice(0, 6).join('\n  ')); continue; }
    const used = [...out.P.standInsUsed];
    console.log(f + (used.length ? ' (the game\'s code stood in for ' + used.length + ' routines)' : '') + ': ' + describe(out.res).split('\n').join('\n  '));
    if (out.res.ok && !used.length) ok++;
  }
  console.log(ok + '/' + n + ' moments in step, every routine the port\'s own');
  process.exitCode = ok === n ? 0 : 1;
}

module.exports = { run, COMPARE, IRQS };
