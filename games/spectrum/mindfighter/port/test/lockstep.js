'use strict';
// The whole port beside the game (kit/spectrum/lockstep.js), from the engine's first instruction
// ($89F0, the loader's hand-over) through the story's lines typed by the typist (machine.js), every
// byte of memory compared at each of the main loop's calls (the checkpoints, g-main.js).
//
// The interrupt writes FLAGS ($5C3B, bit 5 a new key) and LAST_K ($5C08), and the main program
// reads them: the port reads each through P.io.irqByte and gets the values the game read, but for
// the polling loops that wait for bit 5 ($813C, $815D), which read FLAGS directly in both.
//   node lockstep.js [48|128] [script name] [passes]
const path = require('path');
const lib = require('./lib.js');
const { Lockstep, describe } = require(path.join(lib.ROOT, 'kit/spectrum/lockstep.js'));
const { makeMachine, Tape, Typist, waiting } = require('./machine.js');

const CHECKPOINTS = [0x6E43, 0x6E48, 0x6E9F, 0x6EBF, 0x816F];
const HALTS = [0x85E7, 0x8691, 0x0992];
const STACK = [0x5E00, 0x5E79];

function run(o = {}) {
  const model = o.model || 48;
  const MF = o.MF || lib.loadPort();
  const tape = o.tape || new Tape(lib.wl.FILES);
  const m = o.machine || makeMachine({ model, tape });
  const files = tape.files, saves = tape.saves;
  const ptape = { find: n => (files[n] ? { bytes: files[n] } : saves[n] || null), save: () => {} };
  const P = MF.makePort(new Uint8Array(65536), { tape: ptape }, { rom: lib.romAll(model), model, sp: o.sp });
  const typist = new Typist(o.lines || [], { onLine: o.onLine, log: o.keyLog });
  const ls = new Lockstep({ machine: m, port: P, program: P => P.MAIN(), entry: o.entry === undefined ? 0x89F0 : o.entry,
    passAt: 0x6E9F, checkpoints: CHECKPOINTS, halts: HALTS, irqs: { 0x0038: 'MASK_INT' }, stack: STACK,
    ignore: o.ignore || [[0x6040, 0x6077]], chips: model === 128 ? ['border', 'paging', 'ay'] : ['border'],
    irqBytes: [0x5C3B, 0x5C08], irqRead: cpu => cpu.pc !== 0x8140 && cpu.pc !== 0x8161,
    maxFrames: o.maxFrames || 3000, timing: o.timing });
  if (o.onLockstep) o.onLockstep(ls, P);
  const res = ls.run({ passes: o.passes || 2000, stopOnDiff: o.stopOnDiff !== false,
    onPass: (n, mm) => { if (o.onPass) o.onPass(n, mm, P); },
    onFrame: (f, mm) => {
      // positions made from the first one saved (FRED): P1 to P3 the same but for the part, flag 58
      if (o.craft && tape.saves.FRED && !tape.saves.P1) {
        for (const n of [1, 2, 3]) {
          const h = Uint8Array.from(tape.saves.FRED.header), b = Uint8Array.from(tape.saves.FRED.bytes);
          h.set([0x50, 0x30 + n, 0x20, 0x20], 1);
          b[58] = n;
          tape.saves['P' + n] = { header: h, bytes: b };
        }
      }
      typist.frame(mm);
      // the script typed and read: the run ends when the game waits for the next line
      if (typist.done && !typist.down && typist.t === 0 && (o.until ? mm.frames >= o.until : waiting(mm) !== null)) ls.stopped = true;
    } });
  return { res, ls, m, P, typist, tape };
}

