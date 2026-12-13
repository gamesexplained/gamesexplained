'use strict';
// Writes the game's authored pages from port/pages/*.html: each line <!-- port: file ... --> becomes
// a script for each file named (port/src/... or port/page/...), opened with a line /* port/<file> */
// so that a test takes the block from the published page (kit/scripts/port_check.js); every page
// carries the same copy of a file. The Play tab is made by build-play.js.
//   node build-pages.js
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), GAME = path.resolve(ROOT, '..');
const script = name => '<script>\n/* port/' + name + ' */\n'
  + fs.readFileSync(path.join(ROOT, name), 'utf8').replace(/<\/script/gi, '<\\/script') + '</script>';
// the kit's page template (kit/template/index.html): its head and styles up to the end of its
// <style>, for <!-- template-head --> (the page's own rules follow, then </style>), and its footer,
// for <!-- template-foot -->
const T = fs.readFileSync(path.resolve(GAME, '../../../kit/template/index.html'), 'utf8');
const HEAD = T.slice(0, T.indexOf('\n</style>')), FOOT = /^<footer[^\n]*$/m.exec(T)[0];
// Data the pages carry, each for a line <!-- data: name --> inside a <script type="application/json">:
// rombits, bit 0 of each of the 4,096 bytes of ../rom-excerpt.json (the ROM's first 4 KB, which the
// unused noise at $CA9A plays), eight to a byte, the first in bit 0, as base64; the ROM's bytes
// themselves stay out of the page
const DATA = {
  rombits() {
    const ex = JSON.parse(fs.readFileSync(path.join(GAME, 'rom-excerpt.json'), 'utf8'));
    const rom = Buffer.from(ex.hex, 'hex'), bits = Buffer.alloc(512);
    if (ex.from !== 0 || rom.length < 0x1000) throw new Error('rom-excerpt.json: the ROM from $0000 to $0FFF is needed');
    for (let a = 0; a < 0x1000; a++) if (rom[a] & 1) bits[a >> 3] |= 1 << (a & 7);
    return JSON.stringify(bits.toString('base64'));
  },
  // loading, port/data/loading.json (scripts/loading-data.py): the loading picture's bytes as the
  // tape carries them
  // noise, the missile's noise table that the game works out from the ROM's first 4 KB
  // (ATSound.noiseTable in src/g-sound.js), as base64: the noise, none of the ROM's bytes
  noise() {
    require(path.join(ROOT, 'src', 'g-sound.js'));
    const ex = JSON.parse(fs.readFileSync(path.join(GAME, 'rom-excerpt.json'), 'utf8'));
    const rom = new Uint8Array(0x4000); rom.set(Buffer.from(ex.hex, 'hex'), ex.from);
    return JSON.stringify(Buffer.from(globalThis.ATSound.noiseTable(rom)).toString('base64'));
  },
  loading() { return JSON.stringify(JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'loading.json'), 'utf8'))); },
  // tapeload, port/data/tape-load.json (kit/spectrum/tapeload.js): the live tape load at the top of
  // How it works, the start of the tape to the end of the loading picture
  tapeload() { return JSON.stringify(JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'tape-load.json'), 'utf8'))); },
};
for (const f of fs.readdirSync(path.join(ROOT, 'pages')).filter(f => f.endsWith('.html')).sort()) {
  let html = fs.readFileSync(path.join(ROOT, 'pages', f), 'utf8');
  html = html.replace('<!-- template-head -->', () => HEAD).replace('<!-- template-foot -->', () => FOOT);
  html = html.replace(/^<!-- port: ([^>]*?) -->$/gm, (m, list) => list.trim().split(/\s+/).map(script).join('\n'));
  html = html.replace(/^<!-- data: (\w+) -->$/gm, (m, name) => { if (!DATA[name]) throw new Error(f + ': no data ' + name); return DATA[name](); });
  fs.writeFileSync(path.join(GAME, f), html);
  console.log('wrote ' + f + ', ' + Math.round(html.length / 1024) + ' KB');
}
