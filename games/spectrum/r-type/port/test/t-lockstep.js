'use strict';
// The whole port in lockstep with the game (kit/spectrum/lockstep.js), from the hand-over at $85FD
// (the credits, level 1's load, the title) or from a few seconds into a level, through seeded
// play, compared at the start of every pass of the main loop.
//   node test/t-lockstep.js [seed] [passes] [level: 0 for the hand-over, 1-8 from that level]
// The tape: where the game's loader starts ($8F1F) the game is handed the block it asks for (the
// header of the level whose digit is at $719C, then its data) from work/rtype.tzx, at once, and
// the port the same bytes through io.tape.
const path = require('path'), fs = require('fs');
const lib = require('./lib.js');
const { loadPort } = require('./port.js');
const { Lockstep, describe } = require(path.join(lib.ROOT, 'kit', 'spectrum', 'lockstep.js'));
const { tzx } = require(path.join(lib.ROOT, 'kit', 'spectrum', 'tapeload.js'));

// level N's header and data: blocks 33 + 4N and 34 + 4N of the tape (scripts/route.js)
let BLOCKS = null;
const blocks = () => BLOCKS || (BLOCKS = new Map(tzx(fs.readFileSync(path.join(lib.WORK, 'rtype.tzx'))).filter(d => d.data).map(d => [d.k, d.data])));
function tape(M) {
  return (ix, de) => {
    const n = M[0x719C] - 0x30;
    const data = blocks().get((ix === 0x6000 ? 33 : 34) + 4 * n);
    if (!data || data[0] !== 0xE6 || data.length < de + 2) return false;
    M.set(data.subarray(1, 1 + de), ix);
    return true;
  };
}
// the game's side: at $8F1F the block put in place, the carry set and the loader's own return
// ($FEC0: EI, RET C) taken
function tapeHook(m) {
  m.hooks[0x8F1F] = q => {
    const c = q.cpu;
    const ok = tape(q.ram)(c.ix, c.d << 8 | c.e);
    c.f = ok ? c.f | 1 : c.f & ~1;
    if (!ok) throw new Error('t-lockstep: no tape block for level ' + (q.ram[0x719C] - 0x30));
    c.iff1 = c.iff2 = 1;
    const sp = c.sp;
    c.pc = q.ram[sp] | q.ram[(sp + 1) & 0xFFFF] << 8;
    c.sp = (sp + 2) & 0xFFFF;
    return true;
  };
}

const READS_R = [0xBEDB, 0xBF36, 0xF708, 0xF711, 0xF539, 0xF6C5, 0xF6CE, 0xE328, 0xE34C, 0xE385, 0xF6DC, 0xF6E5];

function session(o = {}) {
  const m = o.level ? lib.atLevel(o.level) : lib.fromState('start');
  if (o.level) {
    // on to the top of the main loop
    m.hooks[0x8649] = () => true;
    if (m.runTStates(m.FRAME * 10) !== false) throw new Error('t-lockstep: level ' + o.level + ' never reached the main loop');
    delete m.hooks[0x8649];
  }
  tapeHook(m);
  const P = loadPort(new Uint8Array(65536), {});
  P.io = { tape: tape(P.M) };
  const seen = { life_lost: 0, game_over: 0, continue_game: 0, load_level: 0, title: 0, enter_name: 0, pause: 0 };
  for (const k of Object.keys(seen)) {
    const f = P[k];
    P[k] = f.constructor.name === 'GeneratorFunction' ? function* (...a) { seen[k]++; return yield* f.apply(this, a); } : function (...a) { seen[k]++; return f.apply(this, a); };
  }
  const ls = new Lockstep({
    machine: m, port: P, program: P => P.program(o.level ? 0x8649 : 0x85FD), passAt: 0x8649,
    entry: o.level ? undefined : 0x85FD,
    checkpoints: [0x8649, 0x77D5, 0x77F2], halts: [0xFDEC, 0x8189],
    irqs: { 0x8383: 'frame' }, irqBytes: [0x7A8A, ...Array.from({ length: 0x280 }, (_, k) => 0x7800 + k)], readsR: READS_R,
    stack: [0xFF80, 0xFFFF], ignore: [[0xFBC9, 0xFBCA]],
    timing: o.timing ? st => o.timing(st, P) : undefined, maxFrames: 3000,
  });
  // The player's keys change at a frame the game begins, at the port's next yield. In the main loop
  // the port reads the keys (pause, read_controls) at the start of its pass, and then polls the
  // frame counter, a line of the game's at each poll, while the game runs the pass behind it: a
  // change there would reach the game's reads and not the port's. So from the top of the loop
  // ($8649) to read_controls' return ($8662) the keys stay as they are (death_wait's call, which
  // may wait for keys itself, left open)
  let hold = false;
  const gate = (a, v) => { const prev = m.hooks[a]; m.hooks[a] = q => { if (!q.lookahead) hold = v; return prev ? prev(q) : false; }; };
  gate(0x8649, true); gate(0x864D, false); gate(0x8650, true); gate(0x8662, false);
  const p = lib.player(o.seed || 1);
  const r = ls.run({ passes: o.passes || 2000, stopOnDiff: o.stopOnDiff !== false, onFrame: (f, mm) => { if (!hold) p(f, mm); if (o.onFrame) o.onFrame(f, mm, ls); },
    onPass: (n, mm, l) => { if (o.onPass) o.onPass(n, mm, l); } });
  return { r, m, P, ls, seen };
}
module.exports = { session, tape };
if (require.main === module) {
  const seed = +(process.argv[2] || 1), passes = +(process.argv[3] || 2000), level = +(process.argv[4] || 0);
  const t0 = Date.now();
  const { r, m, seen } = session({ seed, passes, level });
  console.log(JSON.stringify(seen));
  const d = describe(r);
  console.log(Array.isArray(d) ? d.join('\n') : d);
  console.log('frames', m.frames, 'seconds', (Date.now() - t0) / 1000);
  process.exitCode = r.ok ? 0 : 1;
}
