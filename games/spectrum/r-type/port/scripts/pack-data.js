'use strict';
// The machine as the Play page carries it: the game's data, and none of its program. The page
// starts where the loader hands over to the game ($85FD), with memory from $5B00 to $FFFF as the
// engine's listing holds it (parts/engine/listing.json), but every byte of an instruction, as the
// listing marks it, is a zero. What is left is the game's tables, sprites, maps, texts and records,
// which the port reads where the game keeps them. Some instructions are the game's state too: the
// operands the code rewrites (the shot lock at $95A5, the jumps the sound and the stars switch),
// which the port keeps where the game does. Those bytes stay, wherever port/src names their address.
// The screen is left out: the credits clear it before anything is shown.
// The eight levels come the same way, as the game's loader asks the tape for them: the 18 bytes of
// each level's header (loaded at $6000) and its data (loaded at $C4AE), the code in it blanked as
// its own listing marks it (parts/level-N/listing.json).
//   node pack-data.js [out.json]    (default: print what it keeps; with a file, write it)
// The result is that memory (ram, from $5B00, and blank, the ranges blanked), its border, the
// levels, and the ROM's bytes the game reads (rom-excerpt.json, which names the ROM; never the
// whole ROM). With o.whole nothing is blanked, for test/t-page.js; o.from takes the memory and
// the levels from work/ (the snapshot and the tape) before the listings exist.
const fs = require('fs'), path = require('path');

const GAME = path.join(__dirname, '..', '..');
const FROM = 0x5B00, TO = 0x10000, LEVEL_AT = 0xC4AE;
const SRC = path.join(__dirname, '../src');