// n lines of random sentences from the vocabulary of part k (0 to 3), seeded: a verb and a noun,
// a direction, now and then a verb alone
function fuzz(k, n, seed) {
  const fs = require('fs');
  const d = fs.readFileSync(path.join(lib.W, 'tape', ['03-MINDF000.A', '05-MINDF001.A', '07-MINDF002.A', '09-MINDF003.A'][k] + '.bin'));
  const b = a => d[a - 0x9600], wd = a => b(a) | b(a + 1) << 8;
  const words = { 0: [], 2: [] };
  for (let a = wd(0x9617); b(a); a += 7) {
    const t = b(a + 6), w = String.fromCharCode(...[0, 1, 2, 3, 4].map(i => b(a + i) ^ 0xFF)).trim().toLowerCase();
    if (/^[a-z]+$/.test(w) && words[t]) words[t].push(w);
  }
  let r = seed >>> 0 || 1;
  const rnd = m => { r ^= r << 13; r >>>= 0; r ^= r >>> 17; r ^= r << 5; r >>>= 0; return r % m; };
  const out = [];
  for (let i = 0; i < n; i++) {
    const x = rnd(10);
    if (x < 3) out.push(['n', 's', 'e', 'w', 'u', 'd', 'ne', 'nw', 'se', 'sw'][rnd(10)] + '\n');
    else if (x < 4) out.push(words[0][rnd(words[0].length)] + '\n');
    else out.push(words[0][rnd(words[0].length)] + ' ' + words[2][rnd(words[2].length)] + '\n');
  }
  return out;
}
const SCRIPTS = {
  // the opening: the title's key, LOOK, the icons (two to the right, a sentence, the exit)
  opening: [' ', 'look\n', 'examine me\n', '\n', '>>\n', '<<\n', 'inventory\n', 'n\n', 's\n', 'help\n', 'save ram\n', 'n\n',
    'load ram\n', 'oops\n', 'brief\n', 'look\n', 'verbose\n', 'text\n', 'look\n', 'graph\n', 'score\n', 'quit\n', 'n\n'],
  // a position saved to tape and loaded; then positions in the other parts loaded, each part's
  // files read from the tape (on the 128 the .B asked for by the wrong name, BREAK, and again)
  tape: ['save tape\n', 'fred\n', 'n\n', 'load tape\n', 'fred\n', 'look\n', 'load tape\n', 'p2\n', 'look\n', 'inventory\n',
    'load tape\n', 'p1\n', 'look\n', 'n\n', 'load tape\n', 'p3\n', 'look\n', 'e\n', 'load tape\n', 'nobody\n'],
  // SCRIPT: everything printed sent to the printer as well (none attached), then turned off
  script: [' ', 'script\n', 'look\n', 'n\n', 'inventory\n', 'script\n', 'look\n'],
};
// fuzz1 to fuzz4: random play in each part (parts 2 to 4 reached by loading a position made for
// them from one saved in part 1); a seed after the name (fuzz2.7) gives another game
function script(name) {
  const m = /^fuzz([1-4])(?:\.(\d+))?$/.exec(name);
  if (!m) return SCRIPTS[name];
  const k = +m[1] - 1, seed = +(m[2] || 1) * 7919 + k;
  const start = k === 0 ? [' '] : ['save tape\n', 'fred\n', 'n\n', 'load tape\n', 'p' + k + '\n'];
  return start.concat(fuzz(k, 60, seed));
}

if (require.main === module) {
  const model = +(process.argv[2] || 48), name = process.argv[3] || 'opening', passes = +(process.argv[4] || 2000);
  const t = Date.now();
  let out;
  try { out = run({ model, lines: script(name), passes, craft: true, maxFrames: +(process.env.FRAMES || 3000) }); } catch (e) { console.log((e.stack || e.message).split('\n').slice(0, 12).join('\n')); process.exit(1); }
  console.log(model + 'K ' + name + ' (' + (Date.now() - t) + ' ms, frame ' + out.m.frames + ', typed ' + out.typist.at + '/' + out.typist.text.length +
    '): ' + describe(out.res).split('\n').join('\n  '));
  console.log('tape', out.tape.log.slice(0, 30).join(', '), out.tape.log.length > 30 ? '...' : '', 'breaks', out.typist.breaks || 0);
  lib.wl.png(out.m.ram, '/tmp/ls-game.png'); lib.wl.png(out.P.M, '/tmp/ls-port.png');
  process.exitCode = out.res.ok ? 0 : 1;
}
module.exports = { run, SCRIPTS, script, fuzz, CHECKPOINTS, HALTS, STACK };
