'use strict';
// What each of the game's routines costs it, measured on the game's own code (kit/cpu/profile.js;
// kit/skills/core/70-minisite/play.md, "Pace it by the machine's clock"): a session of
// test/lockstep.js played on the kit's Spectrum, and each instruction's T-states given to the
// routine whose code it is, by the engine's listing's labels. A label the port never calls (a branch
// inside a routine, a tail several jump into) gives its T-states to the routine the port does call
// that the processor entered last, and the ROM's code (one routine, ROM) to the engine's routine
// that called it, as the port calls the ROM's routines from its own. The condacts' own code (the
// handlers $6F38-$7499, but for the routines in it the port calls) is one routine, '#condact',
// charged by the port's count of the condacts it runs (P.N). Left out, as the page times them
// itself:
// - the interrupt (the ROM's at $0038): the page runs its own, and adds irq, the median of its
//   T-states;
// - the processor halted (HALT), which the page's clock makes up to the next interrupt;
// - the waits for a key ($813C-$8143, $815D-$816E), whose turns the page's clock runs a line at a
//   time;
// - the tape (the ROM's $04C2-$0801, which on the kit's Spectrum is half a second a block, as the
//   port's P.TAPE_T), the key click's BEEPER ($03B5-$03F7, timed by the port itself) and the 128's
//   wait for a printer (ROM 0's $05D6-$05E1, $08AF-$08B7).
// Each session's rows (one for each stretch between checkpoints, as the lockstep's timing gives
// them, with the port's calls and counts) go to a file of lines of JSON; then
//   node scripts/profile.js run 48|128 session rows.jsonl     (a session of test/lockstep.js)
//   node scripts/profile.js cost cost.json 48|128 rows.jsonl...  (cost.json's model for the machine)
const fs = require('fs'), path = require('path');
const lib = require('../test/lib.js');
const { Profiler, routines, perCall } = require(path.join(lib.ROOT, 'kit/cpu/profile.js'));

const HANDLERS = [0x6F38, 0x7499];
const WAITS = [[0x813C, 0x8143], [0x815D, 0x816E]];
const in_ = (a, [lo, hi]) => a >= lo && a <= hi;

function profileRun(model, name, file) {
  const L = require('../test/lockstep.js');
  const { makeMachine, Tape } = require('../test/machine.js');
  const MF = lib.loadPort();
  const table = routines([path.join(lib.GAME, 'parts/engine/listing.json'), [[0x0000, 'ROM']]]);
  const tape = new Tape(lib.wl.FILES);
  const m = makeMachine({ model, tape });
  // the interrupt: from the machine taking it until its RET takes the stack back above the
  // address it pushed
  let irqSp = -1;
  const interrupt = m.interrupt.bind(m);
  m.interrupt = () => { interrupt(); irqSp = m.cpu.sp; };
  const inInterrupt = () => { if (irqSp >= 0 && m.cpu.sp > irqSp) irqSp = -1; return irqSp >= 0; };
  let P = null, prof = null;
  const rom1 = () => model === 48 || (m.paging & 0x10);
  const place = cpu => {
    const a = cpu.pc;
    if (cpu.halted) return null;
    if (WAITS.some(r => in_(a, r))) return null;
    if (a < 0x4000) {
      if (rom1() && ((a >= 0x04C2 && a <= 0x0801) || (a >= 0x03B5 && a <= 0x03F7))) return null;
      if (!rom1() && ((a >= 0x05D6 && a <= 0x05E1) || (a >= 0x08AF && a <= 0x08B7))) return null;
      return undefined;
    }
    if (in_(a, HANDLERS)) {
      const i = table.index[a], n = i >= 0 ? table.name[i] : null;
      if (!(n && P && typeof P[n] === 'function')) return '#condact';
    }
    return undefined;
  };
  fs.writeFileSync(file, '');
  const t0 = Date.now();
  const out = L.run({ model, machine: m, tape, MF, lines: L.script(name), craft: true, maxFrames: +(process.env.FRAMES || 14000),
    onLockstep: (ls, port) => { P = port; prof = new Profiler({ machine: m, inInterrupt, routines: table, port, place }); },
    timing: s => {
      const calls = Object.assign({}, s.calls);
      for (const k of Object.keys(P.N)) { if (P.N[k]) calls['#' + k] = P.N[k]; P.N[k] = 0; }
      const p = prof.take();
      fs.appendFileSync(file, JSON.stringify({ from: s.from, to: s.to, cycles: s.tstates, irqs: s.irqs, irqT: s.irqTstates, own: s.estimate, calls, polls: s.polls, self: p.self, left: p.left, irq: p.irq }) + '\n');
    } });
  console.log(model + 'K ' + name + ': ' + (out.res.ok ? 'identical' : 'PARTED') + ', ' + out.res.passes + ' passes, ' + Math.round((Date.now() - t0) / 1000) + ' s');
}

// A routine whose own work is cut by HALTs is charged by the port's count of its pieces, each
// paid before the HALT that ends it: SLIDE's eight passes ('#slide'). Charged at the call, all of
// it would be paid before the first HALT, and the slide would wait out the eight frames after it.
const PIECES = { SLIDE: '#slide' };
function cost(outFile, machine, files) {
  const rows = files.flatMap(f => fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)));
  for (const r of rows) for (const [k, n] of Object.entries(PIECES)) if (r.self[k]) { r.self[n] = (r.self[n] || 0) + r.self[k]; delete r.self[k]; }
  const r = perCall(rows);
  const per = rows.filter(x => x.irqs).map(x => x.irqT / x.irqs).sort((a, b) => a - b);
  // seg null: every T-state is a routine's, and a stretch costs the page nothing of its own
  const model = { seg: null, call: r.call, irq: per.length ? Math.round(per[per.length >> 1]) : 0 };
  const both = fs.existsSync(outFile) ? JSON.parse(fs.readFileSync(outFile, 'utf8')) : {};
  both[machine] = model;
  fs.writeFileSync(outFile, '{\n' + Object.keys(both).sort((a, b) => a - b).map(k => JSON.stringify(k) + ': ' + JSON.stringify(both[k])).join(',\n') + '\n}\n');
  const top = Object.entries(r.uncharged).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => k + ' ' + v).join(', ');
  console.log('wrote ' + outFile + ' (' + machine + 'K): ' + Object.keys(r.call).length + ' routines; uncharged ' + (r.share * 100).toFixed(2) + ' % (' + top + ')');
}

const [cmd, ...a] = process.argv.slice(2);
if (cmd === 'run' && a.length === 3) profileRun(+a[0], a[1], a[2]);
else if (cmd === 'cost' && a.length >= 3) cost(a[0], a[1], a.slice(2));
else { console.log('usage: node scripts/profile.js run 48|128 session rows.jsonl | cost cost.json 48|128 rows.jsonl...'); process.exit(2); }
