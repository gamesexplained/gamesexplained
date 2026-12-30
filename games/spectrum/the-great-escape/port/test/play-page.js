'use strict';
// The Play page's machine, for the tests that record play from it (test_walk.js, test_solution.js):
// play.html's own blocks run in node, from the loader's hand-over, with Kempston chosen and the
// game started.
//   const { playPage, encode } = require('./port/test/play-page.js');
//   const pp = playPage(g, { at(cp, M) {}, joy() {} })   g from kit/scripts/port_check.js's game();
//        at is called at each checkpoint of the port, joy gives the Kempston interface's bits at
//        each read of it once the game is under way
//   pp.run(frames, keys)
//   encode(passes, SETS) turns [{ room, wx, wy, half, lines, people, poke }] into the bytes that
//        tgPlay (port/page/walk.js) reads, base64
let loaded = false;
function playPage(g, o) {
  globalThis.window = globalThis;                  // the page's scripts hand over on window
  const page = g.read('play.html');
  if (!loaded) for (const m of page.matchAll(/^\/\* (port\/\S+\.js) \*\/$/gm)) if (m[1] !== 'port/page/wide.js') g.run('play.html', m[1], 'TGE');
  loaded = true;
  const cost = JSON.parse(/^window\.TG_COST = ([\s\S]*?);\n<\/script>/m.exec(page)[1]);
  const data = JSON.parse(/<script type="application\/json" id="tg-data">([^<]*)<\/script>/.exec(page)[1]);
  const rt = globalThis.TGPage.create({ data, cost });
  rt.restore(data, P => (function* () { for (const y of P.start()) { if (y && y.cp !== undefined && o.at) o.at(y.cp, rt.M); yield y; } })(), 0xF068);
  const run = (n, keys = []) => { rt.input.keys = new Set(keys); for (let i = 0; i < n; i++) rt.runFrame(); };
  run(100); run(10, ['2']); run(30);
  if (o.joy) Object.defineProperty(rt.input, 'joy', { get: o.joy });
  run(10, ['0']);
  return { rt, run };
}
function encode(passes, SETS) {
  const moves = [], views = [], body = [], w = v => body.push(v & 0xFF, v >> 8);
  const index = (list, m) => { const k = m.join(); let i = list.findIndex(x => x.join() === k); if (i < 0) i = list.push(m) - 1; return i; };
  let s = { room: 0, wx: 0, wy: 0, half: 0, lines: 0, people: Array(8).fill(null) }, same = 0, first = true;
  const end = () => { if (first) return; if (same <= 25) body.push(230 + same); else { body.push(229); w(same); } same = 0; };
  const small = (a, b) => a && b && a.set === b.set && Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y), Math.abs(a.h - b.h)) < 9;
  for (const n of passes) {
    const op = [], put = (...v) => op.push(...v);
    if (n.room !== s.room || Math.abs(n.wx - s.wx) > 1 || Math.abs(n.wy - s.wy) > 1) put(227, n.room, n.wx, n.wy, n.half << 7 | n.lines);
    else if (n.wx !== s.wx || n.wy !== s.wy || n.half !== s.half || n.lines !== s.lines) put(224, index(views, [n.wx - s.wx, n.wy - s.wy, n.half, n.lines]));
    for (const [a, v] of n.poke || []) put(228, a & 0xFF, a >> 8, v);
    n.people.forEach((p, k) => {
      const q = s.people[k];
      if (JSON.stringify(p) === JSON.stringify(q)) return;
      if (!p) return put(226, k);
      const m = small(q, p) ? index(moves, [p.frame, p.x - q.x, p.y - q.y, p.h - q.h]) : 28;
      if (m < 28) put(k * 28 + m);
      else put(225, k, SETS.indexOf(p.set), p.frame, p.x & 0xFF, p.x >> 8, p.y & 0xFF, p.y >> 8, p.h);
    });
    if (op.length || first) { end(); body.push(...op); first = false; } else same++;
    s = n;
  }
  end();
  if (moves.length > 28) moves.length = 28;
  return Buffer.from([moves.length, views.length, ...moves.flat().map(v => v & 0xFF), ...views.flat().map(v => v & 0xFF), ...body]).toString('base64');
}
module.exports = { playPage, encode };
