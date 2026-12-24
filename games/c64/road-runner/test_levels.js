#!/usr/bin/env node
'use strict';
// Holds the levels on levels.html to the game: the packed tracks of level 1 are the listing's own, every
// object and machine is of a kind the game has a routine for, no level has a cannon that fires left, and the
// objects land in the map where place_objects ($926D), run on the listing for each level, writes them.
const path = require('path'), ROOT = path.resolve(__dirname, '../../..'), zlib = require('zlib');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const { CPU } = require(path.join(ROOT, 'kit/cpu/cpu6502.js'));
const g = game(__dirname), L = g.listing();
const P = g.run('levels.html', 'rr-levels', 'RR_PACKED', 'rrTracks', 'rrObjects', 'rrMachines');
const D = new Uint8Array(zlib.inflateRawSync(Buffer.from(P.RR_PACKED, 'base64'))), T = P.rrTracks(D);
let bad = 0, placed = 0; const fail = (...w) => { if (bad++ < 10) console.log('DIFFERS', ...w); };
if (D.length !== 3 * 14336 + 16 * 1024) fail('size', D.length);
for (let i = 0; i < 512; i++) if (T[0].machines[i] !== L.ram[0x3a07 + i] || T[0].objects[i] !== L.ram[0x3c0f + i]) { fail('level 1, column', i); break; }
T.forEach((t, l) => {
  const m = L.ram.slice(); m.fill(0x20, 0x0a00, 0x3a00); m.set(t.objects, 0x3c0f);
  const cpu = new CPU(m, { port: 0x35, io: { read() { return 0; }, write() {} } }); cpu.call(0x926d);
  const want = new Uint8Array(0x3000).fill(0x20), put = { 1: [[0, 0]], 2: [[0, 0x2e], [1, 0x2f]], 3: [[0, 0x2d], [512, 0x2c]], 4: [[0, 0x1e], [1, 0x1f]], 5: [[0, 0x2b]] };
  P.rrObjects(t).forEach(([c, k, r]) => { if (!put[k]) return fail('kind', l + 1, c, k); placed++; put[k].forEach(([d, v]) => { want[r * 512 + c + d] = v; }); });
  for (let i = 0; i < 0x3000; i++) if (m[0x0a00 + i] !== want[i]) { fail('level', l + 1, 'map', i, m[0x0a00 + i], want[i]); break; }
  P.rrMachines(t).forEach(([c, k]) => { if (k < 1 || k > 8 || k === 7) fail('machine', l + 1, c, k); });
});
console.log(placed + ' objects on 16 levels: ' + (bad ? bad + ' differences' : 'each lands where the game puts it'));
process.exit(bad ? 1 : 0);
