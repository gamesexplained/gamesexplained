'use strict';
// The How it works, Sound, Discoveries, Graphics and Map pages held to the game, on a clean checkout:
// 1. The sounds each page carries (<script type="application/json" id="sd-sounds">) are the game's:
//    each one's routine is run again on the kit's 48K Spectrum from the committed listing, with the
//    ULA's contention (port/scripts/record-sounds.js), and every edge of the speaker must fall on
//    the same T-state, the tunes' notes start at the same T-states, and the lengths agree.
// 2. The skool drawn by the pages' own block (sd-skool, the same in every page that has it) is the
//    game's screen: the game is run from its start ($6900) to the first move of the demonstration,
//    and the block's drawing of the view and the panel, from the listing's memory with the
//    characters where a new game puts them, must show the colour the Spectrum shows at every pixel.
// 3. The game's bytes a page carries for its text and tables (<script type="application/json"
//    id="sd-bytes">, hex by address) are the listing's, byte for byte.
// The sounds need the 48K ROM, which the game's interrupt runs in: with none it says so and skips
// them, or fails when KIT_REQUIRE_TOOLS is set.
//   node games/spectrum/skool-daze/test_pages.js [--write]   (--write puts a fresh recording in the pages)
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const g = game(__dirname);
const lib = require('./port/test/lib.js');

let fails = 0;
const fail = (...w) => { fails++; console.log('FAIL', ...w); };
const PAGES = ['how-it-works.html', 'sound.html', 'discoveries.html', 'graphics.html', 'levels.html'].filter(p => fs.existsSync(path.join(__dirname, p)));
const SOUND_TAG = /(<script type="application\/json" id="sd-sounds">)([^<]*)(<\/script>)/;

// --- 1. the sounds
if (!lib.ROM && !process.env.KIT_REQUIRE_TOOLS) console.log('SKIP: the sounds need the 48K ROM from SkoolKit (48.rom), not installed');
else {
  lib.needRom('the sounds');
  const rs = require('./port/scripts/record-sounds.js');
  const fresh = {};
  for (const s of rs.record()) {
    fresh[s.id] = { length: s.length, v: rs.pack(s.edges) };
    if (s.notes) fresh[s.id].notes = s.notes;
  }
  for (const page of PAGES) {
    const text = g.read(page), m = SOUND_TAG.exec(text);
    if (!m) continue;
    const have = JSON.parse(m[2]);
    if (process.argv.includes('--write')) {
      // the sounds the page names, each recorded again
      const ids = page === 'sound.html' ? Object.keys(fresh) : Object.keys(have);
      const out = {};
      for (const id of ids) out[id] = fresh[id];
      fs.writeFileSync(path.join(__dirname, page), text.replace(SOUND_TAG, (a, o, b, c) => o + JSON.stringify(out) + c));
      console.log(page + ': wrote ' + ids.join(', '));
      continue;
    }
    if (!Object.keys(have).length) fail(page + ' carries no sounds');
    for (const [id, s] of Object.entries(have)) {
      const f = fresh[id];
      if (!f) { fail(page + ': ' + id + ' is no sound of the game\'s'); continue; }
      const a = rs.unpack(s.v), b = rs.unpack(f.v);
      let at = -1;
      for (let i = 0; i < Math.max(a.length, b.length); i++) if (a[i] !== b[i]) { at = i; break; }
      if (at >= 0) fail(page + ': ' + id + ' differs from the game at edge ' + at + ' of ' + b.length + ' (page ' + a[at] + ', game ' + b[at] + ')');
      else if (s.length !== f.length) fail(page + ': ' + id + ' lasts ' + s.length + ' T-states, the game\'s ' + f.length);
      else if (JSON.stringify(s.notes || null) !== JSON.stringify(f.notes || null)) fail(page + ': ' + id + '\'s notes differ from the game\'s');
      else console.log(page + ': ' + id + ', ' + b.length + ' edges in ' + f.length + ' T-states, the game\'s');
    }
  }
}

// --- 2. the skool as the demonstration starts
if (!process.argv.includes('--write') && lib.ROM) {
  const pages = PAGES.filter(p => /^\/\* sd-skool \*\/$/m.test(g.read(p)));
  const shared = pages.length > 1 ? g.sameBlock('sd-skool', ...pages) : null;
  if (!pages.length) fail('no page carries the sd-skool block');
  else {
    const { SDSkool } = g.run(pages[0], 'sd-skool', 'SDSkool');
    const m = lib.boot();
    m.runUntilPass(() => true, 3000);
    const M = lib.memory();
    const view = m.ram[0x7F00];
    const chars = [];
    for (let i = 0; i < 21; i++) chars.push({ page: 0x98 + i, state: M[0xDB00 + i], row: 0xA9 - 0x98, col: M[0xDC00 + i] });
    const d = new Uint8Array(256 * 192 * 4);
    SDSkool.draw(M, view, 32, chars, d);
    for (let r = 21; r < 24; r++) for (let c = 0; c < 32; c++) SDSkool.put(d, 256, 8 * c, 8 * r, [0, 0, 0, 0, 0, 0, 0, 0], 0x12);
    const box = (src, r0, c0) => {
      for (let row = 0; row < 3; row++) for (let col = 0; col < 8; col++) {
        const lines = [];
        for (let y = 0; y < 8; y++) lines.push(M[src + 24 + row * 64 + y * 8 + col]);
        SDSkool.put(d, 256, 8 * (c0 + col), 8 * (r0 + row), lines, M[src + row * 8 + col]);
      }
    };
    box(0xEF00, 21, 0); box(0xEE00, 21, 24);
    let differ = 0;
    for (let y = 0; y < 192; y++) for (let x = 0; x < 256; x++) {
      const a = 0x4000 | ((y & 0xC0) << 5) | ((y & 7) << 8) | ((y & 0x38) << 2) | (x >> 3), at = m.ram[0x5800 + (y >> 3) * 32 + (x >> 3)];
      const on = (m.ram[a] >> (7 - (x & 7))) & 1, c = SDSkool.PAL[on ? (at & 7) | ((at >> 3) & 8) : ((at >> 3) & 7) | ((at >> 3) & 8)];
      const o = (y * 256 + x) * 4;
      if (d[o] !== c[0] || d[o + 1] !== c[1] || d[o + 2] !== c[2]) differ++;
    }
    const msg = 'the skool at the demonstration\'s first move (frame ' + m.frames + ', view ' + view + '): ' + differ + ' of 49,152 pixels differ from the Spectrum\'s screen' + (shared ? ', the block the same in ' + shared.pages.join(', ') : '');
    if (differ) fail(msg); else console.log(msg);
  }
}

// --- 3. the bytes the pages carry
{
  const M = lib.memory();
  for (const page of PAGES) {
    const m = /<script type="application\/json" id="sd-bytes">([^<]*)<\/script>/.exec(g.read(page));
    if (!m) continue;
    for (const [at, hex] of Object.entries(JSON.parse(m[1]))) {
      const a = parseInt(at, 16), n = hex.length / 2;
      let bad = -1;
      for (let i = 0; i < n && bad < 0; i++) if (parseInt(hex.substr(2 * i, 2), 16) !== M[a + i]) bad = i;
      if (bad >= 0) fail(page + ': the bytes at $' + at + ' differ from the listing at $' + (a + bad).toString(16).toUpperCase());
      else console.log(page + ': ' + n + ' bytes at $' + at + ', the listing\'s');
    }
  }
}

console.log(fails ? 'FAIL: ' + fails : 'ok');
process.exitCode = fails ? 1 : 0;
