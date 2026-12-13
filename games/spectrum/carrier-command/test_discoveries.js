'use strict';
// The Discoveries page against the listing:
// - the alarm: both recordings made again from the game's sound routine in parts/main/listing.json
//   (port/scripts/discoveries-data.js) and compared with the page's; the bytes at $904C show the
//   JR landing on the LD A,$40 at $9052;
// - the languages: the JR at $C2BC in bank 7 that jumps past the menu, the menu's text, the table
//   of question lists at $C358 with one entry, and the MOT and WORT lines. Where the game's own
//   hand-over (work/entry.sna) and the 128's ROMs (tools/zesarux/128.rom) are present, the page's
//   screens are made again and none of the 128 French and German words can be typed.
// node games/spectrum/carrier-command/test_discoveries.js
const path = require('path'), fs = require('fs');
const ROOT = path.join(__dirname, '..', '..', '..');
const D = require('./port/scripts/discoveries-data.js');

const fail = [];
const check = (what, ok) => { if (!ok) fail.push(what); console.log((ok ? 'ok   ' : 'FAIL ') + what); };

function bytes(part) {
  const m = new Uint8Array(0x10000);
  for (const r of JSON.parse(fs.readFileSync(path.join(__dirname, 'parts', part, 'listing.json'))).records) if (r.b) m.set(r.b, r.a);
  return m;
}
const hex = (m, a, n) => Array.from(m.subarray(a, a + n), v => v.toString(16).toUpperCase().padStart(2, '0')).join(' ');
const text = (m, a, n) => Array.from(m.subarray(a, a + n), v => (v >= 32 && v < 127 ? String.fromCharCode(v) : ' ')).join('');

const html = fs.readFileSync(D.PAGE, 'utf8');
const block = id => { const m = html.match(new RegExp('<script type="application/json" id="' + id + '">([\\s\\S]*?)</script>')); return m && m[1]; };

const main = bytes('main');
check('$904C loads $60, then JR +1 lands on LD A,$40 at $9052', hex(main, 0x904C, 13) === 'F5 3E 60 18 01 F5 3E 40 32 FD B9 F1 C9');
check('the page plays the alarm the sound routine makes from counts 64 and 96', block('cc-siren') === D.sirenJSON());

const b7 = bytes('bank-07');
check('the JR at $C2BC jumps past the menu to $C2D8', hex(b7, 0xC2BC, 2) === '18 1A');
const menu = text(b7, 0xC2DE, 0x56);
check('the menu reads 1) ENGLISH, 2) FRANCAIS, 3) DEUTCHES', /1\) ENGLISH/.test(menu) && /2\) FRANCAIS/.test(menu) && /3\) DEUTCHES/.test(menu));
check('the question lists at $C358: English, then the English list itself ($0104, $0402)', hex(b7, 0xC358, 6) === '5A C3 04 01 02 04');
const lines = text(b7, 0xC190, 0x4D);
check('the question lines end WORD, MOT and WORT', /WORD/.test(lines) && /MOT/.test(lines) && /WORT/.test(lines));

const L = JSON.parse(block('cc-lang') || '{}');
check('the page has the menu and three questions, 4,096 bytes each', ['menu', 'q1', 'q2', 'q3'].every(k => L[k] && Buffer.from(L[k], 'base64').length === 4096));
const have = fs.existsSync(path.join(__dirname, 'work', 'entry.sna')) && fs.existsSync(path.join(ROOT, 'tools', 'zesarux', '128.rom'));
if (have) {
  const s = D.screens();
  check('the page\'s screens are the game\'s, with the jump taken out', ['menu', 'q1', 'q2', 'q3'].every(k => s[k] === L[k]));
  check('none of the 64 French and 64 German words can be typed', s.typeable.french.typeable === 0 && s.typeable.german.typeable === 0);
} else console.log('--   the screens and the words: work/entry.sna or the 128\'s ROMs are missing here');

if (fail.length) { console.log(fail.length + ' failed'); process.exit(1); }
console.log('all passed');
