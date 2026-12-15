'use strict';
// Puts the port's sources (each file of port/src as a script of its own, core.js first, as
// build-play.js does) into every page of the game that has the markers <!-- port:begin --> and
// <!-- port:end -->, between them, so that the widgets of How it works, Discoveries and Graphics
// draw with the same code that the Play tab runs and the lockstep checks; then port/page/pics.js,
// the helpers those widgets share (TNPics). The page around the markers is written by hand; run
// this after any change to port/src or port/page.
//   node build-pages.js
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), GAME = path.join(ROOT, '..');
const script = (name, text) => '<script>\n/* port/' + name + ' */\n' + text.replace(/<\/script/gi, '<\\/script') + '</script>';
const src = ['core.js'].concat(fs.readdirSync(path.join(ROOT, 'src')).filter(f => f !== 'core.js' && f.endsWith('.js')).sort());
const block = src.map(f => script('src/' + f, fs.readFileSync(path.join(ROOT, 'src', f), 'utf8')))
  .concat(script('page/pics.js', fs.readFileSync(path.join(ROOT, 'page', 'pics.js'), 'utf8'))).join('\n');
for (const f of fs.readdirSync(GAME).filter(f => f.endsWith('.html')).sort()) {
  const p = path.join(GAME, f), html = fs.readFileSync(p, 'utf8');
  const a = html.indexOf('<!-- port:begin -->'), b = html.indexOf('<!-- port:end -->');
  if (a < 0 || b < a) continue;
  const out = html.slice(0, a) + '<!-- port:begin -->\n' + block + '\n' + html.slice(b);
  fs.writeFileSync(p, out);
  console.log('wrote the port into ' + f + ', ' + Math.round(out.length / 1024) + ' KB');
}
