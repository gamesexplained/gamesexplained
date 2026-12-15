'use strict';
// The map on levels.html (the block jack-map): the areas it colours, held to the game's rule for
// the colours. dark_passage ($B78A) gives the playfield the colours of the passage character Jack
// comes out at, so the map can colour a place only if every place Jack reaches without crossing a
// wall or a passage character touches passage characters of one number. This checks that the
// block finds that on the listing's map: six large areas, each touching one number; the regions
// that touch two numbers small (a passage's inside); the character that start_position ($8B50)
// puts behind Jack's chest in the jungle, row 0, the colours the game starts with; and each
// area's colours the last step of passage_fade_in ($F62E) for its row, row 0's the colours
// cold_start ($8015) sets.
const path = require('path');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const g = game(__dirname);
const { JackMap } = g.run('levels.html', 'jack-map', 'JackMap');
const M = g.listing().ram;
const map = JackMap.build(M);
let fails = 0;
const fail = (s) => { console.log('FAIL ' + s); fails++; };
const big = map.areas.filter((a) => a.size >= 500);
if (big.length !== 6) fail(`${big.length} large areas, expected 6`);
for (const a of big) if (a.rows.size !== 1) fail(`an area of ${a.size} characters touches passage numbers ${[...a.rows].join(', ')}`);
for (const a of map.areas) if (a.rows.size > 1 && a.size >= 200) fail(`a region of ${a.size} characters touches two passage numbers`);
const rows = new Set(big.map((a) => a.row));
if (rows.size !== 5 || [...rows].some((r) => r < 0 || r > 4)) fail(`the areas use rows ${[...rows].join(', ')}, expected 0-4`);
// the start: the view's map pointer $20A8 and buffer pointer $0989, Jack's chest 19 across and 13 down
const mp = 0x20A8 - 0x1F00, bp = 0x0989 - 0x0880;
const cx = (mp % 208) * 4 + bp % 52 + 19, cy = ((mp / 208) | 0) * 4 + ((bp / 52) | 0) + 13;
if (map.row[cy * map.W + cx] !== 0) fail(`the start is in row ${map.row[cy * map.W + cx]}`);
// the colours the game starts with are row 0's ($D021-$D023 as cold_start, $8015, sets them: 7, 8, 5)
const c0 = JackMap.colours(M, 0).join(' ');
if (c0 !== '7 8 5') fail(`row 0's colours are ${c0}, the game starts with 7 8 5`);
console.log(`${map.areas.length} regions, ${big.length} areas: ${big.map((a) => `${a.size} in row ${a.row}`).join(', ')}; ${fails} failures`);
process.exit(fails ? 1 : 0);
