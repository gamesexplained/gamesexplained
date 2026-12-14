'use strict';
// The sound effects checked alone against the game's (check.js): the beeper's edges at their
// T-states (timed), and the sound chip's routines on memory.
const { check, prefetch } = require('./check.js');
prefetch(['beeper_effects']);
const any = (rnd, list) => list[rnd(list.length)];
let fails = 0;
const setup = (sound) => (c, rnd) => {
  c.M[0xFF57] = sound === undefined ? rnd(3) : sound;
  c.M[0xFF58] = rnd(2) ? 1 << rnd(8) : rnd(256); c.M[0xFF59] = rnd(3) ? rnd(8) : 0;
  c.M[0xCABD] = rnd(2); c.M[0xCABE] = 1 + rnd(5); c.M[0xCABF] = rnd(3) ? rnd(16) : 0;
  c.M[0xCAC0] = 0; c.M[0xCAC1] = rnd(0x30); c.M[0xCAC2] = rnd(256); c.M[0xFF5A] = rnd(8);
  c.M[0x7EC7] = rnd(4) ? 1 + rnd(12) : 1; for (let k = 0; k < 6; k++) c.M[0x7EBF + k] = 1 + rnd(16);
  c.M[0xFF20] = rnd(32);
};
for (const o of [
  { name: 'beeper_effects', cases: 600, timed: true, setup: setup(1) },
  { name: 'beeper_effects', cases: 400, setup: setup() },
]) fails += check(o).fails;
process.exitCode = fails ? 1 : 0;

// The whole time of a frame's effect: the game's T-states from the CALL's return address pushed to
// the RET, against what the port counts (P.T), which the page's clock adds to the interrupt's time
{
  const path = require('path');
  const lib = require('./lib.js');
  const { CPU } = require(path.join(lib.ROOT, 'kit/spectrum/z80.js'));
  const { loadPort } = require('./port.js');
  const AT = loadPort();
  const base = lib.restore(lib.readState(lib.states('')[5])).ram.slice();
  const rnd = lib.makeRnd(7);
  let bad = 0, n = 0;
  for (let k = 0; k < 400; k++) {
    const c = { M: base.slice() };
    setup(rnd(4) ? 1 : 0)(c, rnd);
    const A = c.M.slice(), B = c.M.slice();
    const cpu = new CPU(A, { io: { in: () => 0xFF, out: () => {} } });
    cpu.sp = 0xFF00; cpu.push(0); cpu.pc = 0xC96A; cpu.tstates = 0;
    for (let i = 0; i < 1e6 && !(cpu.pc === 0 && cpu.sp === 0xFF00); i++) cpu.step();
    const P = AT.makePort(B, { in: () => 0xFF, out: () => {} });
    P.T = 0;
    P.beeper_effects({});
    n++;
    // the game's count includes the RET's 10, as the port's does
    if (cpu.tstates !== P.T) { if (bad++ < 5) console.log('  x case ' + k + ': FF58=' + c.M[0xFF58] + ' FF59=' + c.M[0xFF59] + ' game ' + cpu.tstates + ' T, port ' + P.T); }
  }
  console.log((bad ? 'FAIL' : 'ok  ') + ' beeper_effects whole time: ' + (n - bad) + '/' + n + ' cases the same');
  if (bad) fails++;
}
process.exitCode = fails ? 1 : 0;
