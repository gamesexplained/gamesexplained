'use strict';
// The sprites' group (src/g-sprites.js) in the whole port beside the game (lockstep.js's run), with
// two changes for the moments the shared runner cannot hold while other groups are unfinished:
// - a demo's moments play the demo's own recorded controls (the test player's stick ends the demo
//   at once, by keys_check's jump to game_restart);
// - a routine that waits and stands in for one not yet written (standin.js, standInGen) stops
//   where the game jumps to another part of it (standin.js, JUMPS) and throws P.jump there, as a
//   stand-in that does not wait does; without it the stand-in runs on into that part.
// It counts the calls of the group's routines, so that a run in step shows that they ran.
//   node port/test/lockstep-sprites.js [passes, default 400] [state name filter, or "cold"] [seed]
const path = require('path');
const lib = require('./lib.js');
const { describe, standInGen } = require(path.join(lib.REPO, 'kit/c64/lockstep.js'));
const standin = require('./standin.js');
const { run } = require('./lockstep.js');
const { loadPort } = require('./port.js');

const OURS = ['play_irq_install', 'sprites_init', 'irq_play', 'timer_a_jump', 'timer_b_jump', 'raster_jump', 'nmi_play',
  'nmi_pair2_go', 'timer2a_jump', 'timer2b_jump', 'rti_reset', 'pair0_band_half', 'pair0_band_end', 'pair0_top',
  'pair1_band_half', 'pair1_band_end', 'pair1_top', 'pair2_band_half', 'pair2_band_end', 'pair2_top', 'pair3_band_half',
  'pair3_band_end', 'pair3_top', 'frame_top_irq', 'timers_start_irq', 'panel_end_irq', 'playfield_irq', 'panel_irq',
  'shadows_copy_irq', 'sprites_hide_irq', 'fig_frame_build', 'portrait_frame_build', 'frame_build', 'piece_place',
  'piece_unpack', 'piece_unpack_flip', 'half_copy'];

function onPort(P) {
  const SW = loadPort(), names = standin.labels();
  // the waiting stand-ins, stopped at the jumps
  for (const label of P.standIns) {
    if (!P.GEN.has(label)) continue;
    const a = names.get(label);
    const g = standInGen(P, a, { polls: SW.IRQ_BYTES, maxSteps: 1e9, until: Object.keys(standin.JUMPS).map(Number).filter(j => j !== a) });
    P[label] = function* (r) {
      P.standInsUsed.add(label);
      const o = yield* g(r);
      if (o && o.at !== undefined && o.at !== 0xFFFF && standin.JUMPS[o.at]) throw P.jump(standin.JUMPS[o.at]);
      return o;
    };
  }
  // the group's routines, counted
  P.spriteCalls = {};
  for (const k of OURS) {
    const f = P[k];
    if (typeof f !== 'function') throw new Error('no P.' + k);
    P[k] = function (...a) { P.spriteCalls[k] = (P.spriteCalls[k] || 0) + 1; return f.apply(this, a); };
  }
}

if (require.main === module) {
  const passes = +(process.argv[2] || 400), filter = process.argv[3] || '', seed = +(process.argv[4] || 1);
  const list = filter === 'cold' ? ['cold'] : lib.states(filter);
  let ok = 0, n = 0;
  const total = {};
  for (const f of list) {
    n++;
    const demo = /^demo-/.test(f);
    let out;
    try {
      out = run({ state: f, passes, seed, onPort, onPass: demo ? () => {} : undefined, onFrame: demo ? () => {} : undefined });
    } catch (e) { console.log(f + ': ' + (e.stack || e.message).split('\n').slice(0, 6).join('\n  ')); continue; }
    const used = [...out.P.standInsUsed];
    for (const [k, v] of Object.entries(out.P.spriteCalls)) total[k] = (total[k] || 0) + v;
    console.log(f + (used.length ? ' (stand-ins: ' + used.join(', ') + ')' : '') + ': ' + describe(out.res).split('\n').join('\n  '));
    if (out.res.ok) ok++;
  }
  console.log(ok + '/' + n + ' moments in step');
  console.log('calls: ' + OURS.map(k => k + ' ' + (total[k] || 0)).join(', '));
  process.exitCode = ok === n ? 0 : 1;
}
