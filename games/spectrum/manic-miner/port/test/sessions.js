'use strict';
// The sessions the port is held to, each run in the lockstep from the game's entry: the port
// beside the game's own code, memory compared at the start of every pass.
//   node sessions.js [name ...] [--passes n]
// - demo: no key at all: the title tune to its end, the scrolling message, then the demo's tour of
//   the twenty caverns, and round again
// - play-<seed>: a game started with ENTER during the tune, then a player pressing random keys
//   (left, right, jump, both directions, the tune's switch, the pause) held for random times,
//   through deaths and game overs, ENTER again at each title
// - cheat-<seed>: the cheat typed (6031769), then each cavern in turn by 6 and the keys 1-5, random
//   play in each for a while
// - kempston-<seed>: random play with the joystick on a Kempston interface, which the game finds
// - and the scenarios, which force what play seldom reaches (scenarios.js)
const lib = require('./lib.js');
const { KEYS, randomPlayer, cheatTour } = require('./plans.js');
const { tour } = require('./scenarios.js');

const SESSIONS = {
  demo: { passes: 1600, plan: () => ({ keys: [] }) },
};
for (const seed of [1, 2, 3, 4, 5, 6]) SESSIONS['play-' + seed] = { passes: 3000, plan: randomPlayer(seed) };
for (const seed of [1, 2, 3]) SESSIONS['cheat-' + seed] = { passes: 4000, plan: cheatTour(seed) };
for (const seed of [1, 2]) SESSIONS['tour-' + seed] = Object.assign({ passes: 16000 }, tour({ seed }));
SESSIONS['tour-cheat'] = Object.assign({ passes: 12000 }, tour({ seed: 9, cheat: true }));
// nothing pressed after ENTER: Willy stands where the cavern starts him until the air runs out
SESSIONS.idle = { passes: 4000, plan: ({ pass, frame }) => ({ keys: pass === 0 && frame > 100 && frame < 110 ? ['ENTER'] : [] }) };
// BREAK (CAPS SHIFT and SPACE) in play, back to the title screen, ENTER again
SESSIONS.break = { passes: 400, plan: ({ pass, frame }) => ({ keys: (pass % 100 === 50) ? ['CAPS', 'SPACE'] : (frame % 400 > 100 && frame % 400 < 110) ? ['ENTER'] : [] }) };
for (const seed of [1, 2]) SESSIONS['kempston-' + seed] = { passes: 2000, plan: randomPlayer(seed + 100, { kempston: true }), kempston: true };

function run(name, o = {}) {
  const def = SESSIONS[name];
  if (!def) throw new Error('no session ' + name);
  const s = lib.session({ plan: def.plan, kempston: def.kempston, timing: o.timing, poke: def.poke, wrap: o.wrap });
  const r = s.run(o.passes || def.passes);
  return { name, r, s };
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const pi = args.indexOf('--passes');
  const passes = pi >= 0 ? +args.splice(pi, 2)[1] : 0;
  const names = args.length ? args : Object.keys(SESSIONS);
  let bad = 0;
  for (const n of names) {
    const t0 = Date.now();
    const { r, s } = run(n, { passes });
    const ok = r.ok && !r.diverged;
    if (!ok) bad++;
    console.log((ok ? 'ok   ' : 'FAIL ') + n + ': ' + lib.describe(r) + ' (' + ((Date.now() - t0) / 1000).toFixed(1) + ' s, cavern ' + s.m.ram[0x8407] + ')');
  }
  process.exitCode = bad ? 1 : 0;
}
module.exports = { SESSIONS, run };
