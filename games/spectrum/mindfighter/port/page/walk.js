// The solution's typist: the walkthrough on the Play tab typed into the page's machine (runtime.js),
// a key at a time, as a player would type it. It runs in the browser and in node (../../test_play.js).
//
//   MFWalk.attach(rt)  once the machine is made, before it runs: from then on the typist knows which
//                      of the game's waits for a key the game is in
//   const w = MFWalk.create(rt, groups, pace)
//     rt      the page's machine (MFPage.create), attached
//     groups  the walkthrough's steps in order, each { cmds: [line, ...], match, max, part, k }:
//             its lines are typed in turn, and again until the game has printed match (any case)
//             since the group began, at most max times (200 when not given)
//     pace    frames before each key: { key: in a line, line: at the prompt before a line, more:
//             at "More..." and the other waits for any key } (1 each when not given: at once)
//   w.frame()  after each rt.runFrame(): the next key, when the game waits for one and the pace has
//              passed; gives false once every line is typed, or when a group's match never came
//   w.now      the line being typed: { part, k, j } (j the line's place in its group)
//   w.failed   why the typist stopped early, or null
//   w.said     what the game has printed since the group being typed began (the last group's, at
//              the end)
//
// The game takes a key from LAST_K when FLAGS bit 5 is set (WAIT_KEY, g-input.js), as the ROM's
// frame interrupt leaves it; the typist puts the key there itself, the way the interrupt would.
// The typed line takes capitals ($20 to $5A, INPUT_COMMON); every other wait for a key (More...,
// ANYKEY) takes a space.
(function (root) {
'use strict';
const FLAGS = 0x5C3B, LAST_K = 0x5C08;
const STATE = new WeakMap();

// Where the game is, counted as it enters and leaves its routines: the typed line, "More..." and
// ANYKEY, and the waits for a key. The machine makes its routines again when it restarts, and a
// restart begins outside every one of them, so new routines are wrapped with the counts at zero.
function attach(rt) {
  let s = STATE.get(rt);
  if (s && s.P === rt.P) return s;
  const P = rt.P;
  s = { P, inLine: 0, more: 0, waits: 0, waitFrom: 0, hear: new Set() };
  STATE.set(rt, s);
  const around = (name, enter) => {
    const f = P[name];
    P[name] = function* (...a) { const leave = enter(a); try { return yield* f.apply(this, a); } finally { leave(); } };
  };
  const none = () => {};
  around('INPUT_COMMON', () => { s.inLine++; return () => { s.inLine--; }; });
  around('LINE_DONE', () => { s.more++; return () => { s.more--; }; });
  around('ANYKEY', () => { s.more++; return () => { s.more--; }; });
  const wait = () => { s.waits++; s.waitFrom = rt.frame; return () => { s.waits--; }; };
  around('WAIT_KEY', wait);
  around('WAIT_KEY_TIMED', wait);
  around('CHAR_BODY', a => { for (const h of s.hear) h(a[0]); return none; });
  return s;
}

function create(rt, groups, pace) {
  const P_ = Object.assign({ key: 1, line: 1, more: 1 }, pace || {});
  let lastKey = -1e9, gi = 0, ci = 0, reps = 0, said = '', queue = [];
  const hear = c => { said += c === 13 ? '\n' : c >= 32 && c < 127 ? String.fromCharCode(c) : ''; };
  let s = attach(rt);
  s.hear.add(hear);
  const w = { now: null, failed: null, done: false };
  Object.defineProperty(w, 'said', { get: () => said });
  // the next line to type, or null when the steps are done
  function nextLine() {
    for (;;) {
      if (gi >= groups.length) return null;
      const g = groups[gi];
      if (ci < g.cmds.length) { w.now = { part: g.part, k: g.k, j: ci }; return g.cmds[ci++]; }
      if (g.match && !said.toLowerCase().includes(g.match.toLowerCase())) {
        if (++reps >= (g.max || 200)) { w.failed = 'the game never printed "' + g.match + '"'; return null; }
        ci = 0; continue;
      }
      gi++; ci = 0; reps = 0;
      if (gi < groups.length) said = '';
    }
  }
  function end() { w.done = true; w.now = null; s.hear.delete(hear); return false; }
  w.frame = function () {
    if (w.done) return false;
    if (s.P !== rt.P) { s.hear.delete(hear); s = attach(rt); s.hear.add(hear); }
    const M = rt.M;
    if (!s.waits || (M[FLAGS] & 0x20)) return true;
    const typing = s.inLine && !s.more;
    const gap = !typing ? P_.more : queue.length ? P_.key : P_.line;
    if (rt.frame - Math.max(s.waitFrom, lastKey) < gap) return true;
    let c = 0x20;
    if (typing) {
      if (!queue.length) {
        const line = nextLine();
        if (line === null) return end();
        queue = Array.from(line.toUpperCase(), ch => ch.charCodeAt(0)).concat(0x0D);
      }
      c = queue.shift();
    }
    M[LAST_K] = c; M[FLAGS] |= 0x20;
    lastKey = rt.frame;
    return true;
  };
  return w;
}

// The walkthrough's groups from its parts ([{ title, groups: [{ cmds, note, until, match }] }]),
// those of parts from to to (not including to), each with its part and its place in it
function groupsOf(walk, from, to) {
  const out = [];
  for (let i = from; i < to; i++) walk[i].groups.forEach((g, k) => out.push({ cmds: g.cmds, match: g.match, max: g.max, part: i, k }));
  return out;
}

root.MFWalk = { attach, create, groupsOf };
})(typeof window !== 'undefined' ? window : globalThis);
