// Delta: the demonstrations on the How it works, Levels, Graphics, Controls and Discoveries tabs that
// run the game itself: the port (delta-port.js) in a scene of its own each, drawn by the site's C64
// renderer. A page puts <div class="dm" id="dm-..."> where each goes; DEMOS says what it does.
// One runs only while it is on the screen. Held to the game by ../test_pages.js and
// ../pages-browser.js.
(function (root) {
'use strict';
// a game played with the joystick alone, from the entry at $1770: [stick, frames, ...] with the stick
// as the game reads it (a bit clear for each direction and fire). near: a moment before its last life
const D = root.DeltaDemos = { crash: {"near":3000,"joy":[31,100,15,4,31,171,13,6,5,12,13,17,7,62,11,41,5,102,13,6,7,15,9,3,15,6,5,12,7,24,6,12,13,6,15,24,11,42,14,19,6,17,14,36,7,16,15,2,11,54,9,32,15,154,13,25,7,83,5,19,15,23,9,12,13,18,11,14,15,10,11,6,10,6,15,13,10,5,5,7,14,31,6,32,11,20,13,8,10,4,11,12,15,6,13,36,5,31,11,47,10,6,7,10,11,2,13,18,6,23,7,49,6,6,11,48,10,8,11,16,9,30,10,36,15,12,7,27,15,39,31,254,11,18,7,11,9,19,15,5,7,30,5,3,11,15,15,29,7,13,15,27,7,22,31,192,13,18,7,54,9,6,7,6,11,6,7,40,11,26,15,18,10,6,15,12,7,25,15,29,7,70,15,2,11,84,14,36,31,258,11,6,14,18,31,207,15,3,31,8,15,4,31,8,15,4,31,8,15,4,31,8,15,4,31,8,15,4,31,8,15,4,31,8,15,4,31,8,15,1,31,81,15,4,31,321]} };
const FPS = 50.12, W = 384;
const hex = (n, w) => '$' + n.toString(16).toUpperCase().padStart(w || 2, '0');
const PAL = () => root.C64.PAL;
// where a sprite and a character land in the renderer's picture: play scrolls the characters 7 to the
// right ($D016 = 7)
const SX = x => x + 8, SY = y => y - 15, CX = c => 39 + 8 * c, CY = r => 36 + 8 * r;
D.map = { SX, SY, CX, CY };
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
let RAM = null, RGB = null;
const calm = () => root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---- what a scene is asked, on a page or in a test
const posX = (s, x) => s.M[s.V.X + x] + 256 * s.M[s.V.XHI + x];
D.posX = posX;
const flying = (s, x) => s.M[s.V.ALIVE + x] && !s.M[s.V.EXPLODING + x];
const MOVE = (s, tx, ty, fire) => {                // the stick that takes the ship towards a point
  let b = 0x1F;
  const dx = tx - posX(s, 0), dy = ty - s.M[s.V.Y], v = [1, 2, 4, 8][s.M[s.V.OWNED] & 3];
  if (dy <= -6) b &= ~1; else if (dy >= 6) b &= ~2;
  if (dx <= -v) b &= ~4; else if (dx >= v) b &= ~8;
  if (fire) b &= ~16;
  return b;
};
D.move = MOVE;
// a pilot for a scene nobody is flying: level with the nearest enemy ahead that can be shot
D.hunt = (s, only) => {
  const M = s.M, V = s.V; let best = null, bd = 1e9;
  for (let x = 1; x < 8; x++) {
    if (only && x !== only) continue;
    if (!flying(s, x) || M[V.HITS_LEFT + x] === 0xFF) continue;
    const dx = posX(s, x) - posX(s, 0), d = Math.abs(M[V.Y + x] - M[V.Y]) + (dx < 24 ? 200 : dx * 0.1);
    if (d < bd) { bd = d; best = x; }
  }
  return best ? MOVE(s, 60, M[V.Y + best] - 2, true) : MOVE(s, 60, 0x86, true);
};
const FULL = [24, 4, 336, 262], AREA = [32, 34, 320, 204];

// ---- the frame every demonstration sits in
function mount(box, o) {
  const S = o.scale || 2, [cx, cy, cw, ch] = o.crop || AREA;
  const cv = el('canvas', 'dm-cv'); cv.width = (o.w || cw) * S; cv.height = (o.h || ch) * S;
  cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', o.label || 'The game');
  const bar = el('div', 'row dm-bar'), out = el('div', 'dm-read'); out.setAttribute('aria-live', 'off');
  const top = el('div', 'row dm-top');
  if (o.controls) box.append(top);
  box.append(cv, bar, out);
  const ctx = cv.getContext('2d'); ctx.imageSmoothingEnabled = false;
  const buf = document.createElement('canvas'); buf.width = W; buf.height = 272;
  const bctx = buf.getContext('2d'), img = bctx.createImageData(W, 272);
  const A = { box, cv, ctx, S, bar, top, out, s: null, playing: !calm(), user: false, target: null, speed: o.speed || 1, ticks: 0, say: h => { if (out._h !== h) { out._h = h; out.innerHTML = h; } } };
  let seen = false, acc = 0, last = 0, F = null, dead = false;
  A.button = (text, f, where) => { const b = el('button', '', text); b.type = 'button'; b.onclick = () => f(b); (where || bar).append(b); return b; };
  A.toggle = (text, on, f, where) => { const b = A.button(text, () => { set(!b._on); f(b._on); }, where); const set = v => { b._on = v; b.classList.toggle('on', v); b.setAttribute('aria-pressed', String(v)); }; set(on); b.set = set; return b; };
  A.choice = (label, list, at, f, where) => {
    const w = where || top; if (label) w.append(el('span', 'lab', label));
    const bs = list.map(([v, t]) => A.button(t, () => { pick(v); f(v); }, w));
    const pick = v => bs.forEach((b, i) => { const on = list[i][0] === v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    pick(at); return pick;
  };
  // the stops from one thing of a kind to the next, as site.css draws them
  A.pick = (list, at, f, label) => {
    const p = el('div', 'pick dm-pick'), a = el('button', 'step', '‹'), b = el('button', 'step', '›'), sel = el('select');
    a.type = b.type = 'button'; a.setAttribute('aria-label', 'The one before'); b.setAttribute('aria-label', 'The one after'); sel.setAttribute('aria-label', label);
    list.forEach(([v, t]) => { const op = el('option', '', t); op.value = v; sel.append(op); });
    const go = i => { sel.selectedIndex = (i + list.length) % list.length; f(list[sel.selectedIndex][0]); };
    a.onclick = () => go(sel.selectedIndex - 1); b.onclick = () => go(sel.selectedIndex + 1); sel.onchange = () => go(sel.selectedIndex);
    sel.selectedIndex = Math.max(0, list.findIndex(x => x[0] === at)); p.append(a, sel, b); top.append(p); top.classList.add('dm-picks');
    return { go, set: v => { sel.selectedIndex = list.findIndex(x => x[0] === v); } };
  };
  A.paint = f => {                                 // a frame of the game into the buffer
    const p = root.C64.renderFrame(f).px, d = img.data;
    for (let i = 0, q = 0; i < p.length; i++, q += 4) { const c = RGB[p[i]]; d[q] = c[0]; d[q + 1] = c[1]; d[q + 2] = c[2]; d[q + 3] = 255; }
    bctx.putImageData(img, 0, 0);
  };
  A.blit = (x, y, w, h, X, Y, WW, HH) => ctx.drawImage(buf, x, y, w, h, X, Y, WW, HH);
  A.view = () => A.blit(cx, cy, cw, ch, 0, 0, cw * S, ch * S);
  A.at = (x, y) => [(x - cx) * S, (y - cy) * S];   // a place in the picture, on the canvas
  A.boxAt = (x, y, w, h, col, lw) => { const [X, Y] = A.at(x, y); ctx.strokeStyle = col; ctx.lineWidth = lw || 2; ctx.strokeRect(X + 1, Y + 1, w * S - 2, h * S - 2); };
  A.text = (t, x, y, col, size) => { const [X, Y] = A.at(x, y); A.label(t, X, Y, col, size); };
  A.label = (t, X, Y, col, size) => { ctx.font = `600 ${size || 15}px IBM Plex Mono, monospace`; ctx.lineWidth = 4; ctx.strokeStyle = '#000'; ctx.lineJoin = 'round'; ctx.strokeText(t, X, Y); ctx.fillStyle = col || '#fff'; ctx.fillText(t, X, Y); };
  A.redraw = () => { if (F && A.s) { A.paint(F); ctx.clearRect(0, 0, cv.width, cv.height); (o.draw || (a => { a.view(); if (o.over) o.over(a); }))(A); } };
  A.step = () => {                                 // one frame of the game
    const s = A.s;
    s.joy = A.user && o.steer ? stick() : o.pilot ? o.pilot(A) : 0x1F;
    if (o.before) o.before(A);
    F = s.frame(true); A.ticks++;
    A.v = { M: F.mem, V: s.V };                    // the memory the picture was drawn from, for what is drawn over it
    sound.frame(s.sid);
    if (o.after) o.after(A);
    if (A.again) { A.again = false; A.step(); }    // it went on to the next thing to show
  };
  // the ship flown by the reader: it follows a pointer over the picture, or the arrow keys
  const held = new Set();
  function stick() {
    if (held.size) { let b = o.fire ? 0x0F : 0x1F; if (held.has('ArrowUp')) b &= ~1; if (held.has('ArrowDown')) b &= ~2; if (held.has('ArrowLeft')) b &= ~4; if (held.has('ArrowRight')) b &= ~8; if (held.has(' ')) b &= ~16; return b; }
    return A.target ? MOVE(A.s, A.target[0], A.target[1], o.fire) : o.fire ? 0x0F : 0x1F;
  }
  if (o.steer) {
    cv.tabIndex = 0; cv.classList.add('dm-steer');
    const to = e => {
      const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * cw + cx, y = (e.clientY - r.top) / r.height * ch + cy;
      A.user = true; A.target = [x - 8 - 12, y + 15 - 10];
    };
    cv.addEventListener('pointerdown', e => { to(e); cv.setPointerCapture(e.pointerId); if (!A.playing) go(true); });
    cv.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || e.buttons) to(e); });
    cv.addEventListener('keydown', e => { if (/^Arrow|^ $/.test(e.key) && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); held.add(e.key); A.user = true; A.target = null; } });
    cv.addEventListener('keyup', e => held.delete(e.key));
    cv.addEventListener('blur', () => held.clear());
  }
  const playB = o.still ? null : A.button('Pause', () => go(!A.playing));
  function go(v) { A.playing = v; acc = 0; if (playB) playB.textContent = v ? 'Pause' : 'Play'; sound.hold(); }
  A.go = go;
  if (o.stepper) A.button('One frame', () => { go(false); if (A.s) { A.step(); A.redraw(); } });
  // the game's own sound, off until its button is pressed
  const sound = (function () {
    let host = null, on = false, sw = null;
    const hold = () => { if (host) { if (on && A.playing && seen) host.ctx.resume(); else host.ctx.suspend(); } };
    if (o.sound && root.Sound && root.C64Sid) {
      const b = el('button', '', '🔊 Sound'); b.type = 'button'; b.setAttribute('data-sound', ''); b.setAttribute('aria-pressed', 'false'); bar.append(b);
      sw = root.Sound.attach(b, async want => {
        on = want;
        if (on && !host) { try { host = await root.C64Sid.host({ live: true, gain: 0.5 }); host.push([A.s ? A.s.sidNow() : []]); } catch (e) { on = false; } }
        hold(); return on;
      }, { widget: true });
    }
    return { frame: w => { if (on && host && A.speed <= 1) host.push([w]); }, hold };
  })();
  function fail(e) { dead = true; A.say('<span class="msg">This demonstration stopped: ' + e.message + '. Reloading the page starts it again.</span>'); console.error(e); }
  function loop(now) {
    requestAnimationFrame(loop);
    if (!seen || dead || document.hidden) { last = now; return; }
    try {
      if (!A.s) { A.s = root.DeltaScene.create(RAM); o.start(A); if (!F) A.step(); A.redraw(); last = now; return; }
      if (A.wind) { const t0 = performance.now(); while (A.wind && performance.now() - t0 < 14) A.wind(); if (!A.wind) A.redraw(); last = now; return; }
      if (!A.playing) { last = now; return; }
      acc += Math.min(120, now - last) * FPS / 1000 * A.speed; last = now;
      let n = 0;
      while (acc >= 1 && n < 6 * Math.max(1, A.speed) && A.playing) { A.step(); acc--; n++; }
      if (n) A.redraw();
    } catch (e) { fail(e); }
  }
  A.init = () => {
    if (o.controls) o.controls(A);
    if (root.IntersectionObserver) new IntersectionObserver(es => { for (const e of es) seen = e.isIntersecting; if (o.steer && !seen) A.user = false; sound.hold(); }, { rootMargin: '80px' }).observe(cv); else seen = true;
    requestAnimationFrame(loop);
  };
  go(A.playing);
  box._dm = A;
  A.init();
  return A;
}

