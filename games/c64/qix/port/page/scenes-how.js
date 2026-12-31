// The demonstrations of How it works, each on a stage of its own (stage.js), which runs the port.
(function (root) {
'use strict';
// the whole screen with a little of its black border, and the field alone
const FULL = { x: -8, y: -4, w: 336, h: 208, s: 3 }, PITCH = { x: -4, y: 5, w: 282, h: 199, s: 3 };
const S = root.QixStage, { UP, DOWN, LEFT, RIGHT, FIRE } = S;
const RGBA = h => (0xFF000000 | parseInt(h.slice(5, 7), 16) << 16 | parseInt(h.slice(3, 5), 16) << 8 | parseInt(h.slice(1, 3), 16)) >>> 0;
const AMBER = '#ffb347', CYAN = '#4fd1ff', CORAL = '#ff6b5a', PALE = '#f4f1e8';
// what the game's map says of a pixel, in the colours of the page's key
const KINDS = [['open', '#1b2430', 'open field'], ['taken', '#2f6fb0', 'claimed ground'], ['qix', '#e4573d', 'the Qix'], ['edge', '#f4f1e8', 'an edge'], ['line', '#ffb347', 'your line']];
const kindAt = (st, x, y) => { const v = st.at(x, y); return v === 1 && st.state !== 'claim_wait' && st.mine(x, y) ? 4 : v; };
const alive = (st, again) => s => { if (s === 'life_lost') st.M[0x026E] = 3; if (s === 'level_end') return again; };
const lines = (ctx, c, w) => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; };
function arrow(ctx, x, y, dx, dy, c, w = 3) {
  const n = Math.hypot(dx, dy); if (n < 2) return;
  const X = x + dx, Y = y + dy, ux = dx / n, uy = dy / n, h = 4 + w * 1.6;
  lines(ctx, c, w); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(X, Y); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(X, Y); ctx.lineTo(X - h * ux + h * .6 * uy, Y - h * uy - h * .6 * ux); ctx.moveTo(X, Y); ctx.lineTo(X - h * ux - h * .6 * uy, Y - h * uy + h * .6 * ux); ctx.stroke();
}
const dot = (ctx, x, y, r, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); };
// a level that never ends: over a claim that would win it, the field is cleared
function endless(st, n, o) {
  st.P.demo_again = function* () { yield* st.P.wait_frames(40); st.again = true; for (;;) yield { frames: 1 }; };
  const on = alive(st, 'demo_again'); st.on = on;
  const lv = st.level.bind(st); lv(n, o); st.again = false;
  return () => { if (st.again) { st.again = false; lv(n, o); } };
}

// ---- 01 the field and its map
function map(t) {
  const view = FULL, st = S.create(t.ram), again = endless(st, 2, { colours: 8, qix: [70, 90, 80, 104] }), bot = S.box(st, { deep: 60, wide: 70 }), hand = S.hand(t.cv, view);
  const COL = KINDS.map(k => RGBA(k[1])), rgb = S.RGB();
  st.cut(1, 90, [[RIGHT, 34], [DOWN, 40], [LEFT, 99]]); st.cut(67, 198, [[UP, 36], [RIGHT, 40], [DOWN, 99]], true);
  let split = 160, n = 0;
  const w = { st, get split() { return split; }, frame() {
    st.frame(bot()); again(); n++;
    if (hand.down) split = hand.x * 2; else if (!hand.used) split = 136 + 110 * Math.sin(n / 90);
    split = Math.max(3, Math.min(268, split));
    const p = st.pixels(), img = new ImageData(272, 190), d = new Uint32Array(img.data.buffer);
    st.draw(t.ctx, view);
    for (let y = 9; y < 199; y++) for (let x = 0; x < 272; x++) d[(y - 9) * 272 + x] = x > split ? COL[kindAt(st, x >> 1, y)] : rgb[p[y * 320 + x]];
    S.blit(t.ctx, img, 272, 190, 24, 39, 3);
    const c = t.ctx, X = (split + 8) * 3;
    c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(X - 3, 39, 7, 570); c.fillStyle = PALE; c.fillRect(X - 1, 39, 3, 570);
    dot(c, X, 320, 17, PALE); arrow(c, X - 2, 320, -10, 0, '#23262d', 3); arrow(c, X + 2, 320, 10, 0, '#23262d', 3);
    if (hand.over) { const x = hand.x | 0, y = hand.y | 0; if (x > 0 && x < 137 && y > 8 && y < 200) { const k = kindAt(st, x, y); t.q('say').innerHTML = 'Under the pointer: <b>' + KINDS[k][2] + '</b>'; } }
  } };
  return w;
}

