// A demonstration on a page: a chamber (page/stage.js) drawn from above from the game's own maps, fonts
// and sprite shapes, at the C64's speed while it is on the screen. The reader holds a finger or the
// mouse button where a hero should walk, or uses the keys once the picture has the focus: arrows,
// X to fire, Space for a potion.
//
//   const v = GauntletView.mount(element, scene)
//     scene    the stage's scene, and
//       title    what the picture shows, for a reader who hears the page
//       crop     [x, y, w, h] in tiles: the part of the maze drawn (the whole chamber)
//       steer    the player the reader walks (0), or null
//       panel    the players whose status panel is shown under the picture ([0])
//       tick     f(st, v) before each frame; draw  f(ctx, st, v, px) over the picture, px a tile's size
//       begin    f(st, v) when the chamber opens, and again after v.restart()
//       again    false for no Start again button; keys: false for no hint on the controls
//   v.st, v.restart(change), v.button(label, f), v.pop(x, y, text, colour), v.speed (frames for one),
//   v.say(html), v.run(n) (for a test: n frames at once)
//   GauntletView.icon(canvas, tiles): a tile's picture, moving with the fonts, for a table
(function (root) {
'use strict';
const N = root.GauntletNames, doc = root.document;
const RGB = root.C64 && root.C64.PAL.map(h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16)));
const rgba = c => { const [r, g, b] = RGB[c]; return (255 << 24 | b << 16 | g << 8 | r) >>> 0; };
const FRAME_MS = 1000 * 19656 / 985248;
let ink = null, stock = null;

// ---- a page's chambers share the memory they start from
function load() {
  if (!stock) stock = (async () => {
    if (typeof C64 === 'undefined') throw new Error('this is drawn by the site\'s shared scripts, which the built site serves');
    ink = Uint32Array.from({ length: 16 }, (_, c) => rgba(c));
    const L = await root.C64.load('parts/game/listing.json'), d = JSON.parse(doc.getElementById('gauntlet-files').textContent);
    return { game: root.GauntletStage.memory(L.ram, d.loaded, d.heroes), cost: d.cost };
  })();
  return stock;
}

