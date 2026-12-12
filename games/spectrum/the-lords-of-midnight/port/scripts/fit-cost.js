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
const read = files => files.flatMap(f => fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)));
const rows = read(args);
if (!rows.length) { console.log('usage: node fit-cost.js rows.jsonl [...] [--check other.jsonl ...] [--out cost.json]'); process.exit(2); }

const fit = perCall(rows);
let irqs = 0, irqT = 0;
for (const r of rows) { irqs += r.irqs || 0; irqT += r.irqTstates || 0; }
const cost = { call: fit.call, irq: irqs ? Math.round(irqT / irqs) : 0 };
console.log(Object.keys(cost.call).length + ' routines costed; ' + (fit.share * 100).toFixed(2) + ' % of the cycles uncharged' +
  (Object.keys(fit.uncharged).length ? ' (' + Object.entries(fit.uncharged).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => k + ' ' + v).join(', ') + ')' : '') +
  '; the interrupt ' + cost.irq + ' T-states');

// a stretch as the page counts it: each call at its cost
const predict = r => { let t = 0; for (const [k, v] of Object.entries(r.calls || {})) t += (cost.call[k] || 0) * v; return t; };
function check(name, rs) {
  let game = 0, page = 0;
  const big = [];
  const kinds = {};
  for (const r of rs) {
    const p = predict(r);
    game += r.tstates; page += p;
    const k = r.tstates > 200000 ? 'long' : r.tstates > 2000 ? 'medium' : 'poll';
    const s = kinds[k] || (kinds[k] = { n: 0, game: 0, page: 0 });
    s.n++; s.game += r.tstates; s.page += p;
    if (r.tstates > 200000) big.push(p / r.tstates);
  }
  big.sort((a, b) => a - b);
  const q = f => big.length ? big[Math.min(big.length - 1, Math.floor(f * big.length))].toFixed(3) : '-';
  console.log(name + ': ' + rs.length + ' stretches; the page ' + (page / game).toFixed(4) + ' of the game\'s time; ' +
    Object.entries(kinds).map(([k, s]) => k + ' ' + s.n + ' at ' + (s.page / s.game).toFixed(3)).join(', ') +
    '; the long ones, page / game: min ' + q(0) + ', median ' + q(0.5) + ', max ' + q(0.999));
  return page / game;
}
check('fitted on', rows);
for (const f of checkFiles) check(path.basename(f), read([f]));
if (OUT) { fs.writeFileSync(OUT, JSON.stringify(cost, null, 0) + '\n'); console.log('wrote ' + OUT); }
