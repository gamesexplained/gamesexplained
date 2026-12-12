'use strict';
// The Play page's pacing (cost.json), from the rows time-stretches.js wrote: what each of the port's
// routines costs the game a call, measured (kit/cpu/profile.js, perCall: each routine's own
// T-states over the sessions, shared over the port's calls of it), and what the frame interrupt
// costs, on average. Then the check: each stretch's T-states as the page will count them against
// the game's, over the rows given (fit on some sessions, check on others).
//   node fit-cost.js rows.jsonl [more.jsonl ...] [--check other.jsonl ...] [--out cost.json]
const fs = require('fs'), path = require('path');
const lib = require('../test/lib.js');
const { perCall } = require(path.join(lib.ROOT, 'kit/cpu/profile.js'));

const args = process.argv.slice(2);
const oi = args.indexOf('--out');
const OUT = oi >= 0 ? args.splice(oi, 2)[1] : null;
const ci = args.indexOf('--check');
const checkFiles = ci >= 0 ? args.splice(ci).slice(1) : [];
// the rows run to millions (a stretch for each look at the keyboard): read a line at a time
function each(file, f) {
  const fd = fs.openSync(file, 'r'), buf = Buffer.alloc(1 << 22);
  let rest = '', n;
  while ((n = fs.readSync(fd, buf, 0, buf.length, null)) > 0) {
    const lines = (rest + buf.toString('utf8', 0, n)).split('\n');
    rest = lines.pop();
    for (const l of lines) if (l) f(JSON.parse(l));
  }
  if (rest) f(JSON.parse(rest));
  fs.closeSync(fd);
}
if (!args.length) { console.log('usage: node fit-cost.js rows.jsonl [...] [--check other.jsonl ...] [--out cost.json]'); process.exit(2); }
// perCall sums each routine's own cycles and its calls over the rows: one row of the sums is the same
const sum = { self: {}, calls: {} };
let irqs = 0, irqT = 0;
for (const file of args) each(file, r => {
  for (const [k, v] of Object.entries(r.self || {})) sum.self[k] = (sum.self[k] || 0) + v;
  for (const [k, v] of Object.entries(r.calls || {})) sum.calls[k] = (sum.calls[k] || 0) + v;
  irqs += r.irqs || 0; irqT += r.irqTstates || 0;
});
const fit = perCall([sum]);
const cost = { call: fit.call, irq: irqs ? Math.round(irqT / irqs) : 0 };
// Entries the profile cannot see, because they have no label of their own:
// - think_show ($6381) is the tail of think ($637B): the profile gives its cycles to think. think's
//   own code before $6381 is two CALLs (load_current, courage), 34 T-states; the rest of think's
//   cycles belong to think_show, over all its calls (from think and from the choose page).
// - sa_bytes and ld_bytes are the ROM's tape routines: the page's cassette takes no time
//   (page/differences.html), and the rows were measured with the tape trapped, so they cost nothing.
if (sum.calls.think && sum.calls.think_show) {
  cost.call.think_show = +((sum.self.think - 34 * sum.calls.think) / sum.calls.think_show).toFixed(1);
  cost.call.think = 34;
}
cost.call.sa_bytes = 0; cost.call.ld_bytes = 0;
console.log(Object.keys(cost.call).length + ' routines costed; ' + (fit.share * 100).toFixed(2) + ' % of the cycles uncharged' +
  (Object.keys(fit.uncharged).length ? ' (' + Object.entries(fit.uncharged).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => k + ' ' + v).join(', ') + ')' : '') +
  '; the interrupt ' + cost.irq + ' T-states');

// a stretch as the page counts it: each call at its cost
const predict = r => { let t = 0; for (const [k, v] of Object.entries(r.calls || {})) t += (cost.call[k] || 0) * v; return t; };
function check(name, files) {
  let game = 0, page = 0, n = 0;
  const big = [];
  const kinds = {};
  for (const file of files) each(file, r => {
    const p = predict(r);
    n++; game += r.tstates; page += p;
    const k = r.tstates > 200000 ? 'long' : r.tstates > 2000 ? 'medium' : 'poll';
    const s = kinds[k] || (kinds[k] = { n: 0, game: 0, page: 0 });
    s.n++; s.game += r.tstates; s.page += p;
    if (r.tstates > 200000) big.push(p / r.tstates);
  });
  big.sort((a, b) => a - b);
  const q = f => big.length ? big[Math.min(big.length - 1, Math.floor(f * big.length))].toFixed(3) : '-';
  console.log(name + ': ' + n + ' stretches; the page ' + (page / game).toFixed(4) + ' of the game\'s time; ' +
    Object.entries(kinds).map(([k, s]) => k + ' ' + s.n + ' at ' + (s.page / s.game).toFixed(3)).join(', ') +
    '; the long ones, page / game: min ' + q(0) + ', median ' + q(0.5) + ', max ' + q(0.999));
  return page / game;
}
check('fitted on', args);
for (const f of checkFiles) check(path.basename(f), [f]);
if (OUT) { fs.writeFileSync(OUT, JSON.stringify(cost, null, 0) + '\n'); console.log('wrote ' + OUT); }
