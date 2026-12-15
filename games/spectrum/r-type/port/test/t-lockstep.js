'use strict';
// The whole port in lockstep with the game (kit/spectrum/lockstep.js), from the hand-over at $85FD
// (the credits, level 1's load, the title) or from a few seconds into a level, through seeded
// play, compared at the start of every pass of the main loop.
//   node test/t-lockstep.js [seed] [passes] [level: 0 for the hand-over, 1-8 from that level]
// session(o) also takes state (a moment saved in work/, such as level-N-boss: the level's boss on
// screen), ctl and define (the controls chosen at the title), pause and force (test/t-battery.js)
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
// ($FEC0: EI, RET C) taken (T, the blocks: tape above, or a test's own)
function tapeHook(m, T = tape) {
  m.hooks[0x8F1F] = q => {
    const c = q.cpu;
    const ok = T(q.ram)(c.ix, c.d << 8 | c.e);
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

// (o.machine, o.tape and o.port: a machine at the hand-over, the blocks and the port, where a test
// brings its own, as ../../test_play.js does from the listings and the page)
function session(o = {}) {
  const m = o.machine || (o.state ? lib.fromState(o.state) : o.level ? lib.atLevel(o.level) : lib.fromState('start'));
  if (o.level || o.state) {
    // on to the top of the main loop
    m.hooks[0x8649] = () => true;
    if (m.runTStates(m.FRAME * 10) !== false) throw new Error('t-lockstep: level ' + o.level + ' never reached the main loop');
    delete m.hooks[0x8649];
  }
  tapeHook(m, o.tape);
  const P = o.port || loadPort(new Uint8Array(65536), {});
  P.io = { tape: (o.tape || tape)(P.M) };
  const seen = { life_lost: 0, game_over: 0, continue_game: 0, load_level: 0, title: 0, enter_name: 0, pause: 0 };
  for (const k of Object.keys(seen)) {
    const f = P[k];
    P[k] = f.constructor.name === 'GeneratorFunction' ? function* (...a) { seen[k]++; return yield* f.apply(this, a); } : function (...a) { seen[k]++; return f.apply(this, a); };
  }
  const ls = new Lockstep({
    machine: m, port: P, program: P => P.program(o.level || o.state ? 0x8649 : 0x85FD), passAt: 0x8649,
    entry: o.level || o.state ? undefined : 0x85FD,
    checkpoints: [0x8649, 0x77D5, 0x77F2], halts: [0xFDEC, 0x8189],
    irqs: { 0x8383: 'frame' }, irqBytes: [0x7A8A, ...Array.from({ length: 0x280 }, (_, k) => 0x7800 + k), 0xFBCD, 0xFBCE, 0xFBCF, 0xFBD0, 0xFBD1, 0xFBD2], readsR: READS_R, readsAt: [0xC064, [0xF121, 0x7E]],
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
  // the pause's loop ($8B83) waits for CAPS SHIFT and 2: the keys move on there, and stay from its
  // end ($8B8F) as in the pass around it
  gate(0x8B83, false); gate(0x8B8F, true);
  // At the title (from $7796 to the first life, $863D) the player chooses the controls (o.ctl) with
  // their fire, or with ENTER first defines six keys (o.define: LEFT, RIGHT, UP, DOWN, FIRE, DETACH)
  let title = -1;
  const mark = (a, f) => { const prev = m.hooks[a]; m.hooks[a] = q => { if (!q.lookahead) f(); return prev ? prev(q) : false; }; };
  // the title's frames count from its first look at the keys (title_keys, $BF92)
  mark(0x7796, () => { title = -2; });
  mark(0xBF92, () => { if (title === -2) title = 0; });
  mark(0x863D, () => { title = -1; });
  mark(0x8B7F, () => { seen.paused = (seen.paused || 0) + 1; });
  mark(0xBFD4, () => { seen['key defined'] = (seen['key defined'] || 0) + 1; });
  mark(0xC045, () => { seen['controls ' + m.ram[0x74FB]] = (seen['controls ' + m.ram[0x74FB]] || 0) + 1; });
  mark(0x8F1F, () => { if (m.cpu.ix === 0x6000) { const k = 'level ' + String.fromCharCode(m.ram[0x719C]) + ' loaded'; seen[k] = (seen[k] || 0) + 1; } });
  const ctl = o.ctl || lib.SINCLAIR;
  const press = (mm, c) => { if (typeof c === 'object') mm.joy |= c.joy; else mm.press(c); };
  function atTitle(f, mm) {
    mm.releaseAll(); mm.joy = 0;
    const t = title++;
    if (o.define && t >= 10 && t < 20) { mm.press('ENTER'); return; }
    if (o.define && t < 50 + 6 * 30) { const k = t - 50; if (k >= 0 && k % 30 < 8) mm.press(o.define[Math.floor(k / 30)]); return; }
    if (t > 20 && (t & 8)) press(mm, ctl.fire);
  }
  // o.pause: frames from the session's start at which CAPS SHIFT and 1 are held (the pause), 120
  // frames later CAPS SHIFT and 2 (play again)
  const pauses = new Map();
  for (const f0 of o.pause || []) for (let k = 0; k < 8; k++) { pauses.set(f0 + k, '1'); pauses.set(f0 + 120 + k, '2'); }
  // o.force: { pass: what } done to both machines at the start of that pass, where they hold the
  // same memory: the port's routine run, and each byte it changed put in the game's memory too.
  // 'boss' destroys the level's boss (boss_killed), 'eye' gives level 8's boss its tenth hit ($7DF9:
  // its own routine at $F07F then destroys it the level's way), 'score' gives 90,000 points (the
  // second digit of the score, $71CA, made 9) so that the game's end enters a best pilot
  const FORCE = { boss: P => P.boss_killed(), eye: P => { P.M[0x7DF9] = 0x0A; }, score: P => { P.M[0x71CA] = 0x39; } };
  function force(what, mm) {
    const M = P.M, before = M.slice();
    FORCE[what](P);
    for (let a = 0x4000; a < 0x10000; a++) if (M[a] !== before[a]) mm.ram[a] = M[a];
  }
  let f0 = -1;
  const due = [];
  const p = lib.player(o.seed || 1, ctl);
  if (o.setup) o.setup(m, P, ls);
  const r = ls.run({ passes: o.passes || 2000, stopOnDiff: o.stopOnDiff !== false,
    onFrame: (f, mm) => {
      if (f0 < 0) f0 = f;
      if (title === -2) { mm.releaseAll(); mm.joy = 0; } else if (title >= 0) atTitle(f, mm);
      else if (pauses.has(f - f0)) { mm.releaseAll(); mm.joy = 0; mm.press('CAPS'); mm.press(pauses.get(f - f0)); }
      else if (!hold) p(f, mm);
      if (o.onFrame) o.onFrame(f, mm, ls);
    },
    onPass: (n, mm, l) => {
      if (o.force && o.force[n]) due.push(o.force[n]);
      // a boss only while the ship is in play: no life being lost ($7A8D), the level not ending
      const R = mm.ram, what = due[0];
      // ('boss!': at once, from a moment where the ship would run into the boss)
      if (what && (what !== 'boss' || (!R[0x7A8D] && !R[0x7A8F]))) { due.shift(); seen[what] = (seen[what] || 0) + 1; force(what.replace('!', ''), mm); }
      if (o.onPass) o.onPass(n, mm, l);
    } });
  return { r, m, P, ls, seen };
}
module.exports = { session, tape, tapeHook };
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