// ---- the small pictures beside words
function sprite(ctx, ram, f, x0, y0, S, col, mc) {
  const d = 0x4000 + 64 * f, cols = [null, PAL()[mc[0]], PAL()[col], PAL()[mc[1]]];
  for (let r = 0; r < 21; r++) for (let c = 0; c < 12; c++) {
    const v = ram[d + r * 3 + (c >> 2)] >> (6 - 2 * (c & 3)) & 3;
    if (v) { ctx.fillStyle = cols[v]; ctx.fillRect(x0 + c * 2 * S, y0 + r * S, 2 * S, S); }
  }
}
D.sprite = sprite;
function icon(ram, f, col, mc) { const c = el('canvas', 'dm-ico'); c.width = 52; c.height = 44; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 52, 44); sprite(x, ram, f, 2, 1, 2, col, mc); return c; }
const WEAPONS = ['speed', 'fire rate', 'extra weapon', 'double laser', 'orbiter', 'slow-down', 'shield'];
const cr = n => n + ' credit' + (n === 1 ? '' : 's');

const DEMOS = D.DEMOS = {};

// the stick for a flight to each icon of stage 1's shop, clear of the others: [stick, frames, ...]
const FLIGHTS = [null, [29, 128, 23, 28, 31, 88, 26, 56, 27, 30], [31, 24, 29, 88, 25, 8, 31, 88], [31, 56, 29, 16, 25, 24, 29, 8, 31, 16, 29, 16, 31, 24, 29, 8, 31, 40],
  [31, 96, 25, 16, 31, 8, 29, 8, 31, 32, 27, 8, 30, 8, 31, 32], [31, 88, 30, 8, 31, 112], [31, 88, 30, 24, 26, 8, 31, 88], [31, 56, 29, 16, 25, 24, 29, 8, 31, 104]];
