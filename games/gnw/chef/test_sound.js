'use strict';
// Holds the sounds index.html plays (REC.sounds: the cycles at which the buzzer pin R1 changed) to the
// game's own routines: each routine, rebuilt from listing.json, runs alone on the kit's SM5A, called
// as the game calls it, and the times of its R1 edges must be the page's. The click (click, $0235),
// the catch (tone_short, $0484), the beep (tone_long, $0480) and the alarm's buzz (buzz, $049C, from
// the start of a second).
const path = require('path');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const g = game(__dirname);
g.lib('sm5a'); const SM5A = globalThis.SM5A;
const L = g.listing(), step = pl => ((pl >> 1 ^ pl) & 1 ? 0 : 0x20) | (pl >> 1 & 0x1f);
const order = []; let pl = 0; for (let i = 0; i < 63; i++) { order.push(pl); pl = step(pl); }
const rom = new Uint8Array(0x740), phys = [];
for (let page = 0; page < 29; page++) for (let i = 0; i < 64; i++) {
  const p = page * 64 + (i < 63 ? order[i] : 0x3f); rom[p] = L.ram[page * 64 + i]; phys[page * 64 + i] = p;
}
const rec = JSON.parse(g.read('index.html').match(/const REC = (\{.*\});\n/)[1]);
function edges(entry, div) {
  const m = new SM5A(rom); m.alpha = 1; m.beta = 1;
  m.run(1000);
  m.halt = false; m.stack = phys[0x07C]; m.rsub = true; m.pc = phys[entry]; m.skip = false; if (div !== undefined) m.div = div;
  const t0 = m.cycles, e = []; let last = m.rOut & 1, n = 0;
  while (m.rsub && n++ < 1e6) { m.step(); const r = m.rOut & 1; if (r !== last) { e.push(m.cycles - t0); last = r; } }
  return e;
}
let bad = 0;
for (const [name, entry, div] of [['click', 0x235], ['catch', 0x484], ['miss', 0x480], ['buzz', 0x49C, 0]]) {
  const want = edges(entry, div), page = rec.sounds[name];
  const same = page && page.length === want.length && page.every((x, i) => x === want[i]);
  console.log((same ? 'ok   ' : 'FAIL ') + name + ': ' + want.length + ' edges in ' + (want[want.length - 1] || 0) + ' cycles');
  if (!same) bad++;
}
if (bad) process.exit(1);