// ---- 02 the Qix
const FIELDS = { open: [], corner: [[1, 120, [[RIGHT, 48], [DOWN, 99]]]], pen: [[87, 198, [[UP, 104], [RIGHT, 14], [DOWN, 199]]]] };
function qix(t) {
  const view = PITCH, st = S.create(t.ram), M = st.M, hand = S.hand(t.cv, view), snd = S.sound(t.q('sound'));
  let lv = 2, field = 'open', slow = false, n = 0, path = [], flash = [], straight = 0, best = 0, marker = [67, 198], told = 0;
  st.onSid = v => snd.push(v);
  const P = st.P, step = P.qix_step, NAMES = ['one end across', 'the other end across', 'one end up or down', 'the other end up or down'];
  let bounced = false; const turned = P.new_turn_time; P.new_turn_time = () => { bounced = true; turned(); };
  const say = h => { t.q('say').innerHTML = h; told = 70; };
  P.qix_step = () => {
    const two = M[0xBB] & 0x80 && !(M[0x027A] & 0x80), a = two ? 0x028B : 0x0287, sp = two ? 0x027F : 0x027B, tm = two ? 0x0272 : 0x0271, was = [M[a], M[a + 2], M[a + 1], M[a + 3]], v = [0, 1, 2, 3].map(i => M[sp + i] >> 7), due = M[tm] === 0;
    bounced = false; step();
    const now = [M[a], M[a + 2], M[a + 1], M[a + 3]], jump = Math.abs(now[0] - was[0]) + Math.abs(now[1] - was[1]) > 22, flips = v.filter((s, i) => s !== M[sp + i] >> 7).length;
    if (!two) { path.push([now[0] + now[2], (now[1] + now[3]) / 2, jump]); if (path.length > 90) path.shift(); }
    if (jump) { flash.push([now, 'jump', 30]); say('The new line would have crossed claimed ground, so the Qix <b>jumped back</b> to where it was eight steps ago.'); }
    else if (bounced) { flash.push([now, 'bounce', 14]); if (told < 40) say('<b>Bounce.</b> The speed that met the wall is turned round' + (M[0x6E] ? ', with ' + M[0x6E] + ' added towards you.' : '.')); }
    else if (due) { flash.push([now, 'turn', 8]); if (told < 20) say('<b>Turn.</b> ' + ['All four speeds kept their direction', 'Chance reversed one of the four speeds', 'Chance reversed two of the four speeds', 'Chance reversed three of the four speeds', 'Chance reversed all four speeds'][flips] + '. The next turn is in ' + (M[tm] + 1) + (M[tm] ? ' steps.' : ' step.')); }
    if (!two) { straight = due || bounced ? 0 : straight + 1; best = Math.max(best, straight); }
  };
  const setup = () => {
    st.level(lv, { colours: 16, qix: [40, 60, 50, 70] }); Object.assign(st.cast, { enemies: false, fuse: false, timer: false });
    for (const [x, y, way] of FIELDS[field]) st.cut(x, y, way);
    st.vic[0x15] = 1; path = []; flash = []; straight = best = 0; place(...marker);
    if (field !== 'open') { st.qix(1, 40, 60, 50, 70); if (M[0xBB] & 0x80) st.qix(2, 60, 40, 70, 50); }
  };
  const place = (x, y) => { marker = [x, y]; M[0x0206] = M[0x31] = x; M[0x0207] = M[0x32] = y; P.marker_sprite(); st.touch(); };
  t.press('level', v => { lv = +v; t.pressed('level', v); setup(); });
  t.press('field', v => { field = v; t.pressed('field', v); setup(); });
  t.press('slow', (v, b) => { slow = !slow; b.setAttribute('aria-pressed', String(slow)); });
  setup(); t.pressed('level', lv); t.pressed('field', field);
  return { st, get best() { return best; }, get marker() { return marker; }, frame() {
    n++; told = Math.max(0, told - 1);
    if (hand.down) place(Math.max(1, Math.min(135, Math.round(hand.x))), Math.max(10, Math.min(198, Math.round(hand.y))));
    if (!slow || n % 8 === 0) { st.frame(0); for (const f of flash) f[2]--; flash = flash.filter(f => f[2] > 0); }
    const c = t.ctx, k = 3, X = x => (2 * x + 1 - view.x) * k, Y = y => (y - view.y + .5) * k;
    st.draw(c, view);
    for (let i = 1; i < path.length; i++) { if (path[i][2]) { c.setLineDash([4, 8]); } lines(c, 'rgba(255,255,255,' + (0.5 * i / path.length).toFixed(2) + ')', 1.5); c.beginPath(); c.moveTo((path[i - 1][0] + 1 - view.x) * k, Y(path[i - 1][1])); c.lineTo((path[i][0] + 1 - view.x) * k, Y(path[i][1])); c.stroke(); c.setLineDash([]); }
    for (const [a, sp] of M[0xBB] & 0x80 ? [[0x0287, 0x027B], [0x028B, 0x027F]] : [[0x0287, 0x027B]]) {
      const s = i => (M[sp + i] << 24 >> 24);
      for (const [i, col] of [[0, AMBER], [1, CYAN]]) { const x = X(M[a + i]), y = Y(M[a + 2 + i]); dot(c, x, y, 5, col); arrow(c, x, y, s(i) * 2 * 5, s(2 + i) * 5, col, 3); }
    }
    for (const [p, what, left] of flash) if (what !== 'turn') { const x = (p[0] + p[2] + 1 - view.x) * k, y = Y((p[1] + p[3]) / 2); lines(c, what === 'jump' ? CORAL : PALE, 3); c.beginPath(); c.arc(x, y, 60 - left * 1.5, 0, 7); c.stroke(); if (what === 'bounce' && M[0x6E]) { const dx = X(marker[0]) - x, dy = Y(marker[1]) - y, q = Math.hypot(dx, dy) || 1; arrow(c, x, y, dx / q * 24 * M[0x6E], dy / q * 24 * M[0x6E], CORAL, 4); } }
    t.q('run').style.width = Math.min(100, (M[0x0271] + 1 & 255 || 1) / 48 * 100) + '%'; t.q('runs').textContent = (M[0x0271] + 1 & 255) || 1; t.q('best').textContent = best;
  } };
}