// The addresses the port reads or writes in the game's code, as port/src names them: M[$xxxx] and
// any helper given an address first (P.def's naming of a routine aside), each with the two bytes
// after it (an instruction's operand, where the helper takes the instruction's address).
// and the operands the port reads at an address it works out, which the search above cannot see:
// the CALL in each sound channel's slot that sets its voice ($F8F0, $F900, $F910), read as iy + 9;
// and the first three bytes of start_game ($85FD-$85FF), which alien_slot_full ($8FCB) reads as an
// alien's record when an alien's bullet meets a character whose number points past the
// last record
const WORKED_OUT = [0xF8F1, 0xF8F2, 0xF901, 0xF902, 0xF911, 0xF912, 0x85FD, 0x85FE, 0x85FF];
function named() {
  const keep = new Set(WORKED_OUT);
  for (const f of fs.readdirSync(SRC)) {
    const text = fs.readFileSync(path.join(SRC, f), 'utf8');
    for (const m of text.matchAll(/(?:\bM\[\(?\s*|\b([A-Za-z_][\w.]*)\((?:M,\s*)?)0x([0-9A-Fa-f]{4})\b/g)) {
      if (m[1] && /(^|\.)def$/.test(m[1])) continue;           // a routine's name, not a read
      const a = parseInt(m[2], 16);
      for (let k = 0; k < 3; k++) keep.add((a + k) & 0xFFFF);
    }
  }
  return keep;
}
// a listing's bytes (records with b) into ram, and the code's addresses into code
function fromListing(file, ram, code, lo, hi) {
  const L = JSON.parse(fs.readFileSync(file, 'utf8'));
  for (const r of L.records) {
    if (!r.b) continue;
    for (let i = 0; i < r.b.length; i++) {
      const a = r.a + i;
      if (a < lo || a > hi) continue;
      ram[a] = typeof r.b === 'string' ? parseInt(r.b.substr(2 * i, 2), 16) : r.b[i];
      if (r.t === 'code') code[a] = 1;
    }
  }
}
// ranges [first, last] of the addresses set in mark
function ranges(mark, lo, hi) {
  const out = [];
  for (let a = lo; a <= hi; a++) {
    if (!mark[a]) continue;
    let b = a; while (b + 1 <= hi && mark[b + 1]) b++;
    out.push([a, b]); a = b;
  }
  return out;
}
// the levels' headers and data: from the tape in work/ (o.from), or the headers from the page's
// own record of them (levels.json beside this script) and the data from the levels' listings
function levelBlocks(o) {
  const out = [];
  if (o.from) {
    const { tzx } = require(path.join(GAME, '../../../kit/spectrum/tapeload.js'));
    const blocks = new Map(tzx(fs.readFileSync(path.join(GAME, 'work', 'rtype.tzx'))).filter(d => d.data).map(d => [d.k, d.data]));
    for (let n = 1; n <= 8; n++) {
      const h = blocks.get(33 + 4 * n), d = blocks.get(34 + 4 * n);
      out.push({ header: h.subarray(1, 19), data: d.subarray(1, d.length - 1) });
    }
    return out;
  }
  const H = JSON.parse(fs.readFileSync(path.join(__dirname, 'levels.json'), 'utf8'));
  for (let n = 1; n <= 8; n++) {
    const header = Uint8Array.from(Buffer.from(H.headers[n - 1], 'hex'));
    const len = header[0x10] | header[0x11] << 8;
    const ram = new Uint8Array(0x10000), code = new Uint8Array(0x10000);
    fromListing(path.join(GAME, 'parts', 'level-' + n, 'listing.json'), ram, code, LEVEL_AT, LEVEL_AT + len - 1);
    out.push({ header, data: ram.slice(LEVEL_AT, LEVEL_AT + len), code });
  }
  return out;
}

function pack(o = {}) {
  const keep = named();
  let ram = new Uint8Array(0x10000), code = new Uint8Array(0x10000);
  if (o.from) {
    const s = JSON.parse(fs.readFileSync(path.join(GAME, 'work', 'start.json'), 'utf8'));
    ram = Uint8Array.from(Buffer.from(s.ram, 'base64'));
    if (ram.length === 0xC000) { const r = new Uint8Array(0x10000); r.set(ram, 0x4000); ram = r; }
    const L = path.join(GAME, 'parts', 'engine', 'listing.json');
    if (fs.existsSync(L)) fromListing(L, new Uint8Array(0x10000), code, FROM, TO - 1);
  } else fromListing(path.join(GAME, 'parts', 'engine', 'listing.json'), ram, code, FROM, TO - 1);
  // the blanked bytes: code the port does not keep state in
  let n = 0, state = 0;
  const blank = new Uint8Array(0x10000);
  for (let a = FROM; a < TO; a++) {
    if (!code[a]) continue;
    if (keep.has(a)) { state++; continue; }
    blank[a] = 1; n++;
    if (!o.whole) ram[a] = 0;
  }
  // the screen and its colours, which the credits clear
  ram.fill(0, 0x4000, 0x5B00);
  const levels = levelBlocks(o).map((L, i) => {
    const data = L.data.slice(), lb = new Uint8Array(0x10000);
    if (L.code) for (let k = 0; k < data.length; k++) {
      const a = LEVEL_AT + k;
      if (!L.code[a] || keep.has(a)) continue;
      lb[a] = 1;
      if (!o.whole) data[k] = 0;
    }
    return { header: Buffer.from(L.header).toString('base64'), data: Buffer.from(data).toString('base64'), blank: ranges(lb, LEVEL_AT, 0xFFFF) };
  });
  const exFile = path.join(GAME, 'rom-excerpt.json');
  const ex = fs.existsSync(exFile) ? JSON.parse(fs.readFileSync(exFile, 'utf8')).pieces : [];
  const data = { ram: Buffer.from(ram.subarray(FROM, TO)).toString('base64'), from: FROM, blank: ranges(blank, FROM, TO - 1),
    border: 0, tstates: 0, iff1: 0, levels, rom: ex };
  return { state: data, blank, kept: [n, TO - FROM - n, state] };
}

if (require.main === module) {
  const p = pack({ from: process.argv.includes('--from-work') });
  const [n, k, st] = p.kept;
  console.log(n + ' bytes of code blanked, ' + k + ' kept: ' + st + ' of them code the port keeps state in');
  const out = process.argv.slice(2).find(a => !a.startsWith('--'));
  if (out) fs.writeFileSync(out, JSON.stringify(p.state));
}
module.exports = { pack };