D.FLIGHTS = FLIGHTS;
// ---- the shop: the ship flown into the icons of the real one
DEMOS['dm-shop'] = {
  label: 'The shop: seven weapon icons fly past the ship', crop: FULL, steer: true, sound: true,
  controls(A) { A.credits = 3; A.choice('Credits', [0, 1, 2, 3, 4, 5, 6, 7].map(n => [n, String(n)]), 3, n => { A.credits = n; if (A.s) A.restart(); }); },
  start(A) {
    A.s.toPlay(); A.base = A.s.snap();
    A.restart = () => { const s = A.s, M = s.M, V = s.V; s.load(A.base); s.onlyRecords(0x45); A.user = false; A.was = 0; A.hold = 0; A.t = 0; A.plan = D.unpack(FLIGHTS[Math.max(1, A.credits)]); A.note = 'Move over the picture to fly the ship into an icon, or use the arrow keys.'; s.run(2); M[V.CREDITS] = A.credits; M[V.LIVES] = 3; A.lives = 3; A.bought = 0; };
    A.restart();
  },
  // until the reader flies: a flight to the dearest icon the credits can buy
  pilot(A) { const j = A.plan[A.t++]; if (A.t > 290 && !A.hold) { A.restart(); return 0x1F; } return j === undefined ? 0x1F : j; },
  after(A) {
    const s = A.s, M = s.M, V = s.V;
    if (M[V.SHOP] && M[V.WAVE] !== A.was) { A.was = M[V.WAVE]; if (A.visits) { M[V.CREDITS] = A.credits; } A.visits = 1; A.bought = 0; }
    if (M[V.BOUGHT] && !A.bought && M[V.PRICE] && M[V.SHOP]) {
      A.bought = M[V.PRICE]; const left = M[V.CHANGE];
      A.note = `<b>Icon ${A.bought}, ${WEAPONS[A.bought - 1]}, bought for ${cr(A.bought)}.</b> ` + (left ? `The ${left === 1 ? 'credit' : left + ' credits'} left over ${left === 1 ? 'becomes' : 'become'} ${left * 100} points. ` : '') + 'Its square in the bottom row blinks before it takes effect, and any other icon in this shop is now deadly.';
    }
    if (M[V.LIVES] < A.lives) {
      A.lives = M[V.LIVES]; A.hold = 95;
      A.note = A.bought ? '<b>The ship is lost.</b> It touched a second icon in the same shop.' : `<b>The ship is lost.</b> It touched an icon that costs more than ${cr(A.credits)}.`;
    }
    if (A.hold && --A.hold === 0) { const n = A.note, u = A.user, t = A.target; A.restart(); A.note = n; A.user = u; A.target = t; }
    A.say(`<span class="dm-big">${M[V.CREDITS]}</span> ${M[V.CREDITS] === 1 ? 'credit' : 'credits'} · ${A.note}`);
  },
};

