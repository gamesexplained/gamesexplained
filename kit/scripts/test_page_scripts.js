'use strict';
// Every inline script on every game's pages must parse. A page's own script is one block: a slip
// such as an apostrophe inside a single-quoted string stops the whole block, so nothing on the
// tab runs, and a test that takes only the port's blocks out of the page (test_play.js) still
// passes. This reads each authored .html in games/*/*/ (and its parts/), takes each <script>
// without a src whose type is JavaScript (none, text/javascript or module), and compiles it in
// node without running it: as a script, or as a module for type="module". A script holding the
// build's {{placeholders}} (a layout such as about-layout.html) is left out.
//   node kit/scripts/test_page_scripts.js [game folder ...]
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..', '..');
const SCRIPT = /<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi;

function pages(dir) {
  const out = [];
  for (const name of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, name.name);
    if (name.isDirectory()) {
      if (['work', 'reference', 'node_modules', 'port'].includes(name.name)) continue;
      out.push(...pages(p));
    } else if (name.name.endsWith('.html')) out.push(p);
  }
  return out;
}

function games(args) {
  if (args.length) return args.map((a) => path.resolve(a));
  const top = path.join(ROOT, 'games'), out = [];
  for (const plat of fs.readdirSync(top)) {
    const pd = path.join(top, plat);
    if (!fs.statSync(pd).isDirectory()) continue;
    for (const g of fs.readdirSync(pd)) if (fs.statSync(path.join(pd, g)).isDirectory()) out.push(path.join(pd, g));
  }
  return out;
}

// the line of the page a script's own line n falls on
const lineOf = (html, at, n) => html.slice(0, at).split('\n').length + n - 1;

let checked = 0;
const bad = [];
const args = process.argv.slice(2);
const lists = games(args).map(pages);
if (!args.length) lists.push([path.join(ROOT, 'kit', 'skills', 'core', '70-minisite', 'play-page.html')]);   // what a new Play page starts from
for (const files of lists) {
  for (const file of files) {
    const html = fs.readFileSync(file, 'utf8');
    let m;
    SCRIPT.lastIndex = 0;
    while ((m = SCRIPT.exec(html))) {
      const attrs = m[1], code = m[2];
      if (/\bsrc\s*=/i.test(attrs)) continue;
      const type = (attrs.match(/\btype\s*=\s*["']?([^"'\s>]+)/i) || [])[1];
      if (type && !/^(text\/javascript|application\/javascript|module)$/i.test(type)) continue;
      // a layout the build fills in ({{lib}} and the like) is not JavaScript until it has
      if (!code.trim() || code.includes('{{')) continue;
      const start = m.index + m[0].indexOf('>') + 1;
      try {
        if (type && type.toLowerCase() === 'module') {
          if (vm.SourceTextModule) new vm.SourceTextModule(code);
          else continue;
        } else new vm.Script(code, { filename: file });
        checked++;
      } catch (e) {
        const n = (String(e.stack).match(/:(\d+)\n/) || [])[1];
        bad.push(`${path.relative(ROOT, file)}:${n ? lineOf(html, start, +n) : lineOf(html, start, 1)}: ${e.name}: ${e.message}`);
      }
    }
  }
}
if (bad.length) {
  console.error(bad.join('\n'));
  console.error(`FAILED - ${bad.length} page script(s) do not parse`);
  process.exit(1);
}
console.log(`ok: ${checked} inline scripts parse`);
