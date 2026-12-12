// What the How it works, Discoveries, Caverns and Graphics pages draw and play with the Play tab's
// port (port/src/mm.js), on the game's memory as the listing gives it (Spectrum.load in a page,
// port_check's g.listing() in a test). Each page carries this block and the port's beside it;
// test_play.js holds every copy of both to the files here.
//
//   MMView.memory(ram, rom)           the 64 KB the other calls take: a copy of the listing's ram (Spectrum.load)
//                                     with the ROM's font put in from rom, { from, hex }
//                                     (rom-excerpt.json, which each page carries as #mm-rom)
//   MMView.port(mem)                  { P, M }: the port on a copy of the 64 KB, with nobody at the
//                                     keys and the beeper's writes going nowhere
//   MMView.finish(gen)                runs one of the port's generators to its end; its value
//   MMView.title(mem)                 the memory as the title screen leaves it (START, $85CC), the
//                                     tune played to its end and the message scrolled
//   MMView.cavern(mem, n, opts)       the memory as cavern n (0-19) stands after opts.passes passes of
//                                     the main loop from its start (default 1), with nobody at the
//                                     keys; opts.before(P) runs first (a poke), opts.each(P, k) after
//                                     each pass. The screen is at $4000
//   MMView.record(P, run)             { edges: [[T, level]], T }: the beeper's changes while run()
//                                     runs, level bit 4 of each write that changes it, T from 0
//   MMView.titleTune(mem)             the title tune as play_tune ($92DC) plays it, to its end:
//                                     { edges, T, notes: [{ t, len, d, e, keys: [a, b] }] }, t the
//                                     note's start in T-states, d and e its two pitch counts, keys
//                                     the two piano keys it lights (attribute addresses)
//   MMView.gameTune(mem, passT, n)    n notes of the in-game tune as play_note ($8836) plays them,
//                                     one call a pass of passT T-states: { edges, T, notes }
//   MMView.scene(mem, n, opts)        a stretch of play in cavern n from its start, as a recording:
//                                     { edges, T, frames: [{ t, screen, border }] }, border the
//                                     colour of the last write to port $FE. opts.keys(k)
//                                     gives the keys held in pass k (KEYS names), opts.before(P) and
//                                     opts.each(P, k) poke, opts.passes (default 40) and opts.passT
//                                     (default 275,444, the mean pass with the tune off) set the
//                                     time; a death, the cavern's end or the game over is followed
//                                     to its end (MANDEAD, NXSHEET, ENDGAM) and ends the stretch. A
//                                     frame of the screen is kept at each pass's end and every
//                                     69,888 T-states while a sound plays. opts.warm passes (default
//                                     0) run first, with nobody at the keys and nothing kept, so the
//                                     screen shows the cavern when the stretch starts: until the
//                                     first pass copies its picture there, the screen still holds
//                                     the title screen's. opts.watch(M), when given, is kept with each
//                                     frame as its v
//   MMView.KEYS                       the keys a scene can hold: their half-row and bit
//   MMView.hz(count, turn)            the pitch of a square wave that turns over every count turns
//                                     of a loop of turn T-states
//   MMView.Sound                      { play(edges, T) -> Promise of the start time, stop(),
//                                     now() }: the edges through the site's beeper (SpectrumAY.host)
(function (root) {
'use strict';
const FRAME = 69888, CLOCK = 3500000;
const SHEET = 0x8407, NOMEN = 0x8457, NOTE_COUNT = 0x845B, MUSIC = 0x845C;

function memory(ram, rom) {
  const mem = new Uint8Array(0x10000);
  mem.set(ram.subarray ? ram.subarray(0, 0x10000) : ram);
  for (let i = 0; i < rom.hex.length / 2; i++) mem[rom.from + i] = parseInt(rom.hex.substr(2 * i, 2), 16);
  return mem;
}
function port(mem) {
  const M = mem.slice();
  const P = root.MMPort.makePort(M, { in: () => 0xFF, out: () => {} });
  return { P, M };
}
function finish(gen) {
  let r;
  do r = gen.next(); while (!r.done);
  return r.value;
}
// the memory as the title screen leaves it when the demo starts (START, $85CC): its colours for the
// bottom third of the screen stay through play
const started = new WeakMap();
function title(mem) {
  if (!started.has(mem)) {
    const { P, M } = port(mem);
    finish(P.START());
    started.set(mem, M);
  }
  return started.get(mem);
}
function cavern(mem, n, opts = {}) {
  const { P, M } = port(title(mem));
  M[0x845A] = 0;                         // DEMO: a game, not the demo
  P.new_game();
  M[SHEET] = n; M[NOMEN] = opts.lives === undefined ? 2 : opts.lives;
  M[MUSIC] |= 2;                         // the tune off: a pass then plays no note
  finish(P.NEWSHT());
  for (let k = 0; k < (opts.warm || 0); k++) finish(P.pass());
  if (opts.before) opts.before(P);
  const passes = opts.passes === undefined ? 1 : opts.passes;
  for (let k = 0; k < passes; k++) {
    const go = finish(P.pass());
    if (opts.each) opts.each(P, k, go);
    if (go !== 'LOOP') break;
  }
  return M;
}
function record(P, run) {
  const edges = [], keep = P.io.out;
  let level = -1;
  P.T = 0;
  P.io.out = (port, v, t) => {
    if ((port & 255) !== 0xFE) return;
    const b = (v >> 4) & 1;
    if (b !== level) { edges.push([t, b]); level = b; }
  };
  try { run(); } finally { P.io.out = keep; }
  return { edges, T: P.T };
}
function titleTune(mem) {
  const { P, M } = port(mem);
  const notes = [];
  const r = record(P, () => {
    const g = P.play_tune(0x846E);
    let iy = 0x846E;
    notes.push({ t: P.T, len: M[iy], d: M[iy + 1], e: M[iy + 2], keys: [P.piano_key(M[iy + 1]), P.piano_key(M[iy + 2])] });
    for (let y = g.next(); !y.done; y = g.next()) {
      iy += 3;
      if (M[iy] === 0xFF) continue;
      notes.push({ t: P.T + (M[0x8459] ? 352 : 333), len: M[iy], d: M[iy + 1], e: M[iy + 2], keys: [P.piano_key(M[iy + 1]), P.piano_key(M[iy + 2])] });
    }
  });
  return Object.assign(r, { notes });
}
function gameTune(mem, passT, n = 128) {
  const { P, M } = port(mem);
  M[NOTE_COUNT] = 0xFF;
  const notes = [];
  const r = record(P, () => {
    for (let k = 0; k < n; k++) {
      P.T = k * passT;
      const a = (M[NOTE_COUNT] + 1) & 255;
      notes.push({ t: P.T, count: M[0x858C + ((a & 0x7E) >> 1)], i: (a & 0x7E) >> 1 });
      P.play_note();
    }
    P.T = n * passT;
  });
  return Object.assign(r, { notes });
}
// the keys, by the half-row's port high byte and the key's bit in it
const KEYS = { O: [0xDF, 1], P: [0xDF, 0], SPACE: [0x7F, 0], ENTER: [0xBF, 0], H: [0xBF, 4], A: [0xFD, 0] };
function scene(mem, n, opts = {}) {
  const { P, M } = port(title(mem));
  M[0x845A] = 0; P.new_game();
  M[SHEET] = n; M[NOMEN] = opts.lives === undefined ? 2 : opts.lives;
  M[MUSIC] |= 2;
  finish(P.NEWSHT());
  for (let k = 0; k < (opts.warm || 0); k++) finish(P.pass());
  if (opts.before) opts.before(P);
  const passT = opts.passT || 275444, passes = opts.passes || 40;
  let held = [];
  P.io.in = port => {
    let v = 0xFF;
    const h = (port >> 8) & 255;
    for (const k of held) { const [row, bit] = KEYS[k]; if ((h & ~row & 255) === 0) v &= ~(1 << bit); }
    return v;
  };
  const frames = [];
  let base = 0, next = 0;
  let border = M[0x8073];
  const snap = t => frames.push({ t, screen: M.slice(0x4000, 0x5B00), border, v: opts.watch ? opts.watch(M) : undefined });
  const edges = [];
  let level = -1;
  P.io.out = (pt, v, t) => {
    if ((pt & 255) !== 0xFE) return;
    border = v & 7;
    const at = base + t;
    if (at >= next) { snap(at); next = at + FRAME; }
    const b = (v >> 4) & 1;
    if (b !== level) { edges.push([at, b]); level = b; }
  };
  snap(0);
  let go = 'LOOP';
  for (let k = 0; k < passes && go === 'LOOP'; k++) {
    held = opts.keys ? opts.keys(k) || [] : [];
    base = k * passT; P.T = 0;
    go = finish(P.pass());
    if (opts.each) opts.each(P, k, go);
    snap(base + Math.max(P.T, passT - 1));
  }
  if (go !== 'LOOP') {
    held = [];
    base = frames[frames.length - 1].t + 1; P.T = 0; next = base;
    finish(go === 'MANDEAD' ? P.MANDEAD() : go === 'NXSHEET' ? P.NXSHEET() : P.ENDGAM());
    snap(base + P.T);
  }
  const T = frames[frames.length - 1].t;
  return { edges, T, frames, go };
}
const hz = (count, turn) => CLOCK / (2 * (count || 256) * turn);

// the beeper through the site's model (site/lib/ay.js): its frames are the 128's, so the times scale
const Sound = (() => {
  let host = null, started = 0;
  return {
    async play(edges, T) {
      if (typeof root.SpectrumAY === 'undefined') throw new Error('the site\'s sound script (lib/ay.js) is missing');
      if (host) { try { host.ctx.close(); } catch (e) { /* already closed */ } host = null; }
      host = await root.SpectrumAY.host({ gain: 0.5, most: Math.ceil(T / FRAME) + 100 });
      await host.ctx.resume();
      const SCALE = 70908 / FRAME, frames = [];
      for (const [t, v] of edges) {
        const k = Math.floor(t / FRAME);
        while (frames.length <= k) frames.push([]);
        frames[k].push(Math.round((t - k * FRAME) * SCALE), 16, v);
      }
      while (frames.length * FRAME < T) frames.push([]);
      frames.push([0, 16, 0]);
      started = host.ctx.currentTime + 0.05;
      host.push(frames);
      return started;
    },
    stop() { if (host) { try { host.ctx.close(); } catch (e) { /* already closed */ } host = null; } },
    now() { return host ? host.ctx.currentTime - started : null; },
  };
})();

root.MMView = { FRAME, CLOCK, KEYS, memory, port, finish, title, cavern, scene, record, titleTune, gameTune, hz, Sound };
})(typeof window !== 'undefined' ? window : globalThis);