// ---- 03 a claim: which side is yours
const CUTS = { half: { at: [67, 198], way: [[UP, 999]] }, box: { at: [35, 198], way: [[UP, 70], [RIGHT, 70], [DOWN, 999]] }, two: { at: [67, 198], way: [[UP, 999]] } };
function claim(t) {
  const view = FULL, st = S.create(t.ram), M = st.M, P = st.P, hand = S.hand(t.cv, view), snd = S.sound(t.q('sound'));
  st.onSid = v => snd.push(v);
  let cut = 'half', phase = 'wait', left = 0, leg = 0, legAt = null, trail = [], side = 0, touched = false, find = 0, tint = 0;
  P.wait_two = function* () { for (;;) yield { frames: 1 }; };
  const step = P.fill_edge_test_empty; P.fill_edge_test_empty = () => { if (st.state === 'claim_wait' && st.slow) { trail.push([M[0x0206], M[0x0207]]); } return step(); };
  st.on = s => { if (s === 'level_end' || (s === 'fill_done' && phase === 'claim')) { done(s); return 'wait_two'; } if (s === 'life_lost') { setup(); return 'wait_two'; } };
  const say = h => { t.q('say').innerHTML = h; };
  function done(s) {
    phase = 'done'; left = 150;
    say(M[0xAB] & 0x80 && cut === 'two' ? 'Each Qix is alone on its side. <b>That ends the level at once</b>, whatever you have claimed.' : 'The other side is filled: <b>' + st.claim + '%</b> of the field is yours, and the Qix keeps its own side.');
  }
  function setup() {
    phase = 'wait'; left = 110; trail = []; st.slow = 1; st.on = null; const on = st.onHold;
    st.level(cut === 'two' ? 3 : 1, { colours: cut === 'two' ? 9 : cut === 'box' ? 4 : 16 }); st.on = on;
    Object.assign(st.cast, { enemies: false, fuse: false, timer: false, qix: true }); st.vic[0x15] = 1;
    st.put(...CUTS[cut].at);
    if (cut === 'two') { put(1, 32, 100); put(2, 100, 100); } else if (cut === 'box') put(1, side & 1 ? 70 : 20, side & 1 ? 165 : 80); else put(1, side & 1 ? 100 : 32, 100);
    side++;
    say('Drag the Qix to a side, then draw the line.');
  }
  st.onHold = st.on;
  const put = (k, x, y) => st.qix(k, x - 6, y - 8, x + 6, y + 8);
  const go = () => { if (phase !== 'wait') setup(); phase = 'draw'; leg = 0; legAt = [M[0x31], M[0x32]]; st.cast.qix = false; };
  t.press('go', () => { touched = true; go(); });
  t.press('cut', v => { cut = v; t.pressed('cut', v); setup(); });
  setup(); t.pressed('cut', cut);
  return { st, get phase() { return phase; }, get drew() { return trail.length; }, set touched(v) { touched = v; }, setup, go, place(x, y) { put(1, x, y); }, frame() {
    if (phase === 'wait') {
      if (hand.down) { touched = true; const x = Math.max(12, Math.min(124, hand.x)) | 0, y = Math.max(24, Math.min(184, hand.y)) | 0; const near = cut === 'two' && Math.abs(M[0x028B] - x) < Math.abs(M[0x0287] - x) ? 2 : 1; if (!(cut === 'half' && Math.abs(x - 67) < 12)) put(near, x, y); }
      // the Qix keeps to where it was put until the line is drawn
      if (!hand.down) st.frame(0); else st.frame(0);
      for (const k of cut === 'two' ? [1, 2] : [1]) { const a = k === 2 ? 0x028B : 0x0287, x = M[a] + M[a + 1] >> 1; if (cut !== 'box' && Math.abs(x - 67) < 20) put(k, x < 67 ? 44 : 90, M[a + 2] + M[a + 3] >> 1); }
      if (!touched && --left < 0) go();
    } else if (phase === 'draw') {
      for (let i = 0; i < 5 && phase === 'draw'; i++) {
        const L = CUTS[cut].way[leg], [dx, dy] = S.STEP[L[0]];
        if ((M[0x31] - legAt[0]) * dx + (M[0x32] - legAt[1]) * dy >= L[1]) { leg++; legAt = [M[0x31], M[0x32]]; continue; }
        st.frame(L[0] | (M[0x2B] & 0x80 ? 0 : FIRE));
        if (st.state === 'claim_wait') { phase = 'claim'; st.slow = cut === 'box' ? 2 : 1; say('The game sets out from the Qix, follows the edge round it, and looks for ground on the far side of the edge.'); find = 0; }
        else if (st.state !== 'level_loop') break;
      }
    } else if (phase === 'claim') { st.frame(0); if (trail.length === find && find && phase === 'claim') say('Everything the walk cannot reach is filled, row by row.'); find = trail.length; }
    else if (--left < 0) { if (!touched) setup(); else if (left === -1) say(t.q('say').innerHTML + ' Draw again, or move the Qix first.'); st.frame(0); }
    const c = t.ctx; st.draw(c, view);
    if (trail.length && phase !== 'wait') {
      lines(c, AMBER, 3); c.beginPath(); const T = trail; for (let i = 0; i < T.length; i += 2) c.lineTo((2 * T[i][0] + 9) * 3, (T[i][1] + 4.5) * 3); c.globalAlpha = phase === 'done' ? .55 : 1; c.stroke(); c.globalAlpha = 1;
      if (phase === 'claim') { const e = T[T.length - 1]; dot(c, (2 * e[0] + 9) * 3, (e[1] + 4.5) * 3, 6, AMBER); }
    }
    tint++;
  } };
}

