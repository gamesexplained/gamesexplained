#!/usr/bin/env node
'use strict';
// Build the data for a live tape load on a game's page (site/lib/spectrum-tape.js): a 48K Spectrum,
// switched on, types LOAD "" and plays the start of the game's tape, up to a cut before the game's own
// code; or a Spectrum 128, switched on, takes its menu's first choice, Tape Loader. The whole tape
// and the ROM stay in work/ (AGENTS.md, "No binaries, ever"): the page carries the excerpt of the
// tape up to the cut and the bytes of the ROM its loaders run.
//
// The run. The kit's machine (machine.js) is switched on with the whole ROM, read from the emulator's
// own file, and left to print its copyright line (or the 128's menu); then keys type LOAD "" (or
// ENTER) and the tape plays, as a TZX player plays it (the same signal() the page uses, its T-states
// scaled to the 128's clock). Here and on the page the processor runs an undefined ED instruction as
// two no-ops, as the chip does (z80.js, edNop), since a protected loader may run one on purpose. The
// run is cut into stretches:
// - live: from each time the program counter reaches a --live address to the stop address given with
//   it, or to the end. The page runs these on its own machine, the loader's code itself, so the builder
//   records only how each begins: the registers, and the bytes of memory the stretch reads before it
//   writes them, at their value then. The ROM's bytes it fetches or reads make the page's ROM excerpt
//   (but for a block copy into the ROM itself, below);
// - replayed: everything else, the ROM's BASIC and its printing. Each write to the ULA's port and each
//   change to screen memory (and on the 128 each change to the paging) is recorded with its T-state
//   for the page to replay.
// Then it runs the page's own code (SpectrumTape.Load) on what it built and checks that every ULA
// write, at its T-state, and the screen at the end of every frame are what the whole-ROM run gave,
// and, when the last live stretch lasts to the end, its registers and the bytes it wrote. It exits 1,
// and writes nothing, on any difference, and when a live stretch writes the speaker's bit or the run
// writes the AY's registers, which the page's sound leaves out. The data keeps the whole-ROM run's
// hashes of the ULA writes and screens as check, and kit/spectrum/test_tapeload.js holds every page
// that has a load to them.
//
// For a test that needs the game loaded by its own loader, loadWhole() (below) plays a whole tape
// into the kit's machine, through LOAD "" or the 128's Tape Loader, and returns the machine.
//
//   node kit/spectrum/tapeload.js <tape.tzx> --cut <block>[:<bytes>] --live <pc>[:<stop>] ...
//        [--model 128] [--rom <file>] [--out <file.json>] [--after <seconds>]
//   --cut     the TZX block (numbered from 1, as kit/spectrum/media.py numbers them) whose data ends the
//             excerpt, and, for a cut inside the block, the number of its bytes the page carries,
//             counting the flag byte that starts it (a loading picture of 6,912 bytes at the start
//             of a block that goes on into the game's code is 6913; 0 keeps the pilot tone alone);
//             the tape stops there
//   --live    an address at which a loader starts to read the tape, and the address at which it has
//             finished (omitted: it lasts to the end). The ROM's LD-BYTES is --live 0x0556:0x053F, which
//             ends at its return through SA/LD-RET, in the 128's ROM 1 as in the 48K's (on the 128 an
//             address below $4000 starts a stretch only while ROM 1 is paged in)
//   --model   128 for a tape that loads only on the Spectrum 128 (its menu, its banks, its clock)
//   --rom     the ROM: by default tools/zesarux/48.rom (16 KB), or with --model 128 tools/zesarux/128.rom
//             (32 KB, ROM 0 then ROM 1)
//   --after   seconds the page runs on after the cut (default 0.02, for the loader to store the last
//             byte): a loader left waiting for the rest of the tape soon gives up, and may clear the screen
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.resolve(__dirname, '../..');
const { Machine } = require('./machine.js');
require(path.join(ROOT, 'site/lib/spectrum-tape.js'));
const ST = globalThis.SpectrumTape;

