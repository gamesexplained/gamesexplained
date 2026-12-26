// A stage for the pages' demonstrations: the port's own loop (src/, the routines the Play tab runs)
// played one frame at a time on the listing's memory, set up where a demonstration wants it, and
// drawn in close-up. It keeps no beam: the sprites are drawn from the game's twelve objects rather
// than from the chip's eight, and everything the game decides is the game's.
//
//   const st = ArkanoidStage.create(ram)     ram: the listing's 64 KB (C64.load(...).ram)
//   st.start(round)    a new game at round 1 to 33, played on until the ball sits on the Vaus
//   st.step(input)     one frame: { x: where the Vaus is to go (its centre, through the game's
//                      paddle), fire: whether the button is down }, or with M[N.input_device] at 1
//                      { joy: the joystick's lines, active low }
//   st.M, st.N, st.P   the game's memory, its names and its routines
//   st.stage           'play', or what else the game is at ('start', 'over')
//   st.onSid           f(writes) after each frame: [register, value, ...]
//   st.pixels()        the picture, 320 by 200, a colour number a pixel
//   st.draw(ctx, view) the same on a canvas: view { x, y, w, h, s } is the piece of it and the scale
//   st.bare()          the bricks and the enemies away, and the round without an end
//   st.ball(o)         ball 0 let go at { x, y, dx, dy, rx, ry }
//   st.capsule(t, x, y)  a capsule falling, as a broken brick lets it
//   st.under()         where a Vaus that never misses goes
//
// In a page: ArkanoidStage.play(canvas, frame) calls frame() fifty times a second while the canvas is
// on the screen; ArkanoidStage.sound(button) is a demonstration's sound switch, { push(writes) };
// ArkanoidStage.hand(canvas, view, keys) is the reader's hand on a picture, in the picture's own
// pixels; and ArkanoidStage.memory() resolves to the listing's memory.
(function (root) {
'use strict';
function create(ram) {
  const N = root.ArkanoidNames, FP = root.ArkanoidPort;
  const M = new Uint8Array(0x10000), colour = new Uint8Array(0x400), vic = new Uint8Array(0x40);
  const pot = [0x7F, 0x7F];
  let fire = false, joy = 0x1F, writes = [], it = null, stage = 'start', pixelsNow = null;
  const cia = r => (r === 0 ? 0x7F : r === 1 ? (M[N.input_device] === 1 ? 0xE0 | joy : fire ? 0xFB : 0xFF) : 0);
  const io = {
    read: a => (a >= 0xDC00 && a < 0xDD00 ? cia(a & 15) : 0), write() {},
    vicRead: r => (r === 0x12 ? 0x40 : vic[r]), vicWrite: (r, v) => { vic[r] = v; },
    sidRead: r => (r === 0x19 || r === 0x1A ? pot[r - 0x19] : 0), sidWrite: (r, v) => { writes.push(r, v & 255); },
    colourRead: i => colour[i & 0x3FF], colourWrite: (i, v) => { colour[i & 0x3FF] = v & 15; },
    ciaRead: cia, ciaWrite() {}, cia2Read: () => 0, cia2Write() {},
  };
  const P = FP.makePort(M, io);
  for (const [name, is] of Object.entries({ round_start: 'start', resume_player: 'start', game_over: 'over', play: 'play' })) {
    const f = P[name];
    P[name] = function* (...a) { const was = stage; stage = is; try { return yield* f(...a); } finally { stage = was; } };
  }
  const ball = v => Math.max(0, Math.min(255, v));
  const st = {
    M, N, P, colour, vic, onSid: null,
    get stage() { return stage; },
    start(round = 1) {
      M.set(ram); colour.fill(0); vic.fill(0); writes = []; fire = false; pot.fill(0x7F); stage = 'start';
      M[1] = 0x35; vic[0x23] = 0x0E;
      M[N.input_device] = 3; M[N.two_devices] = 0; M[N.players_left] = 0; M[N.two_players] = 0; M[N.current_player] = 0;
      const doh = round === 33;
      M[N.round_p1] = doh ? 0x1F : round - 1; M[N.round_p2] = M[N.round_p1];
      P.mux_init(); P.sound_reset();
      it = (function* () { yield* P.new_game_init(); yield* P.play('game_loop'); })();
      this.skip(() => stage === 'play');
      if (doh) { M[N.bricks_left] = 0; this.skip(() => stage === 'play' && P.round() === 0x20 && M[N.bricks_left] === 0x16); }
      return this;
    },
    // goes on from the memory, colour RAM and video chip of a machine in play
    adopt(m) { M.set(m.M); colour.set(m.colour); vic.set(m.vic); stage = 'play'; it = P.play('game_loop_wait'); return this; },
    bare() {
      P.draw_playfield_background(); P.draw_walls(); M[N.metal_count] = 0; M[N.bricks_left] = 0x60;
      for (let k = 0; k < 3; k++) { M[N.enemy_state + k] = 0; M[N.enemy_entry + k] = 0; M[N.enemy_y + k] = 0; }
      M[N.enemy_spawn_timer] = 0; pixelsNow = null;
      return this;
    },
    ball({ x, y, dx = 1, dy = 1, rx = 0xF0, ry = 0xFF }) {
      M[N.ball_active] = 1; M[N.ball_held] = 0; M[N.ball_x] = x; M[N.ball_y] = y; M[N.ball_dx] = dx; M[N.ball_dy] = dy;
      M[N.ball_rate_x] = rx; M[N.ball_rate_y] = ry; M[N.ball_acc] = 0; M[N.ball_cooldown] = 0; M[N.ball_loop_count] = 0;
    },
    capsule(type, x, y) {
      M[N.slot_colour_7] = M[N.capsule_colours + type]; M[N.capsule_type] = type; M[N.capsule_x] = x; M[N.capsule_y] = y;
      for (let k = 7; k >= 0; k--) M[N.capsule_letter_now + k] = M[N.capsule_letters + 8 * type - 7 + k];
    },
    under(off = 0) {
      let low = 0;
      for (let k = 1; k < 3; k++) if (M[N.ball_active + k] && (!M[N.ball_active + low] || M[N.ball_y + k] > M[N.ball_y + low])) low = k;
      return M[N.ball_x + low] - 6 + off;
    },
    // frames that nobody sees or hears, until done()
    skip(done, most = 3000) { const f = this.onSid; this.onSid = null; while (!done() && most--) this.step(); this.onSid = f; },
    step(o) {
      if (o) { if (o.x !== undefined) pot[0] = pot[1] = 255 - ball(Math.round(o.x)); fire = !!o.fire; joy = o.joy === undefined ? 0x1F : o.joy; }
      pixelsNow = null; writes = [];
      P.irq_frame_bottom();
      // the shapes the multiplexer leaves the six sprites with at the end of the picture: an enemy near
      // the bottom of the screen reads them
      for (let k = M[N.mux_next], hw = 5; k >= 0; k--, hw = hw ? hw - 1 : 5) M[0xC3FA + hw] = M[N.slot_shapes + M[N.mux_order + k]];
      M[N.nmi_phase] = 0; P.nmi_frame_a(); P.nmi_frame_a(); P.nmi_frame_end();
      try {
        for (;;) { const r = it.next(); if (r.done || r.value === undefined) break; }
      } catch (e) { if (!P.isJump(e)) throw e; stage = 'over'; it = (function* () { for (;;) yield; })(); }
      if (this.onSid) this.onSid(writes);
      return this;
    },
    redraw() { pixelsNow = null; return this; },
    // The picture: the characters as the video chip draws them in multicolour, then the sprites
    pixels() {
      if (pixelsNow) return pixelsNow;
      const px = new Uint8Array(320 * 200), shared = [0, vic[0x22] & 15, vic[0x23] & 15];
      for (let i = 0; i < 1000; i++) {
        const c = M[0xC000 + i], col = colour[i], at = (i / 40 | 0) * 2560 + i % 40 * 8;
        for (let y = 0; y < 8; y++) {
          const b = M[0xC800 + 8 * c + y], o = at + 320 * y;
          if (col & 8) for (let k = 0; k < 4; k++) { const v = b >> 6 - 2 * k & 3; px[o + 2 * k] = px[o + 2 * k + 1] = v === 3 ? col & 7 : shared[v]; }
          else for (let k = 0; k < 8; k++) if (b >> 7 - k & 1) px[o + k] = col;
        }
      }
      for (const s of this.sprites()) this.sprite(px, s);
      return pixelsNow = px;
    },
    // the sprites to draw, the hindmost first: { shape, x, y, colour, multi, object }
    sprites() {
      const list = [];
      for (let k = 11; k >= 0; k--) {
        const o = M[N.obj_order + k];
        if (M[N.obj_y + o]) list.push({ object: o, shape: M[N.slot_shapes + o], x: M[N.obj_x + o], y: M[N.obj_y + o], colour: M[N.slot_colours + o] & 15, multi: true });
      }
      for (const n of [1, 0]) if (M[N.obj_y]) list.push({ object: 12 + n, shape: 0x96 + n, x: M[N.obj_x + n], y: 0xEC, colour: 0, multi: false });
      return list;
    },
    sprite(px, s) {
      const d = 0xC000 + 64 * s.shape;
      for (let r = 0; r < 21; r++) {
        const y = s.y + r - 50;
        if (y < 0 || y > 199) continue;
        const b = M[d + 3 * r] << 16 | M[d + 3 * r + 1] << 8 | M[d + 3 * r + 2];
        for (let c = 0; c < 24; c++) {
          const x = s.x + c - 24;
          if (x < 0 || x > 319) continue;
          if (!s.multi) { if (b >> 23 - c & 1) px[y * 320 + x] = s.colour; continue; }
          const v = b >> 22 - (c & ~1) & 3;
          if (v) px[y * 320 + x] = v === 2 ? s.colour : v === 1 ? 1 : 14;
        }
      }
    },
    draw(ctx, view = {}, px = this.pixels()) {
      const { x = 0, y = 0, w = 224, h = 200, s = 2, dx = 0, dy = 0 } = view;
      const img = new ImageData(w, h), d = new Uint32Array(img.data.buffer);
      for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
        const X = x + c, Y = y + r;
        d[r * w + c] = X >= 0 && X < 320 && Y >= 0 && Y < 200 ? RGB()[px[Y * 320 + X]] : 0xFF000000;
      }
      blit(ctx, img, w, h, dx, dy, s);
    },
  };
  return st;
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

// frame() fifty times a second while the canvas can be seen
function play(canvas, frame) {
  let seen = false, last = 0, acc = 0, raf = 0;
  const tick = now => {
    raf = seen ? root.requestAnimationFrame(tick) : 0;
    acc += Math.min(200, last ? now - last : 20); last = now;
    let n = 0;
    while (acc >= 20) { acc -= 20; if (n++ < 6) frame(); }
  };
  const go = on => { seen = on; if (on && !raf) { last = 0; raf = root.requestAnimationFrame(tick); } };
  if (root.IntersectionObserver) new root.IntersectionObserver(es => go(es[es.length - 1].isIntersecting), { threshold: 0 }).observe(canvas); else go(true);
}
// The switch of a demonstration's sound, off until it is pressed (site/lib/sound.js): the writes
// pushed a frame at a time go to the site's model of the sound chip
let playing = null;                                // the one switch on, so that two never sound at once
function sound(button) {
  let host = null, on = false;
  const me = {
    push(w) { if (on && host) host.push([w.slice()]); },
    set: async want => {
      on = want;
      if (on && !host) { host = await root.C64Sid.host({ live: true, gain: 0.5, filter: '6581' }); host.push([[24, 15]]); }
      if (host) { if (on) host.ctx.resume(); else host.ctx.suspend(); }
      if (on) { if (playing && playing !== sw) playing.set(false); playing = sw; }
      return on;
    },
  };
  if (!root.Sound || !root.C64Sid) { button.hidden = true; return me; }
  const sw = root.Sound.attach(button, me.set, { widget: true });
  return me;
}
// The reader's hand: { x, y } in the screen's pixels, down, and used once it has been over the
// picture. The arrow keys move it by keys pixels a press while the picture has the focus.
function hand(canvas, view, keys = 4) {
  const h = { x: view.x + view.w / 2, y: view.y + view.h / 2, down: false, used: false, onDown: null };
  const at = e => { const r = canvas.getBoundingClientRect(); h.x = view.x + (e.clientX - r.left) / r.width * view.w; h.y = view.y + (e.clientY - r.top) / r.height * view.h; h.used = true; };
  canvas.style.touchAction = 'pan-y';
  if (keys) canvas.tabIndex = 0;
  canvas.addEventListener('pointermove', at);
  canvas.addEventListener('pointerdown', e => { at(e); h.down = true; if (h.onDown) h.onDown(h, e); });
  for (const up of ['pointerup', 'pointercancel']) root.addEventListener(up, () => { h.down = false; });
  if (keys) canvas.addEventListener('keydown', e => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (d) { h.x = Math.max(view.x, Math.min(view.x + view.w - 1, h.x + d[0] * keys)); h.y = Math.max(view.y, Math.min(view.y + view.h - 1, h.y + d[1] * keys)); h.used = true; e.preventDefault(); }
    if ((e.key === ' ' || e.key === 'Enter') && h.onDown) { h.onDown(h, e); e.preventDefault(); }
  });
  return h;
}
let listing = null;
const memory = () => listing || (listing = root.C64.load('listing.json').then(L => L.ram));
// a canvas for a view of the picture: its context
function screen(canvas, view) {
  canvas.width = view.w * view.s; canvas.height = view.h * view.s;
  return canvas.getContext('2d');
}
root.ArkanoidStage = { create, play, sound, hand, memory, screen, RGB, blit };
})(typeof window !== 'undefined' ? window : globalThis);
