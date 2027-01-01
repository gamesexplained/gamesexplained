#!/usr/bin/env node
// Hold the scenes of page/scene.js, which How it works and Discoveries carry, against the game:
// - both pages carry the one page/scene.js, and levels.html's cr-map block;
// - the witch's price list on How it works is the shop's cost tables (item_cost_1-3);
// - the scenery's strips move at the rates the page gives, and every other character stands still;
// - in stage 1.1's cave a hidden creature takes no hit, the Disc dies on the hit the page says or
//   in one flame, and the three hidden creatures then show the three kinds of potion creature;
// - each weapon flies as the page describes it.
//   node games/c64/creatures/test_scenes.js
const assert = require('assert'), path = require('path'), ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const { CPU } = require(path.join(ROOT, 'kit/cpu/cpu6502.js'));
const g = game(__dirname);
const PAGES = ['discoveries.html', 'how-it-works.html'];
for (const p of PAGES) assert(g.sameBlock('page/scene.js').pages.includes(p) && g.sameBlock('cr-map').pages.includes(p), p);
const { crStage } = g.run('how-it-works.html', 'cr-map', 'crStage');
const { crPlay, crScenery, crLand, crWalker } = g.run('how-it-works.html', 'page/scene.js', 'crPlay', 'crScenery', 'crLand', 'crWalker');
const load = (...parts) => {
  const m = new Uint8Array(0x10000);
  for (const p of parts) { const L = g.listing('parts/' + p + '/listing.json'); for (let a = 0; a < 0x10000; a++) if (L.has[a]) m[a] = L.ram[a]; }
  return m;
};

// the prices
const src = g.read('how-it-works.html').match(/const WEAPONS = (\[[\s\S]*?\n\]);/);
const WEAPONS = new Function('return ' + src[1])(), shop = g.listing('parts/shop/listing.json');
const cost = [1, 2, 3].map((k) => shop.sym('item_cost_' + k));
assert.strictEqual(WEAPONS.length, 9);
WEAPONS.forEach((w, i) => assert.deepStrictEqual(w.cost, cost.map((a) => shop.ram[a + i]), w.name + "'s price"));
const all = WEAPONS.slice(0, 8).reduce((t, w, i) => t + (i ? 3 : 2) * (w.cost[0] + w.cost[1] + w.cost[2]), 0);
assert(g.read('how-it-works.html').includes(`would cost ${all} potion creatures`), 'all to grade C costs ' + all);

// the scenery: on how many of 240 frames each strip of characters changes
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
for (const [part, hook, col, strips] of [
  ['level-2-1', 0xA8C3, 20, [...[0xE4, 0xE8, 0xEC, 0xF0, 0xF4].map((c) => [range(c, c + 3), 120]), [range(0xE0, 0xE3), 60]]],
  ['level-3-1', 0xA95F, 0x40, [[[0xEC], 180], [range(0xE0, 0xE3), 120], [range(0xE4, 0xE7), 60], [range(0xE8, 0xEB), 60]]],
  ['level-3-1', 0xA95F, 0xA0, [[range(0x61, 0x64), 48, 0, 4], [range(0x61, 0x64), 80, 5, 7],   // the castle: rows of one arch differ
    [[0x65, 0x66, 0x67, 0x6C], 120, 1, 2], [[0x65, 0x66, 0x67, 0x6C], 160, 4, 7], [[0xA6, 0xA7, 0xDE, 0xF3], 180], [range(0xF4, 0xF7), 180]]]]) {
  const m = load('engine', part), step = crScenery(m, CPU, hook), walk = crWalker(m, CPU), moved = [];
  for (let i = 0; i < 3; i++) walk(false);                // as choosing a place does, any number of times
  for (let f = 0; f < 240; f++) {
    const was = m.slice(0x5800, 0x6000), now = new Set();
    step(col); walk(false);                                // Clyde's walk shares the machine, and must leave the pace alone
    for (let i = 0; i < 0x800; i++) if (was[i] !== m[0x5800 + i]) now.add(i);
    for (const [chars] of strips) for (let j = 0; j < 8; j++) {  // a strip that moves goes one pixel right, never left
      const row = (from) => chars.map((c) => from[8 * c + j].toString(2).padStart(8, '0')).join(''), a = row(was), b = row(m.subarray(0x5800, 0x6000));
      assert(b === a || b === a.slice(-1) + a.slice(0, -1), `${part}, strip $${chars[0].toString(16)}, row ${j}`);
    }
    moved.push(now);
  }
  const known = new Set([0xD1, 0x74, 0x75, 0x76, 0x77]);   // the ponds' surface and the torches, which play frames
  for (const [chars, want, from = 0, to = 7] of strips) {
    const bytes = chars.flatMap((c) => range(8 * c + from, 8 * c + to));
    assert.strictEqual(moved.filter((n) => bytes.some((i) => n.has(i))).length, want, `${part}, strip $${chars[0].toString(16)}`);
    for (const c of chars) known.add(c);
  }
  for (const n of moved) for (const i of n) assert(known.has(i >> 3), `${part}: character $${(i >> 3).toString(16)} moves`);
}
// each place shows the strips the page enlarges
for (const [parts, from, to, chars] of [[['level-2-1', 'level-2-2'], 1470, 4530, range(0xE8, 0xF7)], [['level-2-1'], 540, 1880, range(0xE0, 0xE7)],
  [['level-3-1'], 1770, 2290, [0xEC, ...range(0xE0, 0xEB)]], [['level-3-1', 'level-3-2'], 4290, 4990, [...range(0x61, 0x67), 0x6C, 0xA6, 0xA7, 0xDE, ...range(0xF3, 0xF7)]]]) {
  const m = load('engine', ...parts), land = crLand(m, crStage(m)), seen = new Set();
  assert(g.read('how-it-works.html').includes(`from: ${from}, to: ${to},`));
  for (let cx = from >> 3; cx < (to + 320) >> 3; cx++) for (let cy = 0; cy < 24; cy++) seen.add(land.charAt(cx, cy));
  for (const c of chars) assert(seen.has(c), `${parts.at(-1)}: character $${c.toString(16)} is on screen`);
}

