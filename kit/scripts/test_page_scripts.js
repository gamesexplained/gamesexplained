'use strict';
// Every inline script on every game's pages must parse, and any call to a shared site/lib/*.js
// global loaded by that page must name a method that library actually exports. A page's own script
// is one block: a syntax slip or a typo on a shared helper (such as SpectrumAY.play when ay.js
// exports mount/render) stops or breaks the tab while leaving play-engine tests green. This reads
// each authored .html in games/*/*/ (and its parts/), compiles every inline JS <script> in node,
// and checks calls on loaded site/lib/*.js globals against their exported properties.
//   node kit/scripts/test_page_scripts.js [game folder ...]
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..', '..');
const LIB_DIR = path.join(ROOT, 'site', 'lib');
const SCRIPT = /<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi;

function loadLibExports() {
  const byFile = new Map();
  if (!fs.existsSync(LIB_DIR)) return byFile;
  for (const name of fs.readdirSync(LIB_DIR)) {
    if (!name.endsWith('.js')) continue;
    const code = fs.readFileSync(path.join(LIB_DIR, name), 'utf8');
    const ctx = {
      document: {
        addEventListener() {},
        getElementById() { return null; },
        querySelector() { return null; },
        querySelectorAll() { return []; },
        createElement() { return { style: {} }; }
      },
      addEventListener() {},
      localStorage: { getItem() { return null; }, setItem() {} },
      navigator: {},
      location: { pathname: '/' },
      Uint8Array, Uint16Array, Int16Array, Uint32Array, Float32Array, Int8Array, ArrayBuffer, DataView,
      Math, JSON, Object, Array, Map, Set, Number, String, Boolean, RegExp, Error, Promise,
      atob: s => Buffer.from(s, 'base64').toString('binary'),
      btoa: s => Buffer.from(s, 'binary').toString('base64'),
      console
    };
    ctx.window = ctx; ctx.self = ctx; ctx.globalThis = ctx;
    const before = new Set(Object.keys(ctx));
    try {
      vm.runInNewContext(code, ctx, { filename: name });
    } catch (_) {
      continue;
    }
    const globals = [];
    for (const k of Object.keys(ctx)) {
      if (!before.has(k) && ctx[k] && (typeof ctx[k] === 'object' || typeof ctx[k] === 'function')) {
        const keys = new Set(Object.keys(ctx[k]));
        if (keys.size) globals.push({ name: k, keys });
      }
    }
    if (globals.length) byFile.set(name, globals);
  }
  return byFile;
}

function stripStringsAndComments(code) {
  return code
    .replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' '))
    .replace(/\/\/[^\n]*/g, '')
    .replace(/(["'])(?:\\[\s\S]|(?!\1)[^\\\n])*\1/g, m => m[0] + m[0]);
}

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

const libExports = loadLibExports();
let checked = 0;
const bad = [];
const args = process.argv.slice(2);
const lists = games(args).map(pages);
if (!args.length) lists.push([path.join(ROOT, 'kit', 'skills', 'core', '70-minisite', 'play-page.html')]);   // what a new Play page starts from
for (const files of lists) {
  for (const file of files) {
    const html = fs.readFileSync(file, 'utf8');
    // Discover which site/lib/*.js libraries this page actually loads
    const loadedGlobals = [];
    for (const m of html.matchAll(/<script\b[^>]*\bsrc\s*=\s*["']([^"']*\/lib\/([^"'/?#]+\.js))["']/gi)) {
      const ex = libExports.get(m[2]);
      if (ex) for (const item of ex) loadedGlobals.push({ ...item, file: m[2] });
    }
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
        continue;
      }
      if (loadedGlobals.length) {
        const clean = stripStringsAndComments(code);
        for (const lib of loadedGlobals) {
          // Skip if the inline script shadows the library global with its own declaration
          if (new RegExp(`\\b(?:const|let|var|function|class)\\s+${lib.name}\\b`).test(clean)) continue;
          const callRe = new RegExp(`(?<!\\.)\\b${lib.name}\\.([A-Za-z_$][A-Za-z0-9_$]*)\\s*\\(`, 'g');
          let cm;
          while ((cm = callRe.exec(clean))) {
            if (!lib.keys.has(cm[1])) {
              const ln = clean.slice(0, cm.index).split('\n').length;
              bad.push(`${path.relative(ROOT, file)}:${lineOf(html, start, ln)}: ${lib.name}.${cm[1]}() is not exported by site/lib/${lib.file}`);
            }
          }
        }
      }
    }
  }
}
if (bad.length) {
  console.error(bad.join('\n'));
  console.error(`FAILED - ${bad.length} page script error(s)`);
  process.exit(1);
}
console.log(`ok: ${checked} inline scripts parse and match site/lib exports`);
