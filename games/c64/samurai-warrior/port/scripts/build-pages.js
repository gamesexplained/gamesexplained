'use strict';
// Puts the port's sources into the pages whose widgets run them (levels.html, graphics.html,
// how-it-works.html, discoveries.html): in each page that has a line
//   <!-- port: core.js names.js g-areas.js page/maps.js -->
// everything from it to the line <!-- /port --> is written again, each file named (from port/src,
// or port/page for a name with page/ in front) as a script of its own headed /* port/<path> */,
// the same block play.html carries, so that a test can hold every copy to the others
// (port_check.js, sameBlock). Run it after changing a file of port/src or port/page.
//   node build-pages.js
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), GAME = path.resolve(ROOT, '..');
const script = (name, text) => '<script>\n/* port/' + name + ' */\n' + text.replace(/<\/script/gi, '<\\/script') + '</script>';
for (const page of fs.readdirSync(GAME).filter(f => f.endsWith('.html') && f !== 'play.html')) {
  const file = path.join(GAME, page);
  const html = fs.readFileSync(file, 'utf8');
  const m = /^<!-- port: ([^>]*) -->$/m.exec(html);
  if (!m) continue;
  const end = html.indexOf('\n<!-- /port -->', m.index);
  if (end < 0) throw new Error(page + ': no <!-- /port --> after <!-- port: -->');
  const parts = m[1].trim().split(/\s+/).map(f => {
    const rel = f.startsWith('page/') ? f : 'src/' + f;
    return script(rel, fs.readFileSync(path.join(ROOT, rel), 'utf8'));
  });
  const out = html.slice(0, m.index + m[0].length) + '\n' + parts.join('\n') + html.slice(end);
  if (out !== html) fs.writeFileSync(file, out);
  console.log(page + ': ' + parts.length + ' port files, ' + Math.round(out.length / 1024) + ' KB');
}
