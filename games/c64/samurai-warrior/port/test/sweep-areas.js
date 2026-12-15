'use strict';
// Every area built whole, the port beside the game's own code: from a moment of play, area A
// started (area_start, its first 40 columns), then a column at a time (column_build, with the
// ground moved as scroll_flip moves it) to its end and past it, memory and colour RAM compared after
// each column. The routine tests (r-areas.js) start from moments of play, which reach only the
// part of each area the test player walked through; this takes in every object and spawn. After each
// column figures 1 to 3 are taken off on both sides, so that every spawn finds a slot.
//   node port/test/sweep-areas.js [areas, default 0-17] [columns past the end, default 40]
const path = require('path');
const lib = require('./lib.js');
const { CPU } = require(path.join(lib.REPO, 'kit/cpu/cpu6502.js'));
const { PortChips } = require(path.join(lib.REPO, 'kit/c64/lockstep.js'));
const standin = require('./standin.js');
const { loadPort } = require('./port.js');
const SW = loadPort();
const N = globalThis.SWNames;

function chips(s, colour) {
  const c = new PortChips();
  c.vic.set(s.vic.slice(0, 0x40)); c.colour.set(colour);
  c.game = { keys: new Set(), joy: 0x1F, joy1: 0x1F, cpu: { cycles: 0 } };
  return c;
}
const io = c => ({ read: a => c.ioRead(a & 0xFFFF), write: (a, v) => c.ioWrite(a & 0xFFFF, v & 255) });
const hex = lib.hex;

const areas = process.argv[2] ? process.argv[2].split(',').map(Number) : Array.from({ length: 18 }, (_, i) => i);
const past = +(process.argv[3] || 40);
let bad = 0;
const st = lib.readState(lib.states('area-00-')[0]);
const ram = new Uint8Array(Buffer.from(st.ram, 'base64')), colour = new Uint8Array(Buffer.from(st.colour, 'base64'));
for (const area of areas) {
  // the game
  const MA = ram.slice(), cA = chips(st, colour), ioA = io(cA);
  const cpu = new CPU(MA, { port: { dir: 0x2F, data: 0x35 }, io: ioA });
  const call = (a, regs = {}) => { cpu.setRegs(Object.assign({ d: 0 }, regs)); cpu.sp = 0xFF; cpu.call(a, {}, { maxSteps: 5e6 }); };
  // the port
  const MB = ram.slice(), cB = chips(st, colour);
  MB[0] = 0x2F; MB[1] = 0x35;
  const P = SW.makePort(MB, Object.assign(io(cB), { colourRead: i => cB.colour[i & 0x3FF] }));
  standin.install(P);
  const differs = () => {
    const out = [];
    for (let a = 2; a < 65536; a++) if (a >= 0x200 || a < 0x100) if (MA[a] !== MB[a]) { out.push(hex(a) + ' game ' + MA[a] + ' port ' + MB[a]); if (out.length > 6) break; }
    for (let i = 0; i < 0x400; i++) if ((cA.colour[i] & 15) !== (cB.colour[i] & 15)) { out.push('colour ' + hex(0xD800 + i)); break; }
    return out;
  };
  call(N.area_start, { a: area });
  P.area_start({ a: area });
  let d = differs(), cols = 40;
  // to the area's end and past it, as scroll_flip builds a column and moves the ground
  const end = (MA[0xAA] | MA[0xAB] << 8) + past;
  let spawns = 0;
  const f = P.fig_spawn;
  P.fig_spawn = function (r) { spawns++; return f.call(this, r); };
  while (!d.length && (MA[0xA8] | MA[0xA9] << 8) < end) {
    for (let x = 1; x < 4; x++) MA[0x62 + x] = MB[0x62 + x] = 0;
    call(N.column_build); call(N.ground_shift);
    P.column_build(); P.ground_shift();
    cols++;
    d = differs();
  }
  console.log((d.length ? 'FAIL ' : 'ok   ') + 'area ' + area + ': ' + cols + ' columns (' + spawns + ' figures started)' + (d.length ? ', at column ' + cols + ': ' + d.join(', ') : ': identical'));
  if (d.length) bad++;
}
process.exitCode = bad ? 1 : 0;