// ---- the picture: 8 by 8 cells into an image of w pixels a row. The maze's shared colours are 0, d022
// and 1; a cell whose colour is 8 or more has two bits to a pixel
function cell(px, w, x, y, M, font, code, colour, d022) {
  const at = font + 8 * code, own = ink[colour & 7], cols = [ink[0], ink[d022], ink[1], own];
  for (let r = 0; r < 8; r++) {
    const b = M[at + r];
    let o = (y + r) * w + x;
    if (colour & 8) for (let i = 6; i >= 0; i -= 2) { const c = cols[b >> i & 3]; px[o++] = c; px[o++] = c; }
    else for (let i = 7; i >= 0; i--) px[o++] = b >> i & 1 ? own : ink[0];
  }
}
function sprite(px, w, h, x, y, M, shape, colour) {
  const at = 0x4000 + 64 * shape, cols = [0, ink[10], ink[colour], ink[1]];
  for (let r = 0; r < 21; r++) for (let b = 0; b < 3; b++) for (let i = 6, k = 0; i >= 0; i -= 2, k++) {
    const c = M[at + 3 * r + b] >> i & 3;
    if (!c) continue;
    for (let d = 0; d < 2; d++) { const X = x + 8 * b + 2 * k + d, Y = y + r; if (X >= 0 && X < w && Y >= 0 && Y < h) px[Y * w + X] = cols[c]; }
  }
}
// The maze from tile (x0, y0), w by h tiles, with the shots and the heroes over it. A world unit is two
// pixels; a hero's shape starts at its tile's corner, a shot's four pixels in and down
function drawMaze(px, st, [x0, y0, wt, ht], o = {}) {
  const { M, P } = st, w = 16 * wt, h = 16 * ht, fs = o.font || (M[N.font_select] < 8 ? M[N.font_select] : 2), font = 0x4000 + 0x400 * fs;
  for (let r = 0; r < 2 * ht; r++) for (let c = 0; c < 2 * wt; c++) {
    const a = ((2 * y0 + r) & 63) << 6 | (2 * x0 + c) & 63;
    cell(px, w, 8 * c, 8 * r, M, font, M[0x3000 + a], M[0x2000 + a] & 15, M[N.d022_colour]);
  }
  if (o.sprites === false) return;
  const on = M[N.sprites_on], X = v => (v - 16 * x0 + 1040) % 512 - 16, Y = v => (v - 16 * y0 + 1040) % 512 - 16;
  for (let s = 0; s < 4; s++) if (M[N.shot_type + s]) sprite(px, w, h, X(2 * M[N.shot_x + s] + 4), Y(2 * M[N.shot_y + s] + 4), M, M[N.sprite_ptrs + s], M[N.shot_colours + s] && s < 2 ? M[N.shot_colours + s] : M[N.hero_sprite_colours + M[N.player_hero + s - 2]]);
  for (let p = 1; p >= 0; p--) {
    if (!M[N.player_state + p] || M[N.player_state + p] & 0x40 || !(on & 0x40 << p)) continue;
    sprite(px, w, h, X(2 * M[N.player_world_x + p]), Y(2 * M[N.player_world_y + p]), M, heroShape(st, p), M[N.hero_sprite_colours + M[N.player_hero + p]]);
  }
}
const heroShape = (st, p) => st.M[(st.M[N.screen_front] ? 0x4400 : 0x4000) + 0x3FE + p];
// A player's half of the status panel, 16 by 4 characters in its hero's colour
function drawPanel(cv, st, p) {
  const { M } = st, img = new ImageData(128, 32), px = new Uint32Array(img.data.buffer), col = p ? 0x14 : 0;
  for (let r = 0; r < 4; r++) for (let c = 0; c < 16; c++) {
    const i = 0x324 + (M[N.panel_columns + p] - 15) + 40 * r + c;
    cell(px, 128, 8 * c, 8 * r, M, 0x6000, M[0x4000 + i], st.rt.colour[i] & 7, 0);
  }
  if (cv.width !== 128) { cv.width = 128; cv.height = 32; }
  cv.getContext('2d').putImageData(img, 0, 0);
}
root.GauntletDraw = { cell, sprite, drawMaze, drawPanel, load, get ink() { return ink; } };
if (!doc) return;

// ---- the sound of a chamber: its writes to the SID, a frame's as the frame is shown
function voice(v) {
  const FRAME = 19656, SLICES = 156, SLICE = FRAME / SLICES;
  let host = null, on = false, writes = [];
  const empty = () => Array.from({ length: SLICES }, () => []);
  return {
    hear(st) { st.rt.onSid((r, x, t) => { if (on && st === v.st) writes.push([t, r, x]); }); },
    async set(want) {
      on = want; writes = [];
      if (on && !host) {
        try { host = await root.C64Sid.host({ live: true, gain: 0.5, period: SLICE }); host.push([[24, 15]]); } catch (e) { on = false; }
      }
      if (host) { if (on) host.ctx.resume(); else host.ctx.suspend(); }
      return on;
    },
    frame(st) {
      if (!on || !host) return;
      const f = empty(), end = (st.rt.shown + 1) * FRAME, late = [];
      for (const w of writes) { if (w[0] >= end) late.push(w); else f[Math.max(0, Math.min(SLICES - 1, Math.floor((w[0] - end + FRAME) / SLICE)))].push(w[1], w[2]); }
      writes = late;
      host.push(f);
    },
    skip(st) { const end = (st.rt.shown + 1) * FRAME; writes = writes.filter(w => w[0] >= end); },
    hold(quiet) { if (host && on) { if (quiet) host.ctx.suspend(); else host.ctx.resume(); } },
  };
}

