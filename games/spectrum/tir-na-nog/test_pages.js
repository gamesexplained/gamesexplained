'use strict';
// The tabs other than Play draw with the port the Play tab runs (port/scripts/build-pages.js puts
// it in them), and their widgets make claims that rest on it. This holds both on a clean checkout:
// 1. Every block /* port/src/<file> */ is the same on every page that carries it, play.html among
//    them, and the same as the file in port/src; port/page/pics.js, the widgets' helpers, likewise.
// 2. The helpers, run in node on listing.json as the pages run them in the browser: 65 objects and
//    201 shapes with a size (Graphics); the hidden door in the Slige Warrens drawn as wall, and as
//    a door when the crystal is carried (Discoveries); with the torc chosen, the hero cut out of the
//    scene and drawn no more (Discoveries).
//   node games/spectrum/tir-na-nog/test_pages.js
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const g = game(__dirname);
let fails = 0;
const fail = (w) => { fails++; console.log('FAIL ' + w); };
const ok = (w) => console.log('ok   ' + w);

const files = ['core.js'].concat(fs.readdirSync(path.join(__dirname, 'port/src')).filter(f => f !== 'core.js' && f.endsWith('.js')).sort());
const want = files.map(f => ['port/src/' + f, fs.readFileSync(path.join(__dirname, 'port/src', f), 'utf8')])
  .concat([['port/page/pics.js', fs.readFileSync(path.join(__dirname, 'port/page/pics.js'), 'utf8')]]);
for (const [name, text] of want) {
  const { text: block, pages } = g.sameBlock(name);
  const body = block.replace(/^\s*\/\*[^\n]*\*\/\n/, '').replace(/<\\\/script/gi, '</script');
  if (body.trim() !== text.trim()) fail(name + ': the pages carry an older copy; run node port/scripts/build-pages.js');
  else ok(name + ': the same on ' + pages.join(', '));
}

globalThis.window = globalThis;
g.lib('spectrum');
let T = null;
for (const [name] of want) {
  if (name === 'port/page/pics.js') T = g.run('discoveries.html', name, 'TNPics').TNPics;
  else g.run('discoveries.html', name, name === 'port/src/core.js' ? 'TNPort' : 'TNGroups');
}
if (!T || !T.ok) { console.log('FAIL: the helpers did not start'); process.exit(1); }
const ram = g.listing().ram;
const n = T.objects(ram).length;
if (n === 65) ok('65 objects'); else fail(n + ' objects, and the pages say 65');
let shapes = 0;
for (let s = 0; s <= 0xE6; s++) if ((ram[0x9034 + 4 * s + 2] & 0x7F) && (ram[0x9034 + 4 * s + 3] & 0x7F)) shapes++;
if (shapes === 201) ok('201 shapes with a size'); else fail(shapes + ' shapes, and Graphics says 201');

const screen = (opts, at) => { const S = T.machine(ram); T.place(S, ...at, Object.assign({ alone: true }, opts)); return S.M.slice(0x4000, 0x5000); };
const differ = (a, b) => { let k = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) k++; return k; };
const door = [8, 219, 242, 3];
const wall = screen({}, door), open = screen({ crystal: true }, door);
if (differ(wall, open) > 20) ok('the hidden door in the Slige Warrens shows only with the crystal (' + differ(wall, open) + ' bytes differ)');
else fail('the hidden door: the scene is the same with and without the crystal');
const serpent = [2, 420, 200, 0];
const plain = screen({}, serpent), torc = screen({ torc: true }, serpent);
if (differ(plain, torc) > 20) ok('the torc changes how the hero is drawn (' + differ(plain, torc) + ' bytes differ)');
else fail('the torc: the hero is drawn the same');
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
