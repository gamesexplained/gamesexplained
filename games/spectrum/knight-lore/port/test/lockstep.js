'use strict';
// The whole port beside the game, pass by pass (kit/spectrum/lockstep.js): from the hand-over,
// through the menu into play, or from the moments of play in work/states, with the sessions'
// input (sessions.js's player) given pass by pass. The game runs on the 48K machine (lib.js);
// routines the port has not written are the game's own code (standin.js).
//   node lockstep.js [passes] [state name filter, "boot", "scenarios" or a scenario's name] [seed]
const path = require('path');
const lib = require('./lib.js');
const { Lockstep, describe } = require(path.join(lib.ROOT, 'kit/spectrum/lockstep.js'));
const standin = require('./standin.js');
const { loadPort } = require('./port.js');
const { player } = require('./sessions.js');

// The game takes no interrupts. Its random numbers take the refresh register at four LD A,Rs (the
// object loop's, chase_pick_axis's, transform_frame's and scatter_charms's) and, at the end of
// each pass, a byte of memory anywhere (the ROM and the stack too) by the pass count.
const READS_R = [0xAFE4, 0xB64F, 0xC357, 0xC485];
const READS_AT = [0xB00A];
// the game's stack: $5BA0 down
const STACK = [0x5B00, 0x5B9F];

// The keys for the start, frame by frame: nothing for 100 frames, then 0 for 10.
function startInput() {
  return (f, m) => {
    m.releaseAll();
    if (f >= 100 && f < 110) m.press('0');
  };
}

// A scenario's input, frame by frame: its steps in turn, each waiting for its moment (pass: the
// lockstep's pass count reached; mark: the game's main program at that mark's address since the
// last step began; after: so many frames after the last step ended), then holding its keys (key
// names) and the Kempston stick's bits (joy) for its frames, or until the game reaches the mark
// named by until. Once the steps are done, the sessions' player.
function script(m, steps, marks) {
  const seen = {}, log = [];
  for (const [name, a] of Object.entries(marks)) {
    const prev = m.hooks[a];
    // the lockstep's copy of the machine, run on ahead, has the same hooks: only this machine's
    // visits count
    m.hooks[a] = q => {
      if (q === m && seen[name] !== m.frames) { seen[name] = m.frames; log.push(name + ' at frame ' + m.frames); }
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
        mm.releaseAll(); mm.joy = 0; from = mm.frames; hold = 0; i++; return;
      }
      const s = steps[i];
      if (!s) return;
      const ready = s.pass !== undefined ? ls.passes >= s.pass : s.mark ? seen[s.mark] >= began : mm.frames - from >= (s.after || 0);
      if (!ready) return;
      mm.releaseAll(); mm.joy = s.joy || 0;
      for (const k of s.keys || []) mm.press(k);
      hold = s.frames || 1;
      from = began = mm.frames;
    },
  };
}
// where the main program shows each way out of play: the menu's loop, the game over, the summary,
// the end of the quest
const MARKS = { menu: 0xBD23, over: 0xBA22, summary: 0xBA93, won: 0xBAC4 };

// The ways out of play the sessions seldom reach, each forced from a moment of play by setting what
// the game keeps, with what follows: the game over's screens, the menu and each of its choices,
// and play on the choice made.
const JOY = lib.JOY;
// The menu's first turn plays the title tune, which a key held across a note's end stops (and
// that key is lost): a key stops it, and the choices wait for the menu's next turn. The summary
// waits while any key is held, so each scenario begins with every key let go. The pause is looked
// at once a pass, so its key is held for longer than a pass.
const MENU = [{ mark: 'menu' }, { after: 50, keys: ['1'], frames: 12 }, { mark: 'menu' }];
const SCENARIOS = {
  // the last life lost (Sabreman killed with no lives left); at the menu, the Kempston stick and
  // directional control chosen, and played
  lives: { state: 's1-p0100', poke: R => { R[0x5BBA] = 0; R[0x5C15] |= 0x40; }, passes: 260, steps: [
    { keys: [], frames: 1 },
    ...MENU, { after: 10, keys: ['2'], frames: 4 }, { after: 10, keys: ['5'], frames: 4 }, { after: 10, keys: ['0'], frames: 6 },
    { after: 120, joy: JOY.UP, frames: 60 }, { joy: JOY.RIGHT, frames: 30 }, { joy: JOY.UP, frames: 40 }, { joy: JOY.FIRE, frames: 10 },
    { joy: JOY.LEFT, frames: 30 }, { joy: JOY.DOWN | JOY.UP, frames: 20 }, { joy: JOY.UP | JOY.FIRE, frames: 40 }] },
  // the fortieth day dawns: the moon about to set, on day 39; the cursor keys chosen
  days: { state: 's2-p0200', poke: R => { R[0x5BB9] = 0x39; R[0xC44D] = 0x59; R[0xC467] = 0xDF; }, passes: 200, steps: [
    { keys: [], frames: 1 },
    ...MENU, { after: 10, keys: ['3'], frames: 4 }, { after: 10, keys: ['0'], frames: 6 },
    { after: 120, keys: ['7'], frames: 60 }, { keys: ['8'], frames: 30 }, { keys: ['0'], frames: 10 }, { keys: ['6'], frames: 10 }] },
  // the sun sets: man to wolf; CAPS SHIFT pauses and again goes on, then SPACE the same
  wolf: { state: 's3-p0150', poke: R => { R[0xC44D] = 0x58; R[0xC467] = 0xDF; }, passes: 160, steps: [
    { pass: 90, keys: ['CAPS'], frames: 12 }, { after: 40, keys: ['CAPS'], frames: 6 }, { after: 10, keys: ['A'], frames: 40 },
    { after: 5, keys: ['SPACE'], frames: 12 }, { after: 30, keys: ['SPACE'], frames: 6 }] },
  // the fourteenth charm dropped in the cauldron: the quest won, the end, the menu; the Interface
  // 2's sticks chosen, and played with the keys of its left stick
  won: { state: 't88-p020', poke: R => {
    const c = 0x5C48;
    R[0x5BBB] = 0x0D;
    R.fill(0, c, c + 0x20);
    R[c] = 0x68 | R[0xC27D + 0x0D]; R[c + 1] = 0x80; R[c + 2] = 0x80; R[c + 3] = 0xA0;
    R[c + 4] = 5; R[c + 5] = 5; R[c + 6] = 0x0C; R[c + 8] = 0x88; R[c + 0x0B] = 0xFE;
  }, passes: 400, maxFrames: 6000, steps: [
    { keys: [], frames: 1 },
    ...MENU, { after: 10, keys: ['4'], frames: 4 }, { after: 10, keys: ['0'], frames: 6 },
    { after: 120, keys: ['9'], frames: 60 }, { keys: ['7'], frames: 30 }, { keys: ['8'], frames: 30 }, { keys: ['6'], frames: 10 }, { keys: ['0'], frames: 10 }] },
};