const KEYS = { ArrowUp: 1, ArrowDown: 2, ArrowLeft: 4, ArrowRight: 8, KeyX: 16 };
const views = [];
function mount(el, scene) {
  const steer = scene.steer === undefined ? 0 : scene.steer, crop = scene.crop || [0, 0, Math.max(...scene.map.map(r => r.length)), scene.map.length];
  const panels = scene.panel || (scene.panel === false ? [] : [0]), S = scene.scale || Math.max(2, Math.min(4, Math.round(900 / (16 * crop[2]))));
  el.classList.add('gs');
  el.innerHTML = '<div class="gs-bar"></div><div class="gs-pic"><canvas tabindex="0" role="img"></canvas><p class="gs-wait">Opening the chamber…</p></div><div class="gs-under"></div><p class="gs-say" aria-live="polite"></p>';
  const bar = el.querySelector('.gs-bar'), cv = el.querySelector('canvas'), wait = el.querySelector('.gs-wait'), under = el.querySelector('.gs-under'), said = el.querySelector('.gs-say');
  const w = 16 * crop[2], h = 16 * crop[3];
  cv.width = w * S; cv.height = h * S; cv.style.aspectRatio = w + ' / ' + h; cv.setAttribute('aria-label', scene.title || 'A chamber of the maze');
  if (steer !== null) cv.classList.add('gs-steer');
  const small = doc.createElement('canvas'); small.width = w; small.height = h;
  const ctx = cv.getContext('2d'), sctx = small.getContext('2d'), img = sctx.createImageData(w, h), px = new Uint32Array(img.data.buffer);
  const hud = panels.map(p => { const c = doc.createElement('canvas'); c.className = 'gs-panel'; c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'Player ' + (p ? 'two' : 'one') + '\'s score and health'); under.appendChild(c); return c; });
  if (scene.keys !== false && steer !== null) under.insertAdjacentHTML('beforeend', '<p class="gs-keys">' + (scene.hint || 'Hold the picture where ' + (scene.players === 2 ? 'your hero' : 'the hero') + ' should walk, or click it and use the arrows, X to shoot' + (scene.potions === false ? '' : ' and Space for a potion') + '.') + '</p>');
  const v = { el, cv, scene, bar, st: null, speed: 1, seen: false, paused: false, pops: [], held: 0, touched: false };
  const sound = voice(v);

  v.button = (label, f, pressed) => {
    const b = doc.createElement('button');
    b.type = 'button'; b.textContent = label;
    if (pressed !== undefined) b.setAttribute('aria-pressed', String(pressed));
    b.onclick = () => { v.touched = true; if (v.st || pressed !== undefined) f(b); };
    bar.insertBefore(b, bar.querySelector('.gs-last'));
    return b;
  };
  v.choice = (options, at, f) => {                  // buttons of which one is down
    const all = options.map((label, i) => v.button(label, () => { all.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i))); f(i); }, i === at));
    return all;
  };
  v.say = t => { if (said.innerHTML !== t) said.innerHTML = t; };
  v.pop = (x, y, text, colour = '#fff') => { v.pops.push({ x, y, text, colour, at: v.st.frames }); };
  v.restart = change => {
    if (!v.stock) return;
    if (change) Object.assign(scene, change);
    v.st = root.GauntletStage.create(v.stock, scene);
    v.pops = []; v.speed = 1; v.held = 0;
    sound.hear(v.st);
    if (scene.begin) scene.begin(v.st, v);
    draw();
  };
  const step = quiet => {
    const st = v.st;
    if (scene.tick) scene.tick(st, v);
    v.last = st.frame();
    if (quiet) sound.skip(st); else sound.frame(st);
  };
  v.run = (n, until) => { for (let i = 0; i < n; i++) { step(true); if (until && until(v.st)) break; } draw(); return v.st; };

  function draw() {
    const st = v.st;
    if (!st) return;
    ctx.imageSmoothingEnabled = false;
    if (st.message() && v.last) {                  // the game's page of text, the middle of the screen
      const F = root.C64.renderFrame(v.last), W = 320, H = 160, x0 = 32, y0 = 36, m = new ImageData(W, H), mp = new Uint32Array(m.data.buffer);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) mp[y * W + x] = ink[F.px[(y + y0) * F.w + x + x0]];
      const t = doc.createElement('canvas'); t.width = W; t.height = H; t.getContext('2d').putImageData(m, 0, 0);
      const k = Math.min(cv.width / W, cv.height / H);
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.drawImage(t, (cv.width - W * k) / 2, (cv.height - H * k) / 2, W * k, H * k);
    } else {
      drawMaze(px, st, crop, scene.look);
      sctx.putImageData(img, 0, 0);
      ctx.drawImage(small, 0, 0, cv.width, cv.height);
      const T = 16 * S;
      ctx.save(); ctx.translate(-crop[0] * T, -crop[1] * T);
      if (scene.draw) scene.draw(ctx, st, v, T);
      ctx.textAlign = 'center'; ctx.lineJoin = 'round';
      v.pops = v.pops.filter(p => st.frames - p.at < 70);
      for (const p of v.pops) {
        const age = (st.frames - p.at) / 70;
        ctx.globalAlpha = Math.min(1, 2.5 * (1 - age)); ctx.font = '700 ' + Math.round(T * 0.42) + 'px "IBM Plex Mono",monospace';
        ctx.lineWidth = T * 0.12; ctx.strokeStyle = '#000'; ctx.fillStyle = p.colour;
        ctx.strokeText(p.text, (p.x + 0.5) * T, (p.y - 0.1 - age * 0.9) * T); ctx.fillText(p.text, (p.x + 0.5) * T, (p.y - 0.1 - age * 0.9) * T);
      }
      ctx.restore();
    }
    hud.forEach((c, i) => drawPanel(c, st, panels[i]));
  }
  v.draw = draw;

  // ---- the reader's hand
  const at = e => { const r = cv.getBoundingClientRect(); return [crop[0] + (e.clientX - r.left) / r.width * crop[2] - 0.5, crop[1] + (e.clientY - r.top) / r.height * crop[3] - 0.5]; };
  let down = false;
  if (steer !== null) {
    cv.addEventListener('pointerdown', e => { if (!v.st) return; down = true; v.touched = true; cv.setPointerCapture(e.pointerId); v.st.walk(steer, ...at(e)); });
    cv.addEventListener('pointermove', e => { if (down && v.st) v.st.walk(steer, ...at(e)); });
    for (const t of ['pointerup', 'pointercancel']) cv.addEventListener(t, () => { down = false; if (v.st) v.st.walk(steer, null); });
    cv.addEventListener('keydown', e => {
      if (!v.st || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.code === 'Space') { e.preventDefault(); v.touched = true; v.st.magic(steer); return; }
      if (!KEYS[e.code]) return;
      e.preventDefault(); v.touched = true; v.held |= KEYS[e.code]; v.st.stick(steer, v.held);
    });
    cv.addEventListener('keyup', e => { if (!v.st || !KEYS[e.code]) return; e.preventDefault(); v.held &= ~KEYS[e.code]; v.st.stick(steer, v.held); });
    cv.addEventListener('blur', () => { v.held = 0; if (v.st) v.st.stick(steer, 0); });
  }

  // ---- its place in the page: opened when it comes near, run while it is seen
  const last = doc.createElement('span'); last.className = 'gs-last'; bar.appendChild(last);
  if (scene.again !== false) { const b = doc.createElement('button'); b.type = 'button'; b.textContent = 'Start again'; b.dataset.act = 'again'; b.onclick = () => { v.touched = true; v.restart(); }; last.appendChild(b); }
  if (scene.sound !== false && root.Sound) {
    const b = doc.createElement('button'); b.type = 'button'; b.setAttribute('data-sound', ''); b.setAttribute('aria-pressed', 'false'); b.textContent = '🔊 Sound'; last.appendChild(b);
    v.sound = root.Sound.attach(b, sound.set, { widget: true });
  }
  if (scene.controls) scene.controls(v);
  const still = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let acc = 0, before = 0;
  // began: when this turn of all the page's chambers began. Each runs a frame at least; once the turn has
  // taken 40 ms the frames still owed are dropped, so a slow machine sees a slower chamber, not a stuck page
  v.loop = (now, began) => {
    if (!v.seen || !v.st || v.paused || v.broken || (still && !v.touched)) { before = now; return; }
    acc += Math.min(100, now - (before || now)); before = now;
    let n = 0;
    try {
      while (acc >= FRAME_MS) { acc -= FRAME_MS; for (let k = 0; k < v.speed; k++) step(k > 0); n++; if (acc >= FRAME_MS && performance.now() - began > 40) acc = 0; }
      if (n) draw();
    } catch (e) { v.broken = true; wait.hidden = false; wait.textContent = 'The chamber stopped: ' + e.message; console.error(e); }
  };
  const open = async () => {
    try { v.stock = await load(); v.restart(); wait.hidden = true; el.dataset.ready = '1'; } catch (e) { wait.textContent = 'Nothing to show: ' + e.message + '.'; if (typeof C64 !== 'undefined') console.error(e); }
  };
  let opened = false;
  new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting && !opened) { opened = true; open(); } }, { rootMargin: '400px' }).observe(el);
  new IntersectionObserver(es => { for (const e of es) { v.seen = e.isIntersecting; sound.hold(!v.seen); } }, { threshold: 0.15 }).observe(cv);
  views.push(v);
  return v;
}
const icons = [];
// A small picture that moves with the maze's fonts, or runs through a list of sprite shapes:
//   { tiles: [t, ...] } side by side, or { shapes: [n, ...], colour, every: frames, crop: true for the
//   shape's top left corner, where a small one is }
function icon(cv, what) { icons.push({ cv, what, on: false }); if (icons.mem) drawIcon(icons[icons.length - 1], 0); if (icons.length === 1) load().then(s => { icons.mem = s.game; for (const i of icons) drawIcon(i, 0); }).catch(() => {}); seen.observe(cv); return cv; }
const seen = new IntersectionObserver(es => { for (const e of es) { const i = icons.find(k => k.cv === e.target); if (i) i.on = e.isIntersecting; } }, { rootMargin: '100px' });
const CYCLE = [2, 4, 2, 6];
function drawIcon({ cv, what }, frame) {
  const M = icons.mem, T = what.tiles, w = T ? 16 * T.length : what.crop ? 18 : 24, h = T ? 16 : what.crop ? 16 : 21;
  const img = new ImageData(w, h), px = new Uint32Array(img.data.buffer);
  if (T) T.forEach((t, i) => { for (let k = 0; k < 4; k++) cell(px, w, 16 * i + 8 * (k & 1), 8 * (k >> 1), M, 0x4000 + 0x400 * CYCLE[frame >> 3 & 3], M[0xF400 + 4 * t + k], M[0xF600 + 4 * t + k] & 15, 11); });
  else { px.fill(ink[0]); sprite(px, w, h, 0, 0, M, what.shapes[Math.floor(frame / (what.every || 4)) % what.shapes.length], what.colour === undefined ? 7 : what.colour); }
  if (cv.width !== w) { cv.width = w; cv.height = h; }
  cv.getContext('2d').putImageData(img, 0, 0);
}
let frame0 = -1;
root.requestAnimationFrame(function loop(now) {
  root.requestAnimationFrame(loop);
  const began = performance.now();
  for (const v of views) v.loop(now, began);
  const f = Math.floor(now / FRAME_MS);
  if (icons.mem && f >> 2 !== frame0 >> 2) { frame0 = f; for (const i of icons) if (i.on) drawIcon(i, f); }
});
root.GauntletView = { mount, icon, views, load };
})(typeof window !== 'undefined' ? window : globalThis);
