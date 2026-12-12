#!/usr/bin/env node
'use strict';
// Checks for the live tape load (site/lib/spectrum-tape.js) and its builder (kit/spectrum/tapeload.js)
// that need no game and no ROM:
// - the tape's signal from blocks in the TZX's terms, its edges counted by hand, and a cut;
// - the builder's TZX reader on a TZX made here;
// - the kit's Z80 and machine load as a page loads them, with no require and no module, and give
//   Z80 and SpectrumMachine;
// - the page's machine end to end on data made here: a replayed border write and screen byte land at
//   their T-states, and a live stretch, a loader of a dozen instructions that turns the border over at
//   every edge of a tone, writes the port soon after each edge; the frame's
//   pixels show that border where the beam was; the sound is the tone;
// - the same on a Spectrum 128: the tape's edges at its clock, a replayed change of paging and bytes in
//   banks 5 and 7, the screen shown from bank 7, and a live stretch that runs from bank 4;
// - every game page with a load (its data in <script type="application/json" id="tape-load-data">)
//   gives, run on the page's own code, the ULA writes and screens its builder's whole-ROM run gave,
//   which the data keeps as check, and links to the Play tab from its load when the game has one.
//   node kit/spectrum/test_tapeload.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '../..');
globalThis.Z80 = require('./z80.js');
globalThis.SpectrumMachine = require('./machine.js');
require(path.join(ROOT, 'site/lib/spectrum.js'));
require(path.join(ROOT, 'site/lib/spectrum-tape.js'));
const { tzx, pageRun, digest } = require('./tapeload.js');
const ST = globalThis.SpectrumTape;
let bad = 0;
const check = (what, got, want) => {
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) console.log('ok  ', what); else { bad++; console.log('FAIL', what, 'got', g, 'want', w); }
};

// The signal: a pilot of 4 pulses of 100, syncs of 30 and 40, one byte $80 (a 1 of two pulses of 20,
// then seven 0s of two pulses of 10), and a pause of 2 ms: the edge that ends the last pulse at 650, and,
// the level being high then, one at 650 + 3,500 that takes it low.
const block = { pilot: [100, 4], sync: [30, 40], bits: [10, 20], last: 8, pause: 2, data: Buffer.from([0x80]).toString('base64') };
const zeros = Array.from({ length: 14 }, (_, i) => 510 + 10 * i);
const sig = ST.signal([block]);
check('signal: edges', Array.from(sig.edges), [0, 100, 200, 300, 400, 430, 470, 490, ...zeros, 650, 4150]);
check('signal: end', sig.end, 650 + 2 * 3500);
check('signal cut at 515: the edges before it, and the cut', Array.from(ST.signal([block], 515).edges), [0, 100, 200, 300, 400, 430, 470, 490, 510, 515]);
check('signal: a tone, pulses and a pause', Array.from(ST.signal([{ tone: [7, 3] }, { pulses: [5, 9] }, { pause: 1 }]).edges), [0, 7, 14, 21, 26, 35]);

// The builder's TZX reader.
const le = (v, n) => Array.from({ length: n }, (_, i) => (v >> (8 * i)) & 0xFF);
const head = [...Buffer.from('ZXTape!\x1a'), 1, 20];
const body = [0x10, ...le(1000, 2), ...le(3, 2), 0xFF, 0x12, 0x34,
  0x30, 2, 0x68, 0x69,
  0x12, ...le(2168, 2), ...le(8063, 2),
  0x13, 2, ...le(667, 2), ...le(735, 2),
  0x11, ...le(2000, 2), ...le(600, 2), ...le(700, 2), ...le(500, 2), ...le(1000, 2), ...le(3000, 2), 6, ...le(0, 2), ...le(2, 3), 0xAA, 0xFC,
  0x14, ...le(400, 2), ...le(800, 2), 8, ...le(5, 2), ...le(1, 3), 0x42,
  0x20, ...le(250, 2)];
