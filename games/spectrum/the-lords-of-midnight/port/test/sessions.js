'use strict';
// A player for the tests: keys chosen at random, weighted by what the game is waiting for, read from
// where get_key ($FD6A) was called from. It moves, turns, thinks, chooses, selects lords, copies the
// screen, saves and loads, and brings on the night, so that a session of a few thousand keys plays
// weeks of the war. A key is held for a few frames and let go, and the next is pressed once the game
// has waited for one for a couple of frames.
//   node sessions.js <seed> [nights] [save every n views]   play from the hand-over, saving
//                                                           moments of play (each where look begins)
//                                                           to work/states/s<seed>-<n>.json
const lib = require('./lib.js');

// get_key's callers, by the address of the CALL
const WAITS = {
  0x61B6: 'main', 0x629F: 'look', 0x63BD: 'choose', 0x6268: 'dawn', 0x60F8: 'enter',
  0x611F: 'verify', 0x613D: 'load', 0x615E: 'failed', 0x8FCB: 'end', 0xFD42: 'select',
};
const SELECT = 'CVBN1234567890QWERTYUIOPASDFGHJK';
function caller(m) {
  const sp = m.cpu.sp, ret = m.ram[sp] | m.ram[(sp + 1) & 0xFFFF] << 8;
  return WAITS[(ret - 3) & 0xFFFF] || null;
}
function pick(rnd, table) {
  let n = 0;
  for (const [, w] of table) n += w;
  let x = rnd() * n;
  for (const [k, w] of table) { x -= w; if (x < 0) return k; }
  return table[table.length - 1][0];
}
const DIGITS = '12345678'.split('').map(d => [d, 3]);
function idleKeys(o) {
  return [['Q', 30], ...DIGITS, ['E', 3], ['R', 6], ['T', 8], ['U', o.night || 6], ['C', 3], ['V', 3], ['B', 2], ['N', 2], ['M', 2],
    ['Z', 1], ['S', o.saves ? 1 : 0], ['D', o.saves ? 1 : 0], ['K', 1]];
}
function chooseKey(rnd, wait, m, o) {
  switch (wait) {
    case 'dawn': return rnd() < 0.85 ? 'G' : 'J';
    case 'enter': return rnd() < 0.8 ? 'ENTER' : 'J';
    case 'verify': return rnd() < 0.5 ? 'G' : 'J';
    case 'load': return m.tape.block ? (rnd() < 0.6 ? 'G' : 'J') : 'J';
    case 'failed': return 'D';
    case 'end': return m.tape.block ? 'D' : null;
    case 'select': return SELECT[rnd() < 0.6 ? rnd(4) : rnd(32)];
    case 'choose': return rnd() < 0.75 ? String(1 + rnd(7)) : pick(rnd, idleKeys(o));
    default:
      if (m.ram[0xDBF4] === 2 && rnd() < 0.3) return 'R';
      return pick(rnd, idleKeys(o));
  }
}

// player(rnd, o): frame(fr, m) is called once a frame with the machine at a checkpoint of the
// lockstep, or from a hook in a run of its own; wait is the wait get_key was last called from.
// o.saves: press S and D now and then; o.night: U's weight.
function player(rnd, o = {}) {
  let held = null, hold = 0, idle = 0, keys = 0, over = false;
  const p = {
    wait: null,
    get keys() { return keys; },
    get over() { return over; },
    frame(fr, m) {
      if (held) {
        if (--hold <= 0) { m.release(held); held = null; idle = 0; }
        return;
      }
      if (!p.wait) return;
      if (++idle < 3) return;
      const k = chooseKey(rnd, p.wait, m, o);
      if (!k) { over = true; return; }
      m.press(k); held = k; hold = 2 + rnd(3); keys++; p.wait = null;
    },
  };
  return p;
}

module.exports = { player, caller, WAITS };

if (require.main === module) {
  const seed = +(process.argv[2] || 1), nights = +(process.argv[3] || 25), every = +(process.argv[4] || 40);
  const rnd = lib.makeRnd(seed);
  const m = lib.boot();
  const pl = player(rnd, { saves: true });
  let minSp = 0xFFFF, views = 0, saved = 0;
  m.hooks[0xFD6A] = mm => { pl.wait = caller(mm); };
  const step = m.cpu.step.bind(m.cpu);
  m.cpu.step = () => { if (m.cpu.sp < minSp) minSp = m.cpu.sp; return step(); };
  m.onPass = mm => {
    views++;
    if (views % every === 0) { lib.writeState('s' + seed + '-' + String(views).padStart(4, '0'), mm); saved++; }
    return false;
  };
  const t = Date.now();
  while (m.ram[0x676E] < nights && !pl.over && m.frames < 2000000) { m.runFrames(1); pl.frame(m.frames, m); }
  console.log('seed ' + seed + ': ' + m.frames + ' frames, ' + pl.keys + ' keys, ' + views + ' views, day ' + (m.ram[0x676E] | m.ram[0x676F] << 8) +
    ', ' + saved + ' states saved, lowest SP ' + lib.hex(minSp) + (pl.over ? ', the war is over' : '') + ' (' + (Date.now() - t) + ' ms)');
}
