'use strict';
// Writes the How it works, Maps, Discoveries and Sound tabs (games/spectrum/driller/how-it-works.html, levels.html,
// discoveries.html and sound.html): each page's template (port/how.template.html, which Discoveries and Sound share, and
// port/maps.template.html) with, at <!-- standfirst --> and <!-- sections -->, the copy in its folder
// (how/, maps/, disc/, sound/), and at <!-- port -->, the port's
// sources (core.js first, then each group of port/src), the area decoder (maps/areas.js), the
// machine as the Play tab carries it (scripts/pack-data.js: the 48 KB at the hand-over, the code
// left out) and the page's own script (page.js in its folder).
//   node build-pages.js
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const script = (name, text) => '<script>\n/* port/' + name + ' */\n' + text.replace(/<\/script/gi, '<\\/script') + '</script>';
const data = '<script type="application/json" id="dr-data">' + JSON.stringify(require('./pack-data.js').pack().state) + '</script>';
// The live tape load at the top of How it works (site/lib/spectrum-tape.js): a folder may hold
// tape-load.json, made by kit/spectrum/tapeload.js, put in the page as tape-load-data with the
// shared scripts that play it.
const TAPE = data => '<script type="application/json" id="tape-load-data">' + data + '</script>\n' +
  ['z80', 'spectrum-machine', 'spectrum', 'sound', 'crt', 'spectrum-tape'].map(f => '<script src="../../lib/' + f + '.js"></script>').join('\n') + '\n' +
  "<script>\n// Loading the tape: the start of the tape, played on a Spectrum switched on a moment before (site/lib/spectrum-tape.js)\n" +
  "(() => {\n  const $ = (id) => document.getElementById(id);\n" +
  "  if (!globalThis.SpectrumTape) { $('tl-stat').textContent = 'The tape is played by the site\\'s shared scripts, which the built site serves.'; return; }\n" +
  "  SpectrumTape.player({ canvas: $('tl-cv'), go: $('tl-go'), stop: $('tl-stop'), status: $('tl-stat'), sound: $('tl-snd'), crt: $('tl-crt'),\n" +
  "    data: JSON.parse($('tape-load-data').textContent) });\n})();\n</script>";
const src = ['core.js'].concat(fs.readdirSync(path.join(ROOT, 'src')).filter(f => /^g-.*\.js$/.test(f)).sort());
for (const [dir, out, tpl] of [['how', 'how-it-works.html', 'how'], ['maps', 'levels.html', 'maps'], ['disc', 'discoveries.html', 'how'], ['sound', 'sound.html', 'how']]) {
  let html = fs.readFileSync(path.join(ROOT, tpl + '.template.html'), 'utf8');
  for (const f of ['standfirst', 'sections']) html = html.replace('<!-- ' + f + ' -->', () => fs.readFileSync(path.join(ROOT, dir, f + '.html'), 'utf8').trim());
  const parts = src.map(f => script('src/' + f, fs.readFileSync(path.join(ROOT, 'src', f), 'utf8')));
  parts.push(script('maps/areas.js', fs.readFileSync(path.join(ROOT, 'maps', 'areas.js'), 'utf8')));
  parts.push(data);
  parts.push(script(dir + '/page.js', fs.readFileSync(path.join(ROOT, dir, 'page.js'), 'utf8')));
  const tl = path.join(ROOT, dir, 'tape-load.json');
  if (fs.existsSync(tl)) parts.push(TAPE(fs.readFileSync(tl, 'utf8').trim()));
  html = html.replace('<!-- port -->', () => parts.join('\n'));
  fs.writeFileSync(path.join(ROOT, '..', out), html);
  console.log('wrote ' + out + ', ' + Math.round(html.length / 1024) + ' KB');
}
