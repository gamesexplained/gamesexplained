// A scene of the game for a page's demonstrations: the port (src/) on chips of its own, one frame at
// a time and as fast as the browser can go, so that a page can be in any stage in a few milliseconds.
// The Play tab has a clock that counts the processor's cycles (runtime.js); here each raster band
// runs on its line at once, which is what the game does whenever it keeps up with the beam.
// Refers to DeltaPort, DeltaVars, and site/lib/collide.js.
//
//   const s = DeltaScene.create(ram)     ram: the game's 64 KB, as C64.load gives it from listing.json
//   s.M, s.V, s.P       the game's memory, the names of its variables, and the port's routines
//   s.joy, s.keys       the stick in port 2 (active low) and the keys held, by the game's names
//   s.frame(record)     one frame. With record, returns it for C64.renderFrame
//   s.sid               the frame's writes to the sound chip, [register, value, ...]
//   s.snap(), s.load(x) the whole scene, to come back to
//   s.toPlay()          from the entry to the first frame of a game in which the ship can fly
//   s.toStage(n)        the same in stage n, 1-32
//   s.onlyRecords(...n) the stage's list replaced by these attack records, round and round, from now on
//   s.unhurt = true     the ship takes no harm: the moment of safety the game gives after the shield
//                       has taken a hit never runs out
(function (root) {
'use strict';
const LINE = 63, LINES = 312, FRAME = LINE * LINES;
const KEYS = { RETURN: 0x01, F1: 0x04, F3: 0x05, F5: 0x06, W: 0x09, A: 0x0A, D: 0x12, T: 0x16, X: 0x17, SPACE: 0x3C, STOP: 0x3F };
const LIST = 0x0300;                               // a page the game leaves alone
function create(ram) {
  const V = root.DeltaVars, M = new Uint8Array(ram), colour = new Uint8Array(0x400), vic = new Uint8Array(0x40), sidw = new Uint8Array(0x20);
  let cmp = 0, pra = 0x7F, pra2 = 0x3F, t = 0, line0 = 0, rec = null, n = 0;
  const s = { M, V, joy: 0x1F, keys: new Set(), sid: [], unhurt: false };
  const collide = root.C64Collide.create(vic, a => M[(3 - (pra2 & 3)) * 0x4000 + a], i => colour[i]);
  const note = (a, v) => { if (rec) { const c = t - line0; rec.writes.push([Math.min(LINES - 1, Math.floor(c / LINE)), c % LINE + 1, a, v]); } };
  function vicWrite(r, v) { v &= 255; r &= 0x3F; collide.to(t); if (r === 0x12) cmp = v; else if (r !== 0x19) vic[r] = v; if (r < 47 && r !== 0x19 && r !== 0x1A) note(0xD000 + r, v); }
  function sidWrite(r, v) { sidw[r & 0x1F] = v; s.sid.push(r & 0x1F, v & 255); }
  function read(a) {
    if (a < 0xD400) { const r = a & 0x3F; return r === 0x1E || r === 0x1F ? collide.read(r, t) : r === 0x12 ? Math.floor((t - line0) / LINE) & 255 : r === 0x19 ? 0x71 : vic[r]; }
    if (a < 0xD800) return 0xFF;
    if (a < 0xDC00) return colour[a - 0xD800] | 0xF0;
    const r = a & 15;
    if (a >= 0xDD00) return r === 0 ? pra2 : 0xFF;
    if (r === 0) return pra & (0xE0 | s.joy);
    if (r !== 1) return 0xFF;
    let v = 0xFF;
    for (const k of s.keys) if (!(pra & 1 << (KEYS[k] >> 3))) v &= ~(1 << (KEYS[k] & 7));
    return v;
  }
  function write(a, v) {
    v &= 255;
    if (a < 0xD400) vicWrite(a, v); else if (a < 0xD800) sidWrite(a, v); else if (a < 0xDC00) colour[a - 0xD800] = v & 15;
    else if (a === 0xDC00) pra = v; else if (a === 0xDD00) { pra2 = v; note(a, v); }
  }
  // a band's cycles, with those the video chip takes from the processor on each line on top: for the
  // sprites on it, and for a row of characters
  function tick(c) {
    while (c > 0) {
      const at = t % LINE, ln = Math.floor(t / LINE) % LINES;
      let n = 0;
      for (let k = 0; k < 8; k++) if (vic[0x15] >> k & 1 && (ln - vic[2 * k + 1] & 255) < 21) n++;
      const free = LINE - (n ? 2 * n + 3 : 0) - (ln >= 48 && ln < 248 && vic[0x11] & 0x10 && (ln & 7) === (vic[0x11] & 7) ? 40 : 0);
      if (at < free) { const k = Math.min(c, free - at); t += k; c -= k; }
      if (t % LINE >= free) t += LINE - t % LINE;
    }
  }
  const P = root.DeltaPort.makePort(M, {
    read, write, vicRead: r => read(0xD000 | r & 0x3F), vicWrite, sidRead: () => 0xFF, sidWrite,
    colourRead: i => colour[i & 0x3FF], colourWrite: (i, v) => { colour[i & 0x3FF] = v & 15; },
    ciaRead: r => read(0xDC00 | r & 15), ciaWrite: (r, v) => write(0xDC00 | r & 15, v), cia2Read: r => read(0xDD00 | r & 15), cia2Write: (r, v) => write(0xDD00 | r & 15, v),
    tick, show: note,
  });
  // the score panel's sprites are set in the bottom border, after the frame's work, when the icons
  // above have been drawn
  const panel = P.irq_panel_sprites;
  P.irq_panel_sprites = () => { t = Math.max(t, line0 + 284 * LINE); return panel(); };
  s.P = P;
  const main = P.main();
  M[0] = 0x2F; M[1] = 0x35;
  main.next();                                     // the entry, up to the main loop's first wait
  s.frame = record => {
    line0 = n * FRAME; t = line0; s.sid = [];
    rec = record ? { frame: n, vic: Array.from(vic.subarray(0, 47)), cia2: [pra2, 0x3F], writes: [], mem: M.slice(), colourMem: colour.slice() } : null;
    if (s.unhurt) M[V.SHIELD_WAIT] = 2;
    let sounded = false;
    for (let from = -1; cmp > from;) {
      from = cmp;
      if (!sounded && from >= 0xE4) { sounded = true; main.next(); main.next(); }
      t = Math.max(t, line0 + from * LINE + 2);
      P.irq_handler();
    }
    n++;
    const f = rec; rec = null;
    return f;
  };
  s.snap = () => ({ M: M.slice(), colour: colour.slice(), vic: vic.slice(), sidw: sidw.slice(), cmp, pra, pra2, n, c: JSON.stringify(collide.save()) });
  s.load = x => { M.set(x.M); colour.set(x.colour); vic.set(x.vic); sidw.set(x.sidw); cmp = x.cmp; pra = x.pra; pra2 = x.pra2; n = x.n; collide.load(JSON.parse(x.c)); };
  s.sidNow = () => { const a = []; for (let r = 0; r < 25; r++) a.push(r, sidw[r]); return a; };
  s.run = (k, until) => { for (; k > 0; k--) { if (until && until()) return true; s.frame(); } return !until; };
  s.playing = () => M[V.IN_STAGE] && !M[V.LAUNCH] && !M[V.STAGE_START] && !M[V.DEATH] && !M[V.RESTART] && !M[V.CLEARED] && !M[V.SHIP_HIT] && !M[V.GAME_OVER];
  s.toPlay = () => { s.joy = 0x1F; s.run(100); s.joy = 0x0F; s.run(4); s.joy = 0x1F; if (!s.run(900, s.playing)) throw new Error('no game'); return s; };
  s.toStage = k => {
    if (!M[V.IN_STAGE]) s.toPlay();
    if (k > 1) { M[V.STAGE] = k - 2; M[V.CLEARED] = 1; s.run(3); if (!s.run(1500, s.playing)) throw new Error('no stage ' + k); }
    // the wave list goes on from stage to stage, so the place in it is moved too
    const list = P.word(0x8089);
    let i = 0;
    for (let n = k > 22 ? 23 : 1; n < k; n++) i = M.indexOf(0xFF, list + i) - list + 1;
    from(i, M[list + i]);
    return s;
  };
  // the game keeps the page of the stage's list in the operands of three instructions
  // the next wave is the one at i in the list, record k
  function from(i, k) {
    const at = 0xAB00 + 8 * k;
    M[V.GROUP_SIZE] = M[at + 3] & 7;
    P.enemies_clear();
    for (let x = 1; x < 8; x++) { M[V.FRAME + x] = 0x9B; M[V.ANIM_AT + x] = 0; M[V.ANIM_FROM + x] = 0; }
    M[V.EARNS] = 0; M[V.COSTS] = 0; M[V.SHOP] = 0;
    M[V.WAVE] = i - 1; M[V.WAVE_SAVED] = i & 255; M[V.WAVE_WAIT] = 1; P.setWord(V.NEXT_GROUP, at); P.setWord(V.GROUP, at);
  }
  s.onlyRecords = (...list) => {
    for (let i = 0; i < 256; i++) M[LIST + i] = list[i % list.length];
    for (const a of [0x3F85, 0x8089, 0x8152]) P.setWord(a, LIST);
    from(0, list[0]);
  };
  return s;
}
root.DeltaScene = { create, LINE, LINES, FRAME };
})(typeof window !== 'undefined' ? window : globalThis);
