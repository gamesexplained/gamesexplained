// A chamber of the page's own for the demonstrations: the whole game, as the Play tab runs it
// (page/runtime.js on the port, src/), begun on a level laid out here in letters rather than read from a
// file. Every rule in it is the port's, so a demonstration only sets the scene, holds the sticks and
// looks at the game's memory. No DOM: page/view.js draws it, and ../../test_stages.js plays the
// pages' scenes in node.
//
//   const st = GauntletStage.create({ game, cost }, scene)
//     game    the game's 64 KB as its loading leaves it (GauntletStage.memory makes it from the
//             listing); cost  port/cost.json
//     scene   { map: ['####', '#@.#', ...], heroes: [0, 1], players: 1 | 2, legend: { letter: thing },
//               or file: a level of the disk's, in base64, in place of map;
//               flags, colour: the level file's header bytes, health: [2000, 2000], setup(st) }
//   st.frame()            a frame of time
//   st.stick(p, bits)     player p's stick: 1 up, 2 down, 4 left, 8 right, 16 fire
//   st.magic(p)           player p's magic key, tapped; st.keys, the names of keys held down (page/runtime.js, KEY)
//   st.walk(p, x, y)      the stick towards a tile (a fraction is a place inside it); null lets go
//   st.wrap(name, f)      f(routine, arguments) in place of the port's routine, which it calls
//   st.hero(p), st.monsters(), st.tile(x, y), st.health(p), st.score(p)
//
// The map's letters: # a wall, % a wall that a trap removes, and those of THINGS, to which a scene's
// legend adds. A thing is a tile's number, or a monster [kind, level]. The chamber lies at the
// maze's top left corner, where the game itself puts a wall along the top and the left.
(function (root) {
'use strict';
const N = root.GauntletNames, GRID = 0x0C00;
const KINDS = { ghost: 0, grunt: 1, demon: 2, lobber: 3, sorcerer: 4, death: 5 };
const THINGS = { '.': 0, ' ': 0, '-': 0x11, '|': 0x12, $: 0x13, c: 0x14, f: 0x15, b: 0x16, p: 0x17, a: 0x18, k: 0x1F,
  t: 0x2F, T: 0x30, x: 0x31, C: 0x33, E: 0x36, '4': 0x37, '8': 0x38 };
const HEROES = ['Warrior', 'Valkyrie', 'Wizard', 'Elf'];
// a chamber's front end is never run
if (!root.GauntletFront) root.GauntletFront = { GEN: new Set(), makePort: M => ({ M, N: {}, IRQS: {} }) };

const encode = a => { let s = ''; for (let i = 0; i < a.length; i += 0x4000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x4000)); return btoa(s); };

// The game's memory as load_files leaves it: the listing's bytes, what the disk's files have where the
// listing shows a moment of play (loaded, port/test/loaded.js), and the four heroes' shapes
function memory(listing, loaded, heroes) {
  const ram = listing.slice();
  for (const run of loaded.trim().split(/\s+/)) {
    const [a, b] = run.split(':'), at = parseInt(a, 16);
    for (let i = 0; i < b.length; i += 2) ram[at + i / 2] = parseInt(b.substr(i, 2), 16);
  }
  ram.fill(0, 0, 0x1000); ram.fill(0, 0x1800, 0x4800); ram.fill(0, 0x7000, 0x8000);
  heroes.forEach((s, i) => {
    const h = typeof s === 'string' ? Uint8Array.from(atob(s), c => c.charCodeAt(0)) : s;
    ram.set(h.subarray(0, 0x600), 0x2000 + 0x800 * i); ram.set(h.subarray(0x600), 0x7000 + 0x200 * i);
  });
  ram[N.heroes_loaded] = 0;
  return ram;
}

const UNSEEN = new Uint8Array(0x10000);               // no byte of memory watched
function create(o, scene) {
  const players = scene.players || 1, legend = Object.assign({}, THINGS, scene.legend);
  const file = scene.file ? Uint8Array.from(atob(scene.file), c => c.charCodeAt(0)) : Uint8Array.from([2, scene.flags || 0, scene.colour || 0, 0]), none = encode(new Uint8Array(0x400));
  const front = { ram: none, colour: none, vic: new Array(0x40).fill(0), cmp: 0, pra: 0x7F, ddra: 0xFF, ddrb: 0, pra2: 0x3F, ddra2: 0x3F, lastLine: -1, cpu: { cycles: 0 } };
  const game = o.packed || (o.packed = encode(o.game)), level = encode(file);
  const rt = root.GauntletPage.create({ data: { front, files: [], game, levels: new Array(128).fill(level) }, cost: o.cost, game: scene.heroes || [0, 1] });
  const M = rt.M, P = rt.GAME, start = [[1, 1], [2, 1]], w = scene.file ? 32 : Math.max(...scene.map.map(r => r.length)), h = scene.file ? 32 : scene.map.length;
  const st = { rt, M, P, N, scene, w, h, players, frames: 0, walks: [null, null], keys: [] };
  st.wrap = (name, f) => { const was = P[name]; P[name] = (...a) => f(was, a); };

  // ---- the level: the game's own start of one, then each letter by the routine that a file's byte
  // of that kind goes to
  if (!scene.file) P.level_build = () => {
    P.maze_style();
    M.fill(0, GRID, GRID + 0x400); M.fill(0x0A, GRID, GRID + 0x20);
    P.grid_left_wall();
    M[N.level_exits] = 0; M[N.monster_count] = 0xFF;
    const each = f => scene.map.forEach((row, y) => [...row].forEach((c, x) => f(c, GRID + 32 * y + x, x, y)));
    each((c, a) => { if (c === '#' || c === '%') { M[N.wall_kind] = c === '%' ? 0xC0 : 0xE0; P.wall_plot(a); } });
    each((c, a, x, y) => {
      if (c === '#' || c === '%') return;
      if (c === '@' || c === '&') { start[c === '@' ? 0 : 1] = [x, y]; return; }
      const t = legend[c];
      if (t === undefined) throw new Error('no thing for ' + c);
      if (Array.isArray(t)) { P.monster_from_level(a, 0x40 | t[0] << 3 | (t[1] || 1) - 1); if (t[2] !== undefined) { const i = 0x0580 + M[N.monster_count]; M[i] = M[i] & 0xF8 | t[2]; } }
      else if (t) P.place_tile(a, t);
    });
    M[N.start_x] = start[0][0]; M[N.start_y] = start[0][1];
    if (players === 2) { M[N.player2_state] = 1; if (scene.powers !== false) P.player_powers_reset(1); }
    return false;
  };
  st.place = (p, x, y) => {
    P.cell_clear(P.cell_addr(M[N.player_world_x + p], M[N.player_world_y + p]));
    const wx = Math.round(8 * x), wy = Math.round(8 * y);
    M[N.player_world_x + p] = wx; M[N.player_screen_x + p] = wx - M[N.scroll_x_units];
    M[N.player_world_y + p] = wy; M[N.player_screen_y + p] = wy - M[N.scroll_y_units];
    P.player_mark(p);
  };
  st.wrap('level_place_players', was => {
    was();
    if (!scene.file) for (let p = 0; p < players; p++) st.place(p, ...start[p]);
    P.panel_draw_players();
    for (let p = 0; p < 2; p++) if (scene.health && scene.health[p] !== undefined) st.setHealth(p, scene.health[p]);
  });

  // ---- what the game holds, in plain terms
  st.setHealth = (p, n) => { const d = String(n).padStart(4, '0'); M[N.health_hi + p] = parseInt(d.slice(0, 2), 16); M[N.health_lo + p] = parseInt(d.slice(2), 16); M[N.panel_dirty] = 1; };
  st.setScore = (p, n) => { const d = String(n).padStart(6, '0'); [N.score_hi, N.score_mid, N.score_lo].forEach((a, i) => { M[a + p] = parseInt(d.substr(2 * i, 2), 16); }); M[N.panel_dirty] = 1; };
  const dec = b => (b >> 4) * 10 + (b & 15);
  st.health = p => 100 * dec(M[N.health_hi + p]) + dec(M[N.health_lo + p]);
  st.score = p => 10000 * dec(M[N.score_hi + p]) + 100 * dec(M[N.score_mid + p]) + dec(M[N.score_lo + p]);
  st.hero = p => ({ x: M[N.player_world_x + p] / 8, y: M[N.player_world_y + p] / 8, in: M[N.player_state + p] !== 0 && !(M[N.player_state + p] & 0x40), hero: M[N.player_hero + p] });
  st.tile = (x, y) => M[GRID + 32 * y + x] & 0x7F;
  st.setTile = (x, y, t) => { M[GRID + 32 * y + x] = t; if (t) P.tile_redraw(t, GRID + 32 * y + x); else P.cell_blank(GRID + 32 * y + x); };
  st.count = () => M[N.monster_count] + 1 & 255;
  st.monster = i => ({ i, x: M[0x0400 + i] / 4, y: M[0x04C0 + i] / 4, kind: M[0x0580 + i] >> 3 & 7, level: (M[0x0580 + i] >> 6) + 1, facing: M[0x0580 + i] & 7, hidden: (M[0x0640 + i] & 8) !== 0 });
  st.monsters = () => Array.from({ length: st.count() }, (_, i) => st.monster(i));
  // a new monster at a tile, as monster_spawn makes one; false when something stands there
  st.add = (kind, lev, x, y, facing = 0) => {
    const n = M[N.monster_count];
    M[N.cell_pos_x] = Math.round(4 * x); M[N.cell_pos_y] = Math.round(4 * y); M[N.attack_flag] = 0;
    const c = P.cell_ptrs();
    if (!P.monster_cells_free(c) || (n !== 0xFF && n >= 0xBF)) return false;
    const i = n + 1 & 255;
    M[N.monster_count] = i;
    M[0x0400 + i] = M[N.cell_pos_x]; M[0x04C0 + i] = M[N.cell_pos_y];
    M[0x0580 + i] = (kind === 5 ? 0xC0 : lev - 1 << 6) | kind << 3 | facing; M[0x0640 + i] = 0;
    if (kind === 5) M[0x0700 + i] = 50;
    M[0xFC] = 0xF5; M[0xFE] = 0xF7;
    P.monster_tile_ptr(i); P.monster_colour(c); P.monster_draw(c);
    return true;
  };
  st.potions = (p, n) => { const s = [N.score_lo, N.score_mid, N.score_hi].map(a => M[a + p]); while (M[N.potions_held + p] < n) P.potion_take(p); [N.score_lo, N.score_mid, N.score_hi].forEach((a, i) => { M[a + p] = s[i]; }); };
  st.clearMonsters = () => { while (st.count()) P.monster_kill(M[N.monster_count]); };
  st.message = () => M[N.font_select] >= 8;        // a page of text covers the maze

  // ---- the sticks
  const sticks = [0, 0], keys = [0, 0];
  st.stick = (p, bits) => { sticks[p] = bits; };
  st.magic = p => { keys[p] = 18; };
  st.walk = (p, x, y) => { st.walks[p] = x === null ? null : [x, y]; };
  const towards = p => {
    const to = st.walks[p];
    if (!to) return 0;
    const h = st.hero(p), dx = to[0] - h.x, dy = to[1] - h.y, near = 0.3;
    return (dy < -near ? 1 : dy > near ? 2 : 0) | (dx < -near ? 4 : dx > near ? 8 : 0);
  };
  // The site's C64 compares all the memory on every few lines of the screen, to draw a frame as the beam
  // did, and that is most of a frame's work. A chamber is drawn from the maze instead, so nothing is
  // compared until a page of the game's text is up, which is drawn from the screen
  const run = () => {
    const f = rt.runFrame();
    if (!st.message()) { f.keep.reads = UNSEEN; delete f.keep.S; } else if (f.keep.reads === UNSEEN) delete f.keep.reads;
    return f;
  };
  st.frame = () => {
    const bits = [0, 1].map(p => sticks[p] || towards(p));
    st.held = bits;
    rt.input.joy1 = 0x1F & ~bits[0]; rt.input.joy = 0x1F & ~bits[1];
    rt.input.keys = new Set([keys[0] ? 'SPACE' : '', keys[1] ? 'F1' : '', ...st.keys].filter(Boolean));
    keys.forEach((k, p) => { if (k) keys[p]--; });
    st.frames++;
    return run();
  };

  // ---- to the first pass of play: fire for the first player, and the jingle passed over
  for (let i = 0; ; i++) {
    if (i > 600) throw new Error('the chamber did not open');
    rt.input.joy1 = P.waiting ? 0x0F : 0x1F;
    run();
    if (M[N.music_on]) M[N.music_on] = 0;
    if (M[N.pass_count] && M[N.sprites_on] === 0xFF) break;
  }
  if (scene.setup) scene.setup(st);
  return st;
}
root.GauntletStage = { create, memory, KINDS, THINGS, HEROES };
})(typeof window !== 'undefined' ? window : globalThis);
