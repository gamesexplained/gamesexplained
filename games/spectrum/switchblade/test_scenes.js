'use strict';
// The scenes of the How it works tab that run the game (block sb-live), on the page's own copy of the
// port and of the Play page's machine:
// - each of the three moves (SB_MOVES) gives the blow the page names, and its meter falls back to 0;
// - in each guardian's fight (SB_GUARDIANS) the guardian is the kind the page names, it dies after its
//   energy / 3 hits with Hiro's five lives left, its door goes with it, and the fight starts again.
//   node games/spectrum/switchblade/test_scenes.js
const path = require('path'), fs = require('fs');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const g = game(__dirname);
globalThis.window = globalThis;                    // the page's scripts hand over on window
const PAGE = 'how-it-works.html';

let fails = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) fails++; };

for (const f of ['core.js', 'g-draw.js', 'g-irq.js', 'g-move.js', 'g-object.js', 'g-room.js', 'g-sound.js', 'g-sprite.js', 'g-text.js', 'g-title.js', 'g-touch.js'])
  g.run(PAGE, 'port/src/' + f, f === 'core.js' ? 'SBPort' : 'SBGroups');
g.sameBlock('port/page/runtime.js', 'play.html');
g.run(PAGE, 'port/page/runtime.js', 'SBPage');
const { sbLive, sbBlow, SB_MOVES, SB_STAGE, SB_GUARDIANS } = g.run(PAGE, 'sb-live', 'sbLive', 'sbBlow', 'SB_MOVES', 'SB_STAGE', 'SB_GUARDIANS');
const cost = JSON.parse(/^window\.SB_COST = ([\s\S]*?);\n<\/script>/m.exec(g.read(PAGE))[1]);
check(JSON.stringify(cost) === JSON.stringify(g.json('port/cost.json')), 'the page has the pacing of port/cost.json');
const live = sbLive(g.listing('parts/main/listing.json').ram, g.listing('parts/bank-04/listing.json').ram, g.json('rom-excerpt.json'), cost);

SB_MOVES.forEach((m, k) => {
  const s = live.scene(SB_STAGE), frames = new Set();
  for (let f = 0; f < m.hold; f++) s.frame(true);
  const meter = s.M[0x6645];
  let blow = 0;
  for (let f = 0; f < 50; f++) { s.frame(false); blow = blow || s.M[0x6650]; frames.add(s.M[0x5D23]); }
  check(sbBlow(meter) === k + 1 && (blow === 0 || blow === k + 1) && s.M[0x6645] === 0 && frames.size >= 4,
    m.name + ': let go at ' + meter + ', ' + frames.size + ' frames');
});

for (const G of SB_GUARDIANS) {
  const s = live.fight(G), start = s.start, before = s.door();
  let n = 0;
  while (!s.won() && n < 1500) { s.frame(); n++; }
  const hits = s.hits(), lives = s.M[0x664D];
  for (let f = 0; f < 100; f++) s.frame();
  const after = s.door();
  let again = 0;
  while (s.won() && again < 200) { s.frame(); again++; }
  check(s.M[0x6BDD] === G.room && start > 0 && hits === start / 3 && lives === 5 && before && !after && !s.won() && s.energy() === start,
    G.name + ': ' + hits + ' hits in ' + n + ' fiftieths, lives ' + lives + ', door ' + before + ' then ' + after);
}
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
