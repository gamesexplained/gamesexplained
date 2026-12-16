'use strict';
// The whole port beside the game, pass by pass (kit/c64/lockstep.js), on the machine with nested
// interrupts: from the loader's hand-over (cold), or from the moments of play in work/states, with
// a joystick byte a frame; and along the paths session, through every way in and out of play.
//   node lockstep.js [frames] [session filter] [seed]
const path = require('path');
const lib = require('./lib.js');
const { Lockstep, describe } = require(path.join(lib.REPO, 'kit/c64/lockstep.js'));
const { loadPort } = require('./port.js');

const IGNORE = [];

// The main program's routines that read what the interrupt writes, a byte at a time, and what each
// writes from it: an interrupt that comes inside one changes the bytes it has still to read
// (kit/skills/core/70-minisite/play.md, "What lockstep cannot match"). despawn_far_creatures reads
// the creatures' sprites, which the frame's interrupt moves, and frees a creature far off the
// screen; checkpoint_if_safe reads Jack's place and state and save_checkpoint copies the view, the
// sprites and the creatures to the checkpoint. A pass that starts with differences only in what
// such a routine writes, after an interrupt the game took inside it in the pass before, has the
// game's memory put back in the port and is counted (races); any other difference stops the run.
const RACES = [
  { name: 'despawn_far_creatures', code: [0xA034, 0xA0A2],
    writes: [[0x02BE, 0x02C3], [0x0340, 0x0345], [0xA087, 0xA087], [0xA08E, 0xA08E]] },
  { name: 'checkpoint_if_safe', code: [0xBC89, 0xBDB6],
    writes: [[0x03E1, 0x0450], [0x0476, 0x047D], [0x0487, 0x0498], [0x04A1, 0x04A1], [0x05F0, 0x06DF]] },
];
const raceAt = pc => RACES.find(r => pc >= r.code[0] && pc <= r.code[1]);
// The frame's work overrunning its frame: the next frame's interrupt taken while a handler is under
// way, so that game_frame_band comes inside itself. It happens as the game starts from the
// hand-over, while the frame's work runs on what the loader left (port/scripts/handover.js): the
// outer spawn_creatures takes up the inner one's leftovers, and fills slots past the sixth. The port
// runs each interrupt whole, so a pass after it may differ anywhere, and has the game's memory put
// back too.
const OVERRUN = { name: 'the frame\'s work overrunning', writes: null };

// The paths session (scripts/paths.js): from the hand-over through every way in and out of play,
// each forced in turn. Its keys and stick are set as each frame begins; what it pokes is written
// at the next pass's start, to the game's memory and the port's alike.
function paths(o) {
  const drive = require('../scripts/paths.js').driver();
  let pending = [], P = null;
  return Object.assign({}, o, { session: 'cold',
    onPort: p => { P = p; },
    onFrame: (f, mm, l) => {
      if (f >= (o.frames || 3000)) l.stopped = true;
      const d = drive(f, mm.ram);
      mm.joy = 0x1F & ~d.joy; mm.releaseAll(); for (const k of d.keys) mm.press(k);
      pending = pending.concat(d.poke);
    },
    onPass: (n, mm) => { for (const [a, v] of pending) { mm.ram[a] = v; P.M[a] = v; } pending = []; } });
}

function run(o) {
  if (o.session === 'paths') o = paths(o);
  const JP = loadPort();
  const m = o.session === 'cold' || !o.session ? lib.boot() : lib.restore(o.session);
  const P = JP.makePort(new Uint8Array(65536), {});
  if (o.onPort) o.onPort(P, m);
  const cold = o.session === 'cold' || !o.session;
  const program = cold ? P => P.main() : P => P.resume();
  const ls = new Lockstep(Object.assign({ machine: m, port: P, program, checkpoints: P.CHECKPOINTS,
    irqs: { 0x80A0: 'irq_entry' }, irqBytes: JP.IRQ_BYTES, chips: ['colour', 'vic', 'sid'],
    ignore: o.ignore || IGNORE, maxFrames: o.maxFrames || 3000, timing: o.timing }, cold ? { entry: lib.ENTRY } : {}));
  // the cycles at which the game took an interrupt inside one of those routines, from its main program
  const raced = [];
  const take = m.take.bind(m);
  m.take = v => {
    const r = v !== 0xFFFE ? null : !m.depth ? raceAt(m.cpu.pc) : (m.ram[0x0314] | m.ram[0x0315] << 8) === 0x814C ? OVERRUN : null;
    if (r) raced.push({ cycle: m.cpu.cycles, r });
    return take(v);
  };
  const starts = [m.cpu.cycles];
  if (o.onLockstep) o.onLockstep(ls);
  P.M[0] = m.cpu.pdir; P.M[1] = m.cpu.pdata;
  // a moment of play goes on with the script it was saved from, past the frame it was saved at
  const f0 = m.inputFrame || 0;
  const input = o.input || lib.script(f0 + (o.frames || 3000), o.seed || 1);
  const inside = (a, w) => w.some(([f, l]) => a >= f && a <= l);
  const res = ls.run({ passes: o.passes || 1e9, stopOnDiff: false,
    onPass: (n, mm, l) => {
      const d = l.res.diffs[l.res.diffs.length - 1];
      if (d && d.pass === n && d.race === undefined) {
        const from = starts[n - 1] !== undefined ? starts[n - 1] : -1;
        const took = raced.filter(x => x.cycle > from && x.cycle <= d.cycle);
        d.race = d.count <= d.bytes.length && took.length > 0 &&
          (took.some(x => !x.r.writes) || d.bytes.every(b => !b.chip && took.some(x => inside(b.address, x.r.writes))));
        if (d.race) d.raceIn = [...new Set(took.map(x => x.r.name))];
        if (!d.race || o.stopOnRace) l.stopped = true;
      }
      starts[n] = mm.cpu.cycles;
      if (o.onPass) o.onPass(n, mm, l);
    },
    onFrame: o.onFrame || ((f, mm, l) => {
      const i = f;                                   // the machine's frame, kept in a moment of play
      if (i >= input.length) { l.stopped = true; }
      mm.joy = 0x1F & ~(i < input.length ? input[i] : 0);
    }) });
  res.races = res.diffs.filter(d => d.race);
  res.diffs = res.diffs.filter(d => !d.race);
  res.ok = !res.diverged && !res.diffs.length;
  return { res, ls, m, P };
}

if (require.main === module) {
  const frames = +(process.argv[2] || 2000), filter = process.argv[3] || '', seed = +(process.argv[4] || 1);
  const sessions = ['cold', 'paths'].filter(s => s.includes(filter)).concat(lib.states(filter).map(f => f.replace(/\.json$/, '')));
  let ok = 0;
  for (const s of sessions) {
    let out;
    const t0 = Date.now();
    try { out = run({ session: s, frames, seed }); } catch (e) { console.log(s + ': ' + (e.stack || e.message).split('\n').slice(0, 10).join('\n  ')); continue; }
    const races = out.res.races.length ? ' (' + out.res.races.length + ' after a race of the game\'s own, in ' +
      [...new Set(out.res.races.flatMap(d => d.raceIn))].join(' or ') + ': the game\'s memory put back)' : '';
    console.log(s + ' (' + ((Date.now() - t0) / 1000).toFixed(1) + ' s, ' + out.m.frames + ' frames): ' + describe(out.res).split('\n').join('\n  ') + races);
    if (out.res.ok) ok++;
  }
  console.log(ok + '/' + sessions.length + ' sessions in step');
  process.exitCode = ok === sessions.length ? 0 : 1;
}
module.exports = { run };
