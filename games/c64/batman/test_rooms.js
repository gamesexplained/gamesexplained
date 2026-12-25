'use strict';
// Holds the Maps tab's room drawing (block bm-room in levels.html) to the game. bmRooms runs the
// game's own new_game and draw_room_panel on the kit's 6502 over each adventure's listing; this
// checks that every room in both adventures' four room indexes is drawn (119 and 120 rooms), that
// each panel and its frame lie on the screen, and that A Bird in the Hand's Batcave room $0A, the
// room a game starts in, gives the very cells the emulator showed a few seconds into play: the
// characters and colours of the panel and its frame, 38 by 18 cells, hashed (captured with
// kit/c64/frame.py from part 1's play, facts.md "Live tests").
const path = require('path');
const crypto = require('crypto');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const kit = require(path.resolve(__dirname, '../../../kit/cpu/cpu6502.js'));
const g = game(__dirname);
const { bmRooms } = g.run('levels.html', 'bm-room', 'bmRooms');
const EMULATOR_BATCAVE = 'aa23a13ae7f943d9f45429e1071d4616bb22fe1ecea7332ec41fa1ed62cb1515';
let bad = 0;
for (const [part, want] of [['bird', 119], ['fete', 120]]) {
  const R = bmRooms(g.listing(`parts/${part}/listing.json`), kit);
  let n = 0;
  R.floors.forEach((F, f) => F.index.forEach((x, r) => {
    if (x === 0xFF) return;
    n++;
    for (const lit of [false, true]) {
      const d = R.draw(f, r, lit);
      if (d.col0 < 0 || d.row0 < 0 || d.col0 + d.cols > 40 || d.row0 + d.rows > 25) { console.log(`${part} floor ${f} room ${r}: panel off the screen`); bad++; }
    }
  }));
  if (n !== want) { console.log(`${part}: ${n} rooms, want ${want}`); bad++; }
  else console.log(`${part}: ${n} rooms drawn, lit and dark`);
  if (part === 'bird') {
    const d = R.draw(0, 0x0A, false), s = [], c = [];
    for (let y = 0; y < d.rows; y++) for (let x = 0; x < d.cols; x++) { const i = (d.row0 + y) * 40 + d.col0 + x; s.push(d.screen[i]); c.push(d.col[i] & 15); }
    const h = crypto.createHash('sha256').update(Buffer.from(s.concat(c))).digest('hex');
    if (h !== EMULATOR_BATCAVE) { console.log('bird: the Batcave differs from the emulator\'s screen'); bad++; }
    else console.log('bird: the Batcave matches the emulator\'s screen, cell for cell');
  }
}
process.exit(bad ? 1 : 0);
