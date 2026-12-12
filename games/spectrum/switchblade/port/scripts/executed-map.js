'use strict';
// Every address the game's processor ran, for the code map (kit/spectrum/codemap.py --map), and
// every byte it read as data, with the instructions that read it: the game on the 128K machine as
// test/lockstep.js drives it, from the loader's hand-over through each of the joystick menu's four
// choices, from the title with three seeds, from every moment of play in work/states (the rooms'
// states among them, so every room of the map is built), and from the first group of states again
// with the sound effects chosen in place of the music. An address at $C000 or above is written
// BANK:ADDR, with the bank paged in when it ran or was read, as codemap.py reads them.
//   node executed-map.js out.map [passes from the title] [passes from each state] [reads.json]
// reads.json maps each address read as data to the first and the last other instruction found reading it.
const fs = require('fs');
const { run } = require('../test/lockstep.js');
const lib = require('../test/lib.js');

const out = process.argv[2], passes = +(process.argv[3] || 20000), statePasses = +(process.argv[4] || 1000);
const readsOut = process.argv[5];
if (!out) { console.log('usage: node executed-map.js out.map [passes from the title] [passes from each state] [reads.json]'); process.exit(2); }
const low = new Uint8Array(0xC000), high = Array.from({ length: 8 }, () => new Uint8Array(0x4000));
// the instructions that read each byte as data: the first and the last other one found, for the
// 48K the CPU sees below $C000 and for each bank at $C000 (pc + 1, 0 for none)
const firstLow = new Uint32Array(0xC000), lastLow = new Uint32Array(0xC000);
const firstHigh = Array.from({ length: 8 }, () => new Uint32Array(0x4000));
const lastHigh = Array.from({ length: 8 }, () => new Uint32Array(0x4000));
const record = (P, m) => {
  const step = m.step.bind(m);
  let pc = 0;
  m.step = () => {
    pc = m.cpu.pc;
    if (pc < 0xC000) low[pc] = 1; else high[m.paging & 7][pc - 0xC000] = 1;
    return step();
  };
  if (!readsOut) return;
  const rd = m.cpu.rd.bind(m.cpu);
  m.cpu.rd = a => {
    // the instruction's own bytes (operands, a prefixed opcode) are not data
    if (a >= 0x4000 && ((a - pc) & 0xFFFF) > 3) {
      let f, l, k;
      if (a < 0xC000) { f = firstLow; l = lastLow; k = a; } else { const b = m.paging & 7; f = firstHigh[b]; l = lastHigh[b]; k = a - 0xC000; }
      if (!f[k]) f[k] = pc + 1; else if (f[k] !== pc + 1) l[k] = pc + 1;
    }
    return rd(a);
  };
};
const runs = [];
for (let k = 1; k <= 4; k++) runs.push({ menu: k, passes: 3000, seed: k });
for (let seed = 1; seed <= 3; seed++) runs.push({ passes, seed });
for (const state of lib.states('')) runs.push({ state, passes: statePasses, seed: 1 });
for (const state of lib.states('s1-')) runs.push({ state, passes: statePasses, seed: 2, effects: true });
for (const o of runs) {
  const r = run(Object.assign({ onPort: record }, o));
  console.log((o.state || (o.menu ? 'menu' + o.menu : 'boot')) + (o.effects ? ' (effects)' : '') + ': ' +
    r.res.passes + ' passes' + (r.res.ok ? '' : ', not in step'));
}
const lines = [];
for (let a = 0; a < 0xC000; a++) if (low[a]) lines.push('$' + a.toString(16).toUpperCase().padStart(4, '0'));
high.forEach((b, n) => { for (let a = 0; a < 0x4000; a++) if (b[a]) lines.push(n + ':' + (0xC000 + a).toString(16).toUpperCase()); });
fs.writeFileSync(out, lines.join('\n') + '\n');
console.log('wrote ' + out + ': ' + lines.length + ' addresses');
if (readsOut) {
  const o = {}, h = v => (v - 1).toString(16).toUpperCase();
  for (let a = 0x4000; a < 0xC000; a++) if (firstLow[a]) o['$' + a.toString(16).toUpperCase()] = lastLow[a] ? [h(firstLow[a]), h(lastLow[a])] : [h(firstLow[a])];
  firstHigh.forEach((f, n) => { for (let k = 0; k < 0x4000; k++) if (f[k]) o[n + ':' + (0xC000 + k).toString(16).toUpperCase()] = lastHigh[n][k] ? [h(f[k]), h(lastHigh[n][k])] : [h(f[k])]; });
  fs.writeFileSync(readsOut, JSON.stringify(o));
  console.log('wrote ' + readsOut + ': ' + Object.keys(o).length + ' addresses read');
}
