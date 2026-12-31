// The demonstrations of Discoveries, each a scene for page/view.js. ../../test_stages.js plays them
// in node and holds each to what the page says of it.
(function (root) {
'use strict';
const S = root.PFScenes = root.PFScenes || {};
const label = (...a) => root.PFView && root.PFView.label(...a);
const LEFT = 4, RIGHT = 8, UP = 1, FIRE = 16;
const num = n => n.toLocaleString('en-GB');
const ratOf = st => st.things().find(t => t.kind === 4);

// ---- the rat throws him
S.thrown = {
  title: 'Harry on the rat\'s screen, to the right of the rat', size: [400, 144], col: 1, row: 1, x: 0x98, state: 1, cross: [0, 0], taken: [[0, 1]],
  begin(st, v) { st.gap = 999; st.thrown = false; v.say('The rat runs at him from the left.'); },
  after(st, v) {
    const r = ratOf(st), a = st.harry();
    if (st.thrown) return;
    if (r && a.col === 1) st.gap = a.x + 6 - (r.x + 24);           // from the rat's shape to Harry's body
    if (a.col === 2) { st.thrown = true; v.say(v.touched ? 'He is on the next screen, in the river.' : 'He never moved, the rat never reached him, and he is on the next screen, falling into the river.'); }
  },
  back: st => st.thrown && [8, 9].includes(st.harry().state) && st.frames > 330,
};

// ---- the rat caught
S.caught = {
  title: 'Harry coming onto the rat\'s screen from the left, behind it', size: [400, 144], col: 0, row: 1, x: 0x70, cross: [0, 0], taken: [[0, 1]],
  begin(st) { st.from = st.score(); },
  script(st) { return st.frames > 25 && !(st.M[0x77] & 2) ? RIGHT : 0; },
  after(st, v) {
    const got = (st.M[0x77] & 2) !== 0, a = st.harry();
    if (got && !st.done) { st.done = st.frames; v.pop(a.x + 12, a.y - 6, '15,000', '#ffe36b'); }
    v.say('The byte for map row 0: <b>%' + st.M[0x77].toString(2).padStart(8, '0') + '</b>. ' + (got ? 'Bit 1 is set, and the rat is gone for the rest of the game.' : 'Bit 1 will say that the rat is caught.'));
  },
  back: st => st.done && st.frames - st.done > 300,
};

// ---- the tall jump
S.tall = {
  title: 'Harry jumping on a ledge of the balloon shaft', size: [320, 112], steer: true, again: false, calm: true, world: false, col: 4, row: 14, x: 0x20, shaft: true,
  controls(v) { v.choice(['On a ledge of the shaft', 'One screen to the left'], 0, i => { this.shaft = !i; v.restart(i ? { col: 3, row: 14, x: 0x70 } : { col: 4, row: 14, x: 0x20 }); }); },
  begin(st) { const a = st.harry(); st.floor = a.y + 21; st.top = 0; st.best = 0; },
  script: st => (st.frames % 120 > 20 && st.frames % 120 < 25 ? FIRE : 0),
  after(st, v) {
    const a = st.harry(), up = a.state === 2 || a.state === 3;
    if (up && !st.up) st.top = 0;
    st.up = up;
    if (up) { st.top = Math.max(st.top, a.h); st.best = Math.max(st.best, st.top); st.shape = [a.x, a.y, a.shape]; if (a.h === st.best) st.ghost = [a.x, a.y, a.shape]; }
    v.say('The top of this jump: <b>' + st.top + '</b> pixels.');
  },
  draw(ctx, st, v) {
    for (const [d, t, c] of [[11, '11 pixels, his jump elsewhere', '#b8b8b8'], [33, '33 pixels', '#ffe36b']]) { ctx.fillStyle = c; ctx.fillRect(v.x0 + 90, st.floor - d - 0.4, v.w - 90, 0.8); label(ctx, v.x0 + 308, st.floor - d - 3, t, c, 8, 'right'); }
  },
};

// ---- the ending
S.won = {
  title: 'Harry one step from the Raj diamond, with Rhonda and Quickclaw already found', size: [320, 112], col: 1, row: 14, x: 0x38, cross: [0, 13], taken: [[0, 1], [3, 5]], score: 149000,
  controls(v) { this.skip = v.button('Pass over the quiet half minute', () => { if (v.st.stopped) { v.st.M[0x03] = 7; v.st.M[0x44] = 0xFE; } }); },
  begin(st) { st.won = 0; st.stopped = 0; st.M[0x70] = 1; st.P.start_tune(); },   // the tune of play, long since on
  script: st => (st.won || st.frames < 40 ? 0 : RIGHT),
  after(st, v) {
    const M = st.M;
    if (!st.won && M[0x4C] & 0x80) { st.won = st.frames; st.hops = 0; v.pop(st.harry().x + 12, st.harry().y - 8, '20,000', '#ffe36b'); }
    if (st.won && !st.stopped && !M[2]) st.stopped = st.frames;
    if (st.won && !st.stopped && (st.ran === 2 || st.ran === 3) && st.ran !== st.hop) { st.hops++; st.hop = st.ran; }
    v.say(!st.won ? 'Two of the three treasures are found. The diamond is the last.' : M[2] === 0xC0 ? 'The attract screen is back.' : !st.stopped ? 'Won. He has jumped <b>' + st.hops + '</b> times.' : 'The tune has run on, the game has stopped, and Harry stands still.');
  },
};

// ---- a score of nothing
S.broke = {
  title: 'The game\'s screen with 250 points left, and a scorpion near Harry', screen: true, col: 1, row: 3, x: 0x30, cross: [0, 0], score: 250,
  begin(st) { st.zero = 0; },
  script: st => (st.harry().state === 24 || st.zero ? st.zero && st.harry().state !== 24 && st.frames % 160 < 60 ? RIGHT : 0 : st.frames > 30 ? RIGHT : 0),
  after(st, v) {
    if (!st.score() && !st.zero) st.zero = st.frames;
    const a = st.harry();
    v.say(st.zero ? 'The score is <b>0</b>, and its box is gone. ' + (a.state === 24 ? 'Harry floats on for nothing.' : 'The game goes on.') : 'The score: <b>' + st.score() + '</b>.');
  },
  back: st => st.zero && st.harry().state !== 24 && st.frames - st.zero > 700,
};

// ---- left alone
S.idle = {
  title: 'The game\'s screen while the stick is left alone', screen: true, col: 0, row: 9, x: 0x40, again: false,
  controls(v) {
    v.button('Start it over', () => v.restart());
    v.button('Forward to 10:50', () => { const M = v.st.M; M[0x49] = 0; M[0x4A] = 0x7E; M[0x44] = 0x80; });
    v.button('Forward to 87:00', () => { const M = v.st.M; M[0x49] = 3; M[0x4A] = 0xFE; M[0x44] = 0x10; });
  },
  after(st, v) {
    const M = st.M, dark = (M[0x49] & 0x80) !== 0, n = dark ? 262144 : ((M[0x49] << 8 | M[0x4A]) << 8) + M[0x44], s = Math.floor(n * 19656 / 985248);
    v.say((dark ? 'More than 87 minutes' : '<b>' + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') + '</b>') + ' without a touch. ' + (dark ? 'The music is off and the screen is dark. Any push of the stick brings them back.' : M[0x49] || M[0x4A] & 0x80 ? 'The music has stopped.' : 'The music plays.'));
  },
};

// ---- RESTORE
S.restore = {
  title: 'The game\'s screen, with a RESTORE key to press', screen: true, col: 0, row: 5, x: 0x30, again: false, cross: [0, 0],
  controls(v) {
    v.button('RESTORE', () => { v.st.cold(); v.touched = true; v.st.pressed = true; });
    v.button('F1', () => { v.st.f1 = 6; v.touched = true; });
  },
  script: st => (st.frames % 200 > 100 && st.frames % 200 < 150 ? RIGHT : st.frames % 200 > 160 && st.frames % 200 < 198 ? LEFT : 0),
  tick(st) { st.keys = st.f1 ? ['F1'] : []; if (st.f1) st.f1--; },
  after(st, v) { v.say(st.M[2] === 0x80 ? 'A game under way.' : st.pressed ? 'The program has started again from its first instruction. F1 starts a game.' : ''); },
};

// ---- the fall
S.fall = {
  title: 'Harry falling with the stick held to one side', size: [320, 240], calm: true, world: false, col: 2, row: 6, x: 0x56, h: 0x20, state: 14, way: RIGHT,
  controls(v) {
    v.choice(['Down an open shaft', 'Through the holes in the last column'], 0, i => { v.restart(i ? { col: 7, row: 7, x: 0x3E, h: 0x20 } : { col: 2, row: 6, x: 0x56, h: 0x20 }); });
  },
  begin(st) { const a = st.harry(); st.x = a.hx; st.y = a.y; st.path = []; },
  script(st) { return this.way; },
  after(st, v) {
    const a = st.harry(), falling = a.state === 14 || a.state === 15;
    if (falling && !st.over) { st.path.push([a.x + 12, a.y + 11]); st.moved = 2 * (a.hx - st.x); st.fell = a.y - st.y; } else if (st.frames > 3) st.over = true;
    v.say('Fallen <b>' + num(st.fell || 0) + '</b> pixels with the stick held to the ' + (v.touched ? 'side you choose' : 'right') + ', and moved sideways <b>' + Math.abs(st.moved || 0) + '</b>.');
  },
  draw(ctx, st) { ctx.fillStyle = '#ffe36b'; st.path.forEach(([x, y], i) => { if (i % 4 === 0) ctx.fillRect(x - 0.8, y - 0.8, 1.6, 1.6); }); },
  back: st => st.over,
};

// ---- the waterfall
S.waterfall = {
  title: 'Harry swimming through the waterfall', size: [320, 144], col: 4, row: 3, x: 0x40, h: 0x24, state: 9, cross: [3, 7], at: [1280, 196], hidden: false,
  controls(v) { const b = v.button('Take the sprite away', () => { this.hidden = !this.hidden; b.setAttribute('aria-pressed', String(this.hidden)); this.show(v.st); }, false); },
  show(st) { for (let x = 0; x < 5; x++) { const k = st.M[0x33 + x] >> 4; if (k === 7 || k === 8) st.M[0x33 + x] = st.M[0x33 + x] & 15 | (this.hidden ? 0x80 : 0x70); } },
  begin(st) { st.way = LEFT; this.hidden = false; },
  script(st) { const x = st.harry().hx; if (x <= 0x1C) st.way = RIGHT; if (x >= 0x48) st.way = LEFT; return st.way; },
};
})(typeof window !== 'undefined' ? window : globalThis);