function run(o) {
  const KL = loadPort();
  const sc = o.scenario ? SCENARIOS[o.scenario] : null;
  if (sc) o = Object.assign({ state: sc.state + '.json', passes: sc.passes }, ...Object.entries(o).filter(([, v]) => v !== undefined).map(([k, v]) => ({ [k]: v })));
  const boot = !o.state;
  const m = boot ? lib.boot() : lib.restore(lib.readState(o.state));
  if (sc && sc.poke) sc.poke(m.ram);
  const steps = sc ? script(m, sc.steps, MARKS) : null;
  const P = KL.makePort(new Uint8Array(65536), {});
  standin.install(P);
  if (o.onPort) o.onPort(P, m);
  const ls = new Lockstep({ machine: m, port: P, program: P => P.program(boot ? 'entry' : 'pass'), checkpoints: P.CHECKPOINTS,
    irqs: {}, readsR: READS_R, readsAt: READS_AT, chips: ['border', 'ear'], stack: STACK, entry: boot ? 0x6100 : undefined,
    ignore: [[0x5BA9, 0x5BAA], ...(o.ignore || [])], maxFrames: o.maxFrames || (sc && sc.maxFrames) || 3200, timing: o.timing });
  const input = player(lib.makeRnd(o.seed || 1)), start = startInput();
  let started = !boot, f0 = m.frames, last = m.frames;
  // a long while with no pass (the game over's screens, which wait for a key, and the menu): 0
  // pressed for six frames a second, as a player starting again would
  const idle = mm => { const d = mm.frames - last - 300; if (d < 0) return; mm.releaseAll(); mm.joy = 0; if (d % 50 < 6) mm.press('0'); };
  const res = ls.run({ passes: o.passes || 200, stopOnDiff: o.stopOnDiff !== false,
    onPass: o.onPass || ((n, mm) => { started = true; last = mm.frames; if (!steps || steps.done()) input(n, mm); }),
    onFrame: o.onFrame || ((f, mm, l) => {
      if (steps && !steps.done()) steps.frame(f, mm, l);
      else if (!started) start(mm.frames - f0, mm);
      else idle(mm);
    }) });
  return { res, ls, m, P, log: steps ? steps.log : [], steps: steps ? steps.done() : true, stepAt: steps ? steps.at : -1 };
}

if (require.main === module) {
  const passes = +(process.argv[2] || 200), filter = process.argv[3] || 'boot', seed = +(process.argv[4] || 1);
  if (filter === 'scenarios' || SCENARIOS[filter]) {
    let ok = 0;
    const names = SCENARIOS[filter] ? [filter] : Object.keys(SCENARIOS);
    for (const name of names) {
      const t = Date.now();
      let out;
      try { out = run({ scenario: name, seed, passes: +process.argv[2] ? passes : undefined }); } catch (e) { console.log(name + ': ' + (e.stack || e.message).split('\n').slice(0, 8).join('\n  ')); continue; }
      console.log(name + ' (' + (Date.now() - t) + ' ms, ' + out.P.standInsUsed.size + ' stood in): ' + describe(out.res).split('\n').join('\n  ') +
        '\n  ' + out.log.join(', ') + '; control_mode ' + out.m.ram[0x5BA4] + '; Sabreman type $' + out.m.ram[0x5C08].toString(16) + ', day ' + out.m.ram[0x5BB9].toString(16) + (out.steps ? '' : '; NOT every step taken: stopped at step ' + out.stepAt));
      if (out.res.ok && out.steps) ok++;
    }
    console.log(ok + '/' + names.length + ' scenarios in step');
    process.exitCode = ok === names.length ? 0 : 1;
    return;
  }
  const list = filter === 'boot' ? [null] : lib.states(filter);
  let ok = 0, n = 0;
  for (const f of list) {
    n++;
    let out;
    const t = Date.now();
    try { out = run({ state: f, passes, seed }); } catch (e) { console.log((f || 'boot') + ': ' + (e.stack || e.message || String(e)).split('\n').slice(0, 8).join('\n  ')); continue; }
    const used = [...out.P.standInsUsed];
    console.log((f || 'boot') + ' (' + (Date.now() - t) + ' ms, ' + used.length + ' routines stood in' + (process.env.SHOW ? ': ' + used.join(' ') : '') + '): ' + describe(out.res).split('\n').join('\n  '));
    if (out.res.ok) ok++;
  }
  console.log(ok + '/' + n + ' runs in step');
  process.exitCode = ok === n ? 0 : 1;
}

module.exports = { run, READS_R, READS_AT, STACK, SCENARIOS };
