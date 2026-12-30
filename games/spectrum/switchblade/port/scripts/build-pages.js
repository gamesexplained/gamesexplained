'use strict';
// Puts the port into the pages that draw or play from it: in how-it-works.html, levels.html and
// graphics.html, the region <!-- port FILE ... --> ... <!-- /port --> becomes each named file of
// port/src as a script of its own, headed /* port/src/FILE */ as play.html's are, so that
// kit/scripts/port_check.js's sameBlock holds every copy to the others; and <!-- rom --> ...
// <!-- /rom --> becomes ../rom-excerpt.json's ranges, ROM 1's bytes the rubble rooms read, as
// <script type="application/json" id="sb-rom">. Run it after any change to port/src.
//   node build-pages.js
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), GAME = path.join(ROOT, '..');
const script = (name, text) => '<script>\n/* ' + name + ' */\n' + text.replace(/<\/script/gi, '<\\/script') + '</script>';
const rom = JSON.parse(fs.readFileSync(path.join(GAME, 'rom-excerpt.json'), 'utf8'));
for (const page of ['how-it-works.html', 'sound.html', 'levels.html', 'graphics.html', 'discoveries.html']) {
  const file = path.join(GAME, page);
  if (!fs.existsSync(file)) continue;
  let html = fs.readFileSync(file, 'utf8');
  html = html.replace(/<!-- port ([^>]*?) -->[\s\S]*?<!-- \/port -->/g, (_, names) => {
    const files = names.trim().split(/\s+/);
    const parts = files.map(f => script('port/src/' + f, fs.readFileSync(path.join(ROOT, 'src', f), 'utf8')));
    return '<!-- port ' + files.join(' ') + ' -->\n' + parts.join('\n') + '\n<!-- /port -->';
  });
  html = html.replace(/<!-- rom -->[\s\S]*?<!-- \/rom -->/g, () =>
    '<!-- rom -->\n<script type="application/json" id="sb-rom">' + JSON.stringify({ rom: rom.rom, ranges: rom.ranges }) + '</script>\n<!-- /rom -->');
  fs.writeFileSync(file, html);
  console.log('wrote ' + page + ', ' + Math.round(html.length / 1024) + ' KB');
}
