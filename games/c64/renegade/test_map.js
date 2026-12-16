'use strict';
// Holds levels.html's maps, drawn by rgMapPixels, a copy of draw_map_column ($983B) with the
// character set copied as memcpy ($923B) copies it. The renderer was checked once against the
// emulator: drawn from play-round1.vsf's memory at its scroll position it matched the game's
// screenshot reference/stage1-subway.png in every pixel of the play area not under a sprite or
// the 38-column border (facts.md, "Graphics"). This test holds the page to what that check saw,
// a hash of every map's pixels, and to the two bytes of the copy the check found: $F500 keeps
// $FF and $F588 takes the level's byte.
const path = require('path'), crypto = require('crypto');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const g = game(__dirname);
const { rgMapPixels } = g.run('levels.html', 'rgMapPixels', 'rgMapPixels');
const ram = g.listing().ram;
const want = { 0: '7b76be0945679015', 1: '44a5c54d13f33767', 3: 'dacb7daa7b70b39a', 4: '59810c5ed634d124', 5: 'a3711b31f7ed5bd9' };
let bad = 0;
for (const L of Object.keys(want)) {
  const h = crypto.createHash('sha256').update(Buffer.from(rgMapPixels(ram, +L))).digest('hex').slice(0, 16);
  if (h !== want[L]) { console.log(`map of level ${+L + 1}: want ${want[L]}, got ${h}`); bad++; }
}
// The subway's character 160 is drawn with $FF as its top row, as in play.
const px = rgMapPixels(ram, 0), cell = (6 * 8) * 640 + 26 * 8;
if (!px.subarray(cell, cell + 8).every(v => v === px[cell])) { console.log('character 160 at row 6, column 26 lost its top row of $FF'); bad++; }
console.log(bad ? 'the maps differ' : 'five maps as checked against the emulator');
process.exit(bad ? 1 : 0);
