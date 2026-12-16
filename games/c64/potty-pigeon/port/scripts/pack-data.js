'use strict';
// The machine as the Play page carries it: the game's data, and none of its program. The page
// starts at the game's first instruction ($6499, the SYS target: test/lib.js, boot: the memory
// listing.json records, the few bytes of the machine's own the game reads, the chips as the
// loader leaves them), but every byte of an instruction, as the listing marks them, is a zero.
// What is left is the game's tables, sprites, character set, map, screens and texts, which the
// port reads where the game keeps them. An instruction's bytes stay when port/src names their
// address (a number 0xXXXX in its code), with the two bytes after it: a variable the game keeps
// inside its code (a counter at an instruction's operand), and the port's checkpoints.
//
//   node pack-data.js [out.json]    (default: print what it keeps; with a file, write it)
// The result is kit/c64/machine.js's save() of the machine, its memory blanked; kept: [code bytes
// blanked, bytes kept, code bytes kept because the port names them]; and blanked(a), true for an
// address it changed. blank(saved) does the same to any save(), a moment of play.
const fs = require('fs'), path = require('path');
const lib = require('../test/lib.js');

const SRC = path.join(__dirname, '../src');
function named() {
  const keep = new Set();
  for (const f of fs.readdirSync(SRC)) {
    const text = fs.readFileSync(path.join(SRC, f), 'utf8').replace(/\/\/.*$/gm, '');
    for (const m of text.matchAll(/\b0x([0-9A-Fa-f]{4})\b/g)) {
      const a = parseInt(m[1], 16);
      for (let k = 0; k < 3; k++) keep.add((a + k) & 0xFFFF);
    }
  }
  return keep;
}
function code() {
  const L = JSON.parse(fs.readFileSync(path.join(lib.GAME, 'listing.json'), 'utf8'));
  const at = new Set();
  for (const r of L.records) if (r.t === 'code') for (let i = 0; i < r.b.length; i++) at.add(r.a + i);
  return at;
}
function blank(saved) {
  const s = Object.assign({}, saved), ram = Uint8Array.from(Buffer.from(s.ram, 'base64')), keep = named(), at = code();
  let n = 0, kept = 0;
  for (const a of at) {
    if (keep.has(a)) { kept++; continue; }
    ram[a] = 0; n++;
  }
  s.ram = Buffer.from(ram).toString('base64');
  for (const k of ['passAt', 'frames', 'passes', 'skipOnce', 'keys', 'nmiDue', 'cia', 'collide', 'sidBus', 'sidOsc']) delete s[k];
  return { state: s, kept: [n, 0x10000 - n, kept], blanked: a => at.has(a) && !keep.has(a) };
}
function pack() { return blank(lib.boot().save()); }

if (require.main === module) {
  const p = pack();
  const [n, k, st] = p.kept;
  console.log(n + ' bytes of code blanked, ' + k + ' kept, ' + st + ' of them code the port names');
  if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(p.state));
}
module.exports = { pack, blank };
