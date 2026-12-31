// The demonstrations of Controls, Graphics and Music, each on a stage of its own (stage.js), which runs
// the port.
(function (root) {
'use strict';
const S = root.QixStage, { UP, DOWN, LEFT, RIGHT, FIRE } = S;
const AMBER = '#ffb347', CYAN = '#4fd1ff', CORAL = '#ff6b5a', PALE = '#f4f1e8';
const FULL = { x: -8, y: -4, w: 336, h: 208, s: 3 }, PITCH = { x: -4, y: 5, w: 282, h: 199, s: 3 }, FOOT = { x: -4, y: 104, w: 282, h: 100, s: 3 };

// ---- Controls: a joystick in each port, and the marker they move together
const LEAN = [[0, 0], [0, -1], [0, 1], [-1, 0], [1, 0]], NAMES = { 1: 'up', 2: 'down', 4: 'left', 8: 'right', 16: 'fire' };
function stickOn(cv, on) {
  cv.width = 300; cv.height = 210; const c = cv.getContext('2d'), s = { bits: 0, x: 0, y: 0, held: false };
  const set = e => {
    const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 300, y = (e.clientY - r.top) / r.height * 210;
    if (s.held === 'fire') return;
    const dx = x - 110, dy = y - 105, n = Math.hypot(dx, dy); let b = s.bits & FIRE;
    if (n > 18) { const a = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) & 7; b |= [RIGHT, RIGHT | DOWN, DOWN, DOWN | LEFT, LEFT, LEFT | UP, UP, UP | RIGHT][a]; }
    s.bits = b;
  };
  cv.style.touchAction = 'none';
  cv.addEventListener('pointerdown', e => { const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 300; on(); try { cv.setPointerCapture(e.pointerId); } catch (q) { /* a pointer already gone */ } if (x > 212) { s.held = 'fire'; s.bits |= FIRE; } else { s.held = 'stick'; set(e); } });
  cv.addEventListener('pointermove', e => { if (s.held === 'stick') set(e); });
  for (const up of ['pointerup', 'pointercancel']) cv.addEventListener(up, () => { s.held = false; s.bits = 0; });
  s.draw = name => {
    const X = (s.bits & RIGHT ? 1 : 0) - (s.bits & LEFT ? 1 : 0), Y = (s.bits & DOWN ? 1 : 0) - (s.bits & UP ? 1 : 0), n = X && Y ? .75 : 1;
    s.x += (X * n * 44 - s.x) * .35; s.y += (Y * n * 44 - s.y) * .35;
    c.clearRect(0, 0, 300, 210); c.fillStyle = '#2b2f37'; c.beginPath(); c.roundRect(8, 8, 284, 194, 22); c.fill();
    c.fillStyle = '#1b1e24'; c.beginPath(); c.arc(110, 105, 74, 0, 7); c.fill();
    c.fillStyle = '#6d7480'; c.font = '15px Lato, sans-serif'; c.textAlign = 'center'; c.fillText(name, 252, 34);
    c.strokeStyle = '#0d0f12'; c.lineWidth = 22; c.lineCap = 'round'; c.beginPath(); c.moveTo(110, 105); c.lineTo(110 + s.x, 105 + s.y); c.stroke();
    c.fillStyle = '#c9352b'; c.beginPath(); c.arc(110 + s.x, 105 + s.y, 32, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.28)'; c.beginPath(); c.arc(101 + s.x, 95 + s.y, 10, 0, 7); c.fill();
    const f = s.bits & FIRE; c.fillStyle = '#7d1d17'; c.beginPath(); c.arc(252, 120, 30, 0, 7); c.fill(); c.fillStyle = f ? '#ff7a5c' : '#d8402f'; c.beginPath(); c.arc(252, f ? 119 : 113, 28, 0, 7); c.fill();
  };
  return s;
}
// what the page does with the two sticks until the reader takes one: [frames, port 1, port 2]
const SCRIPT = {
  free: [[50, 0, 0], [60, 0, RIGHT], [30, 0, 0], [70, UP | FIRE, 0], [20, 0, 0], [60, 0, LEFT], [30, 0, 0], [90, DOWN, 0], [60, 0, 0]],
  same: [[40, 0, 0], [60, RIGHT, 0], [80, RIGHT, RIGHT], [60, 0, RIGHT], [40, 0, 0], [60, UP | FIRE, 0], [70, UP | FIRE, UP], [50, UP | FIRE, 0], [60, 0, 0]],
  roll: [[30, 0, 0], [60, 0, UP | FIRE], [60, 0, UP | RIGHT | FIRE], [60, 0, RIGHT | FIRE], [60, 0, RIGHT | DOWN | FIRE], [160, 0, DOWN | FIRE], [60, 0, 0]],
};
function sticks(t, script) {
  const st = S.create(t.ram), M = st.M, snd = null; let used = false, n = 0;
  st.P.wait_two = function* () { for (;;) yield { frames: 1 }; };
  const two = [...t.el.querySelectorAll('canvas[data-stick]')].map(c => stickOn(c, () => { used = true; }));
  const setup = () => { n = 0; st.on = null; st.level(1, { colours: 17, pattern: 6 }); Object.assign(st.cast, { qix: false, enemies: false, fuse: false, timer: false }); st.vic[0x15] = 1; st.qix(1, 20, 24, 30, 36); st.on = s => { if (s === 'level_end' || s === 'life_lost') return 'wait_two'; }; };
  setup(); t.press('again', () => { used = false; setup(); });
  const lamps = b => [UP, DOWN, LEFT, RIGHT, FIRE].map(k => '<i class="' + (b & k ? 'on' : '') + '">' + NAMES[k] + '</i>').join('');
  return { st, two, set used(v) { used = v; }, get reads() { return M[0x2E]; }, frame() {
    n++;
    if (!used) { let k = n, i = 0; const s = SCRIPT[script]; while (i < s.length && k > s[i][0]) k -= s[i++][0]; if (i >= s.length) setup(); else { two[0].bits = s[i][1]; two[1].bits = s[i][2]; } }
    st.frame(two[1].bits, two[0].bits);
    two[0].draw('Port 1'); two[1].draw('Port 2'); st.draw(t.ctx, FOOT);
    const r = M[0x2E], both = two[0].bits & two[1].bits, d = r & 15, asked = (two[0].bits ^ two[1].bits) & 15;
    const h = lamps(r); if (t.q('reads').innerHTML !== h) t.q('reads').innerHTML = h;
    const say = both ? 'Both sticks hold <b>' + [1, 2, 4, 8, 16].filter(k => both & k).map(k => NAMES[k]).join(' and ') + '</b>, so the game reads neither.' : asked && asked !== d ? (d ? 'A diagonal: the marker keeps going <b>' + NAMES[d] + '</b>.' : 'A diagonal from rest: the marker stays where it is.') : d ? 'The game reads <b>' + NAMES[d] + (r & FIRE ? ' and fire' : '') + '</b>.' : r & FIRE ? 'The game reads <b>fire</b>.' : 'Both sticks are at rest.';
    if (t.q('say').innerHTML !== say) t.q('say').innerHTML = say;
  } };
}

// ---- Graphics: the patterns and the colours of a field
function patterns(t) {
  const st = S.create(t.ram); let k = 0, col = 17, n = 0, auto = true;
  const tile = S.create(t.ram), draw = () => { for (const c of t.el.querySelectorAll('canvas[data-p]')) { const [i, fast] = c.dataset.p.split(' ').map(Number); tile.on = null; tile.level(1, { colours: col, pattern: i, qix: [100, 20, 110, 30] }); tile.cut(1, 150, [[RIGHT, 56], [UP, 100], [LEFT, 99]], !!fast); c.width = 64; c.height = 48; tile.draw(c.getContext('2d'), { x: 32, y: 58, w: 64, h: 48, s: 1 }); } };
  const show = () => { st.on = null; st.level(1, { colours: col, pattern: k, qix: [64, 24, 74, 40] }); Object.assign(st.cast, { enemies: true, fuse: false, timer: false }); st.cut(1, 150, [[RIGHT, 60], [UP, 100], [LEFT, 99]]); st.cut(135, 170, [[LEFT, 50], [UP, 80], [RIGHT, 99]], true); st.qix(1, 60, 24, 74, 40); t.pressed('pat', k); t.q('col').textContent = col + 1; };
  t.press('pat', v => { k = +v; auto = false; show(); }); t.press('colour', () => { col = (col + 1) % 32; auto = false; show(); draw(); });
  st.P.check_death = () => { st.M[0x1E] = 0; }; show(); draw();
  return { st, get pattern() { return k; }, get colours() { return col; }, frame() { if (auto && ++n % 150 === 0) { k = (k + 1) % 10; show(); } st.frame(0); st.draw(t.ctx, FULL); } };
}
// the title's picture and the menu's, whose bar is the background's colour changed between two lines
const BANDS = [[0x7F, 0x95], [0xA7, 0xBD], [0xCF, 0xE5]];
function pictures(t) {
  const st = S.create(t.ram), M = st.M, P = st.P; let which = 'menu', bar = 0, n = 0, auto = true;
  const load = w => { which = w; st.level(1); st.vic[0x15] = 0; st.vic[0x21] = 0; if (w === 'title') { M.set(t.ram); P.title_unpack(); P.title_colours(); } else { M.set(t.ram); P.unpack_menu(); P.menu_colour_copy(); } t.pressed('pic', w); for (const b of t.el.querySelectorAll('[data-k="bar"]')) b.hidden = w !== 'menu'; };
  t.press('pic', v => load(v)); t.press('bar', v => { auto = false; bar = (bar + (v === 'down' ? 1 : 2)) % 3; });
  load('menu');
  return { st, get bar() { return bar; }, get which() { return which; }, frame() {
    if (auto && which === 'menu' && ++n % 60 === 0) bar = (bar + 1) % 3;
    st.touch(); let p = st.pixels(false).slice();
    if (which === 'menu') { st.vic[0x21] = 0x0A; const q = st.pixels(false); st.vic[0x21] = 0; const [a, b] = BANDS[bar]; p.set(q.subarray((a - 50) * 320, (b - 50) * 320), (a - 50) * 320); }
    st.draw(t.ctx, FULL, p);
  } };
}
// the pictures shown while the game loads: each is its bitmap, its screen and its colours, one after
// another, packed as the disk has them: $D7 n v for n times v, $D7 1 for the byte $D7
function unpack(text) {
  const s = Uint8Array.from(atob(text), c => c.charCodeAt(0)), out = [];
  for (let i = 0; i < s.length;) if (s[i] !== 0xD7) out.push(s[i++]); else if (s[i + 1] === 1) { out.push(0xD7); i += 2; } else { for (let k = 0; k < s[i + 1]; k++) out.push(s[i + 2]); i += 3; }
  return Uint8Array.from(out);
}
function loading(t) {
  const st = S.create(t.ram), M = st.M, pics = JSON.parse(root.document.getElementById('qix-loading').textContent).map(unpack), sel = t.q('pick'); let k = 0, n = 0, auto = true;
  const show = i => { k = (i + pics.length) % pics.length; M.set(pics[k].subarray(0, 8000), 0x2000); M.set(pics[k].subarray(8000, 9000), 0x0400); st.colour.set(pics[k].subarray(9000, 10000)); st.vic.fill(0); st.touch(); sel.value = String(k); st.draw(t.ctx, FULL); };
  t.press('step', v => { auto = false; show(k + +v); }); sel.addEventListener('change', () => { auto = false; show(+sel.value); });
  show(0);
  return { get shown() { return k; }, pics, frame() { if (auto && ++n % 200 === 0) show(k + 1); } };
}

// ---- Music: what the hum says
function hum(t) {
  const st = S.create(t.ram), M = st.M, snd = S.sound(t.q('sound')); let path = [], lv = 7, last = 0, runs = 0; st.onSid = v => snd.push(v);
  const step = st.P.qix_step; st.P.qix_step = () => { step(); const h = M[0x8812]; if (h === 4 && last !== 4) runs++; last = h; path.push([M[0x0287] + M[0x0288], (M[0x0289] + M[0x028A]) / 2, h]); if (path.length > 160) path.shift(); };
  const setup = () => { st.level(lv, { colours: 16 }); Object.assign(st.cast, { enemies: false, fuse: false, timer: false }); M[0xBB] = 0; path = []; runs = 0; st.vic[0x15] = 1; t.pressed('level', lv); };
  t.press('level', v => { lv = +v; setup(); }); setup();
  return { st, get runs() { return runs; }, frame() {
    st.frame(0); const c = t.ctx, v = PITCH; st.draw(c, v); c.lineWidth = 4; c.lineCap = 'round';
    for (let i = 1; i < path.length; i++) { c.globalAlpha = i / path.length * .9; c.strokeStyle = path[i][2] === 4 ? AMBER : CYAN; c.beginPath(); c.moveTo((path[i - 1][0] + 1 - v.x) * 3, (path[i - 1][1] - v.y) * 3); c.lineTo((path[i][0] + 1 - v.x) * 3, (path[i][1] - v.y) * 3); c.stroke(); }
    c.globalAlpha = 1; t.q('now').textContent = last === 4 ? 'a slow waver: a long run' : 'a quick waver: turning'; t.q('runs').textContent = runs;
  } };
}
root.QixMore = { sticks, patterns, pictures, loading, unpack, hum, FULL, PITCH, FOOT, SCRIPT };
})(typeof window !== 'undefined' ? window : globalThis);
