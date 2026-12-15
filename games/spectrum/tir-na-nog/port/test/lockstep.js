'use strict';
// The whole port beside the game, pass by pass (kit/spectrum/lockstep.js): from the loader's
// hand-over, through the options into play, or from the moments of play in work/states, with the
// sessions' input (sessions.js's player) given pass by pass, or a scenario's keys. The game runs
// on the 48K machine (lib.js, with its tape); routines the port has not written are the game's
// own code (standin.js).
//   node lockstep.js [passes] [state name filter, "boot", "scenarios" or a scenario's name] [seed]
const path = require('path');
const lib = require('./lib.js');
const { Lockstep, describe } = require(path.join(lib.ROOT, 'kit/spectrum/lockstep.js'));
const standin = require('./standin.js');
const { loadPort } = require('./port.js');
const { player } = require('./sessions.js');

// The game runs on the ROM's interrupt (IM 1), which counts FRAMES and reads the keyboard into
// LAST_K; the main program reads both. The loops that wait for either to change read them where
// they are, in both, turn by turn: their reads ($F4B5, $F4F4, $8F25, $8F67, $901E) are not handed
// over (IRQ_READ, by the address past each instruction). Its stack is $5E1F down (the loader's, at the hand-over,
// $5E0C down); the deepest it goes in play is $5DF5, in the ROM's keyboard scan.
const IRQ_BYTES = [0x5C78, 0x5C79, 0x5C08];
const POLLS = new Set([0xF4B8, 0xF4F7, 0x8F28, 0x8F6A, 0x9021]);
const IRQ_READ = cpu => !POLLS.has(cpu.pc);
const STACK = [0x5D60, 0x5E1E];

// A scenario's input, frame by frame: its steps in turn, each waiting for its moment (pass: the
// lockstep's pass count reached; mark: the game's main program at that mark's address since the
// last step began; after: so many frames after the last step ended), then holding its keys for its
// frames, or until the game reaches the mark named by until. Once the steps are done, the
// sessions' player.
function script(m, steps, marks) {
  const seen = {}, log = [];
  let last = null;
  for (const [name, a] of Object.entries(marks)) {
    const prev = m.hooks[a];
    // the lockstep's copy of the machine, run on ahead, has the same hooks: only this machine's
    // visits count
    m.hooks[a] = q => {
      if (q === m && seen[name] !== m.frames) {
        // a mark reached again and again while the game waits there is logged once
        if (last !== name) log.push(name + ' at frame ' + m.frames);
        seen[name] = m.frames; last = name;
      }
      return prev ? prev(q) : false;
    };
  }
  let i = 0, from = m.frames, began = m.frames, hold = 0;
  return {
    log,
    get at() { return i; },
    done: () => i >= steps.length && !hold,
    frame(f, mm, ls) {
      if (hold) {
        const s = steps[i];
        if (--hold && !(s.until && seen[s.until] >= began)) return;
        mm.releaseAll(); from = mm.frames; hold = 0; i++; return;
      }
      const s = steps[i];
      if (!s) return;
      const ready = s.pass !== undefined ? ls.passes >= s.pass : s.mark ? seen[s.mark] >= began : mm.frames - from >= (s.after || 0);
      if (!ready) return;
      mm.releaseAll();
      for (const k of s.keys || []) mm.press(k);
      hold = s.frames || 1;
      from = began = mm.frames;
    },
  };
}
// where the main program waits: the options' key loop (the instruction after LD (IY-$32),0 at
// $8F21), the version letter's loop ($901E), the save's "press a key" ($8F63), abandoned ($8FE6),
// and the pass ($F507)
const MARKS = { options: 0x8F25, letter: 0x901E, press: 0x8F67, abandoned: 0x8FE6, play: 0xF507 };

// The ways out of play the sessions never take, each from a moment of play: the options with 6;
// the game saved to tape under a letter and loaded back, with the hero moved in between; a load
// of a letter never saved, abandoned with SPACE; a save abandoned with SPACE held; the pause (5)
// and the walk-on switch (4).
const OPTIONS = [{ keys: [], frames: 2 }, { keys: ['6'], frames: 3 }, { mark: 'options' }];
const SCENARIOS = {
  // 6 for the options, 1 to play on
  resume: { state: 'walk-00200', passes: 120, steps: [...OPTIONS, { after: 20, keys: ['1'], frames: 4 }] },
  // saved as G, played on, loaded back as G, and played from there
  tape: { state: 'walk2-00100', passes: 200, maxFrames: 4000, steps: [
    ...OPTIONS, { after: 10, keys: ['2'], frames: 3 }, { mark: 'letter' }, { after: 5, keys: ['G'], frames: 3 },
    { mark: 'press' }, { after: 10, keys: ['ENTER'], frames: 3 }, { mark: 'options' }, { after: 10, keys: ['1'], frames: 3 },
    { pass: 40 }, { keys: ['X'], frames: 120 },
    ...OPTIONS, { after: 10, keys: ['3'], frames: 3 }, { mark: 'letter' }, { after: 5, keys: ['G'], frames: 3 },
    { mark: 'options' }, { after: 10, keys: ['1'], frames: 3 }] },
  // a load of K, which the tape does not have, waits until SPACE; a save with SPACE held at the
  // key that starts it is abandoned
  abandon: { state: 'walk3-00100', passes: 60, maxFrames: 4000, steps: [
    ...OPTIONS, { after: 10, keys: ['3'], frames: 3 }, { mark: 'letter' }, { after: 5, keys: ['K'], frames: 3 },
    { after: 60, keys: ['SPACE'], frames: 5 }, { mark: 'options' },
    { after: 10, keys: ['2'], frames: 3 }, { mark: 'letter' }, { after: 5, keys: ['B'], frames: 3 },
    { mark: 'press' }, { after: 10, keys: ['SPACE'], frames: 8 }, { mark: 'options' }, { after: 10, keys: ['1'], frames: 3 }] },
  // from the hand-over: 1 at the options, played on, then the game saved as T, played on,
  // loaded back and played from there (test_play.js runs it on the page's memory)
  handover: { passes: 400, maxFrames: 4000, steps: [
    { after: 50, keys: ['1'], frames: 4 }, { pass: 120 },
    ...OPTIONS, { after: 10, keys: ['2'], frames: 3 }, { mark: 'letter' }, { after: 5, keys: ['T'], frames: 3 },
    { mark: 'press' }, { after: 10, keys: ['ENTER'], frames: 3 }, { mark: 'options' }, { after: 10, keys: ['1'], frames: 3 },
    { pass: 200 }, ...OPTIONS, { after: 10, keys: ['3'], frames: 3 }, { mark: 'letter' }, { after: 5, keys: ['T'], frames: 3 },
    { mark: 'options' }, { after: 10, keys: ['1'], frames: 3 }] },
  // 5 pauses until 5 is pressed again; 4 turns the walk-on on, and later off
  pause: { state: 'walk-00100', passes: 160, steps: [
    { pass: 10, keys: ['5'], frames: 4 }, { after: 30, keys: ['5'], frames: 4 }, { after: 10, keys: [], frames: 1 },
    { pass: 30, keys: ['4'], frames: 6 }, { pass: 90, keys: ['4'], frames: 6 }] },
};

