'use strict';
// The page's pacing, measured on the game: the test's players (test/lockstep.js, with its forced
// sessions) on the kit's C64, each instruction's cycles put down to the port's routine it belongs
// to. A routine's own cycles are those from its label to its RTS, the routines it calls left out: a
// JSR to a label of the port's begins one, a jump or a branch to another at the same depth of the
// stack moves on to that one, and the stack climbing above where one began ends it. The cycles the
// video chip takes are left out, and so are the turns of the loops that wait, since the page's clock
// adds both as they come. HANDLERS count their own (P.tick), so they have no row.
// Writes cost.json: a byte drawn through a pointer (drawn), by least squares over the drawing of the
// road and of what crosses it, and with those left out each routine's mean cycles a call (call) and
// the main program's own between two checkpoints (seg), the generators' cycles among them. It prints how many turns a frame has of the
// two loops that count turns on lines 0 and 256, for page/runtime.js.
//   node time-routines.js [out.json] [frames a session, default 7000]
const fs = require('fs');
const { SESSIONS } = require('../test/lockstep.js');
const lib = require('../test/lib.js');
const { loadPort } = require('../test/port.js');
const F = loadPort(), P = F.makePort(new Uint8Array(65536), {});
const isGen = name => typeof P[name] === 'function' && P[name].constructor.name === 'GeneratorFunction';
const at = new Map();
for (const [name, a] of Object.entries(lib.ROUTINES)) if (typeof P[name] === 'function' && !at.has(a)) at.set(a, name);
at.delete(lib.ROUTINES.name_fire_released);     // the name's loop jumps in and out of it
const HANDLERS = new Set([...Object.values(P.IRQS), 'place_sprites_lower', 'ack_raster_irq', 'irq_return', 'irq_entry_hook']);
const POLL = new Set();
for (const [a, b] of [[0x0933, 0x0940], [0x0946, 0x0957], [0xC0F7, 0xC0FD], [0xF399, 0xF39F], [0x3962, 0x3966], [0x3C7F, 0x3C83], [0x8014, 0x8018], [0x8869, 0x886D], [0xF947, 0xF94B]]) for (let i = a; i <= b; i++) POLL.add(i);
const CP = new Set(F.CHECKPOINTS);
const own = new Map(), bytes = new Map(), segBytes = new Map(), pool = new Map(), times = new Map(), longest = new Map(), seg = new Map();
const add = (m, k, v) => m.set(k, (m.get(k) || 0) + v);
const turns = { fire: [0, 0], short: [0, 0] };

