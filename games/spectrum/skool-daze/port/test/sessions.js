'use strict';
// The input for the moments of play and the lockstep, and the script that saves moments of play to
// work/states from it.
// A player (makePlayer) answers the screens before a game as they come, each found by a hook on its
// loop that reads the keys: the names question (Y or N), the control choice (N, K, C or I), the
// cast's "PRESS 'C' TO CHANGE NAME" (C now and then) and a name typed (a few letters, then ENTER).
// In play it holds a key or two for a few passes at a time, from a seeded mix: walking and
// running both ways, the stairs, sitting, hitting, jumping, firing, writing on a board, nothing;
// on the Kempston stick, the stick's directions and fire.
//   node sessions.js [passes] [every]     saves work/states/<session>-p<n>.json
const lib = require('./lib.js');

// [keys, weight]; a letter alone walks, with CAPS it runs
const ACTIONS = [
  [['O'], 10], [['P'], 10], [['CAPS', 'O'], 8], [['CAPS', 'P'], 8], [['Q'], 6], [['A'], 6], [['S'], 4], [['H'], 4],
  [['J'], 3], [['F'], 4], [['W'], 1], [['ENTER'], 1], [['B'], 1], [['X'], 1], [['U'], 1], [[], 12],
];
const STICK = [[lib.JOY.LEFT, 10], [lib.JOY.RIGHT, 10], [lib.JOY.UP, 5], [lib.JOY.DOWN, 5], [lib.JOY.FIRE, 4],
  [lib.JOY.LEFT | lib.JOY.FIRE, 1], [0, 10]];
const pickFrom = (list, rnd) => {
  let x = rnd(list.reduce((s, a) => s + a[1], 0));
  for (const [k, w] of list) { if (x < w) return k; x -= w; }
  return list[list.length - 1][0];
};
// The loops that wait for a key outside play: the address of each one's call of the key routine.
const MENUS = { names: 0xFA59, controls: 0x68AB, castKey: 0xB6F0, typeName: 0xB7F0 };

// cfg: demo (passes of the demonstration before a key ends it, or Infinity), names ('Y' or 'N'),
// controls ('N', 'K', 'C' or 'I'), change (the share of the cast's names changed), stick (play on
// the Kempston stick), hold (the most passes a choice is held).
function makePlayer(cfg, rnd) {
  cfg = Object.assign({ demo: 60, names: 'N', controls: 'N', change: 0.3, stick: false, hold: 12 }, cfg);
  let menu = null, menuAt = -1, answeredAt = -Infinity, queue = [], keys = [], joy = 0, left = 0, typed = 0, passes = 0;
  const machines = new Set();
  return {
    // hook the menus on machine m (the lockstep's copy run on ahead has the same hooks: only m counts)
    attach(m) {
      machines.add(m);
      for (const [name, a] of Object.entries(MENUS)) {
        const prev = m.hooks[a];
        m.hooks[a] = q => { if (q === m && menu !== name) { menu = name; menuAt = q.frames; } else if (q === m) menuAt = q.frames; return prev ? prev(q) : false; };
      }
      return this;
    },
    // every frame: answer a menu the game waits in
    frame(m) {
      if (queue.length) { const k = queue.shift(); m.releaseAll(); m.joy = 0; for (const x of k) m.press(x); return true; }
      if (menu && m.frames - menuAt <= 2 && m.frames - answeredAt > 25) {
        let k;
        if (menu === 'names') k = [cfg.names];
        else if (menu === 'controls') k = [cfg.controls];
        else if (menu === 'castKey') { k = rnd() < cfg.change ? ['C'] : ['SPACE']; typed = 0; }
        else k = typed++ < 1 + rnd(5) ? [String.fromCharCode(65 + rnd(26))].concat(rnd(3) ? [] : ['CAPS']) : ['ENTER'];
        queue = [k, k, [], [], []];
        answeredAt = m.frames;
        m.releaseAll(); m.joy = 0;
        return true;
      }
      if (menu && m.frames - menuAt > 2) menu = null;
      return false;
    },
    // every pass: the demonstration ended by a key, then play
    pass(n, m) {
      passes++;
      if (queue.length) return;
      m.releaseAll(); m.joy = 0;
      if (passes === cfg.demo || passes === cfg.demo + 1) { m.press('SPACE'); return; }
      if (passes < cfg.demo) return;
      if (left <= 0) { if (cfg.stick) joy = pickFrom(STICK, rnd); else keys = pickFrom(ACTIONS, rnd); left = 1 + rnd(cfg.hold); }
      left--;
      if (cfg.stick) m.joy = joy; else for (const k of keys) m.press(k);
    },
  };
}

// The sessions: the demonstration left alone, and games played several ways.
const SESSIONS = {
  demo: { demo: Infinity },
  play1: { seed: 1 }, play2: { seed: 2, hold: 30 }, play3: { seed: 3, hold: 4 },
  names: { seed: 4, names: 'Y', controls: 'N', change: 0.5 },
  stick: { seed: 5, names: 'Y', controls: 'K', change: 0, stick: true },
  cursor: { seed: 6, names: 'Y', controls: 'C', change: 0 },
};

function record(name, passes, every) {
  const cfg = SESSIONS[name];
  const m = lib.boot();
  const p = makePlayer(cfg, lib.makeRnd((cfg.seed || 99) * 7919)).attach(m);
  m.onPass = mm => { p.pass(mm.passes, mm); };
  let saved = 0, last = 0;
  const t = Date.now();
  // frame by frame, so that the menus are answered; a state is saved where a pass begins
  while (m.passes < passes && m.frames < passes * 4) {
    p.frame(m);
    // a moment of the demonstration before a key ends it, for the screens before a game
    if (m.passes === 30 && cfg.names === 'Y' && !saved) { m.runUntilPass(() => true, 10); lib.writeState(name + '-p00030', m); saved++; }
    if (m.passes - last >= every) {
      m.runUntilPass(() => true, 2000);
      if (m.cpu.pc === lib.PASS_AT) { lib.writeState(name + '-p' + String(m.passes).padStart(5, '0'), m); saved++; last = m.passes; }
    } else m.runFrames(1);
  }
  console.log(name + ': ' + m.passes + ' passes, ' + m.frames + ' frames, ' + saved + ' states, ' + (Date.now() - t) + ' ms');
}

if (require.main === module) {
  const passes = +(process.argv[2] || 12000), every = +(process.argv[3] || 600);
  for (const name of (process.argv[4] ? process.argv[4].split(',') : Object.keys(SESSIONS))) record(name, passes, every);
}

module.exports = { makePlayer, SESSIONS, ACTIONS, MENUS };
