'use strict';
// cmd_face's wait for raster line $B3, checked with the kit's checkGen (kit/c64/lockstep.js): the
// port's generator and the game's routine side by side from a random line, the raster one line on at
// each turn of their polling loops, memories compared at every turn and the registers at the end.
// The figure turns (or not) as a real record of command $5A, or a random facing byte, says.
//   node port/test/gen-figures.js [cases, default 300]
const path = require('path');
const lib = require('./lib.js');
const { checkGen } = require(path.join(lib.REPO, 'kit/c64/lockstep.js'));
const { LINES } = require(path.join(lib.REPO, 'kit/c64/machine.js'));
const standin = require('./standin.js');
const { loadPort } = require('./port.js');
const { walk } = require('./scripts-figures.js');
const { makeRnd } = require('./check.js');

const SW = loadPort();
const cases = +(process.argv[2] || 300), rnd = makeRnd(5);
const states = lib.states('area-').concat(lib.states('demo'));
let fails = 0, turned = 0;
for (let n = 0; n < cases; n++) {
  const name = states[rnd(states.length)], s = lib.readState(name);
  const M = new Uint8Array(Buffer.from(s.ram, 'base64'));
  const W = walk(M), recs = W.byOp.get(0x5A), r = W.records.get(recs[rnd(recs.length)]);
  const x = rnd(4);
  M[0x43] = x;
  M[0x3F] = r.args & 255; M[0x40] = r.args >> 8;
  if (!rnd(3)) M[r.args] = [0, 1, 0xFC, 0xFD, 0xFE, 0xFF][rnd(6)];
  if (rnd(2)) M[0x62 + x] ^= 1;
  M[0] = 0x2F; M[1] = 0x35;
  const P = SW.makePort(M, {});
  standin.install(P);
  const line = rnd(LINES), before = M[0x62 + x];
  const res = checkGen(P, 'cmd_face', 0x4D97, { regs: { a: 0, x, y: 0 }, line });
  if (P.M[0x62 + x] !== before) turned++;
  if (!res.ok) { if (fails++ < 3) console.log('  x case ' + n + ' (' + name + ', figure ' + x + ', line ' + line + '): ' + res.diff.why); }
}
console.log((fails ? 'FAIL ' : 'ok   ') + 'cmd_face, its raster wait with checkGen: ' + (cases - fails) + '/' + cases + ' cases identical, ' + turned + ' of them turns that waited');
process.exitCode = fails ? 1 : 0;
