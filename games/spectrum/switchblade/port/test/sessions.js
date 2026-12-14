'use strict';
// Moments of play for the port's tests, saved in work/states (gitignored, as every state is): the
// game run from its start through the title into play, then with input made up pass by pass from a
// seed, saving the machine at the start of a pass every `every` passes. The input holds the stick
// one way for a while, often with fire held to charge the combat meter and let go to strike, and
// now and then taps P to pause and again to go on. Prints which of the game's routines the
// sessions ran, and how often.
//   node sessions.js [passes] [seeds] [every]
const lib = require('./lib.js');
const fs = require('fs'), path = require('path');

// The input for pass n of a session, from rnd, set on the machine (m.joy, and P on the keyboard).
function player(rnd) {
  const J = lib.JOY;
  let joy = 0, until = 0, fireUntil = 0, fire = 0, pause = 0;
  const dirs = [0, J.LEFT, J.RIGHT, J.LEFT, J.RIGHT, J.UP, J.DOWN, J.UP | J.LEFT, J.UP | J.RIGHT, J.DOWN | J.LEFT, J.DOWN | J.RIGHT];
  return (n, m) => {
    m.releaseAll();
    if (pause > 0) { pause--; if (pause < 3 || (pause >= 30 && pause < 33)) m.press('P'); m.joy = 0; return; }
    if (rnd(4000) === 0) { pause = 60; m.press('P'); m.joy = 0; return; }
    if (n >= until) {
      joy = dirs[rnd(dirs.length)];
      until = n + 1 + (rnd(3) ? rnd(30) : 40 + rnd(200));
    }
    if (n >= fireUntil) {
      fire = rnd(3) === 0 ? J.FIRE : 0;
      fireUntil = n + 1 + rnd(fire ? 60 : 30);
    }
    m.joy = joy | fire;
  };
}

// The routines' entries, by bank: [address, name, bank or -1 for $4000-$BFFF].
function routines() {
  const out = [];
  for (const [part, bank] of [['main', 0], ['bank-04', 4]]) {
    const L = JSON.parse(fs.readFileSync(path.join(lib.GAME, 'parts', part, 'listing.json'), 'utf8'));
    for (const r of L.records) if (r.t === 'code' && r.l && (part === 'main' || r.a >= 0xC000)) out.push([r.a, r.l, r.a < 0xC000 ? -1 : bank]);
  }
  return out;
}
function counting(m) {
  const counts = new Map();
  for (const [a, name, bank] of routines()) {
    const prev = m.hooks[a];
    m.hooks[a] = mm => {
      if (bank < 0 || (mm.paging & 7) === bank) counts.set(name, (counts.get(name) || 0) + 1);
      return prev ? prev(mm) : false;
    };
  }
  return counts;
}

function session(seed, passes, every, counts, o = {}) {
  const m = lib.boot();
  const c = counting(m);
  lib.toPlay(m);
  const input = player(lib.makeRnd(seed));
  const name = n => `s${seed}-${String(n).padStart(6, '0')}`;
  let n = 0;
  lib.writeState(name(0), m, { seed, pass: 0 });
  let last = m.frames, save = false;
  m.onPass = mm => { n++; last = mm.frames; input(n, mm); return (save = n % every === 0); };
  while (n < passes) {
    m.runFrames(1);
    if (save) { save = false; lib.writeState(name(n), m, { seed, pass: n }); }
    const idle = m.frames - last;
    if (idle > 4000) { lib.writeState('stuck-' + seed, m); throw new Error('session ' + seed + ': no pass in 4000 frames after pass ' + n + ' at ' + lib.hex(m.cpu.pc)); }
    // a wait with no pass: fire tapped (the title, the high-score table) and P (the pause)
    if (idle > 50) { m.releaseAll(); m.joy = idle % 80 < 4 ? lib.JOY.FIRE : 0; if (idle % 80 >= 40 && idle % 80 < 52) m.press('P'); }
  }
  m.onPass = null;
  for (const [k, v] of c) counts.set(k, (counts.get(k) || 0) + v);
  return m;
}

if (require.main === module) {
  const passes = +(process.argv[2] || 20000), seeds = +(process.argv[3] || 4), every = +(process.argv[4] || 500);
  const counts = new Map();
  for (let s = 1; s <= seeds; s++) {
    const t = Date.now();
    const m = session(s, passes, every, counts);
    console.log('seed ' + s + ': ' + passes + ' passes in ' + m.frames + ' frames, ' + (Date.now() - t) + ' ms');
  }
  const all = routines().map(r => r[1]);
  const never = all.filter(k => !counts.has(k));
  console.log(counts.size + ' routines ran; never: ' + never.join(' '));
}

module.exports = { player, session, routines, counting };
