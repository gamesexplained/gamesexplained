'use strict';
// Holds index.html's port of the game's drawing ($017D), litFromCells, to the chip's own picture: the
// game, rebuilt from listing.json, runs on the kit's SM5A through the power-on setting, the clock and
// its demo, the alarm's setting, the alarm ringing with its steam, Game A and Game B, and on every
// screen it draws the port must light the same segments from the same cells. Also the page's own
// frame, its recorded cells against its segments.
const path = require('path');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const g = game(__dirname);
const { litFromCells } = g.run('index.html', 'draw-from-cells', 'litFromCells');
g.lib('sm5a'); const SM5A = globalThis.SM5A;
const L = g.listing(), step = pl => ((pl >> 1 ^ pl) & 1 ? 0 : 0x20) | (pl >> 1 & 0x1f);
const order = []; let pl = 0; for (let i = 0; i < 63; i++) { order.push(pl); pl = step(pl); }
const rom = new Uint8Array(0x740), phys = [];
for (let page = 0; page < 29; page++) for (let i = 0; i < 64; i++) {
  const p = page * 64 + (i < 63 ? order[i] : 0x3f); rom[p] = L.ram[page * 64 + i]; phys[page * 64 + i] = p;
}
const m = new SM5A(rom); m.alpha = 1; m.beta = 1;
let frames = 0, bad = 0, first = null, steam = 0;
m.hooks[phys[0x0173]] = () => {          // the drawing's end: both halves built, before it clears the kettle's bits
  frames++;
  if (m.ram[0x04] & 8) steam++;
  const a = litFromCells(m.ram).sort().join(), b = m.lit().sort().join();
  if (a !== b) { bad++; if (!first) first = { cycles: m.cycles, port: a, chip: b }; }
};
const HZ = 16384, run = s => m.run(Math.round(s * HZ));
const press = (row, bit, s) => { m.rows[row] |= bit; run(s); m.rows[row] &= ~bit; run(0.3); };
let seed = 7; const rnd = n => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return seed % n; };
const play = s => { const end = m.cycles + s * HZ; while (m.cycles < end) { const a = rnd(3); if (a < 2) m.rows[1] = a ? 8 : 4; run(0.08); m.rows[1] = 0; run(0.1 + rnd(30) / 100); } };
run(1); press(1, 4, 0.2); press(1, 8, 0.2);      // the power-on setting
press(2, 1, 1.2); run(20);                         // Time: the clock and its demo
press(2, 8, 1.2); press(1, 4, 0.2); press(2, 1, 1.2);   // the alarm's setting, the alarm on
for (const c of [0x34, 0x35]) m.ram[c] = m.ram[c - 0x10];
m.ram[0x37] = (m.ram[0x27] + 1) % 10; m.ram[0x36] = m.ram[0x37] ? m.ram[0x26] : (m.ram[0x26] + 1) % 6; run(75);   // it rings
press(2, 4, 0.3); play(80);                        // Game A
m.reset(); m.alpha = 1; m.beta = 1; run(1); press(2, 1, 1.2); press(2, 2, 0.3); play(80);   // Game B
const rec = JSON.parse(g.read('index.html').match(/const REC = (\{.*\});\n/)[1]);
const okPage = litFromCells(rec.cells).sort().join() === rec.frameLit.slice().sort().join();
console.log(frames + ' screens drawn (' + steam + ' with the steam), ' + bad + ' differ; the page\'s own frame ' + (okPage ? 'agrees' : 'DIFFERS'));
if (first) console.log('first difference at cycle ' + first.cycles + '\n port ' + first.port + '\n chip ' + first.chip);
if (bad || !okPage || frames < 500 || steam < 10) process.exit(1);
