'use strict';
// The port's beeper against the game's: every write to port $FE in the same order with the same
// value, and inside each loop that times a sound (the tunes' notes, the jump, the fall, a death,
// the boot, Kong's fall, the air bonus, the ending), the same T-states from one write to the next.
// The game runs here without contention, so that its T-states are its instructions' own, as the
// port counts them: on a Spectrum an OUT to the ULA in the picture's lines waits a few T-states more.
//   node t-sound.js [session ...]
const lib = require('./lib.js');
const { SESSIONS } = require('./sessions.js');
const LOOPS = ['play_tune', 'play_note', 'tone_jump', 'tone_fall', 'tone_death', 'tone_boot', 'tone_kong', 'tone_bonus', 'swordfish'];
const GEN = Object.getPrototypeOf(function* () {}).constructor;

function check(name, passes) {
  const def = SESSIONS[name];
  const port = [];
  let tag = null, calls = 0;
  const wrap = P => {
    for (const k of LOOPS) {
      const f = P[k];
      P[k] = f instanceof GEN
        ? function* (...a) { const t = tag; tag = k + ':' + (++calls); try { return yield* f.apply(this, a); } finally { tag = t; } }
        : function (...a) { const t = tag; tag = k + ':' + (++calls); try { return f.apply(this, a); } finally { tag = t; } };
    }
  };
  const s = lib.session({
    plan: def.plan, poke: def.poke, kempston: def.kempston, contention: false, wrap,
    onOut: (p, v, T) => { if ((p & 1) === 0) port.push([T, v & 255, tag]); },
  });
  s.m.ulaLog = [];
  const r = s.run(passes || def.passes);
  const game = s.m.ulaLog;
  let bad = 0, pairs = 0, first = null;
  const n = Math.min(game.length, port.length);
  if (game.length !== port.length) { bad++; first = first || `${game.length} writes by the game, ${port.length} by the port`; }
  for (let i = 0; i < n; i++) {
    if ((game[i][1] & 0x1F) !== (port[i][1] & 0x1F)) { bad++; first = first || `write ${i}: game $${game[i][1].toString(16)}, port $${port[i][1].toString(16)}`; }
    if (i && port[i][2] && port[i][2] === port[i - 1][2]) {
      pairs++;
      const dg = game[i][0] - game[i - 1][0], dp = port[i][0] - port[i - 1][0];
      if (dg !== dp) { bad++; first = first || `${port[i][2]}: write ${i} ${dp} T-states after the last in the port, ${dg} in the game`; }
    }
  }
  const tags = new Set(port.map(x => x[2] && x[2].split(':')[0]));
  console.log((bad || !r.ok ? 'FAIL ' : 'ok   ') + name + ': ' + n + ' writes, ' + pairs + ' intervals inside loops compared (' +
    [...tags].filter(Boolean).join(', ') + ')' + (first ? '; first difference: ' + first : '') + (r.ok ? '' : '; ' + lib.describe(r)));
  return !bad && r.ok;
}

if (require.main === module) {
  const names = process.argv.slice(2);
  let ok = true;
  for (const n of names.length ? names : ['play-1', 'idle', 'tour-1']) ok = check(n, n === 'tour-1' ? 6000 : 0) && ok;
  process.exitCode = ok ? 0 : 1;
}
module.exports = { check };