function run(o) {
  const TN = loadPort();
  const sc = o.scenario ? SCENARIOS[o.scenario] : null;
  if (sc) o = Object.assign({ state: sc.state ? sc.state + '.json' : undefined, passes: sc.passes }, ...Object.entries(o).filter(([, v]) => v !== undefined).map(([k, v]) => ({ [k]: v })));
  const boot = !o.state;
  const m = o.machine || (boot ? lib.boot() : lib.restore(lib.readState(o.state)));
  if (sc && sc.poke) sc.poke(m.ram);
  const steps = sc ? script(m, sc.steps, MARKS) : null;
  const saves = {};
  const P = TN.makePort(new Uint8Array(65536), { tape: { find: h => m.tape.find(h), save: () => {} } });
  standin.install(P);
  if (o.onPort) o.onPort(P, m);
  const ls = new Lockstep({ machine: m, port: P, program: P => P.program(boot ? 'entry' : 'pass'), checkpoints: P.CHECKPOINTS,
    halts: P.HALTS, irqs: { 0x0038: 'rom_frame' }, irqBytes: IRQ_BYTES, irqRead: IRQ_READ, chips: ['border'], stack: STACK,
    entry: boot ? 0x5E24 : undefined, ignore: o.ignore || [], maxFrames: o.maxFrames || (sc && sc.maxFrames) || 3000,
    timing: o.timing });
  const input = player(lib.makeRnd(o.seed || 1));
  let started = !boot, f0 = m.frames;
  // from the hand-over: nothing for 50 frames at the options, then 1 for 4
  const start = (f, mm) => { mm.releaseAll(); if (f >= 50 && f < 54) mm.press('1'); };
  const res = ls.run({ passes: o.passes || 200, stopOnDiff: o.stopOnDiff !== false,
    onPass: o.onPass || ((n, mm) => { started = true; if (!steps || steps.done()) input(n, mm); }),
    onFrame: o.onFrame || ((f, mm, l) => {
      if (steps && !steps.done()) steps.frame(f, mm, l);
      else if (!started) start(mm.frames - f0, mm);
    }) });
  return { res, ls, m, P, saves, log: steps ? steps.log : [], steps: steps ? steps.done() : true, stepAt: steps ? steps.at : -1 };
}

if (require.main === module) {
  const passes = +(process.argv[2] || 200), filter = process.argv[3] || 'boot', seed = +(process.argv[4] || 1);
  const show = (name, out, t) => console.log(name + ' (' + (Date.now() - t) + ' ms, ' + out.P.standInsUsed.size + ' stood in' +
    (out.P.standInsUsed.size ? ': ' + [...out.P.standInsUsed].join(', ') : '') + '): ' + describe(out.res).split('\n').join('\n  ') +
    (out.log.length ? '\n  marks: ' + out.log.join(', ') : '') + (out.steps ? '' : '\n  the scenario stopped at step ' + out.stepAt) +
    (out.m.tape.log.length ? '\n  tape: ' + out.m.tape.log.join(', ') : ''));
  if (filter === 'scenarios' || SCENARIOS[filter]) {
    for (const name of SCENARIOS[filter] ? [filter] : Object.keys(SCENARIOS)) {
      const t = Date.now();
      try { show(name, run({ scenario: name, seed, passes: +process.argv[2] ? passes : undefined }), t); } catch (e) { console.log(name + ': ' + (e.stack || e.message).split('\n').slice(0, 8).join('\n  ')); }
    }
  } else if (filter === 'boot') {
    const t = Date.now();
    show('boot', run({ passes, seed }), t);
  } else {
    for (const f of lib.states(filter)) {
      const t = Date.now();
      try { show(f, run({ state: f, passes, seed }), t); } catch (e) { console.log(f + ': ' + (e.stack || e.message).split('\n').slice(0, 8).join('\n  ')); }
    }
  }
}
module.exports = { run, SCENARIOS, STACK, IRQ_BYTES, IRQ_READ };
