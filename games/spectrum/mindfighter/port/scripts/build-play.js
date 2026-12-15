'use strict';
// Writes games/spectrum/mindfighter/play.html: port/play.template.html with, at <!-- port -->, the
// port's sources (each file of port/src as a script of its own, core.js and rom.js first), the
// page's machine (page/runtime.js), the solution's typist (page/walk.js), the pacing the fit wrote (cost.json), the ROM's bytes the port
// reads (../rom-excerpt.json) and the machine as the page carries it (data.json, from
// scripts/pack-data.js: the 48 KB at the engine's first instruction, the code left out, and the
// story's files); and the sections that describe the port (page/port-results.html,
// differences.html).
//   node build-play.js
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), OUT = path.join(ROOT, '../play.html');
const script = (name, text) => '<script>\n/* port/' + name + ' */\n' + text.replace(/<\/script/gi, '<\\/script') + '</script>';
let html = fs.readFileSync(path.join(ROOT, 'play.template.html'), 'utf8');
const parts = [];
const src = ['core.js', 'rom.js'].concat(fs.readdirSync(path.join(ROOT, 'src')).filter(f => /^g-.*\.js$/.test(f)).sort());
for (const f of src) parts.push(script('src/' + f, fs.readFileSync(path.join(ROOT, 'src', f), 'utf8')));
parts.push(script('page/runtime.js', fs.readFileSync(path.join(ROOT, 'page', 'runtime.js'), 'utf8')));
parts.push(script('page/walk.js', fs.readFileSync(path.join(ROOT, 'page', 'walk.js'), 'utf8')));
parts.push('<script>\nwindow.MF_COST = ' + fs.readFileSync(path.join(ROOT, 'cost.json'), 'utf8').trim() + ';\n' +
  'window.MF_ROM = ' + JSON.stringify(JSON.parse(fs.readFileSync(path.join(ROOT, '../rom-excerpt.json'), 'utf8'))) + ';\n</script>');
parts.push('<script type="application/json" id="mf-data">' + fs.readFileSync(path.join(ROOT, 'data.json'), 'utf8').trim() + '</script>');
html = html.replace('<!-- port -->', () => parts.join('\n'));   // a function, so that $' in the code stays as it is
for (const f of ['port-results', 'differences']) {
  const p = path.join(ROOT, 'page', f + '.html');
  if (fs.existsSync(p)) html = html.replace('<!-- ' + f + ' -->', () => fs.readFileSync(p, 'utf8').trim());
}
fs.writeFileSync(OUT, html);
console.log('wrote play.html, ' + Math.round(html.length / 1024) + ' KB');
