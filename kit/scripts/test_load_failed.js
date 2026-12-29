'use strict';
// The message a widget shows when it could not load (class load-late, site/lib/site.css) appears on a
// real failure and at no other time: build.py's LOAD_FAILED, run here on a stand-in for a page, marks
// the page when one of the site's scripts does not load, when an error or a rejected promise goes
// uncaught, and when a machine library's listing does not load even if the page catches that. It
// leaves the page alone when another site's script is blocked. inject() puts it above every other
// script of a page that has such a message, and in no other page.
// Exits 1 on any failure.  node kit/scripts/test_load_failed.js
const { execFileSync } = require('child_process');
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..', '..');
let fails = 0;
const check = (what, ok, detail = '') => { if (!ok) { fails++; console.log('FAIL', what, detail); } else console.log('ok  ', what); };

const pages = JSON.parse(execFileSync('python3', ['-c', `
import json, sys
sys.path.insert(0, ${JSON.stringify(__dirname)})
import build
page = '<meta charset="utf-8">\\n<style>p{}</style>\\n<!-- tabs -->\\n<p>%s</p><script src="../../lib/c64.js"></script>'
late = build.inject(page % '<span class="load-late">Not loaded.</span>', '<nav></nav>', '../../lib')
print(json.dumps([build.LOAD_FAILED, late, build.inject(page % 'Words.', '<nav></nav>', '../../lib')]))`], { encoding: 'utf8' }));
const [snippet, late, plain] = pages;
check('a page with a load-late message gets the script above every other',
  late.includes(snippet) && late.indexOf(snippet) === late.search(/<script/), late);
check('a page with none does not', !plain.includes('load-failed'), plain);

// The page as far as the script uses it
const site = 'https://gamesexplained.com';
function stand() {
  const on = {}, marks = new Set();
  const w = { location: { origin: site }, document: { documentElement: { classList: { add: c => marks.add(c) } } },
    addEventListener: (ev, fn) => { on[ev] = fn; } };
  w.window = w;
  vm.createContext(w);
  vm.runInContext(snippet.replace(/<\/?script>/g, ''), w);
  return { w, on, failed: () => marks.has('load-failed') };
}
const error = e => { const p = stand(); p.on.error(e(vm.runInContext('window', p.w))); return p.failed(); };
check('nothing has failed on a page that is loading', !stand().failed());
check('a script of the site that does not load', error(() => ({ target: { tagName: 'SCRIPT', src: site + '/lib/c64.js?v=1' } })));
check('an error no code caught', error(w => ({ target: w, filename: site + '/c64/g/graphics.html' })));
check('not a blocked script of another site', !error(() => ({ target: { tagName: 'SCRIPT', src: 'https://www.googletagmanager.com/gtag/js' } })));
check('not an error in a browser extension', !error(w => ({ target: w, filename: 'chrome-extension://x/a.js' })));
check('not a picture that does not load', !error(() => ({ target: { tagName: 'IMG', src: site + '/c64/g/reference/a.png' } })));
{ const p = stand(); p.on.unhandledrejection({}); check('a rejected promise nobody handled', p.failed()); }

(async () => {
  for (const [file, name] of [['apple2', 'Apple2'], ['bbc', 'BBC'], ['c16', 'C16'], ['c64', 'C64'], ['spectrum', 'Spectrum']]) {
    for (const [how, answer] of [['answers 404', async () => ({ ok: false, status: 404 })], ['cannot be reached', async () => { throw new Error('offline'); }]]) {
      let told = 0, caught = false;
      const g = { console, URL, URLSearchParams, setTimeout, clearTimeout, fetch: answer, loadFailed: () => { told++; },
        location: { search: '', href: site + '/x/g/graphics.html' }, document: { querySelectorAll: () => [], querySelector: () => null } };
      g.window = g;
      vm.createContext(g);
      vm.runInContext(fs.readFileSync(path.join(ROOT, 'site', 'lib', file + '.js'), 'utf8') + `\n;globalThis.lib = ${name};`, g);
      try { await g.lib.load('listing.json'); } catch (e) { caught = /404|offline/.test(e.message); }
      check(`${name}.load tells the page when its listing ${how}, and still throws`, told === 1 && caught, `told ${told}, threw ${caught}`);
    }
  }
  console.log(fails ? `${fails} failed` : 'all passed');
  process.exit(fails ? 1 : 0);
})();
