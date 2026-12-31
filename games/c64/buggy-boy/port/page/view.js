// A demonstration on a page: a race (page/stage.js) drawn as the C64 draws it, or a part of its
// picture, at the C64's speed while it is on the screen. The reader holds the left or the right of the
// picture to steer, or uses the arrow keys once the picture has the focus.
//
//   const v = BuggyView.mount(element, scene)
//     scene    the stage's scene (stage.js), and
//       title    what the picture shows, for a reader who hears the page
//       crop     [x, y, w, h] of the C64's 320 by 200 (all of it)
//       steer    false for a picture the reader does not steer
//       controls f(v), once: its buttons;  begin  f(st, v) when a race opens, and again after v.restart()
//       tick     f(st, v) before each frame;  after  f(st, v) after it
//       alter    f(frame, st, v): changes to the frame before it is drawn (its writes to the video chip)
//       draw     f(ctx, st, v) over the picture, in the C64's pixels
//       over     f(st, v): true when the race has shown its point; it opens again after `wait` frames
//       again    false for no Start again button;  sound  false for no sound switch
//   v.st, v.restart(change), v.button(label, f, pressed), v.choice(labels, at, f), v.slider(label, o, f), v.say(html)
//   v.slow   one frame in so many;  v.paused;  v.run(n, until) (n frames at once, for a test)
//   BuggyView.icon(canvas, f): f(ctx, frame) draws a small moving picture while it is seen
// An element with data-scene="name" is mounted on BuggyScenes[name], which then has .view.
(function (root) {
'use strict';
const N = root.BuggyNames, doc = root.document;
const FRAME = 312 * 63, FRAME_MS = 1000 * FRAME / 985248, X0 = 32, Y0 = 35;
let ink = null, stock = null;
function load() {
  if (!stock) stock = (async () => {
    if (typeof C64 === 'undefined' || typeof C64Collide === 'undefined') throw new Error('this is drawn by the site\'s shared scripts, which the built site serves');
    ink = Uint32Array.from(C64.PAL, h => { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16)); return (255 << 24 | b << 16 | g << 8 | r) >>> 0; });
    const L = await C64.load('listing.json');
    return { ram: L.ram, cost: root.BUGGY_COST };
  })();
  return stock;
}

// ---- the sound of a race: its writes to the SID, a frame's as the frame is shown
function voice(v) {
  const SLICES = 156, SLICE = FRAME / SLICES;
  let host = null, on = false, writes = [];
  const empty = () => Array.from({ length: SLICES }, () => []);
  return {
    hear(st) { writes = []; st.rt.onSid((r, x, t) => { if (on && st === v.st) writes.push([t, r, x]); }); },
    async set(want) {
      on = want; writes = [];
      if (on && !host) { try { host = await C64Sid.host({ live: true, gain: 0.5, period: SLICE }); } catch (e) { on = false; } }
      if (host) {
        if (on) { host.push([v.st ? Array.from(v.st.rt.sidw.subarray(0, 25)).flatMap((x, r) => [r, x]) : []]); host.ctx.resume(); } else host.ctx.suspend();
      }
      return on;
    },
    frame(st) {
      if (!on || !host) return;
      const f = empty(), end = (st.rt.shown + 1) * FRAME, late = [];
      for (const w of writes) { if (w[0] >= end) late.push(w); else f[Math.max(0, Math.min(SLICES - 1, Math.floor((w[0] - end + FRAME) / SLICE)))].push(w[1], w[2]); }
      writes = late;
      host.push(f);
    },
    hold(quiet) { if (host && on) { if (quiet) host.ctx.suspend(); else host.ctx.resume(); } },
  };
}