// ---- every weapon, switched on and off, with its clock
DEMOS['dm-weapons'] = {
  label: 'The ship firing the weapons chosen at a wave of enemies', crop: FULL, steer: true, fire: true, sound: true,
  controls(A) {
    A.want = [1, 1, 1, 0, 1, 0, 0]; A.cells = [];
    const g = el('div', 'dm-weap'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', 'Weapons'); A.top.append(g);
    const frames = [0x7F, 0x83, 0x86, 0x87, 0x88, 0x89, 0x8C];
    WEAPONS.forEach((w, i) => {
      const b = el('button'); b.type = 'button'; b.append(icon(RAM, frames[i], 14, [15, 11]), el('b', '', w), el('span', 'dm-t', ''));
      b.onclick = () => { A.want[i] = (A.want[i] + 1) % (i === 0 ? 4 : i === 1 ? 3 : 2); if (A.s) A.give(i); };
      g.append(b); A.cells.push(b);
    });
  },
  start(A) {
    const s = A.s, M = s.M, V = s.V;
    s.toPlay(); s.unhurt = true; s.onlyRecords(0x67, 0x66, 0x00, 0x66);
    A.give = i => {                                // as the game does when a bought icon stops blinking
      const n = A.want[i];
      for (const t of [0x0F26, 0x0F46, 0x0F30, 0x0F37]) M[t + i] = 0;
      M[V.OWNED + i] = n; if (n) M[0x0F37 + i] = M[0x0F3E + i];
      if (i === 6) M[V.SHIELD_LEFT] = 3;
      A.lost = '';
    };
    for (let i = 0; i < 7; i++) A.give(i);
    A.button('Skip 30 seconds', () => { for (let i = 0; i < 7; i++) if (M[V.OWNED + i]) { const c = M[0x0F37 + i]; if (c > 3) M[0x0F37 + i] = c - 3; else if (c) { M[0x0F37 + i] = 0; M[0x0F30 + i] = Math.min(M[0x0F30 + i] || 1, 60); M[0x0F46 + i] = 1; } } });
    A.prev = [...M.subarray(V.OWNED, V.OWNED + 7)];
  },
  pilot: A => D.hunt(A.s),
  after(A) {
    const s = A.s, M = s.M, V = s.V;
    for (let i = 0; i < 7; i++) {
      const n = M[V.OWNED + i], b = A.cells[i], left = D.weaponFrames(s, i);
      if (n < A.prev[i]) { A.want[i] = n; A.lost = `<b>The ${WEAPONS[i]} has worn off</b>` + (n ? ' by one level.' : '.'); }
      A.prev[i] = n;
      b.classList.toggle('on', n > 0); b.setAttribute('aria-pressed', String(n > 0));
      const lv = i === 0 ? [1, 2, 4, 8][n] + ' px a frame' : i === 1 ? n + 1 + (n ? ' bolts' : ' bolt') : n ? 'on' : 'off';
      const t = lv + (n ? `<br>${Math.floor(left / FPS / 60)}:${String(Math.floor(left / FPS) % 60).padStart(2, '0')} left` : '<br>&nbsp;');
      const q = b.querySelector('.dm-t'); if (q._h !== t) { q._h = t; q.innerHTML = t; }
      b.classList.toggle('dm-soon', !!M[0x0F46 + i] && n > 0);
    }
    A.say((A.lost || 'Press a weapon to add it or take it away.') + ' Move over the picture to fly the ship.');
  },
};
D.weaponFrames = (s, i) => { const c = s.M[0x0F37 + i], f = s.M[0x0F30 + i]; return s.M[s.V.OWNED + i] ? 2 * (c * 256 + (f || (c ? 0 : 256))) : 0; };

// ---- a wave's eight bytes, changed one at a time
const R0 = 0xAB00, SPARE = 0x67;                   // the record the reader's wave is written over
D.recordsUsed = ram => { const u = new Set(); for (const p of [0xB800, 0xB900]) for (let i = 0; i < 256; i++) if (ram[p + i] < 0x9E) u.add(ram[p + i]); return [...u].sort((a, b) => a - b); };
D.stageOf = (ram, rec) => { let st = 1; for (const p of [0xB800, 0xB900]) { for (let i = 0; i < 256 && st <= 32; i++) { const g = ram[p + i]; if (g === 0xFF) { if (ram[p + i + 1] === 0xFF || (p === 0xB800 && st === 22)) { st++; break; } st++; continue; } if (g === rec) return st; } } return 0; };
const BYTES = [
  ['Hits', 'which row of the hit-point table'], ['Shape', 'where its animation starts'], ['Look', 'colour, upside down or not, and other flags'], ['Side and number', 'which edge, and how many'],
  ['Worth', 'points, and whether it earns a credit'], ['Path', 'which path it flies'], ['Height', 'where each enemy starts'], ['Timing', 'how far apart they follow'],
];
const LEG = ['#ffd84d', '#58d8ff', '#ff8f6b', '#9dff8a', '#e39bff', '#ffffff'];
DEMOS['dm-wave'] = {
  label: 'An attack wave flying the path its eight bytes give it', crop: AREA, sound: true,
  controls(A) {
    const used = D.recordsUsed(RAM).filter(r => !(RAM[R0 + 8 * r + 2] & 0x10));
    A.bytes = [...RAM.subarray(R0 + 8 * 0x67, R0 + 8 * 0x68)]; A.rec = 0x67;
    A.sets = BYTES.map((_, b) => [...new Set(used.map(r => RAM[R0 + 8 * r + b]))].sort((x, y) => x - y));
    A.sets[3] = [1, 2, 3, 4, 5, 6, 7].flatMap(n => [0x80 | n, 0x88 | n]);
    A.picker = A.pick(used.map(r => [r, `Stage ${D.stageOf(RAM, r)}, wave ${hex(r)}`]), 0x67, r => { A.rec = r; A.bytes = [...RAM.subarray(R0 + 8 * r, R0 + 8 * r + 8)]; show(); if (A.s) A.fly(); }, 'A wave of the game');
    const g = el('div', 'dm-bytes'); A.bytesBox = g; A.box.insertBefore(g, A.bar);
    A.vals = BYTES.map(([name, what], b) => {
      const d = el('div', 'dm-byte'), v = el('code'), m = el('button', '', '−'), p = el('button', '', '+'); v.setAttribute('data-nolink', '');
      m.type = p.type = 'button'; m.setAttribute('aria-label', name + ', the value before'); p.setAttribute('aria-label', name + ', the next value');
      const move = k => { const l = A.sets[b]; let i = l.indexOf(A.bytes[b]); if (i < 0) i = l.findIndex(q => q > A.bytes[b]); A.bytes[b] = l[(i + k + l.length) % l.length]; show(); if (A.s) A.fly(); };
      m.onclick = () => move(-1); p.onclick = () => move(1);
      d.append(el('b', '', name), m, v, p, el('small', '', what)); g.append(d); return { v, d };
    });
    A.button('A wave the game never flies', () => { for (const b of [1, 5, 6, 7]) A.bytes[b] = A.sets[b][Math.floor(Math.random() * A.sets[b].length)]; A.bytes[2] = A.bytes[2] & 0xB0 | 1 + Math.floor(Math.random() * 14); A.bytes[3] = 0x87 | (Math.random() < 0.5 ? 8 : 0); show(); if (A.s) A.fly(); });
    const show = () => A.vals.forEach(({ v, d }, b) => { v.textContent = hex(A.bytes[b]); d.classList.toggle('dm-new', A.bytes[b] !== RAM[R0 + 8 * A.rec + b]); });
    show();
  },
  start(A) {
    A.s.toPlay(); A.base = A.s.snap();
    A.fly = () => { const s = A.s; s.load(A.base); s.unhurt = true; s.M.set(A.bytes, R0 + 8 * SPARE); s.onlyRecords(SPARE); s.M[s.V.X] = 0; s.M[s.V.Y] = 0x36; A.trail = []; A.pen = new Array(8).fill(null); A.seen = -1; };
    A.fly();
  },
  before(A) { A.s.M[A.s.V.X] = 0; },
  after(A) {
    const s = A.s, M = s.M, V = s.V;
    if (M[V.WAVE] !== A.seen) { A.seen = M[V.WAVE]; A.trail = []; A.pen = new Array(8).fill(null); }
    let up = 0, leg = 0;
    for (let x = 1; x < 8; x++) {
      if (!flying(s, x)) { A.pen[x] = null; continue; }
      up++;
      const p = M[V.PATH + x] | M[V.PATH_HI + x] << 8;
      if (!A.pen[x] || A.pen[x].p !== p) { A.pen[x] = { p, n: A.pen[x] ? A.pen[x].n + 1 : 0, pts: A.pen[x] ? [A.pen[x].pts[A.pen[x].pts.length - 1]] : [] }; A.trail.push(A.pen[x]); }
      A.pen[x].pts.push([SX(posX(s, x)) + 12, SY(M[V.Y + x]) + 10]); leg = Math.max(leg, A.pen[x].n);
    }
    const h = M[V.HITS_LEFT + 7] === 0xFF && M[V.HITS_LEFT + 1] === 0xFF ? 'none can be destroyed' : '';
    A.say(up ? `${up} ${up === 1 ? 'enemy' : 'enemies'} flying, on leg ${leg + 1} of the path${h ? ' · ' + h : ''}` : 'Waiting for the wave.');
  },
  over(A) {
    const c = A.ctx; c.lineWidth = 2.5; c.lineCap = 'round';
    for (const t of A.trail) { c.strokeStyle = LEG[t.n % LEG.length]; c.globalAlpha = 0.6; c.beginPath(); t.pts.forEach(([x, y], i) => { const [X, Y] = A.at(x, y); if (i) c.lineTo(X, Y); else c.moveTo(X, Y); }); c.stroke(); }
    c.globalAlpha = 1;
  },
};

// ---- the same shape, tougher or not by its wave; hits left drawn over each
const FIGHT = [[0x3E, 'One hit'], [0x26, 'Two hits'], [0x41, '32 hits'], [0x23, 'Cannot be destroyed'], [0x57, 'One that carries the rest']];
const fight = (list, extra) => Object.assign({
  label: 'The ship shooting at a wave, with the hits each enemy has left', crop: AREA, steer: true, fire: true, sound: true,
  controls(A) { A.rec = list[0][0]; if (list.length > 1) A.choice('This wave', list, A.rec, r => { A.rec = r; if (A.s) A.set(); }); },
  start(A) {
    A.s.toPlay(); A.base = A.s.snap();
    A.set = () => { const s = A.s, M = s.M, V = s.V; s.load(A.base); s.unhurt = true; s.onlyRecords(A.rec); M[V.OWNED + 1] = 2; M[V.OWNED + 3] = 1; for (const i of [1, 3]) M[0x0F37 + i] = M[0x0F3E + i]; M[V.OWNED] = 2; M[0x0F37] = 0x30; A.pops = []; A.killed = 0; A.boom = 0; };
    A.set();
  },
  pilot: A => D.hunt(A.s),
  after(A) {
    const s = A.s, M = s.M, V = s.V; let n = 0, inf = 0, boom = 0;
    for (let x = 1; x < 8; x++) { if (M[V.ALIVE + x] && M[V.EXPLODING + x] && M[V.FRAME + x] !== 0x9B) boom++; if (!flying(s, x)) continue; if (M[V.HITS_LEFT + x] === 0xFF) inf++; else n++; }
    if (boom >= 6) A.boom = 60; else if (A.boom) A.boom--;
    A.say(A.boom && A.rec === 0x57 || A.boom && extra ? '<b>The last hit on the weak one destroys all seven.</b>' : (n + inf ? `${n} can be destroyed, ${inf} cannot.` : 'Waiting for the wave.') + ` Move over the picture to fly the ship; it fires by itself.`);
  },
  over(A) {
    const s = A.v, M = s.M, V = s.V;
    for (let x = 1; x < 8; x++) if (flying(s, x) && M[V.FRAME + x] !== 0x9B) { const h = M[V.HITS_LEFT + x]; A.text(h === 0xFF ? '∞' : String(Math.max(1, h)), SX(posX(s, x)) + 8, SY(M[V.Y + x]) - 2, h === 0xFF ? '#b8bcc6' : '#ffd84d', 17); }
  },
}, extra || {});
DEMOS['dm-hits'] = fight(FIGHT);

// ---- what the enemies may fire, and what it costs
DEMOS['dm-fire'] = {
  label: 'Enemies firing at the ship, with a meter of the fire in flight', crop: AREA, h: 232, steer: true, sound: true,
  controls(A) {
    A.stage = 12; A.pass = 0; A.shield = false; A.orbit = true;
    A.choice('Stage', [1, 4, 8, 12, 16].map(n => [n, n === 16 ? '16 to 32' : String(n)]), 12, n => { A.stage = n; if (A.s) A.rules(); });
    A.choice('Time through the game', [[0, '1st'], [1, '2nd'], [2, '3rd']], 0, n => { A.pass = n; if (A.s) A.rules(); });
    A.toggle('Own the orbiter', true, v => { A.orbit = v; }, A.top); A.toggle('Own the shield', false, v => { A.shield = v; }, A.top);
  },
  start(A) {
    const s = A.s, M = s.M, V = s.V; s.toPlay(); s.unhurt = true; s.onlyRecords(...D.FIRING);
    A.rules = () => { M[V.STAGE] = A.stage - 1; M[V.LOOPS] = A.pass; s.P.difficulty_set(); s.P.fire_rate_set(); };
    A.rules(); s.run(150);
  },
  pilot(A) { const t = A.ticks % 400; return MOVE(A.s, 70 + (t < 200 ? 0 : 60), t < 200 ? 0x50 : 0xC0, false); },
  before(A) { const M = A.s.M, V = A.s.V; M[V.OWNED + 4] = A.orbit ? 1 : 0; M[V.OWNED + 6] = A.shield ? 1 : 0; M[V.SHIELD_LEFT] = 3; for (const i of [4, 6]) { M[0x0F37 + i] = 0x10; M[0x0F30 + i] = 0; } },
  after(A) {
    const M = A.s.M, V = A.s.V;
    A.say(`${M[V.SHOTS]} shots, ${M[V.BOMBS]} ${M[V.BOMBS] === 1 ? 'bomb' : 'bombs'}: ${M[V.IN_FLIGHT]} of a budget of ${M[V.BUDGET]} is in flight. ` +
      (A.orbit ? A.shield ? 'With the orbiter and the shield, the bombs steer after the ship.' : 'The orbiter brings out the bombs, which are aimed but fly straight.' : 'Without the orbiter, every enemy fires along its own row.'));
  },
  over(A) {
    const M = A.v.M, V = A.v.V, c = A.ctx, S = A.S, y = 206 * S, k = 300 * S / 36, x0 = 10 * S;
    c.fillStyle = '#16181d'; c.fillRect(0, 204 * S, A.cv.width, 28 * S);
    c.strokeStyle = '#6d7280'; c.lineWidth = 2; c.strokeRect(x0, y + 4 * S, M[V.BUDGET] * k, 14 * S);
    let x = x0; for (const [n, w, col] of [[M[V.SHOTS], 5, '#ffd84d'], [M[V.BOMBS], 10, '#ff7d5c'], [M[V.BULLETS], 1, '#fff']]) for (let i = 0; i < n; i++) { c.fillStyle = col; c.fillRect(x + 2, y + 4 * S + 3, w * k - 4, 14 * S - 6); A.label(String(w), x + w * k / 2 - 5, y + 14 * S, '#fff', 15); x += w * k; }
    for (let n = 0; n < 2; n++) if (M[V.BOMB_ON + n]) { const at = (M[V.BOMB_CELL + 2 * n] | M[V.BOMB_CELL + 1 + 2 * n] << 8) - 0x4400, [X, Y] = A.at(CX(at % 40) + M[V.BOMB_POS + n] / 16 + 4, CY(Math.floor(at / 40)) + M[V.BOMB_Y + n] + 4); c.strokeStyle = '#ff7d5c'; c.lineWidth = 2; c.beginPath(); c.arc(X, Y, 8 * S, 0, 7); c.stroke(); }
  },
};
D.FIRING = [0x00, 0x02, 0x08, 0x01];              // waves whose enemies fire often

// ---- a shot under a glass: the character cells it is built from
DEMOS['dm-shots'] = {
  label: 'A close-up of an enemy shot crossing two character cells', crop: AREA, w: 320, h: 200, stepper: true,
  controls(A) { A.speed = 0.25; A.choice('Speed', [[0.1, '1/10'], [0.25, '1/4'], [1, 'The game’s']], 0.25, v => { A.speed = v; }); },
  start(A) { const s = A.s; s.toPlay(); s.unhurt = true; s.onlyRecords(...D.FIRING); s.M[s.V.STAGE] = 15; s.P.fire_rate_set(); A.n = -1; s.run(150); },
  pilot: A => MOVE(A.s, 60, 0x86, false),
  after(A) {
    const s = A.s, M = s.M, V = s.V;
    // a shot well inside the screen, drawn already
    const good = n => { const c = (M[V.SHOT_CELL + 2 * n] | M[V.SHOT_CELL + 1 + 2 * n] << 8) - 0x4400, k = c % 40; return M[V.SHOT_ON + n] && k > 2 && k < 35 && c < 800 && (M[0x4400 + c] & 0x3F) === [0x10, 0x12, 8, 10, 12, 14][n]; };
    if (A.n >= 0 && !good(A.n)) A.n = -1;
    for (let i = 0; i < 6 && A.n < 0; i++) if (good(i)) A.n = i;
    if (A.n < 0) { for (let i = 0; i < 300 && A.n < 0; i++) { s.frame(); for (let k = 0; k < 6; k++) if (good(k)) A.n = k; } A.again = A.n >= 0; }
    const c = M[V.SHOT_CELL + 2 * A.n] | M[V.SHOT_CELL + 1 + 2 * A.n] << 8;
    const g = M[c] & 0x3F, px = M[V.SHOT_POS + A.n] >> 4;
    A.say(`This shot is the characters ${hex(M[c])} and ${hex(M[c + 1])}, cut with mask ${px + 1} of 8. The game has just drawn both glyphs again, at ${hex(0x4800 + 8 * g, 4)}.`);
  },
  draw(A) {
    if (A.n < 0) return;
    const { M, V } = A.v, c = A.ctx, at = (M[V.SHOT_CELL + 2 * A.n] | M[V.SHOT_CELL + 1 + 2 * A.n] << 8) - 0x4400, row = Math.floor(at / 40), col = at % 40;
    const Z = 20, vw = 320 / Z * 2, vh = 200 / Z * 2;     // 32 x 20 pixels, forty times over
    const x0 = Math.max(32, Math.min(352 - vw, CX(col) - 8)), y0 = Math.max(35, Math.min(236 - vh, CY(row) - 6));
    A.blit(x0, y0, vw, vh, 0, 0, vw * Z, vh * Z);
    c.strokeStyle = 'rgba(255,255,255,.28)'; c.lineWidth = 1;
    for (let r = row - 1; r <= row + 2; r++) for (let k = col - 2; k <= col + 5; k++) {
      const X = (CX(k) - x0) * Z, Y = (CY(r) - y0) * Z; c.strokeRect(X + 0.5, Y + 0.5, 8 * Z, 8 * Z);
      if (r < 0 || r > 24 || k < 0 || k > 39) continue;
      const code = M[0x4400 + 40 * r + k], mine = r === row && (k === col || k === col + 1);
      A.label(hex(code), X + 6, Y + 20, mine ? '#ffd84d' : '#8d929e', 15);
      if (mine) { c.strokeStyle = '#ffd84d'; c.lineWidth = 3; c.strokeRect(X + 2, Y + 2, 8 * Z - 4, 8 * Z - 4); c.strokeStyle = 'rgba(255,255,255,.28)'; c.lineWidth = 1; }
    }
    const iw = 200, ih = 125, ix = A.cv.width - iw - 8, iy = A.cv.height - ih - 8;
    A.blit(32, 35, 320, 200, ix, iy, iw, ih); c.strokeStyle = '#fff'; c.lineWidth = 2; c.strokeRect(ix, iy, iw, ih);
    c.strokeStyle = '#ffd84d'; c.strokeRect(ix + (x0 - 32) * iw / 320, iy + (y0 - 35) * ih / 200, vw * iw / 320, vh * ih / 200);
  },
};

// ---- the cells the game reads to find a hit
DEMOS['dm-cells'] = {
  label: 'A close-up of the ship firing, with the cells the game reads under each enemy', crop: AREA, stepper: true, steer: true, fire: true,
  controls(A) { A.speed = 0.5; A.choice('Speed', [[0.1, '1/10'], [0.5, '1/2'], [1, 'The game’s']], 0.5, v => { A.speed = v; }); },
  start(A) { const s = A.s, M = s.M; s.toPlay(); s.unhurt = true; s.onlyRecords(...D.FIRING); M[s.V.OWNED + 1] = 2; M[0x0F38] = 0x20; s.run(110); A.flash = []; A.hits = 0; A.own = 0; },
  pilot: A => D.hunt(A.s),
  after(A) {
    const s = A.s, M = s.M, V = s.V;
    A.flash = A.flash.filter(f => --f.t > 0);
    for (let x = 1; x < 8; x++) if (M[V.SHOT + x]) { A.flash.push({ t: 22, c: D.cellUnder(posX(s, x), M[V.Y + x]), x }); A.hits++; }
    A.say(`${A.hits} hit${A.hits === 1 ? '' : 's'} found by reading the screen. Yellow: the four cells the game reads for each enemy. White: the one it reads for the ship.`);
  },
  over(A) {
    const s = A.v, M = s.M, V = s.V;
    const cell = (at, col, lw) => A.boxAt(CX(at % 40), CY(Math.floor(at / 40)), 8, 8, col, lw);
    for (let x = 1; x < 8; x++) if (flying(s, x) && posX(s, x) >= 16 && posX(s, x) < 340) { const c = D.cellUnder(posX(s, x), M[V.Y + x]); for (const d of [0, 1, 40, 41]) cell(c + d, '#ffd84d', 1.5); }
    cell(D.cellUnder(posX(s, 0), M[V.Y]) + 41, '#fff', 2.5);
    for (const f of A.flash) for (const d of [0, 1, 40, 41]) cell(f.c + d, '#ff5a3c', 4);
  },
};
D.cellUnder = (x, y) => (0x430D + 5 * (y & 0xF8) + ((x & 255) >> 3) + (x > 255 ? 0x20 : 0)) - 0x4400;

// ---- the rows of hazards, stage by stage
D.hazardStages = ram => { const o = []; for (let s = 0; s < 32; s++) if (ram[0xF900 + 4 * s] & 3) o.push(s + 1); return o; };
DEMOS['dm-scenery'] = {
  label: 'The rows of hazards along the top and bottom of a stage', crop: AREA, steer: true, sound: false,
  controls(A) { A.stage = 2; const list = D.hazardStages(RAM).map(n => [n, `Stage ${n}: ${D.stageName(RAM, n)}`]); A.picker = A.pick(list, 2, n => { A.stage = n; if (A.s) A.go2(); }, 'Stage'); },
  start(A) {
    A.s.toPlay(); A.base = A.s.snap();
    A.go2 = () => { const s = A.s; s.load(A.base); s.toStage(A.stage); s.unhurt = true; s.run(170, () => false); A.user = false; };
    A.go2();
  },
  before(A) { const M = A.s.M, V = A.s.V; M[V.WAVE_WAIT] = 200; M[V.WAVE_SAVED] = M[V.WAVE] + 1 & 255; M[V.TO_COME] = 0; M[V.SPAWNER] = 0; M[V.GONE] = 0; M[V.WHOLE_WAVE] = 1; for (let x = 1; x < 8; x++) { M[V.ALIVE + x] = 0; M[V.DELAY + x] = 0; M[V.FRAME + x] = 0x9B; M[V.ANIM_AT + x] = 0; M[V.ANIM_FROM + x] = 0; M[0x1300] = 0x9B; M[0x1301] = 0xFF; } },
  pilot: A => MOVE(A.s, 90, A.ticks % 300 < 150 ? 0x76 : 0x9E, false),
  after(A) { A.say(`Stage ${A.stage}, ${D.stageName(RAM, A.stage)}: ${A.s.M[A.s.V.ROWS] === 2 ? 'shapes two sprites high' : 'shapes one sprite high'}.`); },
};
D.stageName = (ram, n) => { const b0 = ram[0xF880 + 2 * n - 2], b1 = ram[0xF880 + 2 * n - 1]; return [b0 >> 4, (b0 & 15) + 4, b1 + 0x11].map(l => D.word(ram, l)).join(' '); };
D.word = (ram, l) => Array.from(ram.subarray(0xEB80 + 8 * l, 0xEB88 + 8 * l)).map(c => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ.© 0123456789'[c]).join('').trim();

// ---- the end of stage 32
DEMOS['dm-ending'] = {
  label: 'The message after stage 32: DELTA MISSION COMPLETE', crop: FULL, sound: true,
  start(A) { const s = A.s; s.toStage(32); A.base = s.snap(); A.again = () => { s.load(A.base); s.M[s.V.CLEARED] = 1; A.t = 0; }; A.button('Finish the game again', () => { A.again(); A.go(true); }); A.again(); },
  after(A) {
    A.t++;
    const M = A.s.M, V = A.s.V;
    A.say(M[V.STAGE] === 0xFF || M[V.STAGE] === 31 ? 'Stage 32 is cleared, and the game starts tune 12.' : `Stage ${M[V.STAGE] + 1} again, with the ${M[V.LOOPS] === 1 ? 'second' : 'third'} table of enemy fire.`);
    if (A.t > 1700) A.again();
  },
};

// ---- the title's demonstration, and the stick it was recorded from
DEMOS['dm-attract'] = {
  label: 'The demonstration on the title screen', crop: FULL,
  start(A) {
    const s = A.s; if (!s.run(6000, () => s.M[s.V.DEMO])) throw new Error('no demonstration'); A.base = s.snap(); A.t = 0;
    const p = el('div', 'dm-stick', '<svg viewBox="0 0 120 120" role="img" aria-label="The joystick as recorded"><circle cx="60" cy="60" r="52" fill="none" stroke="currentColor" stroke-width="3"/><path d="M60 14l9 13H51zM60 106l9-13H51zM14 60l13-9v18zM106 60l-13-9v18z" fill="currentColor" opacity=".35"/><circle class="dm-knob" cx="60" cy="60" r="20"/></svg><div class="dm-tape"></div>');
    A.box.insertBefore(p, A.bar); A.knob = p.querySelector('.dm-knob'); A.tape = p.querySelector('.dm-tape');
    for (let i = 0; RAM[0x9F40 + i] !== 0xFF; i++) A.tape.append(el('i', '', ''));
  },
  after(A) {
    const s = A.s, M = s.M, V = s.V;
    if (!M[V.DEMO]) { if (++A.t > 40) { s.load(A.base); A.t = 0; } return; }
    const at = M[V.DEMO_AT], b = RAM[0x9F40 + at];
    const dx = (b & 8 ? 0 : 1) - (b & 4 ? 0 : 1), dy = (b & 2 ? 0 : 1) - (b & 1 ? 0 : 1), fire = !(b & 16);
    A.knob.setAttribute('cx', 60 + 24 * dx); A.knob.setAttribute('cy', 60 + 24 * dy); A.knob.classList.toggle('dm-fire', fire);
    [...A.tape.children].forEach((c, i) => c.classList.toggle('on', i <= at));
    const way = [dy < 0 ? 'up' : dy > 0 ? 'down' : '', dx < 0 ? 'left' : dx > 0 ? 'right' : ''].filter(Boolean).join(' and ') || 'centred';
    A.say(`Byte ${at + 1} of ${A.tape.children.length}, ${hex(b)}: ${way}${fire ? ', fire' : ''}`);
  },
};

// ---- up and down, a row at a time
DEMOS['dm-steps'] = {
  label: 'The ship moving up and down between the rows of the screen', crop: [32, 90, 160, 90], scale: 4,
  controls(A) { A.level = 0; A.choice('Ship speed', [[0, '1'], [1, '2'], [2, '4'], [3, '8']], 0, n => { A.level = n; }); },
  start(A) {
    const s = A.s; s.toPlay(); s.unhurt = true; s.onlyRecords(0x67); s.M[s.V.Y] = 0x86; A.tap = 0; A.moves = 0;
    A.button('Tap up', () => { A.dir = 1; A.tap = 1; A.auto = false; }); A.button('Tap down', () => { A.dir = 2; A.tap = 1; A.auto = false; }); A.auto = true; A.n = 0;
  },
  // a tap pressed while the ship is still on its way waits for it to stop, so that each is counted whole
  pilot(A) { if (A.auto && A.ticks % 60 === 10) { A.dir = A.n++ & 2 ? 1 : 2; A.tap = 1; } if (!A.tap || A.moving) return 0x1F; A.tap = 0; A.from = A.s.M[A.s.V.Y]; A.took = 0; A.moving = true; return 0x1F & ~A.dir; },
  before(A) { const M = A.s.M, V = A.s.V; M[V.OWNED] = A.level; M[0x0F37] = 0x30; M[V.FRAME_HOLD] = 1; M[V.X] = 80; },
  after(A) {
    const M = A.s.M, V = A.s.V;
    if (A.moving) { A.took++; if (!M[V.MOVE_UP] && !M[V.MOVE_DOWN] && A.took > 0) { A.moving = false; A.moved = Math.abs(M[V.Y] - A.from); A.frames = A.took; } }
    A.say(A.frames ? `One tap, held for a single frame: the ship moved ${A.moved} pixels, in ${A.frames} frame${A.frames === 1 ? '' : 's'}.` : 'Tap up or down.');
  },
  over(A) { const c = A.ctx; for (let r = 0; r < 25; r++) { const [, Y] = A.at(0, CY(r)); c.fillStyle = 'rgba(120,170,255,.35)'; c.fillRect(0, Y, A.cv.width, 1.5); } },
};

// ---- a recorded game that ends in the shop, and the one after it
DEMOS['dm-crash'] = {
  label: 'A recorded game: the last life lost in the shop, and the next game crashing', crop: FULL, sound: true,
  controls(A) {
    A.choice('Speed', [[1, '1×'], [2, '2×'], [8, '8×']], 1, v => { A.speed = v; });
  },
  start(A) {
    const s = A.s, C = D.crash; A.joy = D.unpack(C.joy); A.i = 0; A.max = 0;
    const wind = to => { A.over = false; A.say('Winding the recording on…'); A.wind = () => { if (A.i >= to) { A.wind = null; A.go(true); A.step(); return; } s.joy = A.joy[A.i++]; s.frame(); }; };
    A.from0 = s.snap();
    A.button('From the last life', () => { if (A.near) { s.load(A.near); A.i = C.near; A.over = false; A.go(true); } });
    A.button('From the start of the game', () => { s.load(A.from0); A.i = 0; A.over = false; A.go(true); });
    A.wind = () => { if (A.i >= C.near) { A.wind = null; A.near = s.snap(); A.step(); return; } s.joy = A.joy[A.i++]; s.frame(); if (A.i % 100 === 0) A.say('Winding a recorded game on to its last life…'); };
    s.joy = 0x1F;
  },
  pilot(A) { return A.joy[A.i] === undefined ? 0x1F : A.joy[A.i]; },
  before(A) { A.i++; },
  after(A) {
    const s = A.s, M = s.M, V = s.V, c = M[V.CREDITS];
    if (A.wind) return;
    let t;
    if (M[1] !== 0x35) { A.over = true; A.go(false); t = 'The game has put its shop colours over the byte at <code>$01</code>. A real C64 stops here.'; } else if (M[V.SHIP_HIT] && !M[V.LIVES] && c === 4) t = 'The last life goes on an icon that costs 7, with 4 credits in hand.';
    else if (!M[V.LIVES] && M[V.PAYING]) t = 'Game over, but the shop is still open: the ship has touched an icon it can pay for, and the game starts taking the money.';
    else if (!M[V.LIVES] && M[V.IN_STAGE]) t = c ? 'Game over, with 4 credits still in hand.' : 'Game over.';
    else if (c > 7 && !M[V.IN_STAGE]) t = 'The title screen has set the credits to 0, and the payment is still running: 0 less 1 is 255.';
    else if (c > 7) t = 'A new game, with ' + c + ' credits. The next shop is the second wave.';
    else t = `Stage ${M[V.STAGE] + 1}, ${M[V.LIVES]} ${M[V.LIVES] === 1 ? 'life' : 'lives'}.`;
    A.say(`<span class="dm-big">${c}</span> credit${c === 1 ? '' : 's'} · ${t}`);
  },
  over(A) { if (!A.over) return; const c = A.ctx; c.fillStyle = 'rgba(0,0,0,.62)'; c.fillRect(0, 0, A.cv.width, A.cv.height); A.label('The C64 stops here', A.cv.width / 2 - 130, A.cv.height / 2, '#fff', 26); },
};
D.unpack = list => { const o = []; for (let i = 0; i < list.length; i += 2) for (let n = 0; n < list[i + 1]; n++) o.push(list[i]); return o; };

// ---- where a bomb is sent, and where it should have been
DEMOS['dm-aim'] = {
  label: 'An enemy’s bomb and the ship it is aimed at', crop: AREA,
  start(A) {
    const s = A.s; s.toPlay(); s.unhurt = true; A.ship = [148, 176]; A.foe = [196, 28]; A.t = 0; A.fired = null;
    const cv = A.cv; cv.classList.add('dm-steer'); cv.tabIndex = 0;
    const put = e => { const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 320, y = (e.clientY - r.top) / r.height * 204; const w = A.drag || (Math.hypot(x - A.foe[0], y - A.foe[1]) < Math.hypot(x - A.ship[0], y - A.ship[1]) ? 'foe' : 'ship'); A.drag = w; A[w] = [Math.max(16, Math.min(300, x)), Math.max(16, Math.min(186, y))]; A.t = 0; };
    cv.addEventListener('pointerdown', e => { A.drag = null; cv.setPointerCapture(e.pointerId); put(e); }); cv.addEventListener('pointermove', e => { if (e.buttons && A.drag) put(e); }); cv.addEventListener('pointerup', () => { A.drag = null; });
    cv.addEventListener('keydown', e => { const d = { ArrowUp: [0, -8], ArrowDown: [0, 8], ArrowLeft: [-8, 0], ArrowRight: [8, 0] }[e.key]; if (!d) return; e.preventDefault(); A.ship = [Math.max(16, Math.min(300, A.ship[0] + d[0])), Math.max(16, Math.min(186, A.ship[1] + d[1]))]; A.t = 0; });
  },
  after(A) {
    if (A.t === 0) { A.real = D.aim(A.s, A.foe, A.ship, false); A.meant = D.aim(A.s, A.foe, A.ship, true); }
    A.t = (A.t + 1) % 150;
    const [dx, dy] = A.real, same = dx === A.meant[0] && dy === A.meant[1];
    A.say(`The bomb moves ${Math.abs(dx)} across and ${Math.abs(dy)} ${dy < 0 ? 'up' : 'down'} each frame.` + (same ? ' From here the aim is right.' : ` It should move ${Math.abs(A.meant[0])} across and ${Math.abs(A.meant[1])} ${A.meant[1] < 0 ? 'up' : 'down'}.`) + ' Drag the ship or the enemy.');
  },
  draw(A) {
    const c = A.ctx, S = A.S; c.fillStyle = '#000'; c.fillRect(0, 0, A.cv.width, A.cv.height);
    const M = A.v.M, line = (v, col, dash) => { const n = 400; c.setLineDash(dash); c.strokeStyle = col; c.lineWidth = 2.5; c.beginPath(); c.moveTo(A.foe[0] * S, A.foe[1] * S); c.lineTo((A.foe[0] + v[0] * n) * S, (A.foe[1] + v[1] * n) * S); c.stroke(); c.setLineDash([]); const t = A.t * 1; c.fillStyle = col; c.beginPath(); c.arc((A.foe[0] + v[0] * t) * S, (A.foe[1] + v[1] * t) * S, 4 * S, 0, 7); c.fill(); };
    if (A.meant) line(A.meant, '#5f8fd6', [6, 8]);
    if (A.real) line(A.real, '#ffd84d', []);
    sprite(c, RAM, 0xA4 + (A.ticks >> 2) % 7, (A.ship[0] - 12) * S, (A.ship[1] - 10) * S, S, 14, [15, 11]);
    const l = 0x1328; const f = []; for (let i = l; RAM[i] !== 0xFF; i++) f.push(RAM[i]);
    sprite(c, RAM, f[(A.ticks >> 2) % f.length], (A.foe[0] - 12) * S, (A.foe[1] - 10) * S, S, 7, [15, 11]);
    A.label('as the game aims', 8 * S, 12 * S, '#ffd84d', 15); A.label('straight at the ship’s row and column', 8 * S, 22 * S, '#7fa9e6', 15);
  },
};
// the game's own enemy_fire_aim, for an enemy and a ship at places in the play area; with mended,
// the way down kept where the game loses it. Returns the bomb's speed, across and down
D.aim = (s, foe, ship, mended) => {
  const M = s.M, V = s.V, keep = M.slice(), set = (n, p) => { const x = Math.round(p[0]) + 12, y = Math.round(p[1]) + 39; M[V.X + n] = x; M[V.XHI + n] = x >> 8; M[V.Y + n] = y; };
  set(1, foe); set(0, ship);
  M[V.POS_X] = M[V.X]; M[V.POS_Y] = M[V.Y]; M[V.POS_HI] = M[V.XHI]; s.P.sprite_to_cell(); M[V.SHIP_COL] = M[V.CELL]; M[V.SHIP_ROW] = M[V.CELL + 1];
  M[V.CAN_AIM + 1] = 0; M[V.CAN_AIM + 2] = 0; M[V.FIRE_KIND] = 0; M[0x0F79] = 0; M[0x0F7A] = 0; M[V.SHOTS] = 0; M[V.BOMBS] = 0; M[V.IN_FLIGHT] = 0; M[V.BUDGET] = 0x24; M[V.BOMB_ON] = 0; M[V.BOMB_ON + 1] = 0; M[0x92EF] = M[0x9310] = M[0x9FE1];
  s.P.enemy_fire_aim(1);
  const i8 = v => v << 24 >> 24, r = [i8(M[V.BOMB_DX + 1]) / 16, i8(M[V.BOMB_DY + 1])];
  const rows = Math.abs(M[V.SHIP_ROW] - M[V.FROM_ROW]), cols = Math.abs(M[V.SHIP_COL] - M[V.FROM_COL]);
  if (mended && rows >= cols && M[V.BOMB_ON + 1]) {
    let dy = rows >> 1, dx = cols; for (; dy >= M[0x92EF]; dy >>= 1) dx >>= 1;
    dx >>= 1; const at = dy + 1;
    r[1] = i8(M[(M[V.FROM_ROW] >= M[V.SHIP_ROW] ? 0x0F93 : 0x0F9C) + at]);
    r[0] = i8(M[(M[V.FROM_COL] + 2 >= M[V.SHIP_COL] ? 0x0F7E : 0x0F87) + dx + 1]) / 16;
  }
  M.set(keep);
  return r;
};

// ---- a wave shot to the last, and one let go
DEMOS['dm-costs'] = {
  label: 'A wave that takes a credit away when every enemy in it is shot', crop: FULL, sound: true,
  controls(A) {
    A.rec = 0x4E; A.all = true;
    const list = D.recordsUsed(RAM).filter(r => RAM[R0 + 8 * r + 4] & 0x40).map(r => [r, `Stage ${D.stageOf(RAM, r)}, wave ${hex(r)}`]);
    A.pick(list, 0x4E, r => { A.rec = r; if (A.s) A.set(); }, 'A wave that costs a credit');
    A.choice('', [[true, 'Shoot all seven'], [false, 'Let one go']], true, v => { A.all = v; if (A.s) A.set(); });
  },
  start(A) { A.s.toPlay(); A.base = A.s.snap(); A.set = () => { const s = A.s; s.load(A.base); s.unhurt = true; s.onlyRecords(A.rec); s.run(2); s.M[s.V.CREDITS] = 5; A.last = 5; A.note = ''; A.saved = 0; }; A.set(); },
  before(A) {                                      // the shots that hit, marked as the game's weapons mark them
    const M = A.s.M, V = A.s.V;
    if (M[V.WAVE] !== A.w) { A.w = M[V.WAVE]; A.saved = 0; }
    if (A.ticks % 14) return;
    for (let x = 7; x; x--) if (flying(A.s, x) && posX(A.s, x) < 300 && posX(A.s, x) > 60) { if (!A.all && (!A.saved || A.saved === x)) { A.saved = x; continue; } M[V.SHOT + x] = 1; M[V.HITS_LEFT + x] = 0; M[V.ANY_HIT] = 1; break; }
  },
  pilot: A => MOVE(A.s, 40, 0x36, false),        // out of the way, and not firing
  after(A) {
    const c = A.s.M[A.s.V.CREDITS];
    if (c !== A.last) { A.note = c < A.last ? '<b>The whole wave was shot, and a credit is gone.</b>' : ''; A.last = c; if (!c) { A.set(); } }
    A.say(`<span class="dm-big">${c}</span> credits · ` + (A.note || (A.all ? 'Every enemy is being shot.' : 'One enemy is let past each time, and the credits stay.')));
  },
};

// ---- the leader of a wave
DEMOS['dm-leader'] = fight([[0x0D, 'Stage 1’s last wave']], { leader: true, pilot: A => D.hunt(A.s, 7) });

// ---- the walk through the game's own code that serves for chance
DEMOS['dm-random'] = {
  label: 'The game’s walk through 128 bytes of its own code', w: 320, h: 180, crop: [0, 0, 320, 180], stepper: false,
  controls(A) { A.button('Start somewhere else', () => { A.path = [Math.floor(Math.random() * 128)]; A.ticks = 0; }, A.top); },
  start(A) { A.path = [0x2F]; },
  after(A) {
    if (A.ticks % 12 === 0) { A.path.push(RAM[0x3000 + A.path[A.path.length - 1]] >> 1); if (A.path.length > 40) A.path.shift(); }
    const p = A.path.slice(-8), loop = D.LOOP.includes(p[p.length - 1]) && D.LOOP.includes(p[0]);
    A.say('The last numbers: ' + p.join(', ') + (loop && p.length === 8 ? '. <b>From here the same eight come round for ever.</b>' : ''));
  },
  draw(A) {
    const c = A.ctx, S = A.S, w = 320 * S / 16, h = 180 * S / 8; c.fillStyle = '#101218'; c.fillRect(0, 0, A.cv.width, A.cv.height);
    const mid = n => [(n % 16 + 0.5) * w, (Math.floor(n / 16) + 0.5) * h];
    for (let n = 0; n < 128; n++) { const x = n % 16 * w, y = Math.floor(n / 16) * h, on = D.LOOP.includes(n), at = A.path[A.path.length - 1] === n; c.fillStyle = at ? '#ffd84d' : on ? '#2b3a55' : '#1a1d25'; c.fillRect(x + 2, y + 2, w - 4, h - 4); c.fillStyle = at ? '#000' : on ? '#cfe0ff' : '#7d828e'; c.font = '600 15px IBM Plex Mono, monospace'; c.fillText(RAM[0x3000 + n].toString(16).toUpperCase().padStart(2, '0'), x + w / 2 - 9, y + h / 2 + 5); }
    c.strokeStyle = 'rgba(255,216,77,.75)'; c.lineWidth = 3; c.beginPath(); A.path.slice(-9).forEach((n, i) => { const [x, y] = mid(n); if (i) c.lineTo(x, y); else c.moveTo(x, y); }); c.stroke();
  },
};
D.LOOP = [88, 64, 1, 68, 80, 8, 116, 85];

D.boot = ram => {
  RAM = ram; RGB = PAL().map(h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16)));
  for (const id of Object.keys(DEMOS)) { const b = document.getElementById(id); if (b) mount(b, DEMOS[id]); }
};
if (typeof document !== 'undefined' && document.querySelector('.dm')) {
  const no = () => document.querySelectorAll('.dm').forEach(b => { b.innerHTML = '<span class="msg">This demonstration runs the game’s bytes from listing.json with the site’s shared scripts: open the page from the built site, not from disk.</span>'; });
  if (typeof C64 === 'undefined' || typeof C64Collide === 'undefined' || typeof DeltaScene === 'undefined') no();
  else C64.load('listing.json').then(G => D.boot(G.ram)).catch(no);
}
})(typeof window !== 'undefined' ? window : globalThis);