// the Disc and the hidden prizes
const base = load('engine', 'level-1-1'), stage = crStage(base), LEFT = 2440;
const cave = (grade, x = 130) => {
  const p = crPlay(base.slice(), CPU, stage, LEFT), o = stage.objs[46];
  p.spawn(o.a, LEFT - (o.S - 312)); p.arm(0, grade); p.stand(x, 139);
  return p;
};
const hidden = (p) => [10, 11, 12].map((i) => p.m[0xC16A + i]);
assert.deepStrictEqual([46, 47, 48].map((i) => [stage.objs[i].slot, stage.objs[i].t, stage.objs[i].group]), [[10, 55, 4], [11, 55, 4], [12, 55, 4]]);
assert.deepStrictEqual([stage.objs[49].slot, stage.objs[49].group], [13, 4]);
for (const [grade, want] of [[0, 17], [1, 9], [2, 6]]) {
  const p = cave(grade);
  let shots = 0;
  while (hidden(p).every((f) => f === 0x0F) && shots < 40) { for (let t = 0; t < 40; t++) p.frame(t > 0 && t < 7); shots++; }
  assert.strictEqual(shots, want, 'shots at grade ' + 'ABC'[grade]);
  for (let t = 0; t < 40 && p.m[0xC16A + 10] !== 0xBA; t++) p.frame(false);
  assert.deepStrictEqual(hidden(p), [0xBA, 0xB6, 0xB8]);
}
{
  const p = cave(0, 150);
  let t = 0;
  while (hidden(p)[0] === 0x0F && t < 200) p.frame(t++ < 48);
  assert(hidden(p).every((f) => f !== 0x0F) && t < 120, 'one flame frees the prizes, at frame ' + t);
  const q = cave(0);
  q.stand(130, 108);                                    // level with the hidden three, where a shot passes them
  for (let t = 0; t < 200; t++) q.frame(t % 40 > 0 && t % 40 < 7);
  assert.deepStrictEqual(hidden(q), [0x0F, 0x0F, 0x0F], 'shots pass through the hidden prizes');
}

// each weapon's path, over open ground
const fly = (w) => {
  const p = crPlay(base.slice(), CPU, stage, 696), at = [];
  p.m.fill(0xFF, 0x4400, 0x4C00); p.stand(10, 60); p.arm(w, 0);
  for (let t = 0; t < 400; t++) { p.frame(t > 0 && t < 7); for (const q of p.sprites()) if (q.shot) at.push([q.x - 10, q.y - 60]); }
  return at;
};
const [droopy, superd, fireball, fallup, wiggler, curly, flamer, scatter] = range(0, 7).map(fly);
const level = (a) => a.findIndex(([, y]) => y !== a[0][1]);
assert(level(superd) > 2 * level(droopy) && droopy[droopy.length - 1][1] > 40);
assert(fireball.every(([, y]) => y === -5) && fireball[40][0] - fireball[39][0] === 2 * (droopy[20][0] - droopy[19][0]));
assert(fallup[fallup.length - 1][1] < -30);
assert(wiggler[wiggler.length - 1][0] > 250 && curly[curly.length - 1][0] > 230);
assert(curly.some(([x], i) => i && x < curly[i - 1][0]), 'Curly Wurly turns back');
assert(flamer.length < 30 && flamer.some(([x], i) => i && x < flamer[i - 1][0] - 10), 'Flamer jumps back');
assert(scatter.every(([x]) => x < 100) && new Set(scatter.slice(-20).map(String)).size > 15, 'Scatter Ball bursts on the spot');
void crLand;
console.log('OK - the prices, the scenery\'s rates, the Disc and its prizes, and the eight weapons\' paths');
