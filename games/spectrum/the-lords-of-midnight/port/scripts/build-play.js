'use strict';
// Writes games/spectrum/the-lords-of-midnight/play.html: port/play.template.html with, at
// <!-- port -->, the port's sources (each file of port/src as a script of its own, core.js first),
// the page's machine (page/runtime.js), the god's-eye map (page/war.js), the pacing the fit wrote
// (cost.json) and the machine as the page carries it (scripts/pack-data.js: the 48 KB at the
// hand-over, every byte of code left out, and the ROM's key tables, which the frame interrupt
// reads); and the sections that describe the port (page/port-results.html, differences.html). It
// also refreshes the port in the other tabs that run it.
//   node build-play.js
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), OUT = path.join(ROOT, '../play.html');
const script = (name, text) => '<script>\n/* port/' + name + ' */\n' + text.replace(/<\/script/gi, '<\\/script') + '</script>';
let html = fs.readFileSync(path.join(ROOT, 'play.template.html'), 'utf8');
const parts = [];
const src = ['core.js'].concat(fs.readdirSync(path.join(ROOT, 'src')).filter(f => /^g-.*\.js$/.test(f)).sort());
for (const f of src) parts.push(script('src/' + f, fs.readFileSync(path.join(ROOT, 'src', f), 'utf8')));
for (const f of ['runtime.js', 'war.js']) parts.push(script('page/' + f, fs.readFileSync(path.join(ROOT, 'page', f), 'utf8')));
parts.push('<script>\nwindow.LOM_COST = ' + fs.readFileSync(path.join(ROOT, 'cost.json'), 'utf8').trim() + ';\n</script>');
parts.push('<script type="application/json" id="lom-data">' + JSON.stringify(require('./pack-data.js').pack().state) + '</script>');
html = html.replace('<!-- port -->', () => parts.join('\n'));   // a function, so that $' in the code stays as it is
for (const f of ['port-results', 'differences']) {
  const p = path.join(ROOT, 'page', f + '.html');
  if (fs.existsSync(p)) html = html.replace('<!-- ' + f + ' -->', () => fs.readFileSync(p, 'utf8').trim());
}
fs.writeFileSync(OUT, html);
console.log('wrote play.html, ' + Math.round(html.length / 1024) + ' KB');

// The other tabs that run the port (How it works and the Map tab draw views with it, Graphics its shapes):
// between their <!-- port:begin --> and <!-- port:end --> go the port's sources, the map's reader
// (page/war.js) and the same memory, without the page's machine or its pacing.
const block = src.map(f => script('src/' + f, fs.readFileSync(path.join(ROOT, 'src', f), 'utf8')))
  .concat([script('page/war.js', fs.readFileSync(path.join(ROOT, 'page', 'war.js'), 'utf8')),
    '<script type="application/json" id="lom-data">' + JSON.stringify(require('./pack-data.js').pack().state) + '</script>']).join('\n');
for (const tab of ['how-it-works.html', 'levels.html', 'graphics.html']) {
  const p = path.join(ROOT, '..', tab);
  if (!fs.existsSync(p)) continue;
  const page = fs.readFileSync(p, 'utf8');
  const a = page.indexOf('<!-- port:begin -->'), b = page.indexOf('<!-- port:end -->');
  if (a < 0 || b < a) continue;
  const next = page.slice(0, a) + '<!-- port:begin -->\n' + block + '\n' + page.slice(b);
  fs.writeFileSync(p, next);
  console.log('wrote ' + tab + ', ' + Math.round(next.length / 1024) + ' KB');
}
