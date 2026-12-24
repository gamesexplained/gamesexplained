'use strict';
// Which of the game's instructions the lockstep's sessions reach, and what each session reached of
// the game (its modes, Harry's states, the screens and rows of the view, the pause, the blanked
// screen, a won game, the tunes and the effects). The lockstep runs the game's processor through
// cpu.run with maps of its own, so this wraps the simulator's run to mark every instruction run in
// a map of its own as well, chained to the lockstep's (kit/c64/lockstep.js's executed is a Proxy
// with nest). Prints the instructions no session reached, by the listing's routines; the
// routine-by-routine test (units.js --coverage) reaches most of what the sessions do not.
//   node coverage.js [sessions, comma-separated] [seeds] [passes]
const path = require('path');
const lib = require('./lib.js');
const { CPU } = require(path.join(lib.REPO, 'kit/cpu/cpu6502.js'));
const EX = new Uint8Array(65536);
const orig = CPU.prototype.run;
CPU.prototype.run = function (op) {
  if (this.lookahead) return orig.call(this, op);
  const inner = op.executed;
  const ex = inner ? new Proxy({}, { set(t, k, v) { EX[k] = 1; inner[k] = v; return true; } }) : EX;
  return orig.call(this, Object.assign({}, op, { executed: ex }));
};
const L = require('./lockstep.js');
const { describe } = require(path.join(lib.REPO, 'kit/c64/lockstep.js'));
const sessions = (process.argv[2] || Object.keys(L.SESSIONS).join(',')).split(','),
  seeds = (process.argv[3] || '1').split(',').map(Number), passes = +(process.argv[4] || 3000);
for (const s of sessions) for (const seed of seeds) {
  const st = { modes: new Set(), states: new Set(), cols: new Set(), rows: new Set(), paused: 0, blank: 0, won: 0, tunes: new Set(), sfx: new Set() };
  const out = L.run({ session: s, passes, seed,
    onPass: (n, m) => {
      const M = m.ram;
      st.modes.add(M[2]); st.states.add(M[0xA1] & 0x7F); st.cols.add(M[0x4E]); st.rows.add(M[0x1D]);
      if (M[0x4B] & 0x80) st.paused++; if (M[0x49] & 0x80) st.blank++; if (M[0x4C] & 0x80) st.won++;
      st.tunes.add(M[0x70]); st.sfx.add(M[0x71]);
    } });
  console.log(s, seed, out.res.ok ? 'in step' : describe(out.res), '| modes', [...st.modes].map(x => x.toString(16)).join(','),
    '| states', [...st.states].sort((a, b) => a - b).join(','), '| screens', [...st.cols].sort().join(''),
    '| view rows', Math.min(...st.rows) + '-' + Math.max(...st.rows), '| paused', st.paused, '| blank', st.blank, '| won', st.won,
    '| tunes', [...st.tunes].join(','), '| effects', [...st.sfx].join(','));
}
const Lst = require(path.join(lib.GAME, 'listing.json'));
let label = '';
const missed = {};
for (const rec of Lst.records) {
  if (rec.t !== 'code') continue;
  if (rec.l && !/^[bjr]_/.test(rec.l)) label = rec.l;
  if (!EX[rec.a]) (missed[label] = missed[label] || []).push(lib.hex(rec.a));
}
for (const [k, v] of Object.entries(missed)) console.log('not reached in ' + k + ': ' + v.length + ' (' + v.slice(0, 14).join(' ') + ')');