// A TZX's blocks, as the page writes them (site/lib/spectrum-tape.js, "The data"), each with its
// number in the file; blocks that hold no signal (text, groups, archive info) are numbered and left out.
function tzx(b) {
  if (b.toString('latin1', 0, 8) !== 'ZXTape!\x1a') throw new Error('not a TZX (expected ZXTape! at the start)');
  const le = (p, n) => { let v = 0; for (let i = n - 1; i >= 0; i--) v = v * 256 + b[p + i]; return v; };
  const out = []; let p = 10, k = 0;
  while (p < b.length) {
    const id = b[p++]; k++;
    let d = null;
    if (id === 0x10) {
      const n = le(p + 2, 2), data = b.subarray(p + 4, p + 4 + n);
      d = { pilot: [2168, data[0] < 128 ? 8063 : 3223], sync: [667, 735], bits: [855, 1710], last: 8, pause: le(p, 2), data }; p += 4 + n;
    } else if (id === 0x11) {
      const n = le(p + 15, 3);
      d = { pilot: [le(p, 2), le(p + 10, 2)], sync: [le(p + 2, 2), le(p + 4, 2)], bits: [le(p + 6, 2), le(p + 8, 2)], last: b[p + 12], pause: le(p + 13, 2), data: b.subarray(p + 18, p + 18 + n) };
      p += 18 + n;
    } else if (id === 0x12) { d = { tone: [le(p, 2), le(p + 2, 2)] }; p += 4; }
    else if (id === 0x13) { const n = b[p]; d = { pulses: Array.from({ length: n }, (_, j) => le(p + 1 + 2 * j, 2)) }; p += 1 + 2 * n; }
    else if (id === 0x14) { const n = le(p + 7, 3); d = { bits: [le(p, 2), le(p + 2, 2)], last: b[p + 4], pause: le(p + 5, 2), data: b.subarray(p + 10, p + 10 + n) }; p += 10 + n; }
    else if (id === 0x20) { d = le(p, 2) ? { pause: le(p, 2) } : { stop: true }; p += 2; }   // a pause of 0 stops the tape
    else if (id === 0x21 || id === 0x30) p += 1 + b[p];
    else if (id === 0x22) { /* group end */ }
    else if (id === 0x32) p += 2 + le(p, 2);
    else throw new Error(`block ${k}: TZX block $${id.toString(16)} is not read here`);
    if (d) { d.k = k; out.push(d); }
  }
  return out;
}

