'use strict';
// The game's tunes and sound effects as the How it works page plays them: each one's routine run on
// the kit's 48K Spectrum (kit/spectrum/machine.js, the ULA's contention modelled) from the game's
// memory as the listing holds it, with the ROM, and the speaker's edges it makes logged at their
// T-states. ../../test_pages.js records them again and holds the page's copy to them.
//
// Each starts at T-state 2,000 of a frame, after that frame's interrupt, with the interrupts on, as
// the main loop calls them. Where a routine does more than play (the lines' box), the parts that
// draw are stood in for and take no time, so the recording is the sound alone.
//   node record-sounds.js        prints each sound's length and edges
const path = require('path');
const lib = require('../test/lib.js');

const STOP = 0x5B00, T0 = 2000;
// [id, what the page calls it, entry, registers, extra: { hooks, before(ram) }]
const SOUNDS = [
  // the tunes: each note's start ($7E22, with HL one past its byte) is marked, [T-state, address]
  ['opening', 'The opening tune', 0x7E90, {}, { notes: true }],
  ['shields', 'The shields tune', 0x7E96, {}, { notes: true }],
  // the bell: ring_bell sets H alone, and its one caller (next_lesson, $66FD) leaves L at $F9
  ['bell', 'The bell', 0x6752, { l: 0xF9 }],
  // the lines' box: the two buzzes, the border in the colour of the name box ($EB00, Eric's $17),
  // with the reason's drawing ($75CC) and the box's ($7519) stood in for
  // (give_lines' DE and BC on the stack, as it pushed them)
  ['lines', 'Lines', 0x774D, {}, { stack: [0x0000, 0x0000],
    before: ram => { ram[0xEB00] = 0x17; },
    hooks: { 0x75CC: m => { m.ret(); }, 0x7519: m => { m.ret(); } } }],
  ['hit', 'A hit', 0xEAE0, {}],
  ['jump', 'A jump', 0xEAEB, {}],
  // the jump as it was meant: the sweep at $FE62 with jump_sound's HL, DE and A, returning to the
  // click at $FE52, as jump_sound's JP does after its call
  ['jump-meant', 'The jump as it was meant', 0xFE62, { h: 0x03, l: 0x10, d: 0x32, e: 0x60, a: 0x01 }, { stack: [0xFE52] }],
  ['knocked', 'Knocked down', 0xFE57, { a: 0x27 }],
  ['pellet', 'A pellet', 0xFE75, {}],
  ['shield', 'A shield', 0xE4EC, {}],
  ['step', 'A step', 0xFE52, {}],
];

function record1([id, name, pc, regs, extra = {}]) {
  lib.needRom('the sounds');
  const ram = lib.memory().slice();
  if (extra.before) extra.before(ram);
  // the return addresses: those the sound goes on to, then STOP
  const rets = (extra.stack || []).concat(STOP), sp = 0x5CF0 - 2 * (rets.length - 1);
  rets.forEach((a, i) => { ram[sp + 2 * i] = a & 255; ram[sp + 2 * i + 1] = a >> 8; });
  const ulaLog = [];
  const hooks = Object.assign({ [STOP]: () => true }, extra.hooks || {});
  const notes = [];
  if (extra.notes) hooks[0x7E22] = mm => { notes.push([mm.cpu.tstates, (mm.cpu.h << 8 | mm.cpu.l) - 1]); return false; };
  const m = new lib.SDMachine({ ram, rom: lib.ROM, tstate: T0, hooks,
    regs: Object.assign({ pc, sp, i: 0x3F, im: 1, iff1: 1, iff2: 1, iy: 0x5C3A }, regs) });
  m.ulaLog = ulaLog;
  const start = m.cpu.tstates;
  for (let n = 0; n < 2000 && m.cpu.pc !== STOP; n++) m.runTStates(69888);
  if (m.cpu.pc !== STOP) throw new Error(id + ': ' + name + ' never returned');
  // the speaker's level (bit 4), at each change
  const edges = [];
  let ear = 0;
  for (const [t, v] of ulaLog) {
    const e = (v >> 4) & 1;
    if (e !== ear) { edges.push(t - start); ear = e; }
  }
  const out = { id, name, length: m.cpu.tstates - start, edges };
  if (extra.notes) out.notes = notes.map(([t, a]) => [t - start, a]);
  return out;
}

// the edges as the page carries them: the gaps between them, each as a little-endian base-128
// number, in base64
function pack(edges) {
  const out = [];
  let last = 0;
  for (const t of edges) {
    let d = t - last; last = t;
    while (d >= 128) { out.push((d & 127) | 128); d = Math.floor(d / 128); }
    out.push(d);
  }
  return Buffer.from(out).toString('base64');
}
function unpack(s) {
  const b = typeof Buffer !== 'undefined' ? Buffer.from(s, 'base64') : null, edges = [];
  let t = 0;
  for (let i = 0; i < b.length;) {
    let d = 0, k = 1;
    for (;;) { const x = b[i++]; d += (x & 127) * k; if (x < 128) break; k *= 128; }
    edges.push(t += d);
  }
  return edges;
}

function record() { return SOUNDS.map(record1); }

if (require.main === module) {
  for (const s of record()) console.log(s.id.padEnd(11) + (s.length / 3.5e6).toFixed(3) + ' s, ' + s.edges.length + ' edges, ' + pack(s.edges).length + ' characters');
}

module.exports = { record, pack, unpack, SOUNDS, T0 };
