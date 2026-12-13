'use strict';
// Writes games/spectrum/carrier-command/play.html: port/play.template.html with, at <!-- port -->,
// the port's sources (each file of port/src as a script of its own, core.js first), the page's
// machine (page/runtime.js), the pacing the fit wrote (cost.json) and the machine as the page
// carries it (scripts/pack-data.js: the eight banks at the hand-over, the code left out, and the
// ROM's bytes the game reads); and the sections that describe the port (page/port-results.html,
// page/differences.html) and, once it is there, Fast CPU (page/fast.html, page/fast-table.js and
// site/lib/fast-cpu.js).
//   node build-play.js
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), OUT = path.join(ROOT, '../play.html');
const script = (name, text) => '<script>\n/* port/' + name + ' */\n' + text.replace(/<\/script/gi, '<\\/script') + '</script>';
let html = fs.readFileSync(path.join(ROOT, 'play.template.html'), 'utf8');
const parts = [];
const src = ['core.js'].concat(fs.readdirSync(path.join(ROOT, 'src')).filter(f => /^c-.*\.js$/.test(f)).sort());
for (const f of src) parts.push(script('src/' + f, fs.readFileSync(path.join(ROOT, 'src', f), 'utf8')));
parts.push(script('page/runtime.js', fs.readFileSync(path.join(ROOT, 'page', 'runtime.js'), 'utf8')));
const fast = fs.existsSync(path.join(ROOT, 'page', 'fast-table.js'));
if (fast) parts.push(script('page/fast-table.js', fs.readFileSync(path.join(ROOT, 'page', 'fast-table.js'), 'utf8')));
parts.push('<script>\nwindow.CC_COST = ' + fs.readFileSync(path.join(ROOT, 'cost.json'), 'utf8').trim() + ';\n</script>');
parts.push('<script type="application/json" id="cc-data">' + JSON.stringify(require('./pack-data.js').pack().state) + '</script>');
html = html.replace('<!-- port -->', () => parts.join('\n'));   // a function, so that $' in the code stays as it is
const read = f => fs.readFileSync(path.join(ROOT, 'page', f), 'utf8').trim();
for (const f of ['port-results', 'differences']) {
  if (fs.existsSync(path.join(ROOT, 'page', f + '.html'))) html = html.replace('<!-- ' + f + ' -->', () => read(f + '.html'));
}
if (fast) {
  html = html.replace('<!-- fast-lib -->', '<script src="../../lib/fast-cpu.js"></script>')
    .replace('<!-- fast-button -->', () => read('fast-button.html'))
    .replace('<!-- fast-section -->', () => '<section id="fast">\n  <p class="fig">02 · Fast CPU</p>\n  <h2 class="t">The game on a much faster processor</h2>\n' + read('fast.html') + '\n</section>')
    .replace('<!-- differences-number -->', '03');
} else html = html.replace('<!-- differences-number -->', '02');
fs.writeFileSync(OUT, html);
console.log('wrote play.html, ' + Math.round(html.length / 1024) + ' KB');
