'use strict';
// Fills in the blocks the authored pages (How it works, Discoveries, Maps, Graphics) share, in
// place, between their tags: <script>/* mf-story */ ... </script> with port/page/story.js (the
// story's reader, held to the engine by test_pages.js), <script>/* mf-ui */ ... </script> with
// port/page/ui.js, <script type="application/json" id="mf-banks"> with the 128K's extra pictures
// (the tape's MINDF000.B to MINDF003.B, from port/data.json, base64 by name) and
// <script type="application/json" id="mf-loading"> with the loading picture (the 6,912 bytes
// after the 27 of code in the tape's block 4, from work/tape, kept as it is when work/ is not
// there). A page leaves out a tag it does not need.
//   node scripts/build-pages.js
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), GAME = path.resolve(ROOT, '..');
const esc = t => t.replace(/<\/script/gi, '<\\/script');
const story = fs.readFileSync(path.join(ROOT, 'page/story.js'), 'utf8').trim();
const ui = fs.readFileSync(path.join(ROOT, 'page/ui.js'), 'utf8').trim();
const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'data.json'), 'utf8'));
const banks = {};
for (const n of [0, 1, 2, 3]) banks['MINDF00' + n + '.B'] = data.files['MINDF00' + n + '.B'];
const tape = path.join(GAME, 'work/tape/01-block_4.bin');
const loading = fs.existsSync(tape) ? JSON.stringify({ about: "The tape's block 4 after its 27 bytes of code: the 6,912 bytes the loader copies to the screen", picture: fs.readFileSync(tape).subarray(27, 27 + 6912).toString('base64') }) : null;
for (const page of ['index.html', 'discoveries.html', 'levels.html', 'graphics.html']) {
  const file = path.join(GAME, page);
  if (!fs.existsSync(file)) continue;
  let html = fs.readFileSync(file, 'utf8');
  const fill = (re, text) => { html = html.replace(re, (m, open, close) => open + text + close); };
  fill(/(<script>)\s*\/\* mf-story \*\/[\s\S]*?(<\/script>)/, '\n' + esc(story) + '\n');
  fill(/(<script>)\s*\/\* mf-ui \*\/[\s\S]*?(<\/script>)/, '\n' + esc(ui) + '\n');
  fill(/(<script type="application\/json" id="mf-banks">)[^<]*(<\/script>)/, JSON.stringify(banks));
  if (loading) fill(/(<script type="application\/json" id="mf-loading">)[^<]*(<\/script>)/, loading);
  fs.writeFileSync(file, html);
  console.log('filled ' + page + ', ' + Math.round(html.length / 1024) + ' KB');
}
