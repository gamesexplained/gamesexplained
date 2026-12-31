// A stage for the pages' demonstrations: the port's own routines (src/, those the Play tab runs)
// played one video frame at a time on the listing's memory, set up where a demonstration wants it and
// drawn whole or in close-up. It keeps no beam: a picture is the memory and the video chip's registers
// at the end of a frame. Everything the game decides is the game's.
//
//   const st = QixStage.create(ram, { seed })   ram: the listing's 64 KB (C64.load(...).ram);
//                      seed: chance made from it, the same each time; without it, from Math.random
//   st.level(n, o)     level n set up and its marker standing on the edge. o.colours is an entry of
//                      the 32 pairs of field colours, o.pattern one of the ten fill patterns,
//                      o.qix [x1, y1, x2, y2] where the first Qix begins, so that it is on no claim's side
//   st.frame(stick, other)   one frame, the stick in port 2 as bits (QixStage.UP and so on), and the
//                      one in port 1
//   st.cut(x, y, way, fast)   a claim made at once by the game's own routines: from x, y on the edge
//                      along way, [[direction, pixels], ...], until it meets the edge again
//   st.put(x, y)       the marker put at x, y on the edge
//   st.qix(k, x1, y1, x2, y2)   Qix k (1 or 2) put there, its trail taken off
//   st.at(x, y)        what the game's map ($E000) says is at x, y: 0 open, 1 taken, 2 Qix, 3 edge
//   st.M, st.P, st.vic   the game's memory and routines, the video chip's registers
//   st.state           the part of the program under way: 'level_loop', 'life_lost', 'claim_wait' ...
//   st.on(state)       set by a demonstration: called as each part begins; returning another part's
//                      name goes there instead
//   st.cast            which parts of a pass run: { qix, enemies, fuse, timer }, all true
//   st.slow            1, or how many times slower a claim's search and fill are shown
//   st.tune(n), st.tuneFrame()   a tune by the game's player, a frame at a time; st.effect(n) starts a
//                      sound effect and gives its first frame's writes, st.effect() each frame after
//   st.onSid           f(writes) after each frame: [register, value, ...]
//   st.pixels()        the picture, 320 by 200, a colour number a pixel
//   st.draw(ctx, view, px)   the same on a canvas: view { x, y, w, h, s } is the piece of it, the scale
//
// The field is 160 pixels across and 200 down; a pixel of it is two of the picture's across.
//
// In a page: QixStage.play(canvas, frame) calls frame() fifty times a second while the canvas is on
// the screen; QixStage.sound(button) is a demonstration's sound switch, { push(writes) };
// QixStage.hand(canvas, view) is the reader's hand on a picture; QixStage.keys(el) the arrows and
// Space while el has the focus; QixStage.steer(st, x, y) the stick that takes the marker to x, y;
// QixStage.box(st) a player of the page's own; QixStage.memory() resolves to the listing's memory;
// QixStage.mount(id, view, make) puts a demonstration in the page, QixStage.replay(ram, o) plays a
// moment of ordinary play again, and QixStage.icon(canvas, kind) draws a figure in a table.
(function (root) {
'use strict';
const UP = 1, DOWN = 2, LEFT = 4, RIGHT = 8, FIRE = 16;
const STEP = { [UP]: [0, -1], [DOWN]: [0, 1], [LEFT]: [-1, 0], [RIGHT]: [1, 0] }, BACK = { [UP]: DOWN, [DOWN]: UP, [LEFT]: RIGHT, [RIGHT]: LEFT };
const FRAME = 19656;                               // a PAL frame's cycles
const FIELD = { x0: 1, x1: 135, y0: 10, y1: 198 };
function rng(seed) {
  let s = (seed * 2654435761 >>> 0) || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s >>> 8 & 255; };
}
function create(ram, opt = {}) {
  const M = new Uint8Array(0x10000), colour = new Uint8Array(0x400), vic = new Uint8Array(0x40);
  const chance = opt.seed ? rng(opt.seed) : () => Math.random() * 256 | 0;
  let joy = 0, joy1 = 0, writes = [], it = null, wait = null, owed = 0, px = null;
  const cia = r => (r === 0 ? 0xE0 | 0x1F & ~joy : r === 1 ? 0xE0 | 0x1F & ~joy1 : r === 4 ? chance() : 0);
  const sid = (r, v) => { writes.push(r & 31, v & 255); };
  const read = a => (a >= 0xDC00 && a < 0xDD00 ? cia(a & 15) : 0);
  const io = {
    read, write: (a, v) => { if (a >= 0xD400 && a < 0xD800) sid(a, v); },
    vicRead: r => (r === 0x12 ? chance() : vic[r & 63]), vicWrite: (r, v) => { vic[r & 63] = v; },
    sidRead: () => chance(), sidWrite: sid,
    colourRead: i => colour[i & 0x3FF], colourWrite: (i, v) => { colour[i & 0x3FF] = v & 15; },
    ciaRead: cia, ciaWrite() {}, cia2Read: () => 0, cia2Write() {},
  };
  const P = root.QixPort.makePort(M, io, ram);
  const cast = { qix: true, enemies: true, fuse: true, timer: true };
  for (const [name, who] of Object.entries({ qix_step: 'qix', enemies_step: 'enemies', fuse_tick: 'fuse', timer_bar_tick: 'timer' })) {
    const f = P[name]; P[name] = () => { if (cast[who]) f(); };
  }
  // the program from one of its parts on, as P.main runs it
  const program = function* (go, arg) {
    for (;;) {
      let next;
      if (typeof go === 'string') {
        st.state = go; const other = st.on && st.on(go);
        if (other) { go = other; arg = undefined; continue; }
      }
      try { next = yield* (typeof go === 'function' ? go() : P[go](arg)); } catch (e) { if (!P.isJump(e)) throw e; next = [e.go, e.arg]; }
      [go, arg] = Array.isArray(next) ? next : [next, undefined];
      if (!go) return;
    }
  };
  // what the program does between two yields costs the game time, where there is enough to see
  const costOf = v => {
    if (v === P.REST) return st.state === 'claim_wait' ? 7000 * st.slow : 0;
    if (v.cp === 0xABCE) return 2000 * st.slow;
    if (v.cp === 0xA7A7) return M[0x74] & 0x80 ? 0 : 10600;
    return v.cp === 0xA709 ? 11800 : 0;
  };
  const st = {
    M, P, vic, colour, cast, slow: 1, on: null, onSid: null, state: '', frames: 0,
    get stick() { return joy; }, set stick(v) { joy = v; },
    level(n = 1, o = {}) {
      M.set(ram); colour.fill(0); vic.fill(0); writes = []; joy = 0; this.state = ''; this.frames = 0;
      M[0x02A6] = 1; M[0x1551] = 1;
      M[0x1552] = 0x31; M[0x1553] = 0; M[0x159A] = 0; M[0x8836] = 0; M[0x1558] = 0;
      const on = this.on; this.on = null;
      P.shuffle_tunes(); P.startLevel = n;
      const pair = () => { if (o.colours !== undefined) M[0x0205] = M[0x121B + o.colours]; if (o.pattern !== undefined) this.pattern(o.pattern); };
      this.go('game_start'); this.skip(() => this.state === 'round_start'); pair();
      this.skip(() => this.state === 'level_loop'); pair(); P.level_params(); P.draw_status();
      this.on = on;
      if (o.qix) this.qix(1, ...o.qix);             // out of the way of the claims to come
      return this;
    },
    pattern(k) { for (let i = 0; i < 16; i++) { M[0x02A1 - i] = M[0x1000 + 16 * k + i]; M[0x02B1 - i] = M[0x10B0 + (16 * k + i & 255)]; } },
    go(state, arg) { it = program(state, arg); wait = null; owed = 0; return this; },
    // frames nobody sees or hears
    skip(done, most = 6000) {
      const f = this.onSid, s = this.slow; this.onSid = null; this.slow = 0;
      while (!done() && most--) this.frame(0);
      this.onSid = f; this.slow = s; owed = 0;
      return most >= 0;
    },
    frame(stick = 0, other = 0) {
      joy = stick; joy1 = other; px = null; writes = []; this.frames++;
      P.irq_play_work();
      owed = Math.max(0, owed - FRAME);
      while (it && owed < FRAME) {
        if (wait) {
          if (wait.until) { if (!wait.until()) break; } else if (wait.frames-- > 0) break;
          wait = null;
        }
        const r = it.next();
        if (r.done) { it = null; break; }
        const v = r.value || { frames: 1 };       // a bare yield is a turn of a loop that waits
        if (v.until) wait = { until: v.until }; else if (v.line !== undefined) wait = { frames: 1 }; else if (v.frames) wait = { frames: v.frames };
        owed += costOf(v);
      }
      if (this.onSid) this.onSid(writes);
      return this;
    },
    // a tune by the game's player, a frame at a time: tuneFrame gives the frame's writes, or null at its end
    tune(n) { M[0x410D] = 0xF0; M[0x410E] = 5; P.copy_music_to_E000(); P.music_start(n); return this; },
    tuneFrame() { writes = []; const on = P.music_frame(); return on || writes.length ? writes : null; },
    effect(n) { writes = []; if (n !== undefined) { P.music_stop(); sid(0x18, 0x4F); P.store(0x8813, 0); P.play_sfx(n); } P.sfx_update(); return writes; },
    put(x, y) { M[0x31] = x; M[0x32] = y; P.marker_place(); P.fill_vars_reset(); return this.touch(); },
    cut(x, y, way, fast = false) {
      const was = Object.assign({}, cast), on = this.on, to = [M[0x31], M[0x32]];
      this.on = null; P.fill_plane(0, 0x60, 0); this.put(x, y);
      Object.assign(cast, { qix: false, enemies: false, fuse: false, timer: false });
      this.trailOff();
      for (const [dir, n] of way) {
        const [dx, dy] = STEP[dir], x0 = M[0x31], y0 = M[0x32];
        for (let k = 0; k < 4 * n + 40 && !(M[0x28] & 0x80); k++) {
          if ((M[0x31] - x0) * dx + (M[0x32] - y0) * dy >= n) break;
          P.store(0x2E, dir | (fast ? M[0x2B] & 0x80 ? 0 : FIRE : FIRE));
          P.marker_step(); if (M[0x8B08]) { M[0x8B08]--; P.draw_step(); }
        }
      }
      P.store(0x2E, 0);
      const done = !!(M[0x28] & 0x80);
      if (done) { this.state = 'cut'; this.go(function* () { yield* P.after_claim(); return 'level_loop'; }); this.skip(() => this.state === 'level_loop' || this.state === 'level_end' || this.state === 'life_lost'); }
      Object.assign(cast, was); this.on = on;
      this.put(...(this.at(...to) === 3 ? to : [M[0x31], M[0x32]]));
      return done;
    },
    // the Qix's lines taken off the picture, their trails emptied
    trailOff() {
      const n = M[0x156B];
      const list = [[0xB5, 'erase_trail1', 0x0287, 0x021E], [0xB6, 'erase_trail2', 0x028B, 0x0246]].slice(0, M[0xBB] & 0x80 ? 2 : 1);
      for (const [i, erase, , t] of list) { for (let k = n; k >= 0; k--) { M[i] = k; P[erase](); } for (let k = 0; k < 40; k++) M[t + k] = 0; M[i] = n; }
    },
    qix(k, x1, y1, x2, y2) {
      const q = k === 2 ? [0x028B, 0xB6, 'erase_trail2', 0x0246, 0x020C] : [0x0287, 0xB5, 'erase_trail1', 0x021E, 0x0210], n = M[0x156B];
      for (let i = n; i >= 0; i--) { M[q[1]] = i; P[q[2]](); }
      M.fill(0, q[3], q[3] + 40); M[q[1]] = n;
      M[q[0]] = M[q[4]] = x1; M[q[0] + 1] = M[q[4] + 2] = x2; M[q[0] + 2] = M[q[4] + 1] = y1; M[q[0] + 3] = M[q[4] + 3] = y2;
      return this.touch();
    },
    at(x, y) { return M[P.edge_addr(x, y)] >> 6 - 2 * (x & 3) & 3; },
    mine(x, y) { return (M[P.edge_addr(x, y, 0x60)] >> 6 - 2 * (x & 3) & 3) === 1; },   // the line being drawn
    touch() { px = null; return this; },
    get marker() { return { x: M[0x31], y: M[0x32], drawing: !!(M[0x2B] & 0x80) }; },
    get score() { return M[0x1560] | M[0x1561] << 8 | M[0x1562] << 16; },
    get claim() { return M[0x020A]; },
    // the picture: the bitmap in multicolour, then the sprites, the last in front of none
    pixels(sprites = true) {
      if (px && sprites) return px;
      const p = new Uint8Array(64000), back = vic[0x21] & 15;
      for (let c = 0; c < 1000; c++) {
        const s = M[0x0400 + c], col = [back, s >> 4, s & 15, colour[c]], at = (c / 40 | 0) * 2560 + c % 40 * 8;
        for (let y = 0; y < 8; y++) { const b = M[0x2000 + c * 8 + y], o = at + 320 * y; if (b) for (let k = 0; k < 4; k++) p[o + 2 * k] = p[o + 2 * k + 1] = col[b >> 6 - 2 * k & 3]; else if (back) p.fill(back, o, o + 8); }
      }
      if (!sprites) return p;
      for (const s of this.sprites()) QixStage.sprite(p, M, s);
      return px = p;
    },
    sprites() {
      const list = [];
      for (let n = 7; n >= 0; n--) {
        if (!(vic[0x15] >> n & 1)) continue;
        list.push({ n, shape: M[0x07F8 + n], x: (vic[2 * n] | (vic[0x10] >> n & 1) << 8) - 24, y: vic[2 * n + 1] - 50, wide: vic[0x1D] >> n & 1, tall: vic[0x17] >> n & 1,
          colour: vic[0x27 + n] & 15, multi: vic[0x1C] >> n & 1, one: vic[0x25] & 15, three: vic[0x26] & 15 });
      }
      return list;
    },
    draw(ctx, view = {}, p = this.pixels()) {
      const { x = 0, y = 0, w = 320, h = 200, s = 2, dx = 0, dy = 0 } = view, rgb = RGB();
      const img = new ImageData(w, h), d = new Uint32Array(img.data.buffer);
      for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
        const X = x + c, Y = y + r;
        d[r * w + c] = X >= 0 && X < 320 && Y >= 0 && Y < 200 ? rgb[p[Y * 320 + X]] : 0xFF000000;
      }
      blit(ctx, img, w, h, dx, dy, s);
    },
  };
  return st;
}
function sprite(p, M, s) {
  const zx = s.wide ? 2 : 1, zy = s.tall ? 2 : 1;
  for (let r = 0; r < 21; r++) for (let b = 0; b < 3; b++) {
    const v = M[s.shape * 64 + 3 * r + b];
    if (!v) continue;
    for (let k = 0; k < 8; k++) {
      let c = -1;
      if (s.multi) { const q = v >> 6 - (k & 6) & 3; if (q) c = q === 1 ? s.one : q === 2 ? s.colour : s.three; } else if (v >> 7 - k & 1) c = s.colour;
      if (c < 0) continue;
      for (let i = 0; i < zx; i++) for (let j = 0; j < zy; j++) { const X = s.x + (8 * b + k) * zx + i, Y = s.y + r * zy + j; if (X >= 0 && X < 320 && Y >= 0 && Y < 200) p[Y * 320 + X] = c; }
    }
  }
}
let rgb = null, spare = null;
const RGB = () => rgb || (rgb = Uint32Array.from(root.C64.PAL, h => (0xFF000000 | parseInt(h.slice(5, 7), 16) << 16 | parseInt(h.slice(3, 5), 16) << 8 | parseInt(h.slice(1, 3), 16)) >>> 0));
function blit(ctx, img, w, h, dx, dy, s) {
  if (!spare) spare = root.document.createElement('canvas');
  if (spare.width < w) spare.width = w;
  if (spare.height < h) spare.height = h;
  spare.getContext('2d').putImageData(img, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(spare, 0, 0, w, h, dx, dy, w * s, h * s);
}

// ---- a player of the page's own, and the reader's

// The stick that takes the marker to x, y: along the edge while the edge goes that way, and with out
// true off it, straight, once the way across is done. slow holds fire
function steer(st, x, y, o = {}) {
  const m = st.marker, dx = x - m.x, dy = y - m.y, fire = o.slow === false && m.drawing ? 0 : FIRE;
  if (Math.abs(dx) < 2 && Math.abs(dy) < 2) return 0;
  const h = dx > 0 ? RIGHT : LEFT, v = dy > 0 ? DOWN : UP;
  const want = Math.abs(dx) < 2 ? [v] : Math.abs(dy) < 2 ? [h] : Math.abs(dx) > Math.abs(dy) ? [h, v] : [v, h];
  const at = (d, n) => { const X = m.x + n * STEP[d][0], Y = m.y + n * STEP[d][1]; return X < FIELD.x0 || X > FIELD.x1 || Y < FIELD.y0 || Y > FIELD.y1 ? -1 : st.at(X, Y); };
  const free = d => at(d, 1) >= 0 && !(at(d, 1) & 1) && !(at(d, 2) & 1) && at(d, 2) >= 0, edge = d => at(d, 1) === 3;
  if (m.drawing) { for (const d of want) if (at(d, 1) === 3 || (at(d, 1) !== 1 && at(d, 2) !== 1)) return d | fire; return 0; }
  for (const d of want) if (edge(d)) return d;
  if (o.out !== false) for (const d of want) if (free(d)) return d | FIRE;
  return 0;
}
// Boxes drawn in from the edge and back, one after another, as the port's tests play: next() gives
// each frame's stick. o.deep and o.wide are the longest sides, o.slow the share drawn slowly
function box(st, o = {}) {
  const pick = n => Math.random() * n | 0;
  let b = null, along = 0, way = 0;
  return () => {
    const { x, y, drawing } = st.marker;
    if (st.state !== 'level_loop') { b = null; return 0; }
    if (b) {
      if (b.drew && !drawing) { b = null; along = 20 + pick(50); return 0; }
      if (drawing) b.drew = true;
      const [dx, dy] = STEP[b.way[b.leg]];
      if ((x - b.x) * dx + (y - b.y) * dy >= b.len[b.leg]) { b.leg++; b.x = x; b.y = y; if (b.leg > 2) { b = null; return 0; } }
      if (!drawing && ++b.idle > 12) { b = null; return 0; }
      return b.way[b.leg] | (b.slow || !drawing ? FIRE : 0);
    }
    const see = (d, n) => { const X = x + n * STEP[d][0], Y = y + n * STEP[d][1]; return X < 1 || X > 135 || Y < 10 || Y > 198 ? 3 : st.at(X, Y); };
    const open = [UP, DOWN, LEFT, RIGHT].filter(d => !see(d, 1) && !see(d, 2) && !see(d, 6));
    if (along-- > 0 || !open.length) {
      if (!way || see(way, 1) !== 3) { const go = [UP, DOWN, LEFT, RIGHT].filter(d => see(d, 1) === 3 && x + STEP[d][0] > 0 && d !== BACK[way]); way = go[pick(go.length)] || BACK[way] || LEFT; }
      return way;
    }
    const d = open[pick(open.length)], side = (d < 4 ? LEFT : UP) << pick(2);
    b = { way: [d, side, BACK[d]], len: [8 + pick(o.deep || 44), 10 + pick(o.wide || 50), 250], leg: 0, x, y, idle: 0, slow: Math.random() < (o.slow === undefined ? 0.4 : o.slow) };
    return d | FIRE;
  };
}

// frame() fifty times a second while the canvas can be seen
function play(canvas, frame) {
  let seen = false, last = 0, acc = 0, raf = 0;
  const tick = now => {
    raf = seen ? root.requestAnimationFrame(tick) : 0;
    acc += Math.min(200, last ? now - last : 20); last = now;
    let n = 0;
    while (acc >= 20) { acc -= 20; if (n++ < 5) frame(); }
  };
  const go = on => { seen = on; if (on && !raf) { last = 0; raf = root.requestAnimationFrame(tick); } };
  if (root.IntersectionObserver) new root.IntersectionObserver(es => go(es[es.length - 1].isIntersecting), { threshold: 0 }).observe(canvas); else go(true);
}
// The switch of a demonstration's sound, off until it is pressed (site/lib/sound.js): the writes pushed
// a frame at a time go to the site's model of the sound chip
let playing = null;                                // the one switch on, so that two never sound at once
function sound(button) {
  let host = null, on = false, sw = null;
  const me = {
    get on() { return on; },
    start() { return sw ? sw.set(true) : Promise.resolve(false); },   // a button that plays a tune is asked for its sound
    push(w) { if (on && host) host.push([w.slice()]); },
    async set(want) {
      on = want;
      if (on && !host) { host = await root.C64Sid.host({ live: true, gain: 0.5 }); host.push([[24, 15]]); }
      if (host) { if (on) host.ctx.resume(); else host.ctx.suspend(); }
      if (on) { if (playing && playing !== sw) playing.set(false); playing = sw; }
      return on;
    },
  };
  if (!root.Sound || !root.C64Sid) { button.hidden = true; return me; }
  sw = root.Sound.attach(button, me.set, { widget: true });
  return me;
}
// The reader's hand on a picture: { x, y } in the field's pixels, down while it is held, used once it
// has been over the picture
function hand(canvas, view = {}) {
  const v = Object.assign({ x: 0, y: 0, w: 320, h: 200 }, view), h = { x: 68, y: 104, down: false, used: false, over: false, onDown: null };
  const at = e => { const r = canvas.getBoundingClientRect(); h.x = (v.x + (e.clientX - r.left) / r.width * v.w) / 2; h.y = v.y + (e.clientY - r.top) / r.height * v.h; h.used = h.over = true; };
  canvas.style.touchAction = 'none';
  canvas.addEventListener('pointermove', at);
  canvas.addEventListener('pointerleave', () => { h.over = false; });
  canvas.addEventListener('pointerdown', e => { at(e); h.down = true; try { canvas.setPointerCapture(e.pointerId); } catch (x) { /* a pointer already gone */ } if (h.onDown) h.onDown(h, e); });
  for (const up of ['pointerup', 'pointercancel']) root.addEventListener(up, () => { h.down = false; });
  return h;
}
const CODE = { ArrowUp: UP, ArrowDown: DOWN, ArrowLeft: LEFT, ArrowRight: RIGHT, Space: FIRE, KeyX: FIRE };
function keys(el) {
  const k = { bits: 0, used: false }, last = [];
  el.tabIndex = 0;
  el.addEventListener('keydown', e => { const b = CODE[e.code]; if (!b || e.metaKey || e.ctrlKey || e.altKey) return; e.preventDefault(); k.used = true; k.bits |= b; });
  el.addEventListener('keyup', e => { const b = CODE[e.code]; if (b) k.bits &= ~b; });
  el.addEventListener('blur', () => { k.bits = last.length = 0; });
  return k;
}
let listing = null;
const memory = () => listing || (listing = root.C64.load('listing.json').then(L => L.ram));
// a canvas for a view of the picture: its context
function screen(canvas, view) { canvas.width = view.w * view.s; canvas.height = view.h * view.s; return canvas.getContext('2d'); }
// A demonstration in the page's element id: make({ ram, el, cv, ctx, q, press }) gives { frame() }, run
// fifty times a second while its canvas can be seen. view sets the canvas's size; q(name) is the
// part of the element marked data-k="name"; press(name, f) has the buttons marked so call f(value,
// button), and pressed(name, value) shows which of them is chosen
function mount(id, view, make) {
  const el = root.document.getElementById(id), cv = el.querySelector('canvas.qs-c');
  return memory().then(ram => {
    const all = name => [...el.querySelectorAll('[data-k="' + name + '"]')];
    const tools = { ram, el, cv, ctx: screen(cv, view), q: name => all(name)[0],
      press(name, f) { for (const b of all(name)) b.addEventListener('click', () => f(b.value, b)); },
      pressed(name, value) { for (const b of all(name)) b.setAttribute('aria-pressed', String(b.value === String(value))); } };
    const w = make(tools);
    const late = el.querySelector('.qs-late'); if (late) late.remove();
    play(cv, () => w.frame());
    w.frame();
    return w;
  }).catch(e => { root.console.error(e); if (root.loadFailed) root.loadFailed(); });
}
// Ordinary play over again: a level begun with chance from a seed, and the stick frame by frame, as
// [bits, frames] pairs. skip frames go by unseen first
function replay(ram, o, fix) {
  const st = create(ram, { seed: o.seed }), sticks = o.sticks.flatMap(([v, n]) => Array(n).fill(v));
  if (fix) fix(st);
  st.level(o.level);
  st.at0 = 0; st.length = sticks.length;
  st.next = () => { st.frame(sticks[st.at0] || 0); st.at0++; return st; };
  while (st.at0 < (o.skip || 0)) st.next();
  return st;
}
// a small picture of one of the game's figures that moves as sprite_anim moves it: kind 'marker',
// 'sparx', 'spritz', 'fuse', or 'qix', whose lines are drawn by the game's own line routine
const icons = [];
let actors = null;
function icon(cv, kind, s = 2) {
  const two = kind === 'sparx' || kind === 'spritz';
  cv.width = (kind === 'qix' ? 30 : two ? 30 : 16) * s; cv.height = 15 * s;
  icons.push({ cv, kind, s });
  if (actors) return;
  actors = { st: null };
  memory().then(ram => {
    const st = actors.st = create(ram, { seed: 11 }); st.level(5, { colours: 17 }); const M = st.M;
    st.cast.enemies = st.cast.fuse = st.cast.timer = false;
    setInterval(() => {
      st.frame(0); st.frame(0);
      if (M[0x0287] < 42 || M[0x0287] > 98 || M[0x0289] < 60 || M[0x0289] > 150) st.qix(1, 60, 90, 74, 104);   // in mid-field, clear of the border
      const f = M[0x159E] & 3, c = M[0x15BD], base = { multi: 1, colour: 0, one: st.vic[0x25] & 15, three: st.vic[0x26] & 15 };
      for (const { cv, kind, s } of icons) {
        if (!cv.isConnected) continue;
        const p = new Uint8Array(64000), put = (shape, x, o) => sprite(p, M, Object.assign({ shape, x, y: 0 }, base, o));
        if (kind === 'marker') put(0x21, 0, { multi: 0, colour: 1 });
        else if (kind === 'fuse') put(M[0x07F9], 0, { colour: 1 });
        else if (kind === 'sparx') { put(M[0x159F + f], 0); put(M[0x15A7 + f], 15); }
        else if (kind === 'spritz') { put(M[0x15BF + f], 0, { multi: 0, colour: M[0x15B7 + c] & 15 }); put(M[0x15C3 + f], 15, { multi: 0, colour: M[0x15BA + c] & 15 }); }
        const ctx = cv.getContext('2d');
        if (kind === 'qix') { const q = st.pixels(false), x = (M[0x0287] + M[0x0288]) - 30, y = (M[0x0289] + M[0x028A] >> 1) - 20; ctx.clearRect(0, 0, cv.width, cv.height); st.draw(ctx, { x, y: y + 5, w: 60, h: 30, s: s / 2 }, q); } else st.draw(ctx, { x: 1, y: 3, w: cv.width / s, h: 15, s }, p);
      }
    }, 80);
  });
}
const QixStage = root.QixStage = { mount, replay, icon, create, sprite, play, sound, hand, keys, steer, box, memory, screen, RGB, blit, UP, DOWN, LEFT, RIGHT, FIRE, STEP, FIELD };
})(typeof window !== 'undefined' ? window : globalThis);
