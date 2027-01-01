'use strict';
// The page's pacing, measured on the game: the tests' players (test/lockstep.js, with its forced
// sessions) on the kit's C64, each instruction's cycles put down to the port's function for the
// routine that holds it. The cycles the video chip takes are left out, and so are the turns of the
// loops that wait (POLL), since the page's clock adds both as they come. The handlers and what counts
// its own cycles (P.TIMED, src/g-irq.js) have no row.
// Writes cost.json: each function's mean cycles a call, { call: { name: cycles } }. A call is the
// port's, as the lockstep counts them. The sessions are shared out among four workers.
//   node time-routines.js [out.json] [frames a session, default 900]
const fs = require('fs');
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const { run, KINDS } = require('../test/lockstep.js');
const { loadPort } = require('../test/port.js');
const F = loadPort(), P = F.makePort(new Uint8Array(65536), {});
const add = (m, k, v) => m.set(k, (m.get(k) || 0) + v);

// where the port has a function for a part of one of the listing's routines: the address from which
// the code is its, up to the next one here or the next routine the port has. CALLER: whoever called
const CALLER = '<';
const PARTS = {
  0x3CA0: 'cover_letters', 0x3C42: 'uncover_letters', 0x5174: 'uncover_picture', 0x5223: 'cover_picture',
  0x5280: 'run_road_command', 0x52BE: 'first_rows', 0x52E9: 'road_put_strip', 0x4B44: CALLER,
  0x16DD: 'background_step', 0x46EA: 'step_logo_colours', 0x485A: 'take_new_list', 0x4880: 'list_sprite',
  0x3E3B: 'read_tiles', 0x3E5C: 'draw_road', 0x3E79: 'read_tiles', 0x3EA1: 'draw_tile_row',
};
// the loop of play's wait for the next step, the wait for a frame, and the two for a line of the beam
const POLL = new Set();
for (const [a, b] of [[0x13EB, 0x13EF], [0x4999, 0x499D], [0x1536, 0x1539], [0x50C5, 0x50CA]]) for (let x = a; x <= b; x++) POLL.add(x);

// loops that run as long as their screen does: a call's cost says nothing, and a turn's is small
const LOOPS = new Set(['play_loop', 'title_loop', 'name_entry_loop', 'pause_game', 'ending_colour_bars', 'drive_ending_car']);

function measure(kinds, frames) {
  const L = require('../../listing.json');
  const owner = new Array(65536).fill(null), marks = new Map(), own = new Map(), calls = new Map();
  for (const i of L.index) {
    // the sound driver's three copies of a voice's routine are one function in the port, and so are the
    // four of a row of tiles
    const one = i.n.replace(/_[0-3]$/, '');
    if (typeof P[i.n] === 'function') marks.set(i.a, i.n); else if (typeof P[one] === 'function') marks.set(i.a, one);
  }
  for (const [a, n] of Object.entries(PARTS)) marks.set(+a, n);
  let now = null, last = null;
  const code = new Set(L.records.filter(r => r.t === 'code').map(r => r.a));
  for (let a = 0; a < 65536; a++) { if (marks.has(a)) now = marks.get(a); if (code.has(a)) owner[a] = now; }
  for (const kind of kinds) {
    const out = run({ kind, seed: 5, frames, prepare(m) {
      let stolen = 0;
      const dma = m.dmaCatchUp, st = m.cpu.step;
      m.dmaCatchUp = function () { const c = this.cpu.cycles; dma.call(this); stolen += this.cpu.cycles - c; };
      m.cpu.step = function () {
        const a = this.pc, c = this.cycles, s = stolen, r = st.apply(this, arguments);
        const who = owner[a] === CALLER ? last : owner[a];
        last = who;
        if (!POLL.has(a) && who) add(own, who, this.cycles - c - (stolen - s));
        return r;
      };
    }, count: n => add(calls, n, 1) });
    if (!out.res.ok) throw new Error(kind + ' is out of step');
  }
  return { own: [...own], calls: [...calls] };
}
if (!isMainThread) parentPort.postMessage(measure(workerData.kinds, workerData.frames));
else {
  const frames = +(process.argv[3] || 900), t0 = Date.now(), own = new Map(), calls = new Map();
  const shares = [0, 1, 2, 3].map(i => KINDS.filter((k, n) => n % 4 === i));
  Promise.all(shares.map(kinds => new Promise((ok, no) => new Worker(__filename, { workerData: { kinds, frames } }).on('message', ok).on('error', no)))).then(all => {
    for (const r of all) { for (const [k, v] of r.own) add(own, k, v); for (const [k, v] of r.calls) add(calls, k, v); }
    const model = { call: {} };
    for (const [n, c] of [...own].sort((a, b) => b[1] - a[1])) {
      if (P.TIMED.has(n) || LOOPS.has(n)) continue;
      if (!calls.get(n)) { console.log('NOTE: ' + n + ' ran ' + c + ' cycles in the game and was never called in the port'); continue; }
      model.call[n] = Math.round(c / calls.get(n) * 10) / 10;
    }
    console.log('called in the port, with no cycles of their own: ' + [...calls.keys()].filter(n => !own.get(n) && !P.TIMED.has(n)).join(', '));
    for (const n of P.TIMED) if (own.get(n)) console.log('timed ' + n.padEnd(24) + ' ' + (own.get(n) / (calls.get(n) || 1)).toFixed(1));
    console.log(Object.entries(model.call).sort((a, b) => b[1] - a[1]).slice(0, 40).map(([n, c]) => n + ' ' + c).join(', '));
    console.log(((Date.now() - t0) / 1000).toFixed(0) + ' s');
    if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(model) + '\n');
  });
}
