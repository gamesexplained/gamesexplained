'use strict';
// Writes port/data.json, the machine as the Play page carries it, from the contributor's own
// snapshots and tape (work/): for each model the 48 KB from $4000 at the engine's first instruction
// ($89F0, the loader's hand-over), with every byte of the engine's code (its Code blocks in
// parts/engine/symbols.json) and of the BASIC loader a zero, but the two the code writes into
// itself, which the port keeps ($8439-$843A, the CALL PLOT_GLYPH changes; $86A7, the NOP SLIDE
// changes); and the story's files as the tape holds them: MINDF00n.A, each part's database, and
// MINDF00n.B, the 128's pictures. The page carries the program's data, never its code.
//   node pack-data.js
const fs = require('fs'), path = require('path');
const GAME = path.resolve(__dirname, '../..'), ROOT = path.resolve(GAME, '../../..');
const { loadSna } = require(path.join(ROOT, 'kit/spectrum/machine.js'));
const W = path.join(GAME, 'work');
const KEEP = [[0x8439, 2], [0x86A7, 1]];

function blanks() {
  const sym = JSON.parse(fs.readFileSync(path.join(GAME, 'parts/engine/symbols.json'), 'utf8'));
  const out = [];
  for (const b of sym.blocks) if (b.type === 'Code') out.push([b.start, b.end - b.start + 1]);
  return out;
}
function pack(model) {
  const s = loadSna(path.join(W, model === 128 ? 'entry128-89f0.sna' : 'entry-89f0.sna'));
  const ram = Uint8Array.from(s.ram.subarray(0x4000, 0x10000));
  const blank = blanks();
  // the BASIC loader, PROG to E_LINE
  const w = a => s.ram[a] | s.ram[a + 1] << 8;
  const prog = w(0x5C53), eline = w(0x5C59);
  blank.push([prog, eline - prog]);
  const keep = new Map();
  for (const [a, n] of KEEP) for (let i = 0; i < n; i++) keep.set(a + i, ram[a + i - 0x4000]);
  for (const [a, n] of blank) ram.fill(0, a - 0x4000, a - 0x4000 + n);
  for (const [a, v] of keep) ram[a - 0x4000] = v;
  // the registers at the hand-over, for a machine that starts there (test_play.js)
  const regs = {};
  for (const k of ['pc', 'sp', 'a', 'f', 'b', 'c', 'd', 'e', 'h', 'l', 'af_', 'bc_', 'de_', 'hl_', 'ix', 'iy', 'i', 'r', 'im', 'iff1', 'iff2'])
    if (s.regs[k] !== undefined) regs[k] = s.regs[k];
  const o = { ram: Buffer.from(ram).toString('base64'), blank, keep: KEEP, sp: s.regs.sp, regs };
  if (model === 128) o.paging = s.paging;
  return o;
}
function main() {
  const files = {};
  for (const f of fs.readdirSync(path.join(W, 'tape')).sort()) {
    const m = /^\d+-(MINDF00\d\.[AB])\.bin$/.exec(f);
    if (m) files[m[1]] = fs.readFileSync(path.join(W, 'tape', f)).toString('base64');
  }
  const data = { 48: pack(48), 128: pack(128), files };
  fs.writeFileSync(path.join(GAME, 'port/data.json'), JSON.stringify(data));
  console.log('wrote port/data.json', Math.round(JSON.stringify(data).length / 1024) + ' KB', Object.keys(files).join(' '));
}
if (require.main === module) main();
module.exports = { pack };
