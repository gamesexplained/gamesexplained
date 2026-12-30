'use strict';
// The How it works and Sound pages, held to the listing. how-it-works.html carries stretches of the game's memory
// (the messages, the game's counters, the timetable, the escape's lines and the font, and the
// people's pictures and animations: tg_data.js checks them against
// listing.json and that none is an instruction) and a screen of 6,912 bytes;
// sound.html carries the menu's counter, the theme tune and its periods. Here:
// - the people's pictures are read by the same block as the Graphics tab's (/* tg-sprites */);
// - the theme (/* tg-tune */): every note of a round of the tune, 640, run by the menu's own loop
//   ($F4B7) on the kit's Z80 from the listing, must write the speaker at the same T-states from the
//   note's start, with the same values, as the page's tgTune; the page's notes may start at most
//   2,000 T-states from the game's over the whole round (the time between notes is the keys read
//   and the flag drawn, which the page takes as two figures); and each of the five effects the page
//   plays, the game's beep ($A11D) with its B and C, must write the speaker as tgBeep does;
// - the escape (/* tg-escape */): for every pair of hands, the 16 items and an empty hand in each,
//   the game's own escaped ($A51C) is run from the listing with the page's screen at $4000 until it
//   waits for a key, and the page's lines, ending and screen must be the game's, byte for byte;
// - the guards (/* tg-sees */): notice_hero ($CC37) is run for a guard outdoors in a slot, facing
//   each of four directions from seven squares (the edges of the map's bytes among them), with the
//   hero on each square within 12 of him, and the page must see him where the game's guard does;
// - the timetable the page reads has a line of text for each of its routines;
// - the screen the page carries is the one the emulator showed as TIME TO WAKE UP came up, which
//   hashed as below on 12 December 2026 (work/play-wake.sna, $4000-$5AFF); facts.md says how it
//   compares with the emulator's picture of that moment.
//   node games/spectrum/the-great-escape/test_index.js [--write]
const path = require('path'), crypto = require('crypto');
const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const { CPU } = require(path.join(ROOT, 'kit/spectrum/z80.js'));
const { carry } = require('./tg_data.js');
const g = game(__dirname);
const RANGES = [[0x7DCD, 0x7EFE], [0xA12F, 0xA147], [0xA173, 0xA1A0], [0xA5CE, 0xA7C6], [0xCDF2, 0xDB9E], [0xF026, 0xF05D]];
const PM = carry(g, 'how-it-works.html', RANGES, process.argv.includes('--write'));
const SM = carry(g, 'sound.html', [[0xA12F, 0xA147], [0xF541, 0xFAE0]], process.argv.includes('--write'));
globalThis.atob = globalThis.atob || (s => Buffer.from(s, 'base64').toString('binary'));
g.sameBlock('tg-sprites');
const { tgTune, tgBeep } = g.run('sound.html', 'tg-tune', 'tgTune', 'tgBeep');
const { tgEscape } = g.run('how-it-works.html', 'tg-escape', 'tgEscape');
const { tgSees } = g.run('how-it-works.html', 'tg-sees', 'tgSees');
const L = g.listing().ram;
const html = g.read('how-it-works.html');
let fails = 0;
const fail = w => { if (fails++ < 10) console.log('FAIL ' + w); };
const SCREEN = Buffer.from(JSON.parse(html.match(/<script type="application\/json" id="tg-screen">([\s\S]*?)<\/script>/)[1]), 'base64');
const SHA = 'ef527371d47adb61238aa8b8bdddd40e24485d42d7c6687b7c95d21aa2d256d7';
if (SCREEN.length !== 6912 || crypto.createHash('sha256').update(SCREEN).digest('hex') !== SHA) fail('the screen the page carries is not the one recorded at the wake-up');

// a routine of the game on the kit's Z80, from the listing's memory, until it returns
function call(M, pc, regs) {
  const cpu = new CPU(M, { io: { in: () => 0xFF, out: () => {} } });
  Object.assign(cpu, regs);
  cpu.pc = pc; cpu.sp = 0xFFF0; M[0xFFF0] = 0xFF; M[0xFFF1] = 0xFF;
  for (let k = 0; k < 1e7 && cpu.pc !== 0xFFFF; k++) cpu.step();
  if (cpu.pc !== 0xFFFF) throw new Error(`$${pc.toString(16)} did not return`);
  return cpu;
}

