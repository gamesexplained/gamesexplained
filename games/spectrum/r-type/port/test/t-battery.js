'use strict';
// The lockstep sessions (test/t-lockstep.js) that between them reach every way through the game:
// the credits, the title with each of the four controls (keys 6 to 0, 1 to 5, the Kempston
// joystick, six keys defined), the pause, the continue taken and refused, a best pilot's name
// entered, and on each level its boss destroyed, the level's end and the next level loaded and
// played (level 8's end going on to the game's last stretch and back to level 1). The level
// sessions start from moments with each boss on screen, made by a run in which the ship could
// not be killed (work/level-N-boss.json: node scripts/route.js boss N, from the game's folder).
//   node test/t-battery.js [session ...] [--passes n]
// Every byte the same at every pass in each, or the session's first difference is printed.
const { session } = require('./t-lockstep.js');
const { describe } = require('../../../../../kit/spectrum/lockstep.js');

const JOY = { right: { joy: 1 }, left: { joy: 2 }, down: { joy: 4 }, up: { joy: 8 }, fire: { joy: 16 }, force: 'SPACE' };
const KEYS15 = { left: '1', right: '2', down: '3', up: '4', fire: '5', force: 'SPACE' };
const DEFINED = { left: 'O', right: 'P', up: 'Q', down: 'A', fire: 'M', force: 'N' };
const SESSIONS = {
  1: { seed: 1, pause: [3000, 6000, 9000], force: { 200: 'score' } },
  2: { seed: 2, ctl: JOY },
  3: { seed: 3, ctl: KEYS15, force: { 300: 'score' } },
  4: { seed: 4, ctl: DEFINED, define: ['O', 'P', 'Q', 'A', 'M', 'N'] },
};
// each level from a moment with its boss on screen (work/level-N-boss.json, scripts/route.js boss N),
// the boss destroyed as soon as the ship is in play ('boss'; on level 8 its tenth hit, 'eye', so
// that its own routine destroys it), the level's end and the next level loaded (level 8's going on
// to the game's last stretch, '9' at $719C, and level 1 loaded again), and level 8 from its start
// with the engine's boss_killed early, which turns it '9' too
for (let n = 1; n <= 8; n++) SESSIONS[4 + n] = { seed: 10 + n, state: 'level-' + n + '-boss', force: { 1: n === 8 ? 'eye' : 'boss' }, passes: n === 8 ? 3000 : 1500 };
SESSIONS[13] = { seed: 18, level: 8, force: { 40: 'boss' }, passes: 1500 };

module.exports = { SESSIONS };
if (require.main === module) {
const args = process.argv.slice(2);
const pi = args.indexOf('--passes');
const passes = pi >= 0 ? +args.splice(pi, 2)[1] : 0;
const which = args.length ? args.map(Number) : Object.keys(SESSIONS).map(Number);
let fails = 0;
for (const n of which) {
  const o = Object.assign({ passes: 2500 }, SESSIONS[n]);
  if (passes) o.passes = passes;
  const t0 = Date.now();
  const { r, seen } = session(o);
  const ok = r.ok && !r.diverged;
  if (!ok) fails++;
  console.log('session ' + n + ': ' + r.passes + ' passes, ' + (ok ? 'in step' : 'NOT in step') + ', ' + Math.round((Date.now() - t0) / 1000) + ' s; ' +
    Object.entries(seen).filter(([, v]) => v).map(([k, v]) => k + ' ' + v).join(', '));
  if (!ok) { const d = describe(r); console.log(Array.isArray(d) ? d.slice(0, 12).join('\n') : d); }
}
process.exitCode = fails ? 1 : 0;
}
