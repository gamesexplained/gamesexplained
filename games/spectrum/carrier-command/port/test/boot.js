'use strict';
// The port from the loader's hand-over ($84D0) beside the game: the word from the manual typed
// (or a wrong one), the title, its music and the options screen, keys held for a number of frames
// in turn, into the first passes of play (kit/spectrum/lockstep.js, entry).
//   node boot.js [script name]     (scripts below; default: play)
const path = require('path');
const lib = require('./lib.js');
const { Lockstep, describe } = require(path.join(lib.ROOT, 'kit/spectrum/lockstep.js'));
const standin = require('./standin.js');
const { loadPort } = require('./port.js');
const ls_ = require('./lockstep.js');

// Each script: a list of [key or null, frames], where a key may be 'WORD' (the manual's word,
// typed a letter each 16 frames) or 'WRONG' (a wrong one); then the passes to run.
const SCRIPTS = {
  play: { keys: [[null, 200], ['WORD'], ['ENTER', 6], [null, 300], ['A', 10]], passes: 3 },
  // the title's music: left to play for a while, then a key
  music: { keys: [[null, 200], ['WORD'], ['ENTER', 6], [null, 900], ['S', 10], [null, 60], ['A', 10]], passes: 2 },
  // the options: 2 (the controls), then 0 and N (the keys), five keys, Y
  options: { keys: [[null, 200], ['WORD'], ['ENTER', 6], [null, 300], ['O', 10], [null, 30], ['2', 8], [null, 20],
    ['0', 8], [null, 20], ['N', 8], [null, 20], ['Q', 8], [null, 12], ['W', 8], [null, 12], ['E', 8], [null, 12],
    ['R', 8], [null, 12], ['T', 8], [null, 12], ['SPACE', 8], [null, 20], ['Y', 8], [null, 30], ['S', 8], [null, 30], ['A', 10]], passes: 2 },
  // one wrong word, then the right one
  wrong: { keys: [[null, 200], ['WRONG'], ['ENTER', 6], [null, 60], ['WORD'], ['ENTER', 6], [null, 300], ['A', 10]], passes: 2 },
  // two wrong words: the machine is wiped and resets, and the port's program ends there
  reset: { keys: [[null, 200], ['WRONG'], ['ENTER', 6], [null, 60], ['WRONG'], ['ENTER', 6]], passes: 1, reset: true },
};

// a word's letters, read from the machine as the word's turn comes (each question asks for
// another word)
function letters(k, m) {
  const word = k === 'WORD' ? lib.answer(m) : 'ZZZ';
  const out = [];
  for (const ch of word) out.push([ch === ' ' ? 'SPACE' : ch, 6], [null, 10]);
  return out;
}

function run(name = 'play', o = {}) {
  const sc = SCRIPTS[name];
  const CC = loadPort();
  const m = lib.boot();
  const P = CC.makePort(new Uint8Array(65536), {});
  standin.install(P);
  let ended;
  const program = function* () { ended = yield* P.program(true); };
  const ls = new Lockstep({ machine: m, port: P, program, checkpoints: P.CHECKPOINTS,
    irqs: { 0x8585: 'interrupt' }, irqBytes: ls_.IRQ_BYTES, chips: ['border', 'paging', 'ay'], stack: ls_.STACK,
    ignore: ls_.IGNORE, ignoreBanks: ls_.IGNORE_BANKS, readsR: ls_.READS_R, entry: 0x84D0, maxFrames: 4000 });
  // the keys go in as the frames pass; the word is read from the machine once the question is up
  let plan = null, at = 0, left = 0;
  const res = ls.run({ passes: sc.passes, stopOnDiff: true,
    onFrame: (f, mm) => {
      if (!plan) {
        if (f < sc.keys[0][1]) return;
        plan = sc.keys.slice(1);
        at = 0; left = 0;
      }
      while (left <= 0 && at < plan.length) {
        if (plan[at][0] === 'WORD' || plan[at][0] === 'WRONG') {
          plan = plan.slice(0, at).concat(letters(plan[at][0], mm), plan.slice(at + 1));
        }
        const [k, n] = plan[at++];
        mm.releaseAll();
        if (k) mm.press(k);
        left = n;
      }
      if (left > 0) left--;
      else mm.releaseAll();
    } });
  // the reset: the port's program ends with it, and the game, run on, wipes the memory from
  // $4000 up and ends in the ROM
  if (sc.reset) {
    const why = res.diverged && res.diverged.why;
    if (ended === P.RESET && why === 'the port\'s program returned') {
      m.runFrames(100);
      res.ok = m.cpu.pc < 0x4000;
      res.diverged = res.ok ? undefined : { why: 'the game did not reset: its program counter is at $' + m.cpu.pc.toString(16) };
    } else if (res.ok) {
      res.ok = false;
      res.diverged = { why: 'the port did not reset' };
    }
  }
  return { res, P, m, ls };
}

if (require.main === module) {
  const names = process.argv[2] ? [process.argv[2]] : Object.keys(SCRIPTS);
  let bad = 0;
  for (const n of names) {
    const t = Date.now();
    let out;
    try { out = run(n); } catch (e) { console.log(n + ': ' + (e.stack || e.message).split('\n').slice(0, 8).join('\n  ')); bad++; continue; }
    console.log(n + ' (' + (Date.now() - t) + ' ms, ' + out.P.standInsUsed.size + ' stood in): ' + describe(out.res).split('\n').join('\n  '));
    if (!out.res.ok) bad++;
  }
  process.exitCode = bad ? 1 : 0;
}
module.exports = { run, SCRIPTS };
