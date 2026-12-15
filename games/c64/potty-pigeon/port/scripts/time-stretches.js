'use strict';
// The game's cycles for each stretch of its main program, beside the port's work in it: the
// lockstep's timing (kit/c64/lockstep.js), a row of JSON for each stretch, which
// scripts/fit-cost.js fits the page's pacing to. A row's calls are how often the port called each
// of its routines, and its counts (P.N, src/core.js) of the work whose length varies. A row's dma
// is the cycles the video chip took from the main program in the stretch, which its cycles count
// (those it took while an interrupt ran are the interrupt's). Its cycles are counted here, from
// the moment the processor took each interrupt: the lockstep's own count starts an interrupt that
// comes in through the KERNAL's entry after the entry, so the entry's cycles would fall to the main
// program, which the page then pays them twice. Its toPoll, the same
// two up to the main program's first read of $D011, $D012 or $D019 in the stretch (the raster
// wait's loop), or null. The stretch before a wait's exit is its work and then the wait: the page
// charges the work, then waits.
// The interrupts go to a second file (out + '.irq'), a row for each one the game took: its
// handler and band ('irq_play:3', by the band counter the handler moves on first; ':held' after it
// while the run flag $0800 stops the play interrupt's work), its own cycles
// from the start of the line it fell due on to its return, the video chip's left out (own), the
// cycles from the line's start to the moment the processor took it (late: the main program's, or
// the video chip's, so the page leaves them out of what the handler adds), and
// each write it made to the chips, as [address, own cycles from the line's start]: the page runs
// a handler whole, and puts its writes on those cycles of their line, so the colours and the
// sprites change where on the line the C64's do.
// Each row also holds every routine's own cycles on the game (self), measured by kit/cpu/profile.js
// from the listing's labels (a label the port does not call gives its cycles to the routine it does
// call that the processor entered last), the video chip's among them: fit-cost.js leans each
// routine's cost towards them where the stretches alone cannot tell routines that run together
// apart.
// The sessions are test/lockstep.js's, each with the explorer's random choices.
//   node time-stretches.js out.jsonl passes [session filter] [seed]
const fs = require('fs'), path = require('path');
const lockstep = require('../test/lockstep.js');
const { LINE, GAME, REPO } = require('../test/lib.js');
const { Profiler, routines } = require(path.join(REPO, 'kit/cpu/profile.js'));
const table = routines(path.join(GAME, 'listing.json'));
const [out, passes, filter = '', seed = '1'] = process.argv.slice(2);
if (!passes) { console.log('usage: node time-stretches.js out.jsonl passes [session filter] [seed]'); process.exit(2); }
const fd = fs.openSync(out, 'a'), fi = fs.openSync(out + '.irq', 'a');
const sessions = Object.keys(lockstep.SESSIONS).filter(s => s.includes(filter));
// the byte each handler moves its band on in, first thing
const BAND = { irq_play: 0x0FFF, title_interrupt: 0x0FFF, game_over_interrupt: 0xCDCA };
for (const st of sessions) {
  let P = null, m = null, n = 0, prof = null;
  // taken: every cycle the video chip has taken; irqTaken, those it took while an interrupt ran,
  // which the interrupt's own row leaves out and the main program's stretch never held
  let depth = 0, irqOwn = 0, taken = 0, irqTaken = 0, at0 = null, poll = null, toPoll = null;
  // the interrupt under way: its key, the start of its line, the video chip's cycles then, its writes
  let cur = null;
  const now = () => ({ c: m.cpu.cycles, irq: irqOwn, dma: taken - irqTaken });
  const timing = s => {
    n++;
    const calls = Object.assign({}, s.calls);
    for (const [k, v] of Object.entries(P.N)) { if (v) calls['#' + k] = v; P.N[k] = 0; }
    const p = prof.take();
    fs.writeSync(fd, JSON.stringify({ st, pass: s.pass, from: s.from, to: s.to, wait: s.wait, cycles: s.cycles, irqs: s.irqs,
      irqCycles: s.irqCycles, polls: s.polls, estimate: s.estimate, dma: s.dma, toPoll, calls, self: p.self }) + '\n');
  };
  const watch = (p, machine) => {
    P = p; m = machine; at0 = now();
    prof = new Profiler({ machine: m, routines: table, port: P });
    // each hold the video chip puts on the processor, credited by the cycle it began on: to the
    // interrupt under way if it began once the processor took it, else to the main program (the
    // machine applies a hold when it next looks, which can be after the interrupt is taken)
    const catchUp = m.dmaCatchUp;
    m.dmaCatchUp = function () {
      const h = this.dma.holds;
      if (!h.credited) {
        const shift = h.shift;
        h.shift = function () {
          const x = shift.call(this);
          if (x) { const n = x[1] - x[0] + 1; taken += n; if (cur && x[0] >= cur.at) { cur.dmaIn += n; irqTaken += n; } }
          return x;
        };
        h.credited = true;
      }
      catchUp.call(this);
    };
    m.onInterrupt = (mm, v) => {
      if (depth++ !== 0) return;
      const c = mm.cpu.cycles;
      let key = 'nmi';
      if (v === 0xFFFE) {
        const h = lockstep.IRQS[mm.ram[0x0314] | mm.ram[0x0315] << 8] || 'other';
        key = h in BAND ? h + ':' + ((mm.ram[BAND[h]] + 1) & 255) : h;
        // the play interrupt's work stops while the run flag is 0: paused, and in the attract mode
        // before any game has been played
        if (h === 'irq_play' && !mm.ram[0x0800]) key += ':held';
      }
      cur = { key, at: c, line: c - c % LINE, late: c % LINE, dmaIn: 0, writes: [] };
    };
    m.onReturn = (mm, v, c) => {
      if (--depth) return;
      irqOwn += c;
      if (cur) {
        fs.writeSync(fi, JSON.stringify({ st, key: cur.key, own: mm.cpu.cycles - cur.line - cur.dmaIn, late: cur.late, writes: cur.writes }) + '\n');
        cur = null;
      }
    };
    const ioRead = m.ioRead;
    m.ioRead = function (a) {
      if (!depth && !poll && a >= 0xD000 && a < 0xD400) { const r = a & 0x3F; if (r === 0x11 || r === 0x12 || r === 0x19) poll = now(); }
      return ioRead.call(this, a);
    };
    const ioWrite = m.ioWrite;
    m.ioWrite = function (a, v) {
      if (depth === 1 && cur && a >= 0xD000 && a < 0xDC00 && !this.cpu.lookahead) cur.writes.push([a, this.cpu.cycles - cur.line - cur.dmaIn]);
      return ioWrite.call(this, a, v);
    };
  };
  const onLockstep = ls => {
    const sync = ls.sync;
    ls.sync = function (a, wait) {
      const e = now(), cut = x => ({ cycles: x.c - at0.c - (x.irq - at0.irq), dma: x.dma - at0.dma });
      toPoll = poll ? cut(poll) : null;
      const dma = e.dma - at0.dma, cycles = cut(e).cycles;
      const timing = this.timing;
      this.timing = timing && (s => timing(Object.assign(s, { dma, cycles })));
      try { return sync.call(this, a, wait); } finally { this.timing = timing; at0 = e; poll = null; }
    };
  };
  try {
    const r = lockstep.run({ session: st, passes: +passes, seed: +seed, onPort: watch, onLockstep, timing });
    prof.detach();
    console.log(st, n, 'stretches', r.res.ok ? 'ok' : r.res.diverged ? 'diverged' : r.res.diffs.length + ' passes differ');
  } catch (e) { console.log(st, 'threw', e.message.slice(0, 200)); }
}
