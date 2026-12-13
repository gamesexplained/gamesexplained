'use strict';
// Plans of input for the lockstep's sessions (sessions.js): each gives, for a look at the keys
// ({ pass, frame, M }), the keys held (kit/spectrum/machine.js's names) and the joystick's bits.
// A random number generator for plans: xorshift32 from a seed
function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

// the keys a player uses, by what the game reads them as
const KEYS = { left: 'O', right: 'P', jump: 'SPACE', music: 'H', pause: 'A', resume: 'P', enter: 'ENTER' };
// the Kempston interface's bits
const JOY = { right: 1, left: 2, fire: 16 };

const PASS = 0x870E;
// A player pressing random keys: an action held for 1 to 16 passes, then another. In the title
// screen, ENTER a while after it appears. Now and then the tune switched or the game paused for a
// few frames. With kempston the directions and jump are on the joystick.
function randomPlayer(seed, { kempston = false } = {}) {
  const r = rng(seed);
  let until = -1, act = 'none', lastPass = -1, passFrame = 0, titleAt = -1, pauseLeft = 0, pausedAt = -1;
  const acts = ['none', 'left', 'right', 'jump', 'left+jump', 'right+jump', 'left', 'right', 'left+jump', 'right+jump', 'both'];
  return ({ pass, frame }) => {
    if (pass !== lastPass) { lastPass = pass; passFrame = frame; }
    // out of the main loop for a while (the title screen, a death, the air bonus): ENTER held for a
    // few frames, some time after
    if (pass === 0 || frame - passFrame > 40) {
      if (titleAt < 0) titleAt = frame + 20 + Math.floor(r() * 300);
      if (frame >= titleAt && frame < titleAt + 6) return { keys: [KEYS.enter] };
      if (frame >= titleAt + 6) titleAt = -1;
      return { keys: [] };
    }
    titleAt = -1;
    if (pauseLeft > 0) {
      if (frame !== pausedAt) { pauseLeft--; pausedAt = frame; }
      return { keys: pauseLeft > 2 ? [] : [KEYS.resume] };
    }
    if (frame === passFrame && pass >= until) {
      const x = r();
      if (x < 0.01) { pauseLeft = 6 + Math.floor(r() * 10); pausedAt = frame; act = 'none'; until = pass + 1; return { keys: [KEYS.pause] }; }
      if (x < 0.03) { act = 'music'; until = pass + 1 + Math.floor(r() * 3); }
      else { act = acts[Math.floor(r() * acts.length)]; until = pass + 1 + Math.floor(r() * 16); }
    }
    const keys = [];
    let joy = 0;
    const want = new Set(act === 'both' ? ['left', 'right'] : act.split('+'));
    for (const k of ['left', 'right', 'jump']) {
      if (!want.has(k)) continue;
      if (kempston) joy |= k === 'jump' ? JOY.fire : JOY[k];
      else keys.push(KEYS[k]);
    }
    if (act === 'music') keys.push(KEYS.music);
    return { keys, joy };
  };
}

// The cheat typed during the first cavern (each key of 6031769 down for two passes, up for two),
// then each cavern in turn: 6 with the keys 1-5 that spell its number in binary, and random play
// there for 150 passes
function cheatTour(seed) {
  const r = rng(seed);
  const code = ['6', '0', '3', '1', '7', '6', '9'];
  const play = randomPlayer(seed + 1000);
  let start = -1, cavern = 0, arrived = -1, jumpKeys = null;
  return (ctx) => {
    const { pass, M } = ctx;
    if (pass === 0 || M[0x845A]) return play(ctx);
    if (pass === arrived && jumpKeys) return { keys: jumpKeys };
    if (start < 0) start = pass + 3;
    const k = pass - start;
    if (M[0x845D] < 7) {
      if (k >= 0 && k < code.length * 4) { const i = k >> 2; return { keys: (k & 3) < 2 ? [code[i]] : [] }; }
      return play(ctx);
    }
    if (arrived < 0 || pass - arrived > 150 + Math.floor(r() * 50)) {
      // teleport: 6 and the binary keys of the next cavern
      cavern = (cavern + 1) % 20;
      arrived = pass;
      const keys = ['6'];
      for (let b = 0; b < 5; b++) if (cavern & (1 << b)) keys.push(String(b + 1));
      jumpKeys = keys;
      return { keys };
    }
    return play(ctx);
  };
}

module.exports = { KEYS, JOY, rng, randomPlayer, cheatTour, PASS };
