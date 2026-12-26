// The demonstrations of Discoveries, each a scene for page/view.js. ../../test_stages.js plays them in
// node and holds each to what the page says of it.
(function (root) {
'use strict';
const N = root.GauntletNames, S = root.GauntletScenes = root.GauntletScenes || {};
const hex = b => b.toString(16).toUpperCase().padStart(2, '0');
const lost = (st, v, p) => {                       // what a hero lost in a frame, but for the clock's one
  const h = st.health(p), was = (st.was = st.was || [])[p];
  st.was[p] = h; st.lost = st.lost || [0, 0];
  if (was === undefined || was - h < 2) return 0;
  const at = st.hero(p);
  v.pop(at.x, at.y, '−' + (was - h), '#ff9d8a'); st.lost[p] += was - h;
  return was - h;
};
const label = (ctx, T, x, y, text, colour = '#fff', size = 0.36, align = 'center') => {
  ctx.font = '700 ' + Math.round(T * size) + 'px "IBM Plex Mono",monospace'; ctx.textAlign = align; ctx.lineJoin = 'round';
  ctx.lineWidth = T * 0.11; ctx.strokeStyle = '#000'; ctx.fillStyle = colour; ctx.strokeText(text, x * T, y * T); ctx.fillText(text, x * T, y * T);
};

// ---- poison
const DOSES = [50, 1250, 2050];
S.poison = {
  title: 'A Warrior beside a jug of poison, and his panel', map: ['###########', '#.........#', '#..@...x..#', '#.........#', '###########'], heroes: [0, 1], health: [50], potions: false,
  controls(v) { v.choice(DOSES.map(d => d + ' health'), 0, i => { this.health = [DOSES[i]]; v.restart(); }); },
  begin(st) { this.drunk = false; },
  tick(st, v) {
    const M = st.M, hi = M[N.health_hi], lo = M[N.health_lo];
    if (!v.touched && !this.drunk && st.frames > 60) st.walk(0, 7, 2);     // he drinks it unasked
    if (!this.drunk && st.message()) { this.drunk = true; st.walk(0, null); }
    if (this.drunk && !st.message() && !this.after) this.after = 1;
    v.say('The two health bytes: <b class="gs-byte">' + hex(hi) + '</b> <b class="gs-byte">' + hex(lo) + '</b>' + (this.drunk ? hi > 0x99 || (hi & 15) > 9 ? ', and that is not a decimal number' : '' : ''));
  },
};

// ---- armour
S.armour = {
  title: 'The Valkyrie and the Wizard, each clubbed by a grunt of level three', heroes: [1, 2], players: 2, steer: null, panel: [0, 1],
  map: ['#########', '#..@g...#', '#########', '#..&g...#', '#########'], legend: { g: [1, 3, 6] },
  controls(v) { v.button('Give the Valkyrie extra armour', () => { v.st.P.power_apply(0, 1); this.extra = true; }); },
  begin() { this.extra = false; },
  tick(st, v) {
    lost(st, v, 0); lost(st, v, 1);
    const M = st.M;
    v.say('Damage the game has on file for a blow like this: <b>Valkyrie ' + M[N.damage_taken_3].toString(16) + '</b>' + (this.extra ? ' with extra armour' : '') + ', <b>Wizard ' + M[N.damage_taken_3 + 1].toString(16) + '</b>. Damage it takes: <b>10</b> each.');
    if (st.health(0) < 200) v.restart();
  },
  draw(ctx, st, v, T) { label(ctx, T, 7.9, 1.65, '−' + (st.lost ? st.lost[0] : 0), '#75cec8', 0.42, 'right'); label(ctx, T, 7.9, 3.65, '−' + (st.lost ? st.lost[1] : 0), '#edf171', 0.42, 'right'); },
};

// ---- a ghost's touch, by the way it goes
const WAYS = [['↓', 0, -3], ['↙', 3, -3], ['←', 3, 0], ['↖', 3, 3], ['↑', 0, 3], ['↗', -3, 3], ['→', -3, 0], ['↘', -3, -3]];
const NAME = ['down', 'down and left', 'left', 'up and left', 'up', 'up and right', 'right', 'down and right'];
S.ways = NAME;
S.ghosts = {
  title: 'A hero with a ghost to send at him from any of eight sides', heroes: [1, 0], players: 1, steer: null, level: 3, keys: false,
  map: ['#########', '#.......#', '#.......#', '#.......#', '#...@...#', '#.......#', '#.......#', '#.......#', '#########'],
  controls(v) {
    v.choice(['Weakest ghosts', 'Strongest ghosts'], 1, i => { this.level = i ? 3 : 1; });
    v.cv.classList.add('gs-steer');
    v.cv.addEventListener('click', e => {
      if (!v.st) return;
      const r = v.cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 9 - 4.5, y = (e.clientY - r.top) / r.height * 9 - 4.5;
      v.touched = true; v.st.clearMonsters(); this.send(v.st, (Math.round(Math.atan2(x, -y) / (Math.PI / 4)) + 8) % 8);
    });
  },
  begin(st) { st.toll = {}; st.turn = 0; st.sent = null; },
  send(st, k) { if (st.count()) return; const [, x, y] = WAYS[k]; if (st.add(0, this.level, 4 + x, 4 + y)) st.sent = k; },
  setup(st) { st.wrap('ghost_touch', (was, [i, p, want]) => { st.want = want; was(i, p, want); }); },
  tick(st, v) {
    if (!v.touched && !st.count() && st.frames % 50 === 20) this.send(st, st.turn++ % 8);
    const h = st.health(0);
    if (st.want !== undefined) {
      const k = { 13: 0, 9: 1, 11: 2, 10: 3, 14: 4, 6: 5, 7: 6, 5: 7 }[st.want], n = st.before - h;
      st.toll[k] = n; v.pop(4, 4, n ? '−' + n : 'nothing', '#ff9d8a'); st.want = undefined;
    }
    st.before = h;
    if (h < 300) st.setHealth(0, 2000);
  },
  draw(ctx, st, v, T) {
    WAYS.forEach(([a, x, y], k) => {
      const X = 4.5 + x * 1.0, Y = 4.62 + y * 1.0;
      if (st.sent === k && st.count()) return;
      ctx.globalAlpha = st.toll[k] === undefined ? 0.75 : 1;
      label(ctx, T, X, Y - 0.12, a, '#75cec8', 0.55);
      if (st.toll[k] !== undefined) label(ctx, T, X, Y + 0.38, '−' + st.toll[k], '#ff9d8a', 0.4);
      ctx.globalAlpha = 1;
    });
  },
};

// ---- a generator that goes off like a potion
const FIELD = ['################', '#....g...g...g.#', '#..g...g...g...#', '################', '#.@.......G#####', '################', '#..g...g...g...#', '#....g...g...g.#', '################'];
S.blast = {
  title: 'A hero about to destroy a generator with grunts behind the walls on both sides', map: FIELD, heroes: [1, 0], legend: { G: 0x20, g: [1, 1] }, score: 1590, steer: null, health: [2000],
  controls(v) { v.choice(['Score 1,590', 'Score 1,490'], 0, i => { this.score = i ? 1490 : 1590; v.restart(); }); },
  begin(st) { st.setScore(0, this.score); st.peak = st.count(); st.shown = null; },
  tick(st, v) {
    if (st.message()) return;
    const n = st.count(), gone = st.tile(10, 4) === 0;
    st.stick(0, !gone && st.frames > 45 ? 24 : 0);
    if (gone && !st.at) { st.at = st.frames; st.left = n; }
    v.say(!gone ? '<b>' + n + '</b> grunts, and one shot to come' : 'The score has gone to <b>' + st.score(0).toLocaleString('en') + '</b>. Grunts left: <b>' + n + '</b>');
    if (st.at && st.frames - st.at > 260) v.restart();
  },
};

// ---- who pays for the poison
S.pays = {
  title: 'Two heroes, with a jug of poison beside player two', map: ['###############', '#.............#', '#..@.......&.x#', '#.............#', '###############'], heroes: [0, 1], players: 2, steer: 1, panel: [0, 1], potions: false,
  hint: 'Hold the picture where the Valkyrie, player two, should walk. She drinks by walking into the jug.',
  tick(st, v) {
    if (!v.touched && st.frames > 70 && !st.drank) st.walk(1, 13, 2);
    if (st.message()) { st.drank = true; st.walk(1, null); }
    const a = st.health(0), b = st.health(1), hi = [0, 1].map(p => hex(st.M[N.health_hi + p]) + hex(st.M[N.health_lo + p]));
    v.say(st.drank && !st.message() ? 'She drank it. Her health bytes read <b class="gs-byte">' + hi[1] + '</b>, and the Warrior\'s <b class="gs-byte">' + hi[0] + '</b>.' : 'Health bytes: Warrior <b class="gs-byte">' + hi[0] + '</b>, Valkyrie <b class="gs-byte">' + hi[1] + '</b>');
    if (st.drank && !st.message()) { st.after = (st.after || 0) + 1; if (st.after > 400 && !v.touched) v.restart(); }
  },
};

// ---- a blow and the idle timer
S.blows = {
  title: 'Two heroes, one of whom strikes a grunt while the idle timer runs', map: ['###############', '#.....#.#.....#', '#..@g.#-#.g&..#', '#.....#.#.....#', '###############'], heroes: [0, 1], players: 2, steer: null, panel: false, legend: { g: [1, 3] },
  begin(st) { st.M[N.idle_count] = 22; st.who = 0; st.next = 60; st.set = [null, null]; },
  controls(v) { v.button('Player one strikes', () => { v.st.who = 0; v.st.next = v.st.frames; }); v.button('Player two strikes', () => { v.st.who = 1; v.st.next = v.st.frames; }); },
  setup(st) {
    st.wrap('fight_back', (was, [i, p]) => { const M = st.M; M[N.idle_count] = 7; const gone = was(i, p); if (M[N.idle_count] !== 7) { st.set[p] = M[N.idle_count]; st.landed = [p, M[N.idle_count], st.frames]; st.stick(p, 0); st.busy = null; } else if (!gone) M[N.idle_count] = st.keep; return gone; });
  },
  tick(st, v) {
    st.keep = st.M[N.idle_count];
    // a grunt always beside each hero, and strong enough to live through a blow
    for (const m of st.monsters()) if (m.level < 3) st.M[0x0580 + m.i] |= 0x80;
    if (st.frames >= st.next) { st.stick(st.who, st.who ? 4 : 8); st.next = st.frames + 230; st.who ^= 1; }
    for (const p of [0, 1]) if (st.health(p) < 500) st.setHealth(p, 2000);
    if (st.landed && st.landed[2] === st.frames - 1) { const [p, n] = st.landed, h = st.hero(p); v.pop(h.x, h.y, 'back to ' + n, p ? '#75cec8' : '#ff9d8a'); }
    v.say('Seconds until the doors open: <b>' + st.M[N.idle_count] + '</b>');
  },
};

// ---- a player who joins late
S.late = {
  title: 'Merlin the Wizard and a potion, among three grunts of level three', map: ['###########', '#.........#', '#.&.g.g.g.#', '#.........#', '#.........#', '#####.#####', '    #@#    ', '    ###    '].map(r => r.replace(/ /g, '#')),
  crop: [0, 0, 11, 5], heroes: [1, 2], players: 2, powers: false, steer: null, panel: [1], legend: { g: [1, 3] }, late: true,
  controls(v) { v.choice(['Joined during play', 'Back from the dead'], 0, i => { this.powers = i === 1; v.restart(); }); },
  begin(st) { st.potions(1, 1); },
  tick(st, v) {
    if (st.frames === 90) st.magic(1);
    const n = st.count(), used = st.frames > 130;
    v.say('Magic against monsters: <b>' + (st.M[N.magic_value_2 + 1] >> 6) + '</b> level' + (st.M[N.magic_value_2 + 1] >> 6 === 1 ? '' : 's') + '. ' + (used ? n ? 'All three grunts are still there, one level weaker.' : 'All three grunts are gone.' : 'A potion is coming.'));
    if (st.frames > 420) v.restart();
  },
  draw(ctx, st, v, T) { for (const m of st.monsters()) label(ctx, T, m.x + 0.5, m.y - 0.08, String(m.level), '#fff', 0.4); },
};

// ---- points without end
S.points = {
  title: 'The Wizard pushing at a generator with his bare hands', map: ['###########', '#..########', '#.....@G###', '#..########', '###########'], heroes: [2, 1], legend: { G: 0x24 }, health: [2000], potions: false,
  controls(v) { v.choice(['Wizard', 'Elf', 'Warrior'], 0, i => { this.heroes = [[2, 3, 0][i], 1]; v.restart(); }); },
  hint: 'He pushes by himself. Hold the picture to walk him elsewhere.',
  setup(st) { st.blows = 0; st.wrap('fight_generator', (was, a) => { const s = st.score(0); was(...a); if (st.score(0) !== s) { st.blows++; st.hit = 1; } }); },
  tick(st, v) {
    if (!st.walks[0]) st.stick(0, st.frames > 30 && st.tile(7, 2) ? 8 : 0); else st.stick(0, 0);
    if (st.hit) { st.hit = 0; v.pop(7, 2, '+10', '#edf171'); }
    v.say('<b>' + st.blows + '</b> blows, <b>' + st.score(0) + '</b> points. ' + (st.tile(7, 2) ? 'The generator is still at level ' + (((st.tile(7, 2) - 0x20) % 3) + 1) + '.' : 'The generator is gone.'));
    if (!st.tile(7, 2)) { st.end = (st.end || 0) + 1; if (st.end > 150) v.restart(); }
  },
};

// ---- what Death is worth
const PRICE = [1000, 4000, 8000, 6000, 5000, 7000, 3000, 2000];
S.price = {
  title: 'A hero who shoots at Death and then uses a potion', map: ['################', '################', '#@............D#', '################', '################'], heroes: [1, 0], legend: { D: [5, 1] }, steer: null, health: [2000], shots: 2,
  controls(v) { v.bar.insertBefore(Object.assign(document.createElement('span'), { className: 'gs-sep', textContent: 'Shots before the potion' }), v.bar.querySelector('.gs-last')); v.choice(['0', '1', '2', '3', '4', '5', '6', '7'], 2, i => { this.shots = i; v.restart(); }); },
  begin(st) { st.potions(0, 1); st.setScore(0, 0); st.hits = 0; },
  setup(st) { st.M[N.death_index] = 0; st.wrap('death_points', was => { st.hits++; was(); }); },
  tick(st, v) {
    if (st.message()) return;
    const fired = st.M[N.shot_type + 2] !== 0, need = this.shots - st.hits - (fired ? 1 : 0);
    st.stick(0, st.frames > 30 && st.count() && need > 0 ? 24 : 0);
    if (st.hits >= this.shots && st.count() && st.frames > 60) { st.ready = (st.ready || 0) + 1; if (st.ready === 30) st.magic(0); }
    if (!st.count() && !st.gone) { st.gone = st.frames; const n = st.score(0) - st.hits; v.pop(8, 2, '+' + n.toLocaleString('en'), '#edf171'); st.paid = n; }
    v.say(st.gone ? '<b>' + st.hits + '</b> shot' + (st.hits === 1 ? '' : 's') + ', then the potion: <b>' + st.paid.toLocaleString('en') + '</b> points' : '<b>' + st.hits + '</b> of ' + this.shots + ' shots have reached Death');
    if (st.gone && st.frames - st.gone > 260) v.restart();
  },
};
S.PRICE = PRICE;

// ---- the far hero across the maze's edge. The chamber's rows are the maze's whole 32 tiles, and the
// picture starts at column 22, so the seam is in the middle of it
const ROW = '..........####################..'.slice(0, 32), SEAM = ['#'.repeat(32), '..........############..........', '..........############..........', '..@.......############.&........', '..........############..........', '..........############..........', '#'.repeat(32)];
S.seam = {
  title: 'Two heroes either side of the maze\'s edge, and a grunt that must choose', map: SEAM, crop: [22, 0, 20, 7], flags: 0x80, heroes: [0, 1], players: 2, panel: false, potions: false, scale: 3,
  hint: 'Hold the picture where the Warrior should walk. Take him across the dashed line, to the grunt\'s side.',
  begin(st) { this.put(st); },
  put(st) { st.clearMonsters(); st.add(1, 3, 29, 3, 0); },
  setup(st) {
    st.wrap('monster_target', was => { const p = was(), M = st.M; st.aim = { p, d: [0, 1].map(k => M[N.target_dist + k] / 4) }; return p; });
  },
  tick(st, v) {
    lost(st, v, 0); lost(st, v, 1);
    if (st.walks[0]) { const w = st.walks[0], h = st.hero(0); if (w[0] >= 32) w[0] -= 32; if (w[0] - h.x > 16) w[0] -= 32; else if (h.x - w[0] > 16) w[0] += 32; }
    if (!st.count() || st.frames % 260 === 259) this.put(st);
    for (const p of [0, 1]) if (st.health(p) < 500) st.setHealth(p, 2000);
    const m = st.monster(0), far = p => { const h = st.hero(p), f = d => { d = Math.abs(d) % 32; return Math.min(d, 32 - d); }; return f(m.x - h.x) + f(m.y - h.y); };
    if (st.aim) { st.real = [far(0), far(1)]; v.say('Steps to the Warrior <b>' + (2 * st.real[0]).toFixed(0) + '</b>, to the Valkyrie <b>' + (2 * st.real[1]).toFixed(0) + '</b>. The grunt goes for the <b>' + ['Warrior', 'Valkyrie'][st.aim.p] + '</b>' + (st.real[st.aim.p] > st.real[st.aim.p ^ 1] ? ', the farther of the two.' : '.')); }
  },
  draw(ctx, st, v, T) {
    ctx.strokeStyle = '#edf171'; ctx.lineWidth = T / 14; ctx.setLineDash([T / 5, T / 5]); ctx.beginPath(); ctx.moveTo(32 * T, T); ctx.lineTo(32 * T, 6 * T); ctx.stroke(); ctx.setLineDash([]);
    label(ctx, T, 32, 0.72, 'the maze\'s edge', '#edf171', 0.34);
    if (!st.aim || !st.count()) return;
    const X = x => (x < 21 ? x + 32 : x), m = st.monster(0), h = st.hero(st.aim.p);
    ctx.strokeStyle = '#a9ff9f'; ctx.lineWidth = T / 10; ctx.beginPath(); ctx.moveTo((X(m.x) + 0.5) * T, (m.y + 0.5) * T); ctx.lineTo((X(h.x) + 0.5) * T, (h.y + 0.5) * T); ctx.stroke();
  },
};
})(typeof window !== 'undefined' ? window : globalThis);
