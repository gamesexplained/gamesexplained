'use strict';
// The input for the moments of play and the lockstep: a seeded player that takes off at full thrust
// and then holds a key or two for a few passes at a time: thrust, banking, climbing and diving,
// the cannon and the missiles, the undercarriage, the automatic landing, terrain following and its
// lines, the jammer, the computer's screens and the database; and the script that saves moments of
// play to work/states from it.
//   node sessions.js [sessions] [passes] [every]     saves work/states/s<k>-p<n>.json
const lib = require('./lib.js');

// [keys, weight]
const ACTIONS = [
  [[], 30], [['Q'], 14], [['A'], 2], [['5'], 8], [['8'], 8], [['6'], 6], [['7'], 6], [['5', '6'], 2], [['8', '7'], 2],
  [['0'], 8], [['SPACE'], 2], [['0', '5'], 2], [['M'], 3], [['N'], 2], [['U'], 1], [['L'], 2], [['T'], 2],
  [['SYMBOL'], 1], [['J'], 2], [['C'], 3], [['D'], 1], [['E'], 1], [['F'], 1], [['R'], 1], [['G'], 1],
  [['ENTER'], 2], [['H'], 1],
];
const TOTAL = ACTIONS.reduce((s, a) => s + a[1], 0);
function pick(rnd) {
  let x = rnd(TOTAL);
  for (const [k, w] of ACTIONS) { if (x < w) return k; x -= w; }
  return [];
}
// onPass(n, m): the keys for pass n: Q for the first `climb` passes (the take-off), then the
// random player.
// A pilot that keeps flying: in the air below speed 12 it holds Q, and below height 12 it climbs
// (6) once the speed is up; otherwise the random choice. careful: 0 for the plain random player.
function player(rnd, climb = 70, careful = 1) {
  let keys = [], left = 0;
  return (n, m) => {
    m.releaseAll();
    if (n < climb) { m.press('Q'); return; }
    const R = m.ram;
    if (careful && R[0xFF5D] === 0 && R[0xFF21] < 0x80) {
      if (R[0xFF19] < 12 && R[0xFF0D] < 30 && rnd(4)) { m.press('Q'); if (R[0xFF0D] && R[0xFF19] >= 8 && R[0xFF0D] < 12) m.press('6'); return; }
      if (R[0xFF0D] && R[0xFF0D] < 12 && R[0xFF19] >= 8 && rnd(3)) { m.press('6'); return; }
    }
    if (left <= 0) { keys = pick(rnd); left = 1 + rnd(6); }
    left--;
    for (const k of keys) m.press(k);
  };
}

// Between sorties, where the passes stop: the reports and the arming screen, each waiting for fire,
// and after a game over the name for the hall of fame. menu(m) holds the keys for the next frame:
// at the arming screen ($8AF5 seen) 7 until the fuel is chosen ($8C8B = 3), 8 until the fuel is 12
// units, then 0; elsewhere 0 for 6 frames in every 30, and ENTER now and then for a name.
function menuDriver(m) {
  let arming = -1000, idle = 0;
  const prev = m.hooks[0x8AF5];
  m.hooks[0x8AF5] = q => { if (q === m) arming = m.frames; return prev ? prev(q) : false; };
  return {
    reset() { idle = 0; },
    frame() {
      idle++;
      m.releaseAll();
      if (m.frames - arming < 12) {
        if (m.ram[0xFF21] < 12 && m.ram[0x8C8B] !== 3) { if (idle % 16 < 8) m.press('7'); }
        else if (m.ram[0xFF21] < 12) { if (idle % 16 < 8) m.press('8'); }
        else if (idle % 16 < 8) m.press('0');
        return;
      }
      const pc = m.cpu.pc;
      // the hold ($8702): H again
      if (pc >= 0x8702 && pc < 0x8749) { if (idle % 30 < 6) m.press('H'); return; }
      const t = idle % 30;
      if (t < 6) m.press(idle % 600 < 30 ? 'ENTER' : '0');
    },
  };
}
// Run one pass: the player's keys for it, and the menus' driver frame by frame when it is long.
function runPass(m, input, n, menu) {
  input(n, m);
  const target = m.passes + 1;
  for (let f = 0; f < 6000 && m.passes < target; f++) {
    if (f > 40) menu.frame();
    m.runUntilPass(mm => mm.passes >= target, 1);
  }
  menu.reset();
}

if (require.main === module) {
  const sessions = +(process.argv[2] || 6), passes = +(process.argv[3] || 600), every = +(process.argv[4] || 20);
  const start = lib.toFlight(lib.boot());
  const base = start.save();
  lib.writeState('s0-p0', start);
  for (let s = 1; s <= sessions; s++) {
    const m = lib.restore(base);
    const input = player(lib.makeRnd(s * 7919)), menu = menuDriver(m);
    const t = Date.now();
    let saved = 0;
    for (let n = 0; n < passes; n++) {
      runPass(m, input, n, menu);
      if (n % every === every - 1) { lib.writeState('s' + s + '-p' + String(n + 1).padStart(4, '0'), m); saved++; }
    }
    console.log('session ' + s + ': ' + passes + ' passes, ' + m.frames + ' frames, ' + saved + ' states, ' + (Date.now() - t) + ' ms');
  }
}

module.exports = { player, menuDriver, runPass, ACTIONS };
