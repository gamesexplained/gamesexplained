'use strict';
// Holds the sounds the pages play (`const SOUNDS = {...};`) to the game's own routines: each runs again
// on the kit's SM5A, on the program rebuilt from listing.json, entered as a call, and the cycles at
// which the buzzer's pin R1 changes must be the page's. unused_click is run too, though the game never does.
const path = require('path');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const { romFromListing, physical } = require(path.resolve(__dirname, '../../../kit/gnw/lockstep.js'));
const SM5A = require(path.resolve(__dirname, '../../../kit/gnw/sm5a.js'));
const g = game(__dirname), rom = romFromListing(g.listing().ram), RET = physical(0x7fe);
const ROUTINES = { step: 0x013, hit: 0x003, escape: 0x100, unused: 0x026 };
function sound(entry) {
  const m = new SM5A(rom), edges = []; let t0 = null;
  m.ram.fill(0); m.onBuzzer = (level, clocks) => { if (t0 === null) t0 = clocks; edges.push((clocks - t0) / 2); };
  m.pc = physical(entry); m.cb = 0; m.s = entry >> 6; m.rsub = true; m.stack = RET; m.skip = false; m.halt = false;
  let n = 0; while (m.pc !== RET && n++ < 200000) m.step();
  return m.pc === RET ? edges : [];
}
const all = () => Object.fromEntries(Object.entries(ROUTINES).map(([k, a]) => [k, sound(a)]));
module.exports = { all };
if (require.main === module) {
  const want = all(); let bad = 0, pages = 0;
  for (const page of ['how-it-works.html', 'discoveries.html', 'graphics.html', 'sound.html']) {
    const x = g.read(page).match(/^const SOUNDS = (\{.*\});$/m); if (!x) continue;
    pages++; const P = JSON.parse(x[1]);
    for (const k in want) { const ok = want[k].length > 20 && JSON.stringify(P[k]) === JSON.stringify(want[k]); if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + page + ' ' + k + ': ' + want[k].length + ' edges in ' + (want[k][want[k].length - 1] / 16.384).toFixed(1) + ' ms'); }
  }
  if (!pages) { console.log('FAIL no sounds on the pages'); bad++; }
  console.log(bad ? bad + ' FAILED' : 'all ok'); process.exit(bad ? 1 : 0);
}