// ---- 04 the Sparx, the Fuse and the Spritz
const SEAMS = [[1, 60, [[RIGHT, 40], [UP, 99]]], [41, 40, [[RIGHT, 30], [UP, 99]]], [67, 198, [[UP, 50], [RIGHT, 30], [DOWN, 99]]], [97, 170, [[RIGHT, 99]]]];
function foes(t) {
  const view = PITCH, st = S.create(t.ram), M = st.M, P = st.P, hand = S.hand(t.cv, view), key = S.keys(t.cv), snd = S.sound(t.q('sound'));
  st.onSid = v => snd.push(v);
  let mode = 'sparx', bot = null, trails = [[], []], n = 0, forks = [0, 0], mine = false, lit = 0, last = 0;
  const say = h => { if (t.q('say').innerHTML !== h) t.q('say').innerHTML = h; };
  // until the reader takes the marker, the Sparx run on over it
  const check = P.check_death; P.check_death = () => { if (mode === 'sparx' && !mine) M[0x1E] = 0; else check(); };
  const choose = P.walk_choose; let chose = false; P.walk_choose = () => { chose = true; return choose(); };
  for (const [k, name] of [[0, 'walker_step_cw'], [1, 'walker_step_ccw']]) {
    const f = P[name];
    P[name] = dir => {
      const x = M[0x88], y = M[0x89], open = [UP, DOWN, LEFT, RIGHT].filter(d => { const X = x + S.STEP[d][0], Y = y + S.STEP[d][1]; return d !== { 1: 2, 2: 1, 4: 8, 8: 4 }[dir] && X > 0 && X < 136 && Y > 9 && Y < 199 && st.at(X, Y) === 3; }).length;
      chose = false; const r = f(dir);
      if (open > 1) forks[chose ? 1 : 0]++;
      const T = trails[k]; T.push([M[0x88], M[0x89]]); if (T.length > 130) T.shift();
      return r;
    };
  }
  const path = way => { let i = 0, k = 0; return () => { while (i < way.length && k >= way[i][1]) { i++; k = 0; } if (i >= way.length) return 0; k++; return way[i][0]; }; };
  const MODES = {
    sparx: { level: 1, set() { for (const c of SEAMS) st.cut(...c); st.put(135, 100); M[0x0A] = 0; st.qix(1, 60, 90, 70, 104); st.cast.timer = false; M[0x91D5] = 0; M[0x91D7] = 0xFF; M[0x15C9] = 4; M[0x15CA] = 8; for (const [a, x, y] of [[0x98, 97, 148], [0x96, 135, 60], [0x94, 41, 30], [0x92, 20, 60]]) { M[a] = x; M[a + 1] = y; } M[0x15CB] = M[0x15CC] = 1; bot = () => 0; },
      tell: () => 'Forks taken by the rule of the hand: <b>' + forks[0] + '</b>. Forks where a Sparx looked for the Qix: <b>' + forks[1] + '</b>.' },
    chase: { level: 4, set() { st.cast.timer = false; st.qix(1, 20, 20, 30, 32); st.qix(2, 24, 24, 34, 36); st.cast.qix = false; M[0x0A] = M[0x91D6]; M[0x94] = 12; M[0x95] = 198; M[0x92] = 135; M[0x93] = 170; M[0x83] = RIGHT; M[0x84] = DOWN; M[0x15CB] = M[0x15CC] = 1; bot = path([[UP | FIRE, 120], [RIGHT | FIRE, 100], [UP | FIRE, 80], [LEFT | FIRE, 200], [UP | FIRE, 400]]); },
      tell: () => M[0x6A] & 0x80 || M[0x6B] & 0x80 ? '<b>On your line.</b> It gains two pixels on every pass, and you make one at best.' : 'The Sparx is looking for the corner where your line left the edge.' },
    fuse: { level: 1, set() { st.cast.timer = st.cast.enemies = st.cast.qix = false; st.vic[0x15] = 1; st.qix(1, 14, 24, 24, 34); bot = path([[UP | FIRE, 4], [UP, 100], [0, 56], [RIGHT, 60], [0, 40], [UP, 80], [0, 34], [LEFT, 60], [0, 400]]); },
      tell: () => { const m = st.marker; if (M[0x1E] & 0x80 || st.state === 'life_lost' || st.state === 'wait_two') return 'The Fuse reached the marker.'; if (!m.drawing) return 'Leave the edge, then stop.'; if (M[0x155B]) { lit = 1; return '<b>Burning.</b> Move and it goes out.'; } if (M[0x5E] & 0x80) return 'Standing still: the Fuse starts in <b>' + (M[0x5F] + 1) + '</b> passes' + (M[0x5F] < 9 && lit ? ', half the wait of the first time.' : '.'); return lit ? 'Moving: the Fuse is out, and waits where it stopped.' : 'Moving: the Fuse stays away.'; } },
    spritz: { level: 5, set() { st.cast.timer = st.cast.qix = false; st.cut(1, 60, [[RIGHT, 40], [DOWN, 60], [LEFT, 99]]); st.put(67, 198); st.qix(1, 84, 90, 94, 104); M[0x9122] = 1; P.enemies_step(); P.enemies_step(); M[0x9122] = 0; P.enemies_step(); M[0x9C56] = M[0x1556] = M[0x1557] = 1; M[0x9C57] = 30; M[0x92] = M[0x94] = 135; M[0x93] = M[0x95] = 10; bot = path([[0, 30], [UP | FIRE, 4], [UP, 80], [LEFT, 175], [UP, 40], [RIGHT | FIRE, 4], [RIGHT, 60], [UP, 60], [0, 300]]); },
      tell: () => M[0x154D] & 0x80 ? '<b>A Spritz is walled in.</b> Fire is up, the marker runs at full speed, and the line still pays as a slow one: ' + st.score.toLocaleString('en') + ' points.' : 'Drawing round a Spritz is safe only while it stays off your line.' },
  };
  const setup = () => { trails = [[], []]; forks = [0, 0]; n = 0; lit = 0; mine = false; hand.down = false; st.on = null; st.level(MODES[mode].level, { colours: { sparx: 7, chase: 20, fuse: 16, spritz: 4 }[mode], qix: [84, 90, 94, 104] }); Object.assign(st.cast, { qix: true, enemies: true, fuse: true, timer: true }); MODES[mode].set(); st.on = s => { if (s === 'life_lost') { M[0x026E] = 3; } if (s === 'round_start' || s === 'level_end') { again = 40; return 'wait_two'; } }; };
  let again = 0; P.wait_two = function* () { for (;;) yield { frames: 1 }; };
  t.press('mode', v => { mode = v; t.pressed('mode', v); for (const e of t.el.querySelectorAll('[data-mode]')) e.hidden = e.dataset.mode !== v; again = 0; setup(); });
  t.press('again', () => { again = 0; setup(); });
  setup(); t.pressed('mode', mode);
  const W = { st, get mode() { return mode; }, get forks() { return forks; }, get mine() { return mine; }, frame() {
    n++; if (again && !--again) setup();
    let stick = key.bits;
    if (hand.down) { stick = S.steer(st, Math.max(1, Math.min(135, Math.round(hand.x))), Math.max(10, Math.min(198, Math.round(hand.y))), { slow: false }); mine = true; } else if (key.used && key.bits) mine = true;
    st.frame(mine || key.bits ? stick : bot());
    if (!mine && st.state === 'level_loop' && n > 1500) setup();
    const c = t.ctx; st.draw(c, view);
    if (mode === 'sparx') for (const [T, col] of [[trails[0], AMBER], [trails[1], CYAN]]) for (let i = 0; i < T.length; i++) { c.globalAlpha = .75 * i / T.length; c.fillStyle = col; c.fillRect((2 * T[i][0] - view.x) * 3, (T[i][1] - view.y) * 3 + (col === AMBER ? -1 : 1), 6, 3); }
    c.globalAlpha = 1;
    if (mode === 'fuse' && M[0x5E] & 0x80 && st.marker.drawing) { const m = st.marker, x = (2 * m.x + 1 - view.x) * 3, y = (m.y - view.y) * 3; lines(c, CORAL, 4); c.beginPath(); c.arc(x, y, 26, -1.57, -1.57 + 6.28 * Math.max(0, (M[0x5F] & 0x80 ? 0 : M[0x5F]) / 16)); c.stroke(); }
    say(MODES[mode].tell());
  } };
  return W;
}

