'use strict';
// Writes games/spectrum/manic-miner/play.html: port/play.template.html with, at <!-- port -->, the
// port (src/mm.js) and the page's machine (page/runtime.js), each a script of its own headed with
// its path, the pacing the fit wrote (cost.json) and the machine as the page carries it
// (pack-data.js); and the page's text from page/: the standfirst, the keys, the caption under the
// screen and the sections after it.
//   node build-play.js
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), OUT = path.join(ROOT, '../play.html');
const script = (name, text) => '<script>\n/* port/' + name + ' */\n' + text.replace(/<\/script/gi, '<\\/script') + '</script>';
const page = f => fs.readFileSync(path.join(ROOT, 'page', f), 'utf8').trim();
let html = fs.readFileSync(path.join(ROOT, 'play.template.html'), 'utf8');
const parts = [
  script('src/mm.js', fs.readFileSync(path.join(ROOT, 'src/mm.js'), 'utf8')),
  script('page/runtime.js', fs.readFileSync(path.join(ROOT, 'page/runtime.js'), 'utf8')),
  '<script>\nwindow.MM_COST = ' + fs.readFileSync(path.join(ROOT, 'cost.json'), 'utf8').trim() + ';\n</script>',
  '<script type="application/json" id="mm-data">' + JSON.stringify(require('./pack-data.js').pack()) + '</script>',
];
// functions, so that a $' in the code stays as it is
html = html.replace('<!-- port -->', () => parts.join('\n'));
html = html.replace('<!-- standfirst -->', () => page('standfirst.html'));
html = html.replace('<!-- keys -->', () => page('keys.html'));
html = html.replace('<!-- caption -->', () => page('caption.html'));
html = html.replace('<!-- sections -->', () => page('sections.html'));
fs.writeFileSync(OUT, html);
console.log('wrote play.html, ' + Math.round(html.length / 1024) + ' KB');
