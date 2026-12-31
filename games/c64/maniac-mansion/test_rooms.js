'use strict';
// Holds the Maps tab's room decoder (the mm-room block of levels.html) against the game's own
// decoder, decode_start ($0104) and decode_byte ($0122), run in the kit's 6502 simulator on the
// listing's memory: every byte of every stream the page carries, each room's character set, its
// characters, colours, mask and mask characters, and every object's picture. Then puts the porch
// together from the pages' own parts, room 1 with its objects as the frame on the Graphics tab had
// them and Dave from his costume, and compares it with that frame, recorded in the emulator, pixel
// by pixel. Only the pointer may differ.
const path = require('path');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const g = game(__dirname);
g.sameBlock('mm-room');
const { mmDecoder, mmBytes, mmRoomCells, mmRoomPixels } = g.run('levels.html', 'mm-room', 'mmDecoder', 'mmBytes', 'mmRoomCells', 'mmRoomPixels');
g.lib('cpu6502');
g.lib('c64');
const C64Cpu = globalThis.C64Cpu;
const L = g.listing('parts/main/listing.json');
const data = (page, id) => {
  const m = new RegExp(`<script type="application/json" id="${id}">([\\s\\S]*?)</script>`).exec(g.read(page));
  if (!m) throw new Error(`${page} has no ${id}`);
  return JSON.parse(m[1]);
};
const ROOMS = data('levels.html', 'mm-rooms');
if (ROOMS.length !== 52) throw new Error(`levels.html carries ${ROOMS.length} rooms, not 52`);
if (JSON.stringify(ROOMS.find((r) => r.n === 10)) !== JSON.stringify(data('graphics.html', 'mm-hall-data'))) throw new Error('the hall on graphics.html is not the one on levels.html');

// The scenes on the other pages carry copies of these rooms and of the costumes: each stream is one
// that is checked here or in test_costumes.js.
const COST = data('graphics.html', 'mm-costumes');
for (const [page, id] of [['discoveries.html', 'mm-disc-rooms'], ['solution.html', 'mm-sol-rooms'], ['how-it-works.html', 'mm-map-rooms']]) {
  for (const r of data(page, id)) {
    const R = ROOMS.find((q) => q.n === r.n);
    for (const k of Object.keys(r)) if (k !== 'objs' && JSON.stringify(r[k]) !== JSON.stringify(R[k])) throw new Error(`${page}: room ${r.n} differs from levels.html in ${k}`);
    for (const o of r.objs) {
      const O = R.objs.find((q) => q[0] === o[0]);
      if (!O || (o[9] && o[9] !== O[9])) throw new Error(`${page}: room ${r.n} has an object ${o[0]} that levels.html lacks`);
    }
  }
  for (const c of data(page, 'mm-cast-data')) if (!COST.some((q) => q.b === c.b)) throw new Error(`${page}: costume ${c.n} differs from the one on graphics.html`);
}

const AT = 0x8000;                       // where the stream is put: RAM, clear of the decoder's page and zero page
let streams = 0, bytes = 0;
function check(what, s, n, from) {
  const b = mmBytes(s), mem = L.ram.slice();
  mem.set(b, AT);
  const cpu = new C64Cpu.CPU(mem, { port: 0x35, io: { read(a) { throw new Error(`read $${a.toString(16)}`); }, write(a) { throw new Error(`write $${a.toString(16)}`); } } });
  const at = AT + (from || 0);
  mem[0x27] = at & 255; mem[0x28] = at >> 8;
  cpu.call(0x0104, {}, { maxSteps: 100 });
  const d = mmDecoder(b, from || 0);
  for (let i = 0; i < n; i++) {
    cpu.call(0x0122, { y: i & 255 }, { maxSteps: 200 });
    const want = cpu.a, got = d();
    if (want !== got) throw new Error(`${what}: byte ${i} of ${n} is $${got.toString(16)} on the page and $${want.toString(16)} from decode_byte`);
    if (cpu.y !== (i & 255)) throw new Error(`${what}: decode_byte changed Y`);
  }
  const used = (mem[0x27] | mem[0x28] << 8) - at;
  if (used > b.length - (from || 0)) throw new Error(`${what}: decode_byte read ${used} bytes, past the ${b.length} the page carries`);
  streams++; bytes += n;
}
for (const R of ROOMS) {
  const n = R.w * R.h;
  check(`room ${R.n} character set`, R.cs, 2048);
  check(`room ${R.n} characters`, R.pic, n);
  check(`room ${R.n} colours`, R.col, n);
  check(`room ${R.n} mask`, R.mask, n);
  check(`room ${R.n} mask characters`, R.mch, R.mn, 2);
  for (const o of R.objs) if (o[4] && o[5] && o[9]) check(`room ${R.n} object ${o[0]}`, o[9], 3 * o[4] * o[5]);
}
console.log(`mm-room: ${streams} streams, ${bytes.toLocaleString('en')} bytes, decoded as decode_byte decodes them`);


const F = data('graphics.html', 'mm-frame-data'), S = F.scene;
const P = g.run('graphics.html', 'mm-costume', 'mmActorState', 'mmDrawLimbs');
const R = ROOMS.find((r) => r.n === S.room);
const pic = mmRoomPixels(mmRoomCells(R, R.objs.map((o) => S.drawn.includes(o[0]))), R);
const cost = data('graphics.html', 'mm-costumes').find((c) => c.n === S.actor.n), st = P.mmActorState();
for (const k of ['frame', 'start', 'mirror']) st[k].set(S.actor[k]);
const col = P.mmDrawLimbs(mmBytes(cost.b), st, S.actor.foot);
const f = globalThis.C64.renderFrame(F), TOP = 44, LEFT = 32;
let same = 0;
const off = [];
for (let y = 0; y < R.h * 8; y++) for (let x = 0; x < 320; x++) {
  let v = pic.px[y * pic.w + S.left * 8 + x];
  const sx = x - (S.actor.x - S.left) * 8, r = y + 1;
  if (sx >= 0 && sx < 24) { const q = (col[r * 3 + (sx >> 3)] >> (6 - (sx & 6))) & 3; if (q) v = [0, 10, cost.colour, 0][q]; }
  if (v === f.px[(y + TOP) * f.w + LEFT + x]) same++; else off.push([x, y]);
}
const w = Math.max(...off.map((p) => p[0])) - Math.min(...off.map((p) => p[0])), h = Math.max(...off.map((p) => p[1])) - Math.min(...off.map((p) => p[1]));
if (off.length > 70 || w > 23 || h > 20) throw new Error(`the porch: ${off.length} pixels differ from the frame, over ${w + 1} by ${h + 1}; only the pointer should`);
console.log(`the porch, drawn from the room and the costume: ${same.toLocaleString('en')} pixels as the emulator showed them, and ${off.length} under the pointer`);
