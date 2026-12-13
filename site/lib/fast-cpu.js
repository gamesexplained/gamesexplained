// Fast CPU: a game played as its machine with a much faster processor would play it, kept playable
// (kit/skills/core/70-minisite/fast-cpu.md). The game's own code runs unchanged; only the time it
// takes changes. Two pieces and nothing else:
// - a frame limiter: the main loop goes round at most once a beat, 60 a second (the game's clock's
//   tick when it ticks that often), its own work taking no time (the page's runtime does it,
//   rt.runTicks). Each refresh runs the loops it owes, at most the table's cap, and the page draws
//   the last one's frame in that refresh;
// - step scaling: what the game counts in loops is scaled to the pace, K beats to the step of one
//   of the machine's loops, so the pace that is set, not the frame rate, decides how fast you
//   move. A move takes 1/K of its step each loop through the game's own code, the leftover carried
//   while the key is held; a share of a turn leaves an angle between two of the game's; a switch
//   is taken once a press, a repeat at the press and every K loops; a job whose effect adds up
//   runs once a pace; what the game shows for one loop is shown for a pace; a wait that only keeps
//   a message up does not hold play.
// What the game counts in time is left alone, so it keeps its time in seconds.
//
// The game brings two things: its table (below) and the plug-in points in its port, P.plug, whose
// defaults give what the game's own code gives (games/c64/castle-master/port/src/core.js). Fast
// CPU swaps in its own while it is on. The renderers are the game's: they draw the last loop's draw
// list, at the angle Fast CPU's frac gives.
//
//   const fx = FastCPU.attach(rt, table)   Fast CPU for the page's machine, off. rt is the page's
//                                          runtime: rt.P the port (rt.P.M its memory, rt.P.plug its
//                                          plug-in points), rt.ticks the beats so far, and
//                                          rt.runTicks(cycles, loop) the clock's one command (below)
//   FastCPU.set(fx, on, speed)             on or off (off, the port has its own plug-in points
//                                          back), and the pace, an index into table.speeds
//   FastCPU.run(fx, ms, between)           the frame limiter: the loops owed for ms of real time,
//                                          at most the cap; between() after each. Returns them
//
// rt.runTicks(cycles, loop): real time owed, in the machine's cycles. The main loop goes round once
// on each beat, its own work taking no time: loop.start is where a loop starts, loop.work where the
// stretches that are its own work start, loop.cap the most loops one call runs (time owed past
// them is dropped), loop.between() is called after each. A wait inside a loop, and the program
// outside the loop, take the machine's time. Returns the loops run.
//
// The table, the game's facts (games/c64/castle-master/port/page/fast-table.js):
//   tick, hz         the beat: the machine's cycles a beat, and its cycles a second
//   cap              the most loops a refresh runs: the loops a second over 15, rounded up
//   start, work      where a loop starts, and where the stretches of its own work start
//   speeds           the pace's settings, slowest first: [{ name, K }], K the beats a step takes;
//                    one setting for a game kept at its own pace, which shows no Speed
//   steps            the plug-in point step's keys: 'pace' for 1/K of the step each loop, or the
//                    cycles one unit of a pace of the game's own takes (a pointer the machine moves
//                    in a loop that draws no view), for that loop's share of it
//   turn             the steps of a whole turn, for the angles the plug-in point turn moves
//   switches         the actions taken once a press
//   repeats          the actions taken at the press and every K loops while held
//   ctrl, ctrlRepeats  a byte the game sets while a modifier key is down, and the actions that
//                    repeat while it is (a move without it)
//   held             what the game shows for one loop, shown for a pace: [{ at, shown, gone, with }],
//                    the byte, its value while shown and once taken down, and the bytes that go with
//                    it, kept as they were while it is held
//   follow           true for a game kept at the machine's own pace, view by view: K is not set but
//                    followed. The page's runtime gives rt.machineBeats(), the beats one of the
//                    machine's loops would take for the work the last loop did, by its cost model,
//                    and calls loop.begin() as each loop starts. A machine's loop of K beats (a
//                    shadow loop) is K loops of Fast CPU: each takes 1/K of its steps, the jobs
//                    once a pace run on the first, and a repeat every K loops; a value the game sets
//                    once a pace from the whole step (plug-in point ease) moves to it in K shares
//                    from where it stood. K is read again as the next
//                    shadow loop starts, so the pace follows the machine's, view by view, and the
//                    carries keep their share of a unit across a change of K. speeds is then left out
//   least, most      with follow, the fewest and the most beats a shadow loop may take: a machine's
//                    loop slower than most is played at most's pace (left out: no limit)
// Each of switches, repeats, ctrl and held may be left out when the game has none.
// The plug-in points once (a job whose effect adds up) and after (a wait that only keeps a message
// up) take the byte they ask about from the port, so they need no entry; since(key) gives the share
// of a pace gone since the job once(key) last ran, for a mod that moves what it draws once a pace.
// Three more need no entry either, for a game whose numbers are not all whole steps of a key:
// parts() is the loops this step is shared over (1 with Fast CPU off), for a step the port shares
// itself, such as a number kept as a logarithm; keep(key, v), with the pace followed, gives the
// value the game worked out on the pace's first loop on its other loops too (a thrust worked out
// from where things stood as the machine's loop began, or whether a craft turns); and shown(at,
// draw, mine) keeps a drawing the game makes for one loop (a beam, a flash), which the machine shows
// until its next loop's frame, to be made again where the port calls again(at), on each later loop
// of the pace, and with mine on this loop too, the port then leaving it out where the game made it
// (it returns whether the game makes it there). wait() answers a wait of the game's own that holds
// each loop to the machine's speed, such as a frame limiter counting video frames
// (games/spectrum/carrier-command): false, the loop goes on at once, its speed kept by the ticks
// and the step's shares.
(function (root) {
'use strict';

function attach(rt, table) {
  const P = rt.P, M = P.M, T = Object.assign({ switches: [], repeats: [], ctrl: null, ctrlRepeats: [], held: [], speeds: [{ name: '', K: 1 }] }, table);
  const fx = {
    rt, T, on: false, speed: 0, K: T.speeds[0].K, game: P.plug, loops: 0, between: null,
    loop: { start: T.start, work: new Set(T.work), cap: T.cap, begin: T.follow ? () => begin(fx) : null },
  };
  // the loops so far: a loop is counted as it ends, so every job in one loop sees the same count
  fx.loop.between = () => { fx.loops++; if (fx.between) fx.between(); };
  const tick = () => rt.ticks;
  // an angle: the whole step the game holds, and the share of a step past it in K-ths; the game
  // setting the angle itself (a whole step, plug-in point whole, or another value) ends the share
  const angle = a => {
    let s = fx.ang.get(a);
    if (!s || s.at !== M[a]) { s = { at: M[a], n: 0 }; fx.ang.set(a, s); }
    return s;
  };
  const kind = act => (T.switches.includes(act) ? 'switch'
    : T.repeats.includes(act) || (T.ctrl !== null && T.ctrlRepeats.includes(act) && M[T.ctrl]) ? 'repeat' : 'move');
  const holding = () => fx.hold && tick() - fx.hold.from < fx.hold.K;
  fx.plug = {
    // a move: 1/K of the step each loop (the pointer: its share of the C64's own pace), and what is
    // left of a unit carried to the next loop while the key stays down
    step(key, v) {
      const r = T.steps[key], num = r === 'pace' ? 1 : T.tick, den = r === 'pace' ? fx.K : r;
      fx.stepped.add(key);
      let acc = fx.carry.has(key) ? fx.carry.get(key) : Math.floor(den / 2);
      acc += v * num;
      const out = Math.floor(acc / den);
      fx.carry.set(key, acc - out * den);
      return out;
    },
    // a share of a turn: 1/K of the step, the whole steps crossed given to the game
    turn(a, by) {
      const s = angle(a);
      s.n += by;
      const w = Math.floor(s.n / fx.K);
      s.n -= w * fx.K;
      s.at = (((s.at + w) % T.turn) + T.turn) % T.turn;
      return Math.abs(w);
    },
    frac(a) { const s = fx.ang.get(a); return s && s.at === M[a] ? s.n / fx.K : 0; },
    whole(a) { fx.ang.delete(a); },
    // the controls read: a step whose key was up since the last read has nothing carried
    read() {
      for (const k of [...fx.carry.keys()]) if (!fx.stepped.has(k)) fx.carry.delete(k);
      fx.stepped.clear();
      fx.before = fx.now; fx.now = new Set();
    },
    // a move each loop; a switch when its key goes down; a repeat then and once a step, every K
    // loops (K ticks, but for the loops a wait inside holds longer, as a sound that holds the
    // processor: counted in ticks, such a repeat would come every loop and hold every share)
    take(act) {
      const k = kind(act), id = k === 'repeat' && !T.repeats.includes(act) ? act + 0x100 : act, n = fx.loops;
      fx.now.add(id);
      if (k === 'move') return true;
      if (!fx.before.has(id)) { fx.last.set(id, n); return true; }
      if (k === 'repeat' && fx.last.has(id) && n - fx.last.get(id) >= fx.K) { fx.last.set(id, n); return true; }
      return false;
    },
    // a value the game sets once a pace from what it worked out for the whole step (a craft's
    // bank, from a turn rate it changes once a pace): with the pace followed, eased from where it
    // stood as the machine's loop began to the game's value, which it reaches on the loop's last
    // share; otherwise the game's value
    ease(key, from, to) {
      if (!T.follow) return to;
      let e = fx.eased.get(key);
      if (!e || e.shadow !== fx.shadow || e.to !== to || e.wrote !== from) {
        e = { shadow: fx.shadow, from, to, wrote: from };
        fx.eased.set(key, e);
      }
      const done = fx.K - fx.left;                 // the loops of this shadow loop so far, this one too
      e.wrote = e.from + Math.round((to - e.from) * done / fx.K);
      return e.wrote;
    },
    // a job whose effect adds up: once a step, every K loops as a repeat is
    once(key) {
      if (T.follow) { if (fx.first) fx.onceAt.set(key, { t: tick(), n: fx.loops, K: fx.K }); return fx.first; }
      const n = fx.loops, l = fx.onceAt.get(key);
      if (l !== undefined && n - l.n < fx.K) return false;
      fx.onceAt.set(key, { t: tick(), n, K: fx.K });
      return true;
    },
    // the share of a pace gone since the job once a pace `key` last ran (plug-in point once), at
    // most 1: a mod that moves what it draws in that job draws it that share of the way from where
    // it stood to where it put it, so it glides as the game's own steps do
    since(key) { const l = fx.onceAt.get(key); return l === undefined ? 1 : Math.min(1, (tick() - l.t) / l.K); },
    // the loops a step is shared over this loop, for a share the port works out itself
    parts() { return fx.K; },
    // a value the game works out once a pace: with the pace followed, the first loop's on every
    // loop of the shadow loop (the first time the key is asked in it, when it comes later)
    keep(key, v) {
      if (!T.follow) return v;
      const k = fx.kept.get(key);
      if (k && k.shadow === fx.shadow) return k.v;
      fx.kept.set(key, { shadow: fx.shadow, v });
      return v;
    },
    // a drawing the game makes for one loop, kept for the pace's later loops (and with mine, this
    // one: the game leaves it out where it made it)
    shown(at, draw, mine) {
      fx.shown.push({ at, draw, mine: !!mine, t: tick(), K: fx.K, shadow: fx.shadow });
      return !mine;
    },
    again(at) {
      const t = tick();
      fx.shown = fx.shown.filter(s => (T.follow ? s.shadow === fx.shadow : t - s.t < s.K));
      for (const s of fx.shown) if (s.at === at && (s.mine || t !== s.t)) s.draw();
    },
    // shown for one loop: from the loop that shows it, for K ticks, the game reads it as shown
    // after it has taken it down, and what goes with it as it was
    held(a, v) {
      const h = T.held.find(x => x.at === a);
      if (h) {
        if (v === h.shown) { if (!holding()) fx.hold = { from: tick(), K: fx.K, with: new Map() }; return v; }
        return v === h.gone && holding() ? h.shown : v;
      }
      if (!holding() || !T.held.some(x => x.with.includes(a))) return v;
      if (!fx.hold.with.has(a)) fx.hold.with.set(a, v);
      return fx.hold.with.get(a);
    },
    // a wait of the game's own that holds each loop to the machine's speed: the loop goes on
    wait() { return false; },
    // the message's wait: play goes on, and the name goes back on the first loop after the
    // countdown has run out
    after(asked, a) {
      if (asked) fx.owed = true;
      if (!fx.owed || M[a]) return false;
      fx.owed = false;
      return true;
    },
  };
  reset(fx);
  return fx;
}
function reset(fx) {
  Object.assign(fx, { ang: new Map(), carry: new Map(), stepped: new Set(), before: new Set(), now: new Set(),
    last: new Map(), onceAt: new Map(), hold: null, owed: false, left: 0, first: true, shadow: 0, eased: new Map(),
    kept: new Map(), shown: [] });
}
// a loop starts (a game that follows the machine's pace): the first of a shadow loop reads K again,
// and each carry keeps its share of a unit
function begin(fx) {
  if (fx.left > 0) { fx.first = false; fx.left--; return; }
  const K = Math.min(fx.T.most || Infinity, Math.max(fx.T.least || 1, Math.round(fx.rt.machineBeats())));
  if (K !== fx.K) for (const [k, a] of fx.carry) fx.carry.set(k, Math.min(K - 1, Math.floor(a * K / fx.K)));
  fx.K = K; fx.first = true; fx.left = K - 1; fx.shadow++;
}

function set(fx, on, speed) {
  if (speed !== undefined && speed !== fx.speed) {
    // a fractional angle keeps its place; a carry starts again
    const K = fx.T.speeds[speed].K;
    for (const s of fx.ang.values()) s.n = Math.min(K - 1, Math.round(s.n * K / fx.K));
    fx.carry.clear();
    fx.speed = speed; fx.K = K;
  }
  if (on !== fx.on) {
    fx.on = on;
    reset(fx);
    fx.rt.P.plug = on ? fx.plug : fx.game;
  }
}

function run(fx, ms, between) {
  fx.between = between || null;
  return fx.rt.runTicks(ms * fx.T.hz / 1000, fx.loop);
}

root.FastCPU = { attach, set, run };
})(typeof window !== 'undefined' ? window : globalThis);
