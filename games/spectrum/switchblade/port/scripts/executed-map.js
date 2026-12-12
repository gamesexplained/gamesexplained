'use strict';
// Every address the game's processor ran, for the code map (kit/spectrum/codemap.py --map): the
// game on the 128K machine as test/lockstep.js drives it, from the loader's hand-over through each
// of the joystick menu's four choices, from the title with three seeds, and from every moment of
// play in work/states. An address at $C000 or above is written BANK:ADDR, with the bank paged in
// when it ran, as codemap.py reads them.
//   node executed-map.js out.map [passes from the title] [passes from each state]
const fs = require('fs');
const { run } = require('../test/lockstep.js');
const lib = require('../test/lib.js');

const out = process.argv[2], passes = +(process.argv[3] || 20000), statePasses = +(process.argv[4] || 1000);
if (!out) { console.log('usage: node executed-map.js out.map [passes from the title] [passes from each state]'); process.exit(2); }
const low = new Uint8Array(0xC000), high = Array.from({ length: 8 }, () => new Uint8Array(0x4000));
const record = (P, m) => {
  const step = m.step.bind(m);
  m.step = () => {
    const pc = m.cpu.pc;
    if (pc < 0xC000) low[pc] = 1; else high[m.paging & 7][pc - 0xC000] = 1;
    return step();
  };
};
const runs = [];
for (let k = 1; k <= 4; k++) runs.push({ menu: k, passes: 3000, seed: k });
for (let seed = 1; seed <= 3; seed++) runs.push({ passes, seed });
for (const state of lib.states('')) runs.push({ state, passes: statePasses, seed: 1 });
for (const o of runs) {
  const r = run(Object.assign({ onPort: record }, o));
  console.log((o.state || (o.menu ? 'menu' + o.menu : 'boot')) + ': ' + r.res.passes + ' passes' + (r.res.ok ? '' : ', not in step'));
}
const lines = [];
for (let a = 0; a < 0xC000; a++) if (low[a]) lines.push('$' + a.toString(16).toUpperCase().padStart(4, '0'));
high.forEach((b, n) => { for (let a = 0; a < 0x4000; a++) if (b[a]) lines.push(n + ':' + (0xC000 + a).toString(16).toUpperCase()); });
fs.writeFileSync(out, lines.join('\n') + '\n');
console.log('wrote ' + out + ': ' + lines.length + ' addresses');
