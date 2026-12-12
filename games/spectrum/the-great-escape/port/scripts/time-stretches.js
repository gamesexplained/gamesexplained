'use strict';
// The rows the Play page's pacing is fitted on (fit-cost.js): the whole port beside the game
// (../test/session.js), one row for each stretch between two checkpoints, with the game's
// T-states for it, the port's calls of each of its routines, and each routine's own T-states on
// the game, measured by kit/cpu/profile.js from the listing's labels (a label the port does not
// call gives its T-states to the routine it does call that the processor entered last). The game
// runs with the interrupts off, so there is nothing to take out. Also kept: the T-states the port
// yields as { tstates } (estimate: the menu's tune, the pause before the question) and those it
// hands its page through P.spend (spent, by the routine that spends them: the beeper's delay, the
// delay indoors), which the page's clock pays as they come; and the port's counts of the work
// inside its routines (P.N).
// Sessions: the hand-over through the menu into play ("start"), the moments of play in work/states
// whose names hold the filter (random keys), and the forced events of ../test/force.js ("force").
//   node time-stretches.js out.jsonl [passes] [start | state filter | force] [seed]
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../../../../..');
const { Profiler, routines } = require(path.join(ROOT, 'kit/cpu/profile.js'));
const session = require('../test/session.js');
const { SCRIPT } = require('../test/start.js');
const { SCENARIOS } = require('../test/force.js');
const GAME = path.join(__dirname, '../..');

const [out, passesArg, filter = 'start', seedArg] = process.argv.slice(2);
if (!out) { console.log('usage: node time-stretches.js out.jsonl [passes] [start | state filter | force] [seed]'); process.exit(2); }
const passes = +(passesArg || 300), seed = +(seedArg || 1);
const table = routines(path.join(GAME, 'listing.json'));

let sessions;
if (filter === 'start') sessions = [{ name: 'start', entry: true, passes, script: SCRIPT.flatMap(([at, k]) => [[at, [k]], [at + 8]]), random: { from: 1000, seed } }];
else if (filter === 'force') sessions = SCENARIOS;
else sessions = fs.readdirSync(path.join(GAME, 'work/states')).filter(f => f.endsWith('.json') && f.includes(filter)).sort()
  .map((f, i) => ({ name: f.replace(/\.json$/, ''), state: f.replace(/\.json$/, ''), passes, random: seed * 7919 + i }));

const rows = [];
for (const sc of sessions) {
  let prof = null, spent = {}, spender = [];
  const r = session.run(sc, {
    onPort(P, m) {
      prof = new Profiler({ machine: m, routines: table, port: P, inInterrupt: () => false });
      // the T-states the port hands its page, by the routine of the port's that spends them
      const spend = P.spend;
      P.spend = t => { const k = spender[spender.length - 1] || '?'; spent[k] = (spent[k] || 0) + t; return spend(t); };
      for (const k of ['beep', 'indoor_delay']) {
        const f = P[k];
        P[k] = function (...a) { spender.push(k); try { return f.apply(this, a); } finally { spender.pop(); } };
      }
    },
    timing(st, P) {
      const p = prof.take(), N = {};
      for (const [k, v] of Object.entries(P.N || {})) { if (v) N[k] = v; P.N[k] = 0; }
      rows.push({ s: sc.name, pass: st.pass, from: st.from, to: st.to, tstates: st.tstates, estimate: st.estimate || 0, polls: st.polls,
        calls: st.calls, self: p.self, left: p.left, spent, N });
      spent = {};
    } });
  prof.detach();
  console.log(sc.name + ': ' + r.r.passes + ' passes' + (r.r.ok ? '' : ', NOT IN STEP') + (r.missing.length ? ', never reached ' + r.missing.join(' ') : ''));
}
fs.writeFileSync(out, rows.map(r => JSON.stringify(r)).join('\n') + '\n');
console.log('wrote ' + out + ': ' + rows.length + ' stretches');
