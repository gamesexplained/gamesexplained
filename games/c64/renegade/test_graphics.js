'use strict';
// Holds graphics.html's fighter viewer, which runs the game's own build_sprites ($9C31) on the
// kit's 6502: for every move in the four animation tables, every frame, facing either way, the
// sprites it shows must carry exactly the shapes the frame record names (+0, +2 and +6, a high
// byte of 0 meaning none), copied as they are when facing right and mirrored through the table at
// $E300 when facing left, and every one of the 300 shapes must be shown by some frame.
const path = require('path');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const kit = require(path.resolve(__dirname, '../../../kit/cpu/cpu6502.js'));
const g = game(__dirname);
const { rgFighter } = g.run('graphics.html', 'rgFighter', 'rgFighter');
const ram = g.listing().ram;
const w = a => ram[a] | ram[a + 1] << 8;
let bad = 0, frames = 0;
const seen = new Set();
const key = (m, p) => Array.from(m.subarray(0xC000 + p * 64, 0xC000 + p * 64 + 63)).join(',');
const shape = a => Array.from(ram.subarray(a, a + 63)).join(',');
const mirror = a => { const o = []; for (let r = 0; r < 21; r++) for (let b = 2; b >= 0; b--) o.push(ram[0xE300 + ram[a + r * 3 + b]]); return o.join(','); };
for (let set = 0; set < 4; set++) for (let i = 0; i < 64; i++) {
  const list = w(0x3423 + 0x80 * set + 2 * i);
  if (!list) continue;
  for (let f = 0; f < ram[list]; f++) for (const left of [false, true]) {
    const rec = w(list + 1 + 2 * f), want = [w(rec)];
    if (ram[rec + 3]) want.push(w(rec + 2));
    if (ram[rec + 7]) want.push(w(rec + 6));
    const F = rgFighter(ram, kit, set, i >> 4, i & 15, f, left, 2);
    const got = F.sprites.map(s => key(F.mem, s.p)).sort().join('|');
    const exp = want.map(left ? mirror : shape).sort().join('|');
    frames++;
    if (got !== exp) { if (bad++ < 5) console.log(`set ${set} kind ${i >> 4} move ${i & 15} frame ${f}${left ? ' left' : ''}: ${F.sprites.length} sprites for ${want.length} shapes`); }
    else want.forEach(a => seen.add(a));
  }
}
if (seen.size !== 300) { console.log(`${seen.size} shapes shown, not 300`); bad++; }
console.log(bad ? `${bad} frames differ` : `${frames} frames show their records' shapes; all ${seen.size} shapes shown`);
process.exit(bad ? 1 : 0);
