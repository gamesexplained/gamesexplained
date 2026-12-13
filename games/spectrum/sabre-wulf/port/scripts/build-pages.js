'use strict';
// Writes the How it works, Discoveries, Map and Graphics tabs (games/spectrum/sabre-wulf/how-it-works.html,
// discoveries.html, levels.html and graphics.html): port/how.template.html with, at
// <!-- standfirst --> and <!-- sections -->, the copy in each page's folder (how/, disc/, maps/,
// gfx/), and at <!-- port -->: the port's sources (as the Play tab carries them); the ROM's bytes
// the game reads (../rom-excerpt.json, as sw-rom); the Play tab's machine and its pacing
// (page/runtime.js, cost.json), for the pages that run the game; the frame drawn again
// (page/rebuild.js); the shared helpers (page/draw.js), which take the game's memory from the
// listing as the Source tab shows it; and the page's own script (page.js in its folder). A folder
// may hold data.json, put in the page as the JSON element sw-page-data: the loading picture, which
// no listing holds.
//   node build-pages.js
const fs = require('fs'), path = require('path');
const { FILES } = require('../test/port.js');
const ROOT = path.resolve(__dirname, '..');
const script = (name, text) => '<script>\n/* port/' + name + ' */\n' + text.replace(/<\/script/gi, '<\\/script') + '</script>';
for (const [dir, out] of [['how', 'how-it-works.html'], ['disc', 'discoveries.html'], ['maps', 'levels.html'], ['gfx', 'graphics.html']]) {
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
  parts.push(script(dir + '/page.js', fs.readFileSync(path.join(ROOT, dir, 'page.js'), 'utf8')));
  html = html.replace('<!-- port -->', () => parts.join('\n'));
  fs.writeFileSync(path.join(ROOT, '..', out), html);
  console.log('wrote ' + out + ', ' + Math.round(html.length / 1024) + ' KB');
}
