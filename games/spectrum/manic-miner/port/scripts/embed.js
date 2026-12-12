'use strict';
// Puts the shared code and data into the game's pages, so that each page opens from disk on its own:
// in every .html of the game folder but play.html (build-play.js writes that one), a script headed
// /* port/src/mm.js */ or /* port/page/view.js */ gets the file's text as it stands; the
// <script type="application/json" id="mm-rom"> the ROM's font (../rom-excerpt.json); and the one
// with id="tape-load-data" the tape load (work/tape-load.json, kit/spectrum/tapeload.js), when that
// file is there. test_play.js holds every copy of the two blocks to one another.
//   node embed.js
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), GAME = path.join(ROOT, '..');
const block = name => '<script>\n/* port/' + name + ' */\n'
  + fs.readFileSync(path.join(ROOT, name), 'utf8').replace(/<\/script/gi, '<\\/script') + '</script>';
const ex = JSON.parse(fs.readFileSync(path.join(GAME, 'rom-excerpt.json'), 'utf8'));
const rom = JSON.stringify({ from: ex.from, hex: ex.hex });
const tapeFile = path.join(GAME, 'work/tape-load.json');
const tape = fs.existsSync(tapeFile) ? JSON.stringify(JSON.parse(fs.readFileSync(tapeFile, 'utf8'))) : null;
for (const f of fs.readdirSync(GAME).filter(f => /\.html$/.test(f) && f !== 'play.html')) {
  const file = path.join(GAME, f);
  let html = fs.readFileSync(file, 'utf8');
  const was = html;
  for (const name of ['src/mm.js', 'page/view.js']) {
    const re = new RegExp('<script>\\n/\\* port/' + name.replace(/[./]/g, '\\$&') + ' \\*/\\n[\\s\\S]*?</script>');
    html = html.replace(re, () => block(name));
  }
  html = html.replace(/(<script type="application\/json" id="mm-rom">)[\s\S]*?(<\/script>)/, (m, a, b) => a + rom + b);
  if (tape) html = html.replace(/(<script type="application\/json" id="tape-load-data">)[\s\S]*?(<\/script>)/, (m, a, b) => a + tape + b);
  if (html !== was) { fs.writeFileSync(file, html); console.log('embedded in ' + f); }
}
