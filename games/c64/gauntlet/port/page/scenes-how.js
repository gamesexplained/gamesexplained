// The demonstrations of How it works, each a scene for page/view.js. ../../test_stages.js plays them in
// node and holds each to what the page says of it.
(function (root) {
'use strict';
const { KINDS } = root.GauntletStage || {}, N = root.GauntletNames;
const S = root.GauntletScenes = root.GauntletScenes || {};
// what a hero lost in a frame, but for the clock's one, shown over its head
const losses = (st, v, p = 0) => {
  const h = st.health(p), was = st.was && st.was[p];
  st.was = st.was || []; st.was[p] = h;
  if (was !== undefined && was - h > 1) { const at = st.hero(p); v.pop(at.x, at.y, '−' + (was - h), '#ff9d8a'); st.lost = st.lost || [0, 0]; st.lost[p] += was - h; return was - h; }
  if (was !== undefined && h - was > 1) { const at = st.hero(p); v.pop(at.x, at.y, '+' + (h - was), '#a9ff9f'); }
  return 0;
};
S.losses = losses;

// ---- the monsters, one kind at a time
const HABIT = {
  ghost: ['Ghost', 'A ghost runs straight at the hero, takes some health and is gone. It cannot be fought hand to hand: shoot it first.'],
  grunt: ['Grunt', 'A grunt closes in and clubs. Each blow takes 5, 8 or 10 health by the grunt\'s level. Push towards it to hit back.'],
  demon: ['Demon', 'A demon shoots a fireball when the hero is straight ahead of it or on an exact diagonal. The fireball takes 10. Beside the hero it bites.'],
  lobber: ['Lobber', 'A lobber throws rocks over walls, 3 health a hit, and backs off when the hero comes inside the yellow line, twelve cells away.'],
  sorcerer: ['Sorcerer', 'A sorcerer fades in and out as it walks. While it is out of sight, shots pass through it. The dotted square, which the game never shows, marks where it is.'],
  death: ['Death', 'Death takes 4 health a touch until it has had 200, and shots do not hurt it. The number is the touches it has left. Space uses a potion, which kills it.'],
};
const PEN = ['################', '#......#.......#', '#......#.......#', '#......#.......#', '#...........##.#', '#.@............#', '#......#.......#', '#......#.......#', '#......#.......#', '################'];
const SPOTS = [[13, 2], [13, 7], [10, 5], [14, 5]];
S.habits = {
  title: 'A chamber with a hero and four monsters of one kind', map: PEN, heroes: [0, 1], colour: 0, kind: 'grunt', level: 1,
  controls(v) {
    const names = Object.keys(HABIT);
    v.choice(names.map(n => HABIT[n][0]), names.indexOf(this.kind), i => { this.kind = names[i]; v.restart(); });
    v.bar.insertBefore(Object.assign(document.createElement('span'), { className: 'gs-sep', textContent: 'Level' }), v.bar.querySelector('.gs-last'));
    v.choice(['1', '2', '3'], 0, i => { this.level = i + 1; v.restart(); });
  },
  begin(st, v) {
    st.potions(0, 3);
    if (this.kind === 'death') st.add(5, 1, 12, 5); else this.fill(st);
    v.say(HABIT[this.kind][1]);
  },
  fill(st) { for (const [x, y] of SPOTS) if (st.count() < 4) st.add(KINDS[this.kind], this.level, x, y, 6); },
  tick(st, v) {
    losses(st, v);
    if (st.message()) return;
    if (st.frames % 100 === 99) { if (this.kind !== 'death') this.fill(st); else if (!st.count()) st.add(5, 1, 13, 2); }
    if (!st.hero(0).in || st.health(0) < 60) v.restart();
    if (st.M[N.potions_held] === 0) st.potions(0, 3);
  },
  draw(ctx, st, v, T) {
    const h = st.hero(0);
    ctx.lineWidth = T / 16;
    if (this.kind === 'lobber') {
      ctx.strokeStyle = '#edf171aa'; ctx.setLineDash([T / 6, T / 6]);
      ctx.beginPath(); [[0, -6], [6, 0], [0, 6], [-6, 0]].forEach(([dx, dy], i) => ctx[i ? 'lineTo' : 'moveTo']((h.x + 0.5 + dx) * T, (h.y + 0.5 + dy) * T)); ctx.closePath(); ctx.stroke(); ctx.setLineDash([]);
    }
    for (const m of st.monsters()) {
      if (m.hidden) { ctx.strokeStyle = '#c79bd4'; ctx.setLineDash([T / 12, T / 10]); ctx.strokeRect((m.x + 0.06) * T, (m.y + 0.06) * T, T * 0.88, T * 0.88); ctx.setLineDash([]); }
      if (m.kind === 5) { ctx.font = '700 ' + Math.round(T * 0.4) + 'px "IBM Plex Mono",monospace'; ctx.textAlign = 'center'; ctx.lineWidth = T / 9; ctx.strokeStyle = '#000'; ctx.fillStyle = '#fff'; const t = String(st.M[0x0700 + m.i]); ctx.strokeText(t, (m.x + 0.5) * T, (m.y - 0.12) * T); ctx.fillText(t, (m.x + 0.5) * T, (m.y - 0.12) * T); }
    }
  },
};

// ---- the four heroes at the same task, each in a chamber of its own
const G3 = 0x25;                                   // a grunts' generator of the third level
S.tasks = {
  shoot: { label: 'Shoot a grunt', map: ['###########', '#@.......g#', '###########'], legend: { g: [1, 3] }, unit: 'shot',
    tick(st) { if (st.over) return; st.stick(0, st.count() ? 24 : 0); }, over: st => !st.count(), wrap: ['shot_hits_monster', r => r !== false] },
  break: { label: 'Shoot a generator', map: ['###########', '#@.......G#', '###########'], legend: { G: G3 }, unit: 'shot',
    tick(st) { st.stick(0, st.over ? 0 : 24); }, over: st => st.tile(9, 1) === 0 },
  pound: { label: 'Break a generator by hand', map: ['###########', '#......@.G#', '###########'], legend: { G: G3 }, unit: 'blow',
    tick(st) { st.stick(0, st.over ? 0 : 8); }, over: st => st.tile(9, 1) === 0 },
  magic: { label: 'Use a potion', map: ['###########', '#@..a.b.c.#', '###########'], legend: { a: [1, 1], b: [1, 2], c: [1, 3] }, unit: 'potion',
    setup(st) { st.potions(0, 1); }, tick(st) { if (st.frames === 70) st.magic(0); }, over: st => st.frames > 110 },
};

// a task as a scene: it counts the shots or blows that land, says how it went, and stops
S.lane = t => ({
  map: t.map, legend: t.legend, again: false,
  setup(st) {
    st.did = 0; st.over = false;
    if (t.setup) t.setup(st);
    if (t.unit === 'shot') { st.wrap('shot_score', (was, a) => { st.did++; was(...a); }); st.wrap('score_generator', (was, a) => { st.did++; return was(...a); }); }
    if (t.unit === 'blow') st.wrap('score_generator', (was, a) => { st.did++; return was(...a); });
  },
  tick(st, v) {
    if (st.frames < 40 && t.unit !== 'potion') return;
    if (!st.over && t.over(st)) { st.over = st.frames; }
    t.tick(st);
    const n = st.did, s = n + ' ' + t.unit + (n === 1 ? '' : 's'), left = st.monsters().map(m => m.level).sort();
    if (t.unit === 'potion') v.say(!st.over ? 'One grunt of each level' : left.length ? left.length + ' of 3 left, now of level ' + left.join(' and ') : 'All three gone');
    else v.say(st.over ? '<b>Done in ' + s + '</b>' : st.did > 8 ? s + ', and not a scratch on it' : s);
    if (st.over && st.frames - st.over > 40 || st.did > 14) v.paused = true;
  },
});

// ---- a whole level from above
S.maze = {
  title: 'All of level 2 seen from above, with the part where monsters move in the light', crop: [0, 0, 32, 32], scale: 2, heroes: [1, 0], potions: false,
  file: '', turns: true,
  controls(v) { v.button('Whose turn it is', b => { this.turns = !this.turns; b.setAttribute('aria-pressed', String(this.turns)); }, true); },
  setup(st) {
    st.moved = new Map();
    st.wrap('monster_move', (was, [i]) => { const x = st.M[0x0400 + i], y = st.M[0x04C0 + i], gone = was(i); if (!gone && (st.M[0x0400 + i] !== x || st.M[0x04C0 + i] !== y)) st.moved.set(i, st.frames); return gone; });
  },
  tick(st, v) {
    losses(st, v);
    if (!st.hero(0).in) v.restart();
    if (st.frames % 25 === 0) { const w = st.monsters().filter(m => st.P.monster_on_screen(m.i)).length; v.say('<b>' + st.count() + '</b> monsters in the maze, <b>' + w + '</b> of them near enough to move.'); }
  },
  draw(ctx, st, v, T) {
    const { M } = st, X = M[N.map_x] / 2 - 0.5, Y = M[N.map_y] / 2 - 0.5, W = 17, H = 11, full = 32 * T;
    ctx.fillStyle = 'rgba(8,9,14,.62)';
    ctx.beginPath(); ctx.rect(0, 0, full, full);
    for (const ox of [-32, 0, 32]) for (const oy of [-32, 0, 32]) {
      const x0 = Math.max(0, X + ox), y0 = Math.max(0, Y + oy), x1 = Math.min(32, X + ox + W), y1 = Math.min(32, Y + oy + H);
      if (x1 > x0 && y1 > y0) ctx.rect(x0 * T, y0 * T, (x1 - x0) * T, (y1 - y0) * T);
    }
    ctx.fill('evenodd');
    if (this.turns) { ctx.strokeStyle = '#a9ff9f'; ctx.lineWidth = T / 10; for (const m of st.monsters()) { const at = st.moved.get(m.i); if (at !== undefined && st.frames - at < 6) ctx.strokeRect(m.x * T, m.y * T, T, T); } }
  },
};

// ---- the idle timer
S.idle = {
  title: 'A hero shut in a room by doors, with the idle timer running', heroes: [3, 0], potions: false,
  map: ['################', '#......-.......#', '#......-....$..#', '#......-.......#', '####||######.###', '#..........#...#', '#.@........#.k.#', '#..........#...#', '################'],
  controls(v) { v.button('Skip to the last 3 seconds', () => { if (v.st.M[N.idle_stage] < 2 && v.st.M[N.idle_count] > 3) v.st.M[N.idle_count] = 3; }); },
  tick(st, v) {
    const M = st.M, s = M[N.idle_stage], n = M[N.idle_count];
    v.say(s === 0 ? '<b>' + n + '</b> seconds without a shot until the doors go' : s === 1 ? 'The doors and the key are floor. <b>' + n + '</b> seconds until the walls are exits' : 'Every wall is an exit. Walk into one.');
    if (M[N.player_state] & 0x40 || !st.hero(0).in) v.restart();
  },
};

// ---- everything on the floor
S.floor = {
  title: 'A chamber with a key, a door, a trap, two transporters and food to try', heroes: [1, 0],
  map: ['################', '#..k...-..$.$..#', '#......-.......#', '#..@...#########', '#......#..f.f..#', '#......%..g.g..#', '#..t...#########', '#......C..a....#', '#.T....#....T.c#', '################'],
  legend: { g: 0x13 },
  begin(st) { st.setHealth(0, 1200); }, tick(st, v) {
    losses(st, v);
    if (st.M[N.player_state] & 0x40 || !st.hero(0).in) v.restart();
  },
};
})(typeof window !== 'undefined' ? window : globalThis);
