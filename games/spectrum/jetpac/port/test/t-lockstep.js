'use strict';
// The whole port in lockstep with the game (kit/spectrum/lockstep.js), from the hand-over at $61E5
// through the menu and seeded games, compared at the start of every pass of the main loop.
//   node test/t-lockstep.js [seed] [passes] [menu keys, e.g. 2 or 4]
const path = require('path');
const lib = require('./lib.js');
const { loadPort } = require('./port.js');
const { Lockstep, describe } = require(path.join(lib.ROOT, 'kit', 'spectrum', 'lockstep.js'));

function session(o = {}) {
  const m = lib.boot();
  if (o.level !== undefined) lib.atLevel(m, o.level);
  const P = loadPort(new Uint8Array(65536), {});
  // what the session reached, counted on the port's side
  const seen = { game_over: 0, life_lost: 0, start_level: 0, rocket_takeoff: 0, rocket_landing: 0, swap_players: 0, levels: new Set() };
  for (const k of Object.keys(seen)) if (typeof P[k] === 'function') { const f = P[k]; P[k] = function (...a) { seen[k]++; return f.apply(this, a); }; }
  const ls = new Lockstep({
    machine: m, port: P, program: P => P.program(), entry: 0x61E5, passAt: 0x6345,
    checkpoints: [0x6345, 0x6351, 0x69C7, 0x61F5, 0x6201],
    irqs: { 0x0038: P.frames_irq }, irqBytes: [0x5C78], readsR: [0x69D0, 0x6602],
    stack: [0x5CB1, 0x5CEF], ignore: [[0x5C00, 0x5C08], 0x5C3B],
    timing: o.timing ? st => o.timing(st, P) : undefined, maxFrames: 600,
  });
  const p = lib.player(o.seed || 1, { menu: o.menu });
  // after a game over the menu waits for 5: the player presses it for 6 frames in every 400 (the
  // game itself never reads that half-row)
  const again = (f, mm) => { const k = f % 400; if (f > 100 && k >= 200 && k < 206) mm.press('5'); else if (k === 206) mm.release('5'); };
  // with the Kempston joystick chosen (4 at the menu), the player's keys move the stick instead
  const kemp = (o.menu || []).includes('4');
  const stick = mm => {
    let j = 0;
    for (const [k, bit] of [['X', 1], ['Z', 2], ['Q', 8], ['A', 16]]) if (mm.keys.has(lib.KEY[k])) j |= bit;
    mm.joy = j;
  };
  // with o.pause, CAPS SHIFT held for 50 frames in every 1,500: the game's pause
  const pause = (f, mm) => { const k = f % 1500; if (k >= 1000 && k < 1050) mm.press('CAPS'); else if (k === 1050) mm.release('CAPS'); };
  const r = ls.run({ passes: o.passes || 2000, onFrame: (f, mm) => { p(f, mm); again(f, mm); if (o.pause) pause(f, mm); if (kemp) stick(mm); if (o.onFrame) o.onFrame(f, mm, ls); },
    onPass: (n, mm, l) => {
      seen.levels.add(mm.ram[0x5DF0]);
      // a launch every o.launch passes, in both memories: half way, a rocket on its pad with Jetman
      // alive is built and fuelled for him to step aboard; at the end, if he has not, it goes up
      // without him, as if he had (his sprite left where it was)
      const poke = (a, v) => { mm.ram[a] = v; l.P.M[a] = v; };
      if (o.launch && mm.ram[0x5D30] === 9 && (mm.ram[0x5D00] & 0x3F)) {
        if (n % o.launch === o.launch >> 1) { poke(0x5D34, 3); poke(0x5D35, 6); }
        if (n % o.launch === o.launch - 1 && mm.ram[0x5D35] === 6) { poke(0x5D30, 10); poke(0x5D00, 0); poke(0x5DF1, (mm.ram[0x5DF1] + 1) & 255); }
      }
      if (o.onPass) o.onPass(n, mm, l);
    } });
  seen.levels = [...seen.levels].sort((a, b) => a - b).join(',');
  return { r, m, P, ls, seen };
}
module.exports = { session };
if (require.main === module) {
  const seed = +(process.argv[2] || 1), passes = +(process.argv[3] || 2000);
  const menu = process.argv[4] ? process.argv[4].split(',') : undefined;
  const level = process.argv[5] !== undefined ? +process.argv[5] : undefined;
  const t0 = Date.now();
  const launch = process.argv[6] !== undefined ? +process.argv[6] : 300;
  const { r, m, seen } = session({ seed, passes, menu, level, launch });
  console.log(JSON.stringify(seen));
  console.log(describe(r).join ? describe(r).join('\n') : describe(r));
  console.log('frames', m.frames, 'seconds', (Date.now() - t0) / 1000);
  process.exitCode = r.ok ? 0 : 1;
}