// the sums a routine's straight line needs
const sample = (k, n, c) => { if (!pool.has(k)) pool.set(k, [0, 0, 0, 0, 0]); const p = pool.get(k); p[0]++; p[1] += n; p[2] += c; p[3] += n * n; p[4] += n * c; };
// the stores through a pointer, a fill's counted twice (g-structures.js)
const L = JSON.parse(fs.readFileSync(lib.GAME + '/listing.json', 'utf8')), STORE = new Map();
for (const r of L.records) if (r.t === 'code' && r.b[0] === 0x91 && r.a > 0x2830 && !(r.a >= 0xF70E && r.a < 0xF750)) STORE.set(r.a, [0xF858, 0xF8CF, 0xFD40, 0xFDC0, 0xFE93].some(a => Math.abs(a - r.a) < 4) ? 2 : 1);
function watch(m) {
  let stack = [], last = m.cpu.cycles, stolen = 0, seen = 0, entry = 0, lastCp = null, segOwn = 0, segN = 0, prev = -1;
  const inIrq = () => stack.some(f => f.irq);
  const close = f => { add(own, f.name, f.c); add(bytes, f.name, f.n || 0); if (f.n) sample(f.name, f.n, f.c); if (!(longest.get(f.name) >= f.c)) longest.set(f.name, f.c); };
  const dma = m.dmaCatchUp;
  m.dmaCatchUp = function () { const c = this.cpu.cycles; dma.call(this); stolen += this.cpu.cycles - c; };
  const take = m.take;
  m.take = function (v) { const c = this.cpu.cycles; take.call(this, v); entry += this.cpu.cycles - c; };
  return a => {
    const cpu = m.cpu, sp = cpu.sp;
    let top = stack[stack.length - 1] || null;
    const dt = cpu.cycles - last - (stolen - seen) - entry;
    last = cpu.cycles; seen = stolen;
    if (!POLL.has(prev)) { if (top) { top.c += dt; if (isGen(top.name) && !inIrq()) segOwn += dt; } else segOwn += dt; }
    prev = a;
    const st = STORE.get(a);
    if (st && !inIrq()) { if (top && !isGen(top.name)) top.n = (top.n || 0) + st; else segN += st; }
    if (a === 0xBF7E) stack = [];                  // the race's end, out of its interrupt
    if (a === 0x0953 || a === 0xC0FC) { const k = turns[a === 0x0953 ? 'fire' : 'short']; k[0]++; if (k[2] !== m.frames) { k[2] = m.frames; k[1]++; } }
    if (entry) {
      while (stack.length && stack[stack.length - 1].sp < sp) close(stack.pop());
      const f = { name: at.get(a) || 'irq', sp, c: entry, irq: true };
      stack.push(f); add(times, f.name, 1); entry = 0;
      return;
    }
    while (stack.length && stack[stack.length - 1].sp < sp) close(stack.pop());
    top = stack[stack.length - 1] || null;
    const name = at.get(a);
    if (name !== undefined && !(top && top.sp === sp && top.name === name)) {
      const irq = top ? top.irq : false;
      if (top && top.sp === sp) close(stack.pop());
      stack.push({ name, sp, c: 0, irq }); add(times, name, 1);
    }
    if (CP.has(a) && !inIrq()) {
      if (lastCp !== null) { const k = lastCp.toString(16) + '>' + a.toString(16); add(seg, k, segOwn); add(seg, '#' + k, 1); add(segBytes, k, segN); if (segN) sample(k, segN, segOwn); }
      lastCp = a; segOwn = segN = 0;
    }
  };
}
const frames = +(process.argv[3] || 7000), t0 = Date.now();
for (const [kind, S] of Object.entries(SESSIONS)) {
  const m = lib.boot(), on = watch(m), go = m.cpu.run, play = lib.player(S.how, 5), v = lib.view(m), r = lib.rng(162);
  m.cpu.run = function (q) {
    const other = q && q.executed;
    return go.call(this, Object.assign({}, q, { executed: new Proxy({}, { set(t, k, x) { on(+k); if (other) other[k] = x; return true; } }) }));
  };
  let n = 0;
  m.onPass = mm => { if (S.force) S.force((a, x) => { mm.ram[a] = x; }, mm.ram, r, n++); };
  for (let f = 0; f < (/clean|tour/.test(kind) ? 2.6 : 1) * frames; f++) { play(v); m.runFrames(1); }
  console.log(kind, m.passes + ' passes, ' + ((Date.now() - t0) / 1000).toFixed(0) + ' s');
}
let up = 0, down = 0;
for (const [, [n, x, y, xx, xy]] of pool) { up += xy - x * y / n; down += xx - x * x / n; }
const drawn = up / down;
console.log('a byte drawn: ' + drawn.toFixed(2) + ' cycles');
const model = { call: {}, seg: {}, drawn: Math.round(drawn * 100) / 100 }, r1 = v => Math.round(v * 10) / 10;
for (const [name, c] of own) {
  if (isGen(name) || HANDLERS.has(name) || name === 'irq') continue;
  const mean = (c - drawn * (bytes.get(name) || 0)) / times.get(name);
  model.call[name] = r1(mean);
  if (longest.get(name) - mean > 1500) console.log('NOTE: ' + name + ': mean ' + mean.toFixed(0) + ', longest ' + longest.get(name));
}
for (const [k, c] of seg) if (k[0] !== '#') model.seg[k] = r1((c - drawn * (segBytes.get(k) || 0)) / seg.get('#' + k));
const top = [...own].sort((a, b) => b[1] - a[1]).slice(0, 25);
for (const [n, c] of top) console.log(n.padEnd(30) + times.get(n) + ' times, mean ' + (c / times.get(n)).toFixed(1) + ', longest ' + longest.get(n));
console.log('turns a frame: fire ' + (turns.fire[0] / turns.fire[1]).toFixed(2) + ', short ' + (turns.short[0] / turns.short[1]).toFixed(2));
console.log(Object.keys(model.seg).length + ' stretches, ' + ((Date.now() - t0) / 1000).toFixed(0) + ' s');
if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(model) + '\n');