const views = [], KEYS = { ArrowUp: 1, ArrowDown: 2, ArrowLeft: 4, ArrowRight: 8, KeyX: 16 };
const el = (tag, o = {}, text) => { const e = doc.createElement(tag); for (const k of Object.keys(o)) if (k in e) e[k] = o[k]; else e.setAttribute(k, o[k]); if (text !== undefined) e.textContent = text; return e; };
function mount(box, scene) {
  const crop = scene.crop || [0, 0, 320, 200], steer = scene.steer !== false;
  box.classList.add('gs');
  const bar = el('div', { className: 'gs-bar' }), last = el('span', { className: 'gs-last' }), pic = el('div', { className: 'gs-pic' });
  const cv = el('canvas', { role: 'img', 'aria-label': scene.title }), wait = el('p', { className: 'gs-wait load-late' }, 'The race did not load.'), said = el('p', { className: 'gs-say', 'aria-live': 'polite' });
  if (steer) cv.tabIndex = 0;
  box.append(bar, pic, said); pic.append(cv, wait); bar.append(last);
  const S = scene.scale || Math.max(2, Math.round(960 / crop[2]));
  cv.width = crop[2] * S; cv.height = crop[3] * S; cv.style.aspectRatio = crop[2] + ' / ' + crop[3];
  if (steer) cv.classList.add('gs-steer');
  const small = el('canvas', { width: 384, height: 272 }), sctx = small.getContext('2d'), img = sctx.createImageData(384, 272), px = new Uint32Array(img.data.buffer), ctx = cv.getContext('2d');
  const v = { box, cv, bar, scene, st: null, slow: 1, seen: false, paused: false, held: 0, touched: false, S, frames: 0 };
  const sound = voice(v);

  v.button = (label, f, pressed) => {
    const b = el('button', { type: 'button' }, label);
    if (pressed !== undefined) b.setAttribute('aria-pressed', String(pressed));
    b.onclick = () => { v.touched = true; f(b); v.show(); };
    bar.insertBefore(b, last);
    return b;
  };
  v.press = (b, on) => b.setAttribute('aria-pressed', String(on));
  v.toggle = (label, on, f) => v.button(label, b => { on = !on; v.press(b, on); f(on); }, on);
  v.choice = (labels, at, f) => { const all = labels.map((t, i) => v.button(t, () => { all.forEach((b, k) => v.press(b, k === i)); f(i); }, i === at)); return all; };
  v.slider = (label, o, f) => {
    const l = el('label', { className: 'gs-slide' }, label + ' '), i = el('input', Object.assign({ type: 'range' }, o)), out = el('span');
    i.value = o.value; const set = () => { out.textContent = ' ' + (o.text ? o.text(+i.value) : i.value); };
    i.oninput = () => { v.touched = true; set(); f(+i.value); v.show(); }; set();
    l.append(i, out); bar.insertBefore(l, last);
    return i;
  };
  v.select = (label, names, at, f) => {
    const l = el('label', {}, label + ' '), s = el('select');
    names.forEach((n, i) => s.add(new Option(n, i))); s.value = at;
    s.onchange = () => { v.touched = true; f(+s.value); };
    l.append(s); bar.insertBefore(l, last);
    return s;
  };
  v.say = t => { if (v.said !== t) { v.said = t; said.innerHTML = t; } };
  v.restart = change => {
    if (!v.stock) return;
    if (change) Object.assign(scene, change);
    v.st = root.BuggyStage.create(v.stock, scene);
    v.over = 0; v.held = 0;
    sound.hear(v.st);
    if (scene.begin) scene.begin(v.st, v);
    v.st.frame();
    v.show();
  };
  const step = unseen => {
    const st = v.st;
    if (scene.tick) scene.tick(st, v);
    st.frame(unseen);
    if (scene.after) scene.after(st, v);
    if (!unseen) sound.frame(st);
    v.frames++;
    if (v.over) { if (!--v.over) v.restart(); } else if (scene.over && scene.over(st, v)) v.over = scene.wait || 100;
  };
  v.step = n => { for (let i = 0; i < (n || 1); i++) step(false); v.show(); };
  v.run = (n, until) => { for (let i = 0; i < n; i++) { step(true); if (until && until(v.st)) break; } v.st.frame(); v.st.frame(); v.show(); return v.st; };
  v.show = () => {
    const st = v.st;
    if (!st || !st.last) return;
    let F = st.last;
    if (scene.alter) { F = Object.assign({}, F, { writes: F.writes.map(w => w.slice()) }); scene.alter(F, st, v); }
    // a frame drawn again must not run the chip on: it starts from the state the last frame left
    if (v.drawn === st.last) F.keep.S = undefined, delete F.keep.S;
    v.drawn = st.last;
    const p = C64.renderFrame(F).px;
    for (let i = 0; i < p.length; i++) px[i] = ink[p[i]];
    sctx.putImageData(img, 0, 0);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(small, X0 + crop[0], Y0 + crop[1], crop[2], crop[3], 0, 0, cv.width, cv.height);
    if (scene.draw) { ctx.setTransform(S, 0, 0, S, -crop[0] * S, -crop[1] * S); scene.draw(ctx, st, v); }
  };

  // ---- the reader's hand
  if (steer) {
    const hand = bits => { v.held = bits; if (v.st) v.st.stick(bits ? bits | (bits & 3 ? 0 : 1) : 0); };
    let down = false, keys = 0;
    const side = e => { const r = cv.getBoundingClientRect(); return e.clientX - r.left < r.width / 2 ? 4 : 8; };
    cv.addEventListener('pointerdown', e => { if (!v.st) return; down = true; v.touched = true; cv.setPointerCapture(e.pointerId); hand(side(e)); });
    cv.addEventListener('pointermove', e => { if (down) hand(side(e)); });
    for (const t of ['pointerup', 'pointercancel']) cv.addEventListener(t, () => { down = false; hand(0); });
    cv.addEventListener('keydown', e => { if (!KEYS[e.code] || e.metaKey || e.ctrlKey || e.altKey) return; e.preventDefault(); v.touched = true; keys |= KEYS[e.code]; hand(keys); });
    cv.addEventListener('keyup', e => { if (!KEYS[e.code]) return; e.preventDefault(); keys &= ~KEYS[e.code]; hand(keys); });
    cv.addEventListener('blur', () => { keys = 0; hand(0); });
  }

  // ---- its place in the page: opened when it comes near, run while it is seen
  if (scene.controls) scene.controls(v);
  if (scene.again !== false) last.append(Object.assign(el('button', { type: 'button', 'data-act': 'again' }, 'Start again'), { onclick() { v.touched = true; v.restart(); } }));
  if (scene.sound !== false && root.Sound && root.C64Sid) {
    const b = el('button', { type: 'button', 'data-sound': '', 'aria-pressed': 'false' }, '🔊 Sound'); last.append(b);
    v.sound = root.Sound.attach(b, sound.set, { widget: true });
  }
  const still = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let acc = 0, before = 0, beat = 0;
  // began: when this turn of all the page's races began. Once a turn has taken 40 ms the frames still
  // owed are dropped, so a slow machine sees a slower race and never a stuck page
  v.loop = (now, began) => {
    if (!v.seen || !v.st || v.paused || v.broken || (still && !v.touched)) { before = now; return; }
    acc += Math.min(100, now - (before || now)); before = now;
    let n = 0;
    try {
      while (acc >= FRAME_MS) { acc -= FRAME_MS; if (++beat % v.slow === 0) { step(false); n++; } if (acc >= FRAME_MS && performance.now() - began > 40) acc = 0; }
      if (n) v.show();
    } catch (e) { v.broken = true; wait.className = 'gs-wait'; wait.textContent = 'The race stopped: ' + e.message; console.error(e); }
  };
  const open = async () => {
    try { v.stock = await load(); v.restart(); wait.hidden = true; box.dataset.ready = '1'; } catch (e) { if (typeof C64 !== 'undefined') console.error(e); if (root.loadFailed) root.loadFailed(); }
  };
  let opened = false;
  new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting && !opened) { opened = true; open(); } }, { rootMargin: '300px' }).observe(box);
  new IntersectionObserver(es => { for (const e of es) { v.seen = e.isIntersecting; sound.hold(!v.seen); } }, { threshold: 0.15 }).observe(cv);
  views.push(v);
  scene.view = v;
  return v;
}

