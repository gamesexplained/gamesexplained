'use strict';
// The machine as the Play page carries it: the game's data, and none of its program. The page
// starts where the loader hands over to the game ($6000), with the 48 KB from $4000 as the listing
// holds it (test/lib.js's memory()), but every byte of an instruction, as the listing marks it, is
// a zero. What is left is the game's tables, its rooms, sprites, texts and tunes, which the port
// reads where the game keeps them. Some instructions are the game's state too, and the port keeps
// that state where the game does: the operands the code rewrites (the visited-room bit at $9D3F,
// the blitters' jumps, the digits in the messages). Those bytes stay, wherever port/src names their
// address. test/t-page.js runs the page's machine on this beside the whole memory, and finds any
// byte it reads that this misses.
//
// The ROM's bytes the game reads (../rom-excerpt.json, which names the ROM; never the whole ROM): the
// font, and from $0000 to $21FF the top bit of each byte, with bits 0-6 made up (a hash of the
// address), which only the death noise's wave lengths read.
//
//   node pack-data.js [out.json]    (default: print what it keeps; with a file, write it)
const fs = require('fs'), path = require('path');
const lib = require('../test/lib.js');

const GAME = path.join(__dirname, '..', '..');
const LISTING = path.join(GAME, 'listing.json');
const SRC = path.join(__dirname, '../src');

// The addresses the port reads or writes in the game's code, as port/src names them: M[$xxxx] and
// any helper given an address first (but the names of routines: def, effect, jump), each with the
// two bytes after it
const NAMING = new Set(['def', 'effect', 'jump', 'jumpGen']);
function named() {
  const keep = new Set();
  for (const f of fs.readdirSync(SRC)) {
    const text = fs.readFileSync(path.join(SRC, f), 'utf8');
    for (const m of text.matchAll(/(?:\bM\[\(?\s*|\b([A-Za-z_][\w.]*)\((?:M,\s*)?)0x([0-9A-Fa-f]{4})\b/g)) {
      if (m[1] && NAMING.has(m[1].split('.').pop())) continue;
      const a = parseInt(m[2], 16);
      for (let k = 0; k < 3; k++) keep.add((a + k) & 0xFFFF);
    }
  }
  return keep;
}
// the low seven bits the page gives the ROM's bytes from $0000 to $21FF
const noise = a => (Math.imul(a + 1, 0x9E3779B1) >>> 25) & 0x7F;
function romParts() {
  const ex = JSON.parse(fs.readFileSync(path.join(GAME, 'rom-excerpt.json'), 'utf8'));
  return ex.parts.map(p => {
    const raw = Buffer.from(p.hex, 'hex');
    if (!p.bits) return { from: p.from, bytes: raw.toString('base64') };
    const b = Buffer.alloc(p.length);
    for (let a = 0; a < p.length; a++) b[a] = ((raw[a >> 3] << (a & 7)) & 0x80) | noise(p.from + a);
    return { from: p.from, bytes: b.toString('base64') };
  });
}

// o.whole: the same machine with nothing blanked (test/t-page.js runs the page on both); the
// blanked addresses are in .blank, a Uint8Array(0x10000)
function pack(o = {}) {
  const ram = lib.memory().slice();
  const keep = named(), blank = new Uint8Array(0x10000);
  let n = 0, state = 0;
  for (const r of JSON.parse(fs.readFileSync(LISTING, 'utf8')).records) {
    if (r.t !== 'code' || !r.b) continue;
    for (let i = 0; i < r.b.length; i++) {
      const a = r.a + i;
      if (a < 0x4000) continue;
      if (keep.has(a)) { state++; continue; }
      if (!o.whole) ram[a] = 0;
      blank[a] = 1; n++;
    }
  }
  const data = { ram: Buffer.from(ram.subarray(0x4000)).toString('base64'), from: 0x4000, border: 0, tstates: 0, rom: romParts() };
  return { state: data, blank, kept: [n, 0xC000 - n, state] };
}

if (require.main === module) {
  const p = pack();
  const [n, k, st] = p.kept;
  console.log(n + ' bytes of code blanked, ' + k + ' kept: ' + st + ' of them code the port keeps state in');
  if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(p.state));
}
module.exports = { pack, noise };