const blocks = tzx(Buffer.from([...head, ...body]));
const plain = blocks.map((b) => Object.assign({}, b, b.data ? { data: Array.from(b.data) } : {}));
check('tzx: blocks and their numbers', plain.map((b) => b.k), [1, 3, 4, 5, 6, 7]);
check('tzx: a standard block', plain[0], { pilot: [2168, 3223], sync: [667, 735], bits: [855, 1710], last: 8, pause: 1000, data: [0xFF, 0x12, 0x34], k: 1 });
check('tzx: a tone and pulses', [plain[1], plain[2]], [{ tone: [2168, 8063], k: 3 }, { pulses: [667, 735], k: 4 }]);
check('tzx: a turbo block', plain[3], { pilot: [2000, 3000], sync: [600, 700], bits: [500, 1000], last: 6, pause: 0, data: [0xAA, 0xFC], k: 5 });
check('tzx: pure data and a pause', [plain[4], plain[5]], [{ bits: [400, 800], last: 8, pause: 5, data: [0x42], k: 6 }, { pause: 250, k: 7 }]);

// As a page loads them: no require, no module.
const page = { console };
page.globalThis = page;
vm.createContext(page);
for (const f of ['z80.js', 'machine.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, f), 'utf8'), page, { filename: f });
check('on a page: Z80 and SpectrumMachine', [typeof page.Z80.CPU, typeof page.SpectrumMachine.Machine], ['function', 'function']);

// The page's machine on made-up data. The loader at $8000 waits for the tape's level (bit 6 of port
// $FE) to change, then writes the border: 6 for high, 1 for low.
const code = [0x0E, 0x00, 0xDB, 0xFE, 0xE6, 0x40, 0xB9, 0x28, 0xF9, 0x4F, 0xB7, 0x3E, 0x01, 0x28, 0x02, 0x3E, 0x06, 0xD3, 0xFE, 0x18, 0xED];
const regs = { a: 0, f: 0, b: 0, c: 0, d: 0, e: 0, h: 0, l: 0, sp: 0xFFF0, pc: 0x8000, im: 1, iff1: 0, iff2: 0, tstates: 800, bus: 0, intPending: 0 };
const D = {
  tape: [{ tone: [2000, 20] }], cut: 1e9, start: 0, tapeAt: 1000, end: 120000,
  screen: Buffer.alloc(6912).toString('base64'), border: 7,
  events: [500, 0, 2, 100, 0x4000, 0xFF],
  live: [{ at: 800, regs, ram: [[0x8000, Buffer.from(code).toString('base64')]], stop: null }],
  rom: { excerpt: [] },
};
const L = new ST.Load(D);
L.advance(D.end);
const ula = L.ula.map(([t, v]) => [t, v]);
check('replayed: the border write at 500', ula[0], [500, 2]);
check('replayed: the screen byte', L.m.ram[0x4000], 0xFF);
const edges = Array.from({ length: 20 }, (_, i) => 1000 + 2000 * i), live = ula.slice(1);
check('live: a write for each edge, high then low', live.map(([, v]) => v), edges.map((_, i) => (i & 1 ? 1 : 6)));
// From an edge to its write: at most one more turn of the wait loop (34 T-states), then the
// IN and the rest of the path to the OUT's write (69), with the ULA's contention of port $FE on top: 120 at most.
check('live: each write after its edge and within 120 T-states', live.every(([t], i) => t > edges[i] && t - edges[i] <= 120), true);
check('the run ends at end', L.done, true);
// Frame 0: the top-left border pixel is drawn 7,168 + 16 T-states before the screen's first pixel, at
// 7,152, after the edges at 1,000, 3,000, 5,000 and 7,000, so in the low level's blue.
const L2 = new ST.Load(D);
L2.advance(ST.FRAME);
const img = ST.framePixels(L2, 0);
check('frame: its size with a border of 32', [img.width, img.height], [320, 256]);
check('frame: the top-left border pixel', Array.from(img.data.subarray(0, 3)), [0, 0, 0xd7]);
const at = (x, y) => Array.from(img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3));
check('frame: the border at the screen\'s first line, 14,336 - 16, after 7 edges: yellow', at(0, 32), [0xd7, 0xd7, 0]);
const pcm = ST.audio(D, 8000);
check('sound: its length', pcm.length, Math.ceil(120000 / 3.5e6 * 8000));
check('sound: a tone, not silence', pcm.every(Number.isFinite) && Math.max(...pcm) > 0.05, true);

// The 128. The tape's T-states, at 3.5 MHz, scaled to its clock of 3,546,900 Hz.
check('128: the tape\'s edges at its clock', Array.from(ST.tapeEdges([{ tone: [2000, 3] }], Infinity, 128)), [0, 2027, 4054]);
// The loader above, in bank 4 at $C000 (uncontended, as $8000 is), from 800 with bank 7 shown;
// before it, bank 7's first byte and attribute are set at 100 and 200, bank 5's second byte at 300,
// and the paging shows bank 7 at 400.
const D128 = Object.assign({}, D, {
  model: 128, paging: 0x10, tape: [{ tone: [2000, 20] }],
  events: [100, 0x1C000, 0xAA, 100, 0x1D800, 0x38, 100, 0x14001, 0x55, 100, 1, 0x18],
  live: [{ at: 800, regs: Object.assign({}, regs, { pc: 0xC000 }), paging: 0x1C, ram: [[4 * 0x4000, Buffer.from(code).toString('base64')]], stop: null }],
});
const L3 = new ST.Load(D128);
L3.advance(D128.end);
const edges128 = ST.tapeEdges(D128.tape, D128.cut, 128).map((t) => t + D128.tapeAt).filter((t) => t < D128.end);
check('128: the paging the live stretch set, and the screen shown', [L3.m.paging, L3.m.screen], [0x1C, 7]);
check('128: bank 7\'s byte and bank 5\'s', [L3.m.bank(7)[0], L3.m.bank(7)[0x1800], L3.m.bank(5)[1]], [0xAA, 0x38, 0x55]);
check('128: the live stretch in bank 4 writes the border after each edge, within 120 T-states', L3.ula.length === edges128.length && L3.ula.every(([t], i) => t > edges128[i] && t - edges128[i] <= 120), true);
const L4 = new ST.Load(D128);
L4.advance(ST.MODEL[128].FRAME);
const img128 = ST.framePixels(L4, 0), at128 = (x, y) => Array.from(img128.data.subarray((y * img128.width + x) * 4, (y * img128.width + x) * 4 + 3));
check('128: the frame shows bank 7, its first byte $AA in black on white', [at128(32, 32), at128(33, 32)], [[0, 0, 0], [0xd7, 0xd7, 0xd7]]);

// Every page with a load.
const games = path.join(ROOT, 'games');
let pages = 0;
for (const platform of fs.readdirSync(games)) {
  const dir = path.join(games, platform);
  if (!fs.statSync(dir).isDirectory()) continue;
  for (const slug of fs.readdirSync(dir)) {
    const folder = path.join(dir, slug);
    if (!fs.statSync(folder).isDirectory()) continue;
    for (const f of fs.readdirSync(folder).filter((n) => n.endsWith('.html'))) {
      const html = fs.readFileSync(path.join(folder, f), 'utf8');
      const m = html.match(/<script type="application\/json" id="tape-load-data">([\s\S]*?)<\/script>/);
      if (!m) continue;
      pages++;
      const name = `games/${platform}/${slug}/${f}`, D = JSON.parse(m[1]);
      check(name + ': the page\'s run gives the whole-ROM run\'s ULA writes and screens', digest(pageRun(D)), D.check);
      for (const lib of ['z80.js', 'spectrum-machine.js', 'spectrum.js', 'spectrum-tape.js'])
        check(name + ' loads lib/' + lib, html.includes(`<script src="../../lib/${lib}"></script>`), true);
      if (fs.existsSync(path.join(folder, 'play.html'))) {
        const sec = (html.match(/<section id="tape-load"[\s\S]*?<\/section>/) || [''])[0];
        check(name + ': the load links to the Play tab', sec.includes('href="play.html"'), true);
      }
    }
  }
}
console.log(`${pages} page(s) with a tape load`);

console.log(bad ? `${bad} check(s) failed` : 'all live tape load checks pass');
process.exitCode = bad ? 1 : 0;