// the theme
{
  const M = new Uint8Array(L), outs = [], starts = [];
  const cpu = new CPU(M, { io: { in: () => 0xFF, out: (port, v) => { if (!(port & 1)) outs.push([cpu.tstates, v & 0x10]); } } });
  cpu.pc = 0xF4B7; cpu.sp = 0xFFF0;
  for (let n = 0; n < 2e9 && starts.length <= 640; n++) { if (cpu.pc === 0xF4BD) starts.push(cpu.tstates); cpu.step(); }
  const P = tgTune(SM), off = starts[0] - P.notes[0].t;
  let o = 0, p = 0, drift = 0;
  for (let k = 0; k < 640; k++) {
    const gs = starts[k], ps = P.notes[k].t, pe = ps + P.notes[k].len;
    const want = [], got = [];
    while (o < outs.length && outs[o][0] < starts[k + 1]) { if (outs[o][0] >= gs) want.push((outs[o][0] - gs) + ':' + outs[o][1]); o++; }
    while (p < P.edges.length && P.edges[p][0] < pe) { if (P.edges[p][0] >= ps) got.push((P.edges[p][0] - ps) + ':' + P.edges[p][1]); p++; }
    if (want.join() !== got.join()) fail(`theme note ${k}: ${want.length} writes in the game, ${got.length} on the page`);
    drift = Math.max(drift, Math.abs(gs - off - ps));
  }
  if (drift > 2000) fail(`the page's notes start up to ${drift} T-states from the game's`);
  console.log(`theme: 640 notes, ${outs.length} speaker writes, notes within ${drift} T-states of the game's`);
}
for (const [b, c] of [[0x25, 0x30], [0x30, 0x30], [0x30, 0x40], [0x20, 0x40], [0x20, 0x30]]) {
  const M = new Uint8Array(L), ts = [];
  const z = new CPU(M, { io: { in: () => 0xFF, out: (port, v) => { if (!(port & 1)) ts.push([z.tstates, v & 0x10]); } } });
  z.pc = 0xA11D; z.sp = 0xFFF0; z.b = b; z.c = c; M[0xFFF0] = 0xFF; M[0xFFF1] = 0xFF;
  for (let k = 0; k < 1e7 && z.pc !== 0xFFFF; k++) z.step();
  const P = tgBeep(b, c);
  const want = ts.map(([t, v]) => (t - ts[0][0]) + ':' + v).join(), got = P.edges.map(([t, v]) => t + ':' + v).join();
  if (want !== got) fail(`beep ${b}, ${c}`);
}
console.log('effects: 5 beeps');

// the escape
{
  let n = 0;
  for (let a = 0; a <= 16; a++) for (let b = 0; b <= 16; b++) {
    const A = a === 16 ? 0xFF : a, B = b === 16 ? 0xFF : b;
    const M = new Uint8Array(L); M.set(SCREEN, 0x4000); M[0x8215] = A; M[0x8216] = B;
    let key = false, screen = null, end = null;
    const lines = [];
    const cpu = new CPU(M, { io: { in: () => (key ? 0xE0 : 0xFF), out: () => {} } });
    cpu.pc = 0xA51C; cpu.sp = 0xFFF0;
    for (let k = 0; k < 5e7 && end === null; k++) {
      if (cpu.pc === 0xA5BF) lines.push(cpu.h << 8 | cpu.l);
      if (cpu.pc === 0xA579 && !key) { screen = M.slice(0x4000, 0x5B00); key = true; }
      if (cpu.pc === 0xB75A || cpu.pc === 0xCB98) end = cpu.pc;
      else cpu.step();
    }
    const want = end === 0xCB98 ? 'solitary' : lines.includes(0xA63E) ? 'spy' : 'border';
    const P = tgEscape(PM, SCREEN, A, B);
    if (!screen || JSON.stringify(P.lines) !== JSON.stringify(lines) || P.end !== want || Buffer.compare(Buffer.from(P.screen), Buffer.from(screen))) fail(`escape with ${A} and ${B}`);
    n++;
  }
  console.log(`escape: ${n} pairs of hands`);
}

// the guards
{
  let n = 0, seen = 0;
  for (let d = 0; d < 4; d++) for (const [gx, gy] of [[100, 60], [3, 250], [254, 1], [128, 128], [0, 0], [255, 255], [1, 254]])
    for (let dx = -12; dx <= 12; dx++) for (let dy = -12; dy <= 12; dy++) {
      const hx = (gx + dx) & 0xFF, hy = (gy + dy) & 0xFF, M = new Uint8Array(L), IY = 0x8020;
      M[0x68A0] = 0; M[0xA138] = 0; M[0x8015] = 0x2E;
      M[IY] = 5; M[IY + 1] = 0; M[IY + 0x0E] = d;
      const w = (o, v) => { M[IY + o] = v & 0xFF; M[IY + o + 1] = v >> 8; };
      w(0x0F, gx * 8); w(0x11, gy * 8); w(0x13, 0);
      M[0x81B8] = hx; M[0x81B9] = hy;
      call(M, 0xCC37, { iy: IY });
      const game = M[IY + 1] === 2;
      if (game !== tgSees(gx, gy, d, hx, hy)) fail(`guard at ${gx}, ${gy} facing ${d}, hero at ${hx}, ${hy}`);
      n++; if (game) seen++;
    }
  console.log(`guards: ${n} cases, ${seen} seen`);
}

// the timetable's routines each have their text
for (let k = 0; k < 15; k++) {
  const at = PM[0xA174 + 3 * k] | PM[0xA175 + 3 * k] << 8;
  if (!html.includes(`0x${at.toString(16).toUpperCase()}: [`)) fail(`no text for the timetable's routine $${at.toString(16)}`);
}
console.log(fails ? `${fails} failed` : 'ok');
process.exit(fails ? 1 : 0);