// ---- 05 the same box, slow and fast
const RACE = { small: [[UP, 24], [RIGHT, 20], [DOWN, 999]], middle: [[UP, 44], [RIGHT, 40], [DOWN, 999]], large: [[UP, 80], [RIGHT, 60], [DOWN, 999]] };
// a box drawn by the stick: slow(frame) says whether fire is held
function drawn(st, way, slow) {
  let leg = 0, at = null, n = 0; const M = st.M;
  return () => {
    n++; if (!at) at = [M[0x31], M[0x32]];
    const L = way[leg]; if (!L) return 0;
    const [dx, dy] = S.STEP[L[0]];
    if ((M[0x31] - at[0]) * dx + (M[0x32] - at[1]) * dy >= L[1]) { leg++; at = [M[0x31], M[0x32]]; return way[leg] ? way[leg][0] | (slow(n) ? FIRE : 0) : 0; }
    return L[0] | (!(M[0x2B] & 0x80) || slow(n) ? FIRE : 0);
  };
}
function race(t) {
  const view = { x: -8, y: -4, w: 336, h: 208, s: 2 }, side = [0, 1].map(i => ({ st: S.create(t.ram, { seed: 40 + i }), cv: t.el.querySelectorAll('canvas.qs-c')[i] })), snd = S.sound(t.q('sound'));
  for (const s of side) { s.ctx = S.screen(s.cv, view); s.st.P.wait_two = function* () { for (;;) yield { frames: 1 }; }; }
  side[0].st.onSid = v => snd.push(v);
  let size = 'middle', left = 0;
  const setup = () => { left = 0; side.forEach((s, i) => { const st = s.st; st.on = null; st.level(1, { colours: 16, pattern: 3 }); Object.assign(st.cast, { qix: false, enemies: false, fuse: false, timer: false }); st.qix(1, 20, 30, 30, 42); st.vic[0x15] = 1; st.put(47, 198); s.go = drawn(st, RACE[size], () => i === 0); s.n = 0; s.end = 0; st.on = q => { if (q === 'fill_done' || q === 'level_end') { s.end = s.n; return 'wait_two'; } }; }); };
  t.press('size', v => { size = v; t.pressed('size', v); setup(); });
  setup(); t.pressed('size', size);
  return { side, frame() {
    side.forEach((s, i) => { if (!s.end) s.n++; s.st.frame(s.end ? 0 : s.go()); s.st.draw(s.ctx, view); t.q('time' + i).textContent = (s.n / 50).toFixed(1); t.q('pts' + i).textContent = s.st.score.toLocaleString('en'); t.q('rate' + i).textContent = s.end ? Math.round(s.st.score / (s.end / 50)) : '-'; });
    if (side.every(s => s.end) && ++left > 200) setup();
  } };
}