function main(argv) {
  const args = { live: [], after: 0.02, model: 48 };
  const rest = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--cut') { const [k, n] = argv[++i].split(':'); args.cut = Number(k); args.bytes = n === undefined ? null : Number(n); }
    else if (a === '--live') { const [pc, stop] = argv[++i].split(':'); args.live.push({ pc: Number(pc), stop: stop === undefined ? null : Number(stop) }); }
    else if (a === '--rom') args.rom = argv[++i];
    else if (a === '--model') args.model = Number(argv[++i]);
    else if (a === '--out') args.out = argv[++i];
    else if (a === '--after') args.after = Number(argv[++i]);
    else if (a === '-h' || a === '--help') { const lines = fs.readFileSync(__filename, 'utf8').split('\n'); console.log(lines.slice(2, lines.findIndex((l) => l.startsWith('const '))).map((l) => l.replace(/^\/\/ ?/, '')).join('\n')); return 0; }
    else rest.push(a);
  }
  if (rest.length !== 1 || !args.cut || !args.live.length) { console.error('usage: tapeload.js <tape.tzx> --cut <block> --live <pc>[:<stop>] ... (-h for more)'); return 2; }
  if (args.model !== 48 && args.model !== 128) { console.error(`--model ${args.model}: 48 or 128`); return 2; }
  const m128 = args.model === 128, { TPS } = ST.MODEL[args.model];
  args.rom = args.rom || path.join(ROOT, 'tools/zesarux', m128 ? '128.rom' : '48.rom');
  const image = fs.readFileSync(rest[0]);
  const all = tzx(image), upto = all.filter((d) => d.k <= args.cut);
  if (!upto.length || upto[upto.length - 1].k !== args.cut || !upto[upto.length - 1].data) { console.error(`block ${args.cut} is not a block with data`); return 2; }
  const stops = upto.filter((d) => d.stop);
  if (stops.length) { console.error(`block ${stops[0].k} stops the tape, before the cut: the page plays a tape that runs to its cut`); return 2; }
  if (args.bytes !== null) {                       // only the bytes before the cut, all eight bits of each
    const b = upto[upto.length - 1];
    if (!(args.bytes >= 0 && args.bytes < b.data.length)) { console.error(`block ${args.cut} has ${b.data.length} bytes: cut it after 0 to ${b.data.length - 1}`); return 2; }
    upto[upto.length - 1] = Object.assign({}, b, { data: b.data.subarray(0, args.bytes), last: 8, pause: 0 });
    if (args.bytes === 6912) console.log(`NOTE --cut ${args.cut}:6912 counts the block's flag byte, so it ends one byte short of a 6,912-byte picture: a picture that starts the block takes --cut ${args.cut}:6913`);
  }
  // The cut: where the cut block's data ends, its pause left out.
  const pauseless = upto.map((d, i) => i === upto.length - 1 ? Object.assign({}, d, { pause: 0 }) : d);
  const cut = ST.signal(pauseless).end;             // in the TZX's T-states, at 3.5 MHz
  const edges = ST.tapeEdges(upto, cut, args.model); // in the machine's

  // The whole-ROM run.
  const rom = new Uint8Array(fs.readFileSync(args.rom));
  if (rom.length !== (m128 ? 0x8000 : 0x4000)) { console.error(`${args.rom}: ${rom.length} bytes; a ${args.model}K ROM is ${m128 ? 32768 : 16384}`); return 2; }
  const m = new Machine({ ram: new Uint8Array(0x10000), rom: rom.slice(), regs: { pc: 0 }, model: args.model, edNop: true }), cpu = m.cpu, FRAME = m.FRAME;
  let tapeAt = Infinity, edge = 0;
  const level = (t) => { t -= tapeAt; if (t < 0) return 0; while (edge < edges.length && edges[edge] <= t) edge++; return edge & 1; };
  // Where an address goes: on the 128, a bank's number times $4000 plus the offset in it, and for the
  // ROM its offset in the 32 KB of both; on the 48K, the address.
  const romAt = (a) => (m128 ? a + ((m.paging & 0x10) << 10) : a);
  const lin = (a) => {
    if (!m128) return a;
    const n = a < 0x8000 ? 5 : a < 0xC000 ? 2 : m.paging & 7;
    return n * 0x4000 + (a & 0x3FFF);
  };
  const peek = (l) => (m128 ? m.bank(l >> 14)[l & 0x3FFF] : m.ram[l]);
  const ayWrites = { live: 0, replayed: 0 };
  const inner = m.portIn.bind(m), outer = m.portOut.bind(m);
  const ulaAll = [], events = [], live = [];
  let seg = null;                                   // the live stretch running, with its reads and writes
  const unread = new Map(), jumps = [];             // reads of the tape outside the live stretches, by PC; jumps from the ROM into RAM
  let lastPc = 0;                                   // the instruction running, for the reads above
  m.portIn = (port) => {
    const v = inner(port);
    if (port & 1) return v;
    if (!seg && cpu.tstates > tapeAt && !(lastPc < 0x4000 && m128 && !(m.paging & 0x10))) { const r = unread.get(lastPc) || { n: 0, t: cpu.tstates }; r.n++; unread.set(lastPc, r); }
    return (v & ~0x40) | (level(cpu.tstates) << 6);
  };
  m.portOut = (port, v) => {
    if (!(port & 1)) {
      ulaAll.push([cpu.tstates, v]);
      if (seg) { if (((v >> 4) & 1) !== m.ear) seg.speakerWrites++; }
      else events.push([cpu.tstates, 0, v]);
    }
    if (m128 && (port & 0xC002) === 0x8000) ayWrites[seg ? 'live' : 'replayed']++;
    const paging = m.paging;
    outer(port, v);
    if (m128 && !seg && m.paging !== paging) events.push([cpu.tstates, 1, m.paging]);   // the paging it leaves
  };
  const romUsed = new Set();
  const note = (a) => {
    a &= 0xFFFF;
    if (!seg) return;
    if (a < 0x4000) { romUsed.add(romAt(a)); return; }
    const l = lin(a);
    if (!seg.wrote.has(l) && !seg.read.has(l)) seg.read.set(l, peek(l));
  };
  // A read of the ROM by a block copy (LDI, LDD, LDIR, LDDR) into the ROM itself: the write is lost,
  // so the byte read goes nowhere (a loader's test that the ROM is ROM, by writing over it). The page
  // reads such a byte as 0, and the check below shows whether anything depended on it.
  const romBlank = new Set();
  const view = (a) => (m128 && a >= 0xC000 && m.mem.shift ? m.ram[a - m.mem.shift] : m.ram[a]);
  const lostCopy = (a) => view(lastPc) === 0xED && [0xA0, 0xA8, 0xB0, 0xB8].includes(view((lastPc + 1) & 0xFFFF)) &&
    a === ((cpu.h << 8) | cpu.l) && ((cpu.d << 8) | cpu.e) < 0x4000;
  const fetch = cpu.fetch.bind(cpu), rd = cpu.rd.bind(cpu), wr = cpu.wr.bind(cpu);
  cpu.fetch = () => { note(cpu.pc); return fetch(); };
  cpu.rd = (a) => { if (seg && (a & 0xFFFF) < 0x4000 && lostCopy(a & 0xFFFF)) romBlank.add(romAt(a & 0xFFFF)); else note(a); return rd(a); };
  // Screen memory: $4000-$5AFF, and on the 128 the first 6,912 bytes of bank 5 or 7.
  const isScreen = (l) => (m128 ? (l >> 14 === 5 || l >> 14 === 7) && (l & 0x3FFF) < 0x1B00 : l >= 0x4000 && l < 0x5B00);
  cpu.wr = (a, v) => {
    a &= 0xFFFF;
    if (a >= 0x4000) {
      const l = lin(a);
      if (seg) seg.wrote.add(l);
      else if (isScreen(l) && peek(l) !== (v & 0xFF)) { events.push([cpu.tstates, l, v & 0xFF]); olds.set(events.length - 1, peek(l)); }
    }
    wr(a, v);
  };
  const state = () => { const s = m.save(); return Object.assign({}, s.cpu, { intPending: s.intPending ? 1 : 0 }); };
  const shown = () => (m128 ? m.bank(m.screen).subarray(0, 0x1B00) : m.ram.subarray(0x4000, 0x5B00));
  // The screen at T-state t, the end of a frame, taken at the first instruction past it: without the
  // replayed writes after t, which the page makes in the next frame (an LDIR's write can fall
  // after the frame's end within the step that crosses it).
  const olds = new Map();                           // event number: the screen byte it replaced
  const shownAt = (t) => {
    let i = events.length - 1;
    if (i < 0 || events[i][0] <= t) return shown();
    const scr = Uint8Array.from(shown()), base = m128 ? m.screen * 0x4000 : 0x4000;
    for (; i >= 0 && events[i][0] > t; i--) {
      const l = events[i][1] - base;
      if (olds.has(i) && l >= 0 && l < 0x1B00) scr[l] = olds.get(i);
    }
    return scr;
  };

  m.runFrames(150);                                 // the copyright line, or the 128's menu, is up
  ayWrites.replayed = 0;                            // the 128's ROM sets the AY silent as it starts
  const start = cpu.tstates, screen = Buffer.from(shown()).toString('base64'), border = m.border, paging = m128 ? m.paging : null;
  if (m128 && m.bank(m.screen ^ 2).subarray(0, 0x1B00).some((x) => x)) { console.error('the screen not shown, in bank ' + (m.screen ^ 2) + ', is not clear at the start: the page starts it clear'); return 2; }
  // The 48K: LOAD "": J, then " (symbol shift and P) twice, then ENTER, each held for 6 frames with 8
  // between; the tape starts half a second after. The 128: ENTER, held for 6 frames, takes the menu's
  // Tape Loader; the tape starts 19 frames after.
  const keyed = loadKeys(m128, start, FRAME), plan = keyed.plan;
  tapeAt = keyed.tapeAt;
  const end = tapeAt + Math.round(cut * TPS / 3.5e6) + Math.round(args.after * TPS);
  const sec = (t) => ((t - tapeAt) / TPS).toFixed(2);     // seconds into the tape
  const starts = new Map(args.live.map((l) => [l.pc, l]));
  const screens = new Map();                        // frame number: its screen's hash at the first instruction past its end
  let frame = Math.floor(cpu.tstates / FRAME);
  events.length = 0; ulaAll.length = 0;             // what the switching on did is in screen and border
  while (cpu.tstates < end) {
    const pc = cpu.pc;
    if (pc >= 0x4000 && lastPc < 0x4000 && !seg && cpu.tstates > tapeAt) jumps.push([cpu.tstates, pc]);
    lastPc = pc;
    while (plan.length && plan[0][0] <= cpu.tstates) { const [, keys] = plan.shift(); m.releaseAll(); keys.forEach((k) => m.press(k)); }
    if (Math.floor(cpu.tstates / FRAME) !== frame) { screens.set(frame, shot(shownAt((frame + 1) * FRAME))); frame = Math.floor(cpu.tstates / FRAME); }
    const rom1 = pc >= 0x4000 || !m128 || (m.paging & 0x10);   // an address below $4000 is ROM 1's on the 128
    if (seg && seg.stop === pc && rom1) { seg.to = cpu.tstates; seg = null; }
    if (!seg && starts.has(pc) && rom1) {
      const l = starts.get(pc);
      seg = { at: cpu.tstates, regs: state(), paging: m128 ? m.paging : null, stop: l.stop, read: new Map(), wrote: new Set(), speakerWrites: 0 };
      live.push(seg);
    }
    m.step();
  }

  // The data.
  const runs = (map) => {                           // { address: value } as [address, base64] runs of adjacent bytes
    const a = [...map.keys()].sort((x, y) => x - y), out = [];
    for (let i = 0; i < a.length;) {
      let j = i; while (j + 1 < a.length && a[j + 1] === a[j] + 1) j++;
      out.push([a[i], Buffer.from(a.slice(i, j + 1).map((x) => map.get(x))).toString('base64')]); i = j + 1;
    }
    return out;
  };
  const spans = (set) => {                          // a set of addresses as [from, to] runs, to included
    const a = [...set].sort((x, y) => x - y), out = [];
    for (let i = 0; i < a.length;) { let j = i; while (j + 1 < a.length && a[j + 1] === a[j] + 1) j++; out.push([a[i], a[j]]); i = j + 1; }
    return out;
  };
  const romRuns = spans(romUsed).map(([f, t]) => [f, Buffer.from(rom.subarray(f, t + 1)).toString('hex')]);
  const blank = spans([...romBlank].filter((a) => !romUsed.has(a))).map(([f, t]) => [f, t + 1]);
  const flat = []; let prev = start;
  for (const [t, a, v] of events) { flat.push(t - prev, a, v); prev = t; }
  const blockJSON = (d) => { const o = Object.assign({}, d); delete o.k; if (o.data) o.data = Buffer.from(o.data).toString('base64'); return o; };
  const romAddr = (a) => (m128 ? `ROM ${a >> 14} ` : '') + '$' + (a & 0x3FFF).toString(16).toUpperCase().padStart(4, '0');
  const D = Object.assign(m128 ? { model: 128 } : {}, {
    about: '', tape: upto.map(blockJSON), cut, start, tapeAt, end, screen, border }, m128 ? { paging } : {}, {
    events: flat,
    live: live.map((s) => Object.assign({ at: s.at, regs: s.regs }, m128 ? { paging: s.paging } : {}, { ram: runs(s.read), stop: s.stop })),
    rom: {
      about: (m128 ? `ZX Spectrum 128 ROM (© 1986 Sinclair Research Ltd; ROM 1 the 48K's BASIC, © 1982), ${path.basename(args.rom)} SHA-1 ${crypto.createHash('sha1').update(rom).digest('hex')}, ROM 0 then ROM 1: `
        : `ZX Spectrum 48K ROM (© 1982 Sinclair Research Ltd), ${path.basename(args.rom)} SHA-1 ${crypto.createHash('sha1').update(rom).digest('hex')}: `) +
        `only the bytes the live stretches fetch or read, at ${romRuns.map(([a, h]) => romAddr(a) + '-' + romAddr(a + h.length / 2 - 1).replace(/^ROM \d /, '')).join(', ')}` +
        (blank.length ? `; the reads of ${blank.map(([f, t]) => romAddr(f) + '-' + romAddr(t - 1).replace(/^ROM \d /, '')).join(', ')} by a copy into the ROM itself, whose writes are lost, read 0 here (blank)` : ''),
      excerpt: romRuns },
  });
  if (blank.length) D.rom.blank = blank;
  const upTo = args.bytes === null ? `to the end of block ${args.cut}'s data` : args.bytes ? `to the end of the first ${args.bytes} bytes of block ${args.cut}` : `to the end of block ${args.cut}'s pilot tone and sync, before its data`;
  D.about = `Blocks 1-${args.cut} of ${path.basename(rest[0])} (SHA-256 ${crypto.createHash('sha256').update(image).digest('hex')}), ${upTo}, ` +
    `${(cut / 3.5e6).toFixed(2)} s into the tape; the rest of the tape is not here. Made by kit/spectrum/tapeload.js`;

  // Check: the page's own code on what was built, frame by frame.
  const got = pageRun(D);
  const want = { ula: ulaAll.filter(([t]) => t >= start && t < end), frames: [] };
  for (let k = Math.floor(start / FRAME); k * FRAME < end; k++) want.frames.push(screens.get(k) || shot(shown()));
  let bad = 0;
  const off = want.frames.map((h, i) => (h === got.frames[i] ? -1 : i)).filter((i) => i >= 0);
  if (off.length) { bad++; console.log(`DIFFERS the screen at the end of ${off.length} frame(s), from ${((start - start % FRAME + off[0] * FRAME - tapeAt) / TPS).toFixed(2)} s into the tape`); }
  if (got.ula.length !== want.ula.length) { bad++; console.log(`DIFFERS ULA writes: the page made ${got.ula.length}, the whole-ROM run ${want.ula.length}`); }
  for (let i = 0; i < Math.min(got.ula.length, want.ula.length); i++) {
    if (got.ula[i][0] !== want.ula[i][0] || got.ula[i][1] !== want.ula[i][1]) { bad++; console.log(`DIFFERS ULA write ${i}: page [${got.ula[i]}], run [${want.ula[i]}]`); break; }
  }
  const hex = (a) => '$' + a.toString(16).toUpperCase().padStart(4, '0');
  // A last live stretch that lasts to the end leaves the page's machine as the whole-ROM run's: the
  // registers, and the bytes it wrote.
  const last = live[live.length - 1];
  if (last && last.to === undefined) {
    const P = got.load.m, regs = (x) => { const c = x.save().cpu; delete c.bus; return JSON.stringify(c); };
    if (regs(P) !== regs(m)) { bad++; console.log(`DIFFERS the registers at the end: page ${regs(P)}, run ${regs(m)}`); }
    const pk = (l) => (m128 ? P.bank(l >> 14)[l & 0x3FFF] : P.ram[l]);
    const off2 = [...last.wrote].filter((l) => pk(l) !== peek(l));
    if (off2.length) { bad++; console.log(`DIFFERS ${off2.length} of the ${last.wrote.size} bytes the last live stretch wrote, from ${hex(off2[0])}`); }
  }
  for (const s of live) if (s.speakerWrites) { bad++; console.log(`DIFFERS the live stretch at ${s.at} writes the speaker's bit ${s.speakerWrites} times`); }
  if (ayWrites.live + ayWrites.replayed) { bad++; console.log(`DIFFERS the run writes the AY's registers ${ayWrites.live + ayWrites.replayed} times (${ayWrites.live} in live stretches), which the page does not play`); }
  // A loader that is not live is replayed write by write: the run still matches, but the page carries
  // every stripe and is no longer the loader's own code reading the tape. Its many reads of port $FE
  // outside the live stretches give it away (the ROM's KEY-SCAN, $028E-$02BF, reads it too, for keys).
  const first = [...unread].filter(([pc, r]) => r.n > 1000 && !(pc >= 0x028E && pc < 0x02C0)).sort((x, y) => x[1].t - y[1].t)[0];
  if (first) {
    const from = jumps.filter(([t]) => t <= first[1].t).pop();
    console.log(`NOTE a loader reads the tape outside the live stretches, at ${hex(first[0])} from ${sec(first[1].t)} s` +
      (from ? `, after the jump from the ROM to ${hex(from[1])} at ${sec(from[0])} s: try --live 0x${from[1].toString(16).toUpperCase()}` : '') +
      `. The page replays ${events.filter((e) => e[1] === 0).length} ULA writes`);
  }
  D.check = digest(want);
  const hash = (x) => crypto.createHash('sha256').update(x).digest('hex');
  const json = JSON.stringify(D);
  const out = args.out && !bad ? path.resolve(args.out) : null;
  if (out) fs.writeFileSync(out, json + '\n');
  console.log(`tape: ${rest[0].split('/').pop()}, ${image.length} bytes, SHA-256 ${hash(image)}`);
  console.log(`excerpt: blocks 1-${args.cut}${args.bytes !== null ? ` (${args.bytes} bytes of block ${args.cut})` : ''}, ${upto.length} with a signal, cut ${(cut / 3.5e6).toFixed(2)} s into the tape; the page runs ${((end - start) / TPS).toFixed(2)} s`);
  for (const s of live) console.log(`live from ${sec(s.at)} s at $${s.regs.pc.toString(16).toUpperCase().padStart(4, '0')} to ${s.to === undefined ? 'the end' : sec(s.to) + ' s'}: ${s.read.size} bytes read first`);
  console.log(`ROM excerpt: ${romRuns.map(([a, h]) => '$' + a.toString(16).toUpperCase().padStart(4, '0') + '+' + h.length / 2).join(', ')} (${romUsed.size} bytes)`);
  console.log(`replayed: ${events.length} events; ULA writes ${want.ula.length}, of which live ${want.ula.length - events.filter((e) => e[1] === 0).length}`);
  console.log(`data: ${json.length.toLocaleString('en-GB')} characters${out ? ' in ' + path.relative(process.cwd(), out) : ', not written'}`);
  console.log(`check: ULA writes ${D.check.ula}, frames ${D.check.frames}, screens ${D.check.screens}`);
  console.log(bad ? `${bad} difference(s)` : 'the page\'s run matches the whole-ROM run');
  return bad ? 1 : 0;
}

