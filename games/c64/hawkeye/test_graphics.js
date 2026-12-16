'use strict';
// Holds graphics.html's hkMirror, the port of sprite_mirror ($68D1) and mirror_pixels ($6903), to
// the game's own player_mirror_shapes ($6886) run on the kit's 6502 over the resident listing:
// all 32 of Hawkeye's right-facing shapes it makes at $4000-$47FF match the port's. Also checks
// the levels' mirror_masks against the shapes they mark (a marked shape is never empty).
const path = require('path');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const kit = require(path.resolve(__dirname, '../../../kit/cpu/cpu6502.js'));
const g = game(__dirname);
const { hkMirror } = g.run('graphics.html', 'hkMirror', 'hkMirror');
const R = g.listing('parts/resident/listing.json');
let bad = 0;
const check = (ok, msg) => { if (!ok) { console.log('FAIL ' + msg); bad++; } };
const mem = Uint8Array.from(R.ram);
const cpu = new kit.CPU(mem, { port: 0x35, io: { read: () => 0, write: () => {} } });
cpu.call(0x6886, {}, { maxSteps: 2e6 });
for (let f = 0; f < 32; f++) {
  const a = 0x3800 + f * 64, want = mem.slice(0x4000 + f * 64, 0x4000 + f * 64 + 63);
  const got = hkMirror(R.ram.slice(a, a + 64)).slice(0, 63);
  check(want.every((v, i) => v === got[i]), `frame ${f}: the port's mirror differs from player_mirror_shapes' at ${(0x4000 + f * 64).toString(16)}`);
}
const parts = [...Array(12)].map((_, i) => 'level-' + String(i + 1).padStart(2, '0')).concat(['secret']);
for (const id of parts) {
  const L = g.listing(`parts/${id}/listing.json`);
  for (let k = 0; k < 96; k++) if (L.ram[0x9DDC + (k >> 3)] & (0x80 >> (k & 7))) {
    const a = 0xC800 + k * 64; check(L.ram.slice(a, a + 63).some(v => v), `${id}: mirror_masks marks shape ${k}, which is empty`);
  }
}
console.log(bad ? `${bad} failure(s)` : 'ok - 32 mirrored frames match the game, and the levels\' mirror masks mark real shapes');
process.exit(bad ? 1 : 0);