// ---- pictures of the sprites, from the game's memory
// a multicolour shape at address at, in colour, into ctx at x, y, s canvas pixels to one of the C64's
function sprite(ctx, M, at, x, y, s, colour, ex = 1, ey = 1) { C64.drawSpriteMC(ctx, M.subarray(at, at + 63), x, y, s, C64.PAL[colour], C64.PAL[0], C64.PAL[1], ex, ey); }
const icons = [];
const near = doc && new IntersectionObserver(es => { for (const e of es) { const i = icons.find(k => k.cv === e.target); if (i) i.on = e.isIntersecting; } }, { rootMargin: '60px' });
function icon(cv, f) { icons.push({ cv, f, on: false }); f(cv.getContext('2d'), 0); near.observe(cv); }
root.BuggyView = { mount, icon, sprite, views, load, el, FRAME_MS };
if (!doc) return;
let tick0 = -1;
root.requestAnimationFrame(function loop(now) {
  root.requestAnimationFrame(loop);
  const began = performance.now();
  for (const v of views) v.loop(now, began);
  const f = Math.floor(now / FRAME_MS);
  if (f !== tick0) { tick0 = f; for (const i of icons) if (i.on) i.f(i.cv.getContext('2d'), f); }
});
root.BuggyView.all = () => { for (const e of doc.querySelectorAll('[data-scene]')) mount(e, root.BuggyScenes[e.dataset.scene]); };
})(typeof window !== 'undefined' ? window : globalThis);
