'use strict';
// The Map tab (levels.html) against the listing: its 32 islands, places, names and Strategy-game
// owners made again from parts/main/listing.json ($BC00, $7A00; port/scripts/map-data.js) and
// compared with the page's; Vulcan, island 0, ours and Nemesis, island 31, the enemy's.
// node games/spectrum/carrier-command/test_map.js
const fs = require('fs');
const D = require('./port/scripts/map-data.js');
const fail = [];
const check = (what, ok) => { if (!ok) fail.push(what); console.log((ok ? 'ok   ' : 'FAIL ') + what); };
const d = D.make();
const m = fs.readFileSync(D.PAGE, 'utf8').match(/<script type="application\/json" id="cc-islands">([\s\S]*?)<\/script>/);
check('the page has the islands the listing gives', !!m && m[1] === JSON.stringify(d));
check('32 islands, each named', d.islands.length === 32 && d.islands.every(i => /^[A-Z]{3,}$/.test(i.name)));
check('Vulcan is ours and Nemesis the enemy\'s, the other 30 neutral', d.islands[0].name === 'VULCAN' && d.islands[0].start === 'ours' &&
  d.islands[31].name === 'NEMESIS' && d.islands[31].start === 'enemy' && d.islands.slice(1, 31).every(i => i.start === 'neutral'));
if (fail.length) { console.log(fail.length + ' failed'); process.exit(1); }
console.log('all passed');
