'use strict';
// Holds the Discoveries page's account of the stretched step (#stretch) to the game: on the kit's SM5A,
// from the listing's bytes, one step is run at each of a few scores with a single move begun at each
// tick, and the scores at which a move in the last ticks makes the step longer must be the page's
// (`const STRETCH = [[score, ticks, [ticks at which a move stretches it]]]`).
const path = require('path');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const { romFromListing, physical } = require(path.resolve(__dirname, '../../../kit/gnw/lockstep.js'));
const SM5A = require(path.resolve(__dirname, '../../../kit/gnw/sm5a.js'));
const g = game(__dirname), rom = romFromListing(g.listing().ram), HZ = 16384;
const ticks = m => m.ram[0x36] * 10 + m.ram[0x37];
function row(score) {
  const m = new SM5A(rom); m.alpha = m.beta = 1; m.run(HZ); m.always = 1; m.run(HZ / 5 | 0); m.always = 0; m.run(HZ); m.always = 4; m.run(HZ / 3 | 0); m.always = 0; m.run(HZ / 2);
  [m.ram[0], m.ram[1], m.ram[2]] = [score / 100 | 0, (score / 10 | 0) % 10, score % 10];
  let steps = 0; m.hooks[physical(0x3D4)] = () => { steps++; };
  while (steps < 1) m.run(1); while (!(steps === 1 && ticks(m) === 1)) m.run(1);
  const len = m.ram[0x26] * 10 + m.ram[0x27], from = m.save(), run = n => {
    const x = SM5A.load(rom, from); let end = 0, pressed = false; x.hooks[physical(0x3D4)] = () => { end = end || x.cycles; };
    while (!end) { if (!pressed && ticks(x) === n) { x.alpha = 0; pressed = true; } x.run(1); } return (end - from.cycles) / HZ; };
  const plain = run(-1), long = []; for (let n = 2; n < len; n++) if (run(n) > plain + 0.06) long.push(n);
  return [score, len, long];
}
const SCORES = [50, 100, 150, 200, 250, 300, 500, 700, 800, 900];
if (require.main === module) {
  const want = SCORES.map(row), page = JSON.parse(g.read('discoveries.html').match(/^const STRETCH = (.*);$/m)[1]);
  const ok = JSON.stringify(want) === JSON.stringify(page);
  for (const r of want) console.log(r[0] + ' points, ' + r[1] + ' ticks: a move stretches the step at ' + (r[2].join(', ') || 'no tick'));
  console.log(ok ? 'all ok' : 'FAIL the page has ' + JSON.stringify(page)); process.exit(ok ? 0 : 1);
}
module.exports = { rows: () => SCORES.map(row) };
