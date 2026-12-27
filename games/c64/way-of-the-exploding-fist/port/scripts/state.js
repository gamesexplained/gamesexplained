'use strict';
// Writes port/page/state.js: what a page other than Play needs to start the port on the listing's
// own memory (port/page/stage.js): the chips at the hand-over and the pacing (cost.json). Play
// carries the same, with the memory (pack-data.js).
//   node port/scripts/state.js            write it
//   node port/scripts/state.js --check    exit 1 if it is out of date
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), OUT = path.join(ROOT, 'page/state.js');
const state = Object.assign({}, require('./pack-data.js').pack().state);
delete state.ram; delete state.colour;
const text = '// Written by port/scripts/state.js: the chips at the hand-over ($1AED) and the measured pacing.\n' +
  'globalThis.FIST_STATE = ' + JSON.stringify(state) + ';\nglobalThis.FIST_COST = ' + fs.readFileSync(path.join(ROOT, 'cost.json'), 'utf8').trim() + ';\n';
if (process.argv.includes('--check')) { if (fs.readFileSync(OUT, 'utf8') !== text) { console.log('port/page/state.js is out of date'); process.exit(1); } }
else fs.writeFileSync(OUT, text);
