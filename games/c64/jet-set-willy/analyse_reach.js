// Which places in one room can Willy stand on, and which of its items can he take?
// Runs the game's own code, from the committed listing, on the kit's C64 model, breadth first over
// the places he stands: from each, walk left, walk right, jump left, jump right and jump straight up,
// and keep every place he comes to rest without dying or leaving the room. The room's guardians are
// removed (GUARDS=1 keeps them), so only the room's cells stand in his way. Each start is a column and
// a height in pixels ($4F, $1C), patched into the initialiser at $2CC7 and $2CCD; the room goes in $2CC1.
//   node analyse_reach.js <room> <col>,<height> [<col>,<height> ...]
// The Wine Cellar, from every way into it (facts.md, "Mechanics"):
//   node analyse_reach.js 48 0,0 0,24 3,24 11,0 12,0 13,0 14,0 15,0 16,0 20,0 22,0 25,0 28,72 30,88
'use strict';
const { game } = require('../../../kit/scripts/port_check.js');
const { Machine, KEY } = require('../../../kit/c64/machine.js');
const g = game(__dirname);
class JSWMachine extends Machine {
  constructor(o) { super(Object.assign({ collide: true }, o)); this.setup(); }
  setup() { this.hooks[0xFFD2] = (c) => { c.cycles += 40; c.rts(); }; }
  static restore(s, o) { const m = Machine.restore(s, o); Object.setPrototypeOf(m, JSWMachine.prototype); m.setup(); return m; }
}
const ROOM = +process.argv[2];
const starts = process.argv.slice(3).map(s => s.split(',').map(Number));
const NOGUARD = !process.env.GUARDS;
const LEFT = 4, RIGHT = 8, FIRE = 16;
const recAddr = n => n < 30 ? 0xB000 + 256 * n : 0xE000 + 256 * (n - 30);
const itemsOf = (R) => { const out = []; for (let p = 0x22C3; p < 0x2403; p += 4) if (R[p] === ROOM) out.push(p); return out; };

function boot(col, h) {
  const ram = g.listing().ram.slice();
  ram[0x2CC1] = ROOM; ram[0x2CC7] = col; ram[0x2CCD] = h;
  if (NOGUARD) ram[recAddr(ROOM) + 0xE1] = 0;
  const m = new JSWMachine({ ram, pc: 0x080D, passAt: 0x30FF, dma: false });
  const R = m.ram;
  // title: hold Return until the game's interrupt is in
  m.keys.add(KEY.RETURN);
  m.runUntilPass(mm => mm.ram[0x0315] === 0x33, 4000);
  m.keys.clear();
  m.runPasses(60);
  return m;
}
const key = R => [R[0x0E], R[0x4F], R[0x32], R[0x1C], R[0x33]].join(',');
const stable = R => R[0x33] === 0;
// Run one action until Willy stands still again; returns 'ok', 'dead', 'exit:<room>' or 'timeout'.
function act(m, input, maxPasses = 900) {
  const R = m.ram, lives = R[0x41], start = { col: R[0x4F], cnt: R[0x32], st: R[0x33] };
  let moved = false, leftGround = false;
  for (let i = 0; i < maxPasses; i++) {
    m.joy = 0x1F & ~input(i, R, moved, leftGround);
    m.runPasses(1, 50);
    if (R[0x41] !== lives) return 'dead';
    if (R[0x0E] !== ROOM) return 'exit:' + R[0x0E];
    if (R[0x4F] !== start.col || R[0x32] !== start.cnt) moved = true;
    if (R[0x33] !== 0) leftGround = true;
    if ((moved || leftGround) && stable(R)) {
      // let him settle: 14 passes with no input
      m.joy = 0x1F;
      m.runPasses(14, 50);
      if (R[0x41] !== lives) return 'dead';
      if (R[0x0E] !== ROOM) return 'exit:' + R[0x0E];
      if (stable(R)) return 'ok';
    }
  }
  return 'timeout';
}
const ACTIONS = {
  L: (i, R, moved) => moved ? 0 : LEFT,
  R: (i, R, moved) => moved ? 0 : RIGHT,
  JL: (i, R, moved, lg) => lg ? 0 : LEFT | FIRE,
  JR: (i, R, moved, lg) => lg ? 0 : RIGHT | FIRE,
  JU: (i, R, moved, lg) => lg ? 0 : FIRE,
};
const seen = new Map(), taken = new Set(), exits = new Set();
let queue = [];
for (const [c, h] of starts) {
  const m = boot(c, h);
  const R = m.ram;
  for (const p of itemsOf(R)) if (R[p + 3]) taken.add(p);
  if (R[0x0E] !== ROOM) { console.log('start left the room', c, h); continue; }
  const k = key(R); if (!seen.has(k)) { seen.set(k, 'start'); queue.push(m.save()); }
  console.log('start', c, h, '->', k);
}
let steps = 0;
while (queue.length) {
  const s = queue.shift();
  for (const [name, fn] of Object.entries(ACTIONS)) {
    const m = JSWMachine.restore(s), R = m.ram;
    const from = key(R);
    const why = act(m, fn);
    steps++;
    for (const p of itemsOf(R)) if (R[p + 3] && !taken.has(p)) { taken.add(p); console.log('item', p.toString(16), 'col', R[p + 1], 'row', R[p + 2], 'taken going', name, 'from', from); }
    if (why.startsWith('exit')) { exits.add(why + ' from ' + from + ' ' + name); continue; }
    if (why !== 'ok') continue;
    const k = key(R);
    if (!seen.has(k)) { seen.set(k, from + ' ' + name); queue.push(m.save()); }
  }
  if (steps % 40 === 0) console.log('steps', steps, 'seen', seen.size, 'queue', queue.length);
}
console.log('standing places', seen.size);
const places = [...seen.keys()].map(k => k.split(',').map(Number)).sort((a, b) => a[3] - b[3] || a[1] - b[1]);
const byH = {}; for (const p of places) (byH[p[3]] = byH[p[3]] || new Set()).add(p[1]);
for (const h of Object.keys(byH).sort((a, b) => a - b)) console.log('height', h, 'row', h >> 3, 'columns', [...byH[h]].sort((a, b) => a - b).join(' '));
const R0 = g.listing().ram;
for (let p = 0x22C3; p < 0x2403; p += 4) if (R0[p] === ROOM) console.log('item', p.toString(16), 'col', R0[p + 1], 'row', R0[p + 2], taken.has(p) ? 'TAKEN' : 'not taken');
console.log('exits', [...exits].slice(0, 20).join('\n'));