// The keys that start a load, from T-state start: on the 48K, LOAD "" (J, then " (symbol shift and P)
// twice, then ENTER, each held for 6 frames with 8 between) and the tape half a second after; on the 128,
// ENTER, which takes the menu's Tape Loader, and the tape 19 frames after. plan is [T-state, keys held
// from then] in order, [] letting go.
function loadKeys(m128, start, FRAME) {
  const plan = []; let at = start + 15 * FRAME;
  for (const keys of m128 ? [['ENTER']] : [['J'], ['SYMBOL', 'P'], ['SYMBOL', 'P'], ['ENTER']]) { plan.push([at, keys]); plan.push([at + 6 * FRAME, []]); at += 14 * FRAME; }
  return { plan, tapeAt: at + (m128 ? 11 : 25) * FRAME };
}

// The machine's ROM, for a run that does not name one: the emulator's own file (tools/zesarux/48.rom
// or 128.rom), else SkoolKit's copies (48.rom; 128-0.rom then 128-1.rom), under tools/ or wherever pip
// put SkoolKit, as CI installs it. null when there is none.
function romFor(model = 48) {
  const m128 = model === 128, want = m128 ? 0x8000 : 0x4000;
  const read = (files) => { try { const b = Buffer.concat(files.map((f) => fs.readFileSync(f))); return b.length === want ? new Uint8Array(b) : null; } catch (e) { return null; } };
  const own = read([path.join(ROOT, 'tools/zesarux', m128 ? '128.rom' : '48.rom')]);
  if (own) return own;
  const dirs = [], lib = path.join(ROOT, 'tools/skoolkit/lib');
  if (fs.existsSync(lib)) for (const d of fs.readdirSync(lib)) dirs.push(path.join(lib, d, 'site-packages/skoolkit/resources'));
  try {
    const dir = require('child_process').execFileSync('python3', ['-c', 'import skoolkit, os; print(os.path.dirname(skoolkit.__file__))'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    if (dir) dirs.push(path.join(dir, 'resources'));
  } catch (e) { /* no SkoolKit in this python */ }
  for (const d of dirs) {
    const r = read(m128 ? [path.join(d, '128-0.rom'), path.join(d, '128-1.rom')] : [path.join(d, '48.rom')]);
    if (r) return r;
  }
  return null;
}

// A whole tape loaded on the kit's machine, for a test that needs the game in the state its own loader
// leaves it in (a 128's crash in play, a loader's checks), where a snapshot would skip the loader. The
// machine is switched on, takes the keys of loadKeys(), and plays every block of the TZX as the page's
// signal() plays it (pulse sequences, tones and pure data included), up to a block that stops the
// tape; then it runs on for after seconds. tape is the TZX, as a file name or its bytes; rom defaults to romFor(model).
// Returns { m, tapeAt, end, blocks, stoppedAt }: the machine, the T-states at which the tape started
// and the run ended, how many blocks played, and the number of the block that stopped the tape (null
// when none did). The machine can run on from there, with its keys (m.press, m.releaseAll).
//   const { loadWhole } = require('kit/spectrum/tapeload.js');
//   const { m } = loadWhole('games/spectrum/<slug>/work/<tape>.tzx', { model: 128 });
function loadWhole(tape, { model = 48, rom = null, after = 2 } = {}) {
  const image = Buffer.from(typeof tape === 'string' ? fs.readFileSync(tape) : tape);
  if (model !== 48 && model !== 128) throw new Error(`model ${model}: 48 or 128`);
  const m128 = model === 128, { TPS } = ST.MODEL[model];
  rom = rom || romFor(model);
  if (!rom) throw new Error(`no ${model}K ROM: tools.py --platform spectrum get-zesarux download, or get-skoolkit`);
  const all = tzx(image), stop = all.find((d) => d.stop), blocks = stop ? all.filter((d) => d.k < stop.k) : all;
  const { edges, end: length } = ST.signal(blocks), k = TPS / 3.5e6;
  const m = new Machine({ ram: new Uint8Array(0x10000), rom: Uint8Array.from(rom), regs: { pc: 0 }, model, edNop: true }), cpu = m.cpu;
  m.runFrames(150);                                 // the copyright line, or the 128's menu, is up
  const { plan, tapeAt } = loadKeys(m128, cpu.tstates, m.FRAME);
  const at = Float64Array.from(edges, (e) => tapeAt + Math.round(e * k));
  let edge = 0;
  const inner = m.portIn.bind(m);
  m.portIn = (port) => {
    const v = inner(port);
    if (port & 1) return v;
    while (edge < at.length && at[edge] <= cpu.tstates) edge++;
    return (v & ~0x40) | ((edge & 1) << 6);
  };
  const end = tapeAt + Math.round(length * k) + Math.round(after * TPS);
  while (cpu.tstates < end) {
    while (plan.length && plan[0][0] <= cpu.tstates) { const [, keys] = plan.shift(); m.releaseAll(); keys.forEach((key) => m.press(key)); }
    m.step();
  }
  m.portIn = inner;                                 // the tape has run out: the port reads low
  return { m, tapeAt, end, blocks: blocks.length, stoppedAt: stop ? stop.k : null };
}

// The page's own run of the data (SpectrumTape.Load), frame by frame: every write to the ULA's port
// before the end, as [T-state, value], and the screen's hash at the end of every frame.
function pageRun(D) {
  const L = new ST.Load(D), ula = [], frames = [], { FRAME } = ST.model(D);
  for (let k = Math.floor(D.start / FRAME); k * FRAME < D.end; k++) {
    L.advance((k + 1) * FRAME);
    frames.push(shot(L.screen()));
    for (const w of L.ula) if (w[0] < D.end) ula.push([w[0], w[1]]);
    L.ula.length = 0;
  }
  return { ula, frames, load: L };
}
// What a page's data keeps as check, and test_tapeload.js compares: SHA-256 of the ULA writes and of
// the frames' screens, and how many frames.
function digest({ ula, frames }) {
  const hash = (x) => crypto.createHash('sha256').update(x).digest('hex');
  return { ula: hash(ula.map((w) => w.join(':')).join(',')), frames: frames.length, screens: hash(frames.join(',')) };
}
const shot = (screen) => crypto.createHash('sha256').update(screen).digest('hex').slice(0, 16);   // screen: its 6,912 bytes

if (require.main === module) process.exitCode = main(process.argv.slice(2));
module.exports = { tzx, pageRun, digest, loadKeys, romFor, loadWhole };
