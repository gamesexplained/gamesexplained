'use strict';
// The Graphics tab (graphics.html): its shapes are the pictures port/scripts/graphics-data.js makes
// with the game's drawing routines, made again here and compared; its loading picture is the
// 6,912 bytes it says it is, and, where the tape is in work/, the tape's own.
// node games/spectrum/carrier-command/test_graphics.js
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const html = fs.readFileSync(path.join(__dirname, 'graphics.html'), 'utf8');
const get = id => JSON.parse(html.match(new RegExp(`<script type="application/json" id="${id}">([\\s\\S]*?)</script>`))[1]);
let fails = 0;
const check = (what, ok) => { if (!ok) fails++; console.log((ok ? 'ok   ' : 'FAIL ') + what); };
const page = get('cc-shapes');
const made = require('./port/scripts/graphics-data.js').make();
check(`the page's ${page.shapes.length} shapes are the ${made.shapes.length} the drawing routines make`, JSON.stringify(page) === JSON.stringify(made));
check('every shape has 32 headings, none of them blank', page.shapes.every(s => s.frames.length === 32 && s.frames.every(f => Buffer.from(f, 'base64').some(b => b))));
const P = get('cc-picture'), pic = Buffer.from(P.picture, 'base64');
check('the loading picture is 6,912 bytes with the hash it gives', pic.length === 6912 && crypto.createHash('sha256').update(pic).digest('hex') === P.sha256);
const tape = path.join(__dirname, 'work', 'carrier-command.tzx');
if (fs.existsSync(tape)) {
  const t = fs.readFileSync(tape);
  check('the picture is in the tape (block 7, bank 5)', t.indexOf(Buffer.concat([Buffer.from([0xFF]), pic])) > 0);
}
console.log(fails ? `${fails} failed` : 'all passed');
process.exit(fails ? 1 : 0);