// ---- 06 the levels
function levels(t) {
  const view = FULL, st = S.create(t.ram), M = st.M, P = st.P, hand = S.hand(t.cv, view), key = S.keys(t.cv), snd = S.sound(t.q('sound'));
  st.onSid = v => snd.push(v);
  // the Spritz come out at once here, one after another; the game holds the first back for 515 passes
  for (const [name, slow, fine, n] of [['spritz1_wait', 0x1556, 0x9C56, 2], ['spritz2_wait', 0x1557, 0x9C57, 25], ['roam2a_wait', 0x1554, 0xB682, 50], ['roam2b_wait', 0x1555, 0xB683, 75]]) { const f = P[name]; P[name] = () => { f(); M[slow] = 1; M[fine] = n; }; }
  let lv = 7, again = null, bot = null, mine = false;
  const T = (a, l) => t.ram[a + (l >= 11 ? l & 1 | 10 : l)];
  const run = l => { let most = 0; for (let r = 0; r < 256; r++) most = Math.max(most, (r >= 0x20 && r < 0x3F ? r : r & 3) & T(0x11A1, l)); return most + 1; };
  const secs = l => ({ 0: 65, 0x80: 50, 0xC0: 34 })[T(0x1204, l)];
  const setup = () => {
    st.on = null; again = endless(st, lv); mine = false;
    // everything the level will let out, let out at the start
    const all = () => { M[0x0A] = Math.max(M[0x91D5] === 255 ? 0 : M[0x91D5], M[0x91D6], M[0x91D7] === 255 ? 0 : M[0x91D7]); if (M[0x91D6] > M[0x91D9]) M[0x0A] = Math.min(M[0x0A], M[0x91D9]); M[0x91D8] = 0x80; };
    const lp = st.lp = st.lp || P.fill_done; P.fill_done = function* () { const r = yield* lp(); all(); return r; }; all();
    bot = S.box(st, { deep: 60, wide: 60 });
    for (const r of t.el.querySelectorAll('tr[data-l]')) r.classList.toggle('qs-on', +r.dataset.l === lv);
  };
  let h = '';
  for (let l = 1; l <= 11; l++) {
    const be = T(0x11C2, l), pair = [T(0x11CD, l), T(0x11E3, l)], late = T(0x11D8, l), ch = T(0x1196, l) & 0x80, cnt = 1 + pair.filter(v => v <= 3).length;
    h += '<tr data-l="' + l + '"><td><button type="button" value="' + l + '" data-k="lv">' + (l === 10 ? '10, 12, 14 …' : l === 11 ? '11, 13, 15 …' : l) + '</button></td><td><span class="qs-claim"><i style="width:' + T(0x11F9, l) + '%"></i></span>' + T(0x11F9, l) + '%</td><td>' + '<canvas class="qs-ic" data-i="qix"></canvas>'.repeat(T(0x120F, l) & 0x80 ? 2 : 1) + '</td><td>' + '<canvas class="qs-ic" data-i="sparx"></canvas>'.repeat(cnt) + '</td><td>' + (ch ? 'after ' + late * secs(l) + ' s' : 'never') + '</td><td>' + (be ? '<canvas class="qs-ic" data-i="spritz"></canvas>'.repeat(be & 0x40 ? 2 : 1) : '-') + '</td><td><span class="qs-claim"><i style="width:' + run(l) / 48 * 100 + '%"></i></span>' + run(l) + '</td><td>' + (T(0x11AC, l) ? '●'.repeat(T(0x11AC, l)) : '-') + '</td></tr>';
  }
  t.q('rows').innerHTML = h;
  for (const c of t.el.querySelectorAll('canvas[data-i]')) S.icon(c, c.dataset.i);
  t.press('lv', v => { lv = +v; setup(); t.cv.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); });
  setup();
  return { st, get level() { return lv; }, frame() {
    again(); let stick = key.bits;
    if (hand.down) { stick = S.steer(st, Math.max(1, Math.min(135, Math.round(hand.x))), Math.max(10, Math.min(198, Math.round(hand.y))), { slow: false }); mine = true; } else if (key.bits) mine = true;
    st.frame(mine ? stick : bot()); st.draw(t.ctx, view);
  } };
}
root.QixHow = { map, qix, claim, foes, race, levels, drawn, FULL, PITCH, KINDS, kindAt, RACE, SEAMS, arrow, dot, lines, endless };
})(typeof window !== 'undefined' ? window : globalThis);
