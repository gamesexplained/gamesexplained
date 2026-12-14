#!/usr/bin/env node
// Hold the Levels tab's goal choice (svsGoal, the svs-goal block of levels.html) against the game's
// own cpu_choose_goal ($A847), run on the kit's 6502 simulator over the committed listing: for every
// object each spy can hold ($7B the white spy's, $7C the black's, every value 0-$FF) and every count
// of items in the briefcase ($029A, 0-4), the routine must jump to the choice the table on the page
// shows. Everything it needs is committed. It exits 1 on any difference.
//   node games/c64/spy-vs-spy/test_goal.js [page.html]
const path = require('path'), ROOT = path.resolve(__dirname, '../../..');
const portCheck = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const { CPU } = require(path.join(ROOT, 'kit/cpu/cpu6502.js'));
const g = portCheck.game(__dirname), page = process.argv[2] ? path.resolve(process.argv[2]) : 'levels.html';
const { svsGoal, svsHeld } = g.run(page, 'svs-goal', 'svsGoal', 'svsHeld');
const image = g.listing().ram;
const EXITS = { 0xA8BC: 1, 0xA8C1: 2, 0xA90A: 3, 0xA914: 4, 0xA930: 5, 0xA941: 6 };   // where each choice goes
let bad = 0, runs = 0;
const fail = (...w) => { if (bad++ < 10) console.log('DIFFERS', ...w); };
const objects = [0x00, 0x05, 0x09, 0x0A, 0x0B, 0x0C, 0x0D, 0x0E, 0x0F, 0x10, 0x7F, 0x80, 0xFF];
for (const w of objects) for (const b of objects) for (let n = 0; n <= 4; n++) {
  const m = image.slice(), cpu = new CPU(m, { port: { dir: 0x2F, data: 0x35 } });
  m[0x7B] = w; m[0x7C] = b; m[0x029A] = n; m[0x41] = 1; m[0x42] = 0; m[0x02A6] = 0;
  let got = 0;
  const hooks = {};
  for (const [a, c] of Object.entries(EXITS)) hooks[a] = () => { got = c; return true; };
  cpu.call(0xA847, { x: 1 }, { hooks, maxSteps: 1e4 });
  const want = svsGoal(m, svsHeld(b), svsHeld(w), n).choice;
  const wantExit = EXITS[Object.keys(EXITS).find((k) => EXITS[k] === want)] || 6;
  runs++;
  if (got !== wantExit) fail(`white $${w.toString(16)}, black $${b.toString(16)}, ${n} items: the game chose ${got}, the page ${want}`);
}
console.log(`${runs} states, ${bad ? bad + ' differ' : 'every choice matches'}`);
process.exit(bad ? 1 : 0);
