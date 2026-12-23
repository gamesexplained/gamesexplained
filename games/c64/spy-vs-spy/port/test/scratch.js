'use strict';
// That the bytes the lockstep leaves out (SCRATCH, lockstep.js) are scratch: in the game's own run,
// none is read after a checkpoint before it is written again, but by the sum of zero page behind the
// random seed ($8DE4), whose bytes the port is given.  node port/test/scratch.js [frames] [kinds]
const lib = require('./lib.js');
const { SCRATCH, run } = require('./lockstep.js');
const frames = +(process.argv[2] || 4000), kinds = (process.argv[3] || 'idle,one,two,armed,trapped,fight,late').split(',');
const bad = new Map();
for (const kind of kinds) {
  let fresh = new Set();
  const out = run({ kind, seed: 2, frames, timing: () => { fresh = new Set(); }, onPass: (n, m) => {
    if (m.watched) return;
    m.watched = true;
    const S = new Set(SCRATCH), go = m.cpu.run;
    const reads = new Proxy({}, { set(t, k) { const a = +k; if (S.has(a) && !fresh.has(a) && !m.depth && (m.cpu.pc & 0xFFF0) !== 0x8DE0) { const w = '$' + a.toString(16) + ' at $' + m.cpu.pc.toString(16); bad.set(w, (bad.get(w) || 0) + 1); } return true; } });
    const writes = new Proxy({}, { set(t, k) { if (!m.depth) fresh.add(+k); return true; } });
    m.cpu.run = function (q) { return go.call(this, Object.assign({}, q, { reads: q.reads ? both(q.reads, reads) : reads, writes: q.writes ? both(q.writes, writes) : writes })); };
  } });
  console.log(kind + ': ' + out.res.passes + ' passes' + (out.res.ok ? '' : ', out of step'));
}
function both(a, b) { return new Proxy({}, { set(t, k, v) { a[k] = v; b[k] = v; return true; } }); }
for (const [w, n] of bad) console.log('read before it is written: ' + w + ', ' + n + ' times');
process.exitCode = bad.size ? 1 : 0;
console.log(bad.size ? 'NOT scratch' : SCRATCH.length + ' bytes are scratch');
