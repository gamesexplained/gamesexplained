'use strict';
// Writes the How it works, Discoveries, Map, Graphics and Sound tabs (games/spectrum/sabre-wulf/how-it-works.html,
// discoveries.html, levels.html, graphics.html and sound.html): port/how.template.html with, at
// <!-- standfirst --> and <!-- sections -->, the copy in each page's folder (how/, disc/, maps/,
// gfx/, sound/), and at <!-- port -->: the port's sources (as the Play tab carries them); the ROM's bytes
// the game reads (../rom-excerpt.json, as sw-rom); the Play tab's machine and its pacing
// (page/runtime.js, cost.json), for the pages that run the game; the frame drawn again
// (page/rebuild.js); the shared helpers (page/draw.js), which take the game's memory from the
// listing as the Source tab shows it; and the page's own script (page.js in its folder). A folder
// may hold tape-load.json (the live tape load) and data.json, put in the page as the JSON element sw-page-data: the loading picture, which
// no listing holds.
//   node build-pages.js
const fs = require('fs'), path = require('path');
const { FILES } = require('../test/port.js');
const ROOT = path.resolve(__dirname, '..');
// The live tape load at the top of How it works (site/lib/spectrum-tape.js): a folder may hold
// tape-load.json, made by kit/spectrum/tapeload.js, put in the page as tape-load-data with the
// shared scripts that play it.
const TAPE = data => '<script type="application/json" id="tape-load-data">' + data + '</script>\n' +
  ['z80', 'spectrum-machine', 'sound', 'crt', 'spectrum-tape'].map(f => '<script src="../../lib/' + f + '.js"></script>').join('\n') + '\n' +
  "<script>\n// Loading the tape: the start of the tape, played on a Spectrum switched on a moment before (site/lib/spectrum-tape.js)\n" +
  "(() => {\n  const $ = (id) => document.getElementById(id);\n" +
  "  if (!globalThis.SpectrumTape) { $('tl-stat').textContent = 'The tape is played by the site\\'s shared scripts, which the built site serves.'; return; }\n" +
  "  SpectrumTape.player({ canvas: $('tl-cv'), go: $('tl-go'), stop: $('tl-stop'), status: $('tl-stat'), sound: $('tl-snd'), crt: $('tl-crt'),\n" +
  "    data: JSON.parse($('tape-load-data').textContent) });\n})();\n</script>";
const script = (name, text) => '<script>\n/* port/' + name + ' */\n' + text.replace(/<\/script/gi, '<\\/script') + '</script>';
for (const [dir, out] of [['how', 'how-it-works.html'], ['disc', 'discoveries.html'], ['maps', 'levels.html'], ['gfx', 'graphics.html'], ['sound', 'sound.html']]) {
  if (!fs.existsSync(path.join(ROOT, dir, 'sections.html'))) continue;
  let html = fs.readFileSync(path.join(ROOT, 'how.template.html'), 'utf8');
  for (const f of ['standfirst', 'sections']) html = html.replace('<!-- ' + f + ' -->', () => fs.readFileSync(path.join(ROOT, dir, f + '.html'), 'utf8').trim());
  const parts = FILES.map(f => script('src/' + f, fs.readFileSync(path.join(ROOT, 'src', f), 'utf8')));
  parts.push('<script type="application/json" id="sw-rom">' + fs.readFileSync(path.join(ROOT, '..', 'rom-excerpt.json'), 'utf8').trim() + '</script>');
  parts.push(script('page/runtime.js', fs.readFileSync(path.join(ROOT, 'page', 'runtime.js'), 'utf8')));
  parts.push('<script>\nwindow.SW_COST = ' + fs.readFileSync(path.join(ROOT, 'cost.json'), 'utf8').trim() + ';\n</script>');
  parts.push(script('page/rebuild.js', fs.readFileSync(path.join(ROOT, 'page', 'rebuild.js'), 'utf8')));
  const pd = path.join(ROOT, dir, 'data.json');
  if (fs.existsSync(pd)) parts.push('<script type="application/json" id="sw-page-data">' + fs.readFileSync(pd, 'utf8').trim() + '</script>');
  parts.push(script('page/draw.js', fs.readFileSync(path.join(ROOT, 'page', 'draw.js'), 'utf8')));
  const tl = path.join(ROOT, dir, 'tape-load.json');
  if (fs.existsSync(tl)) parts.unshift(TAPE(fs.readFileSync(tl, 'utf8').trim()));
  parts.push(script(dir + '/page.js', fs.readFileSync(path.join(ROOT, dir, 'page.js'), 'utf8')));
  html = html.replace('<!-- port -->', () => parts.join('\n'));
  fs.writeFileSync(path.join(ROOT, '..', out), html);
  console.log('wrote ' + out + ', ' + Math.round(html.length / 1024) + ' KB');
}
