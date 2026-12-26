'use strict';
// The demonstrations of How it works, Discoveries, Graphics and Controls, played in node: each scene
// (port/page/scenes-*.js) in its chamber (port/page/stage.js), with the outcome that its page states. The
// chambers run the port, which port/test/ and test_play.js hold to the game's own code; this holds the
// pages to the port. build.py keeps the pages' copies of these files the same as the files.
//   node games/c64/gauntlet/test_stages.js
const fs = require('fs'), path = require('path'), at = f => path.join(__dirname, f);
const lib = require('./port/test/lib.js');
require(path.join(lib.REPO, 'site/lib/c64.js'));
for (const f of ['core', 'names', 'g-music', 'g-flow', 'g-items', 'g-maze', 'g-monsters', 'g-raster', 'g-shots', 'g-sound']) require(at('port/src/' + f + '.js'));
for (const f of ['runtime', 'stage', 'scenes-how', 'scenes-discoveries', 'scenes-graphics', 'scenes-controls']) require(at('port/page/' + f + '.js'));
const { loadListing } = require(path.join(lib.REPO, 'kit/c64/machine.js'));
const N = GauntletNames, S = GauntletScenes, { KINDS, HEROES } = GauntletStage;
let fails = 0;
const check = (ok, what) => { if (!ok) fails++; console.log((ok ? 'ok   ' : 'FAIL ') + what); };
const plain = t => (t || '').replace(/<[^>]*>/g, '');

const game = GauntletStage.memory(loadListing(at('parts/game/listing.json')), require('./port/test/loaded.js'), lib.HEROES);
const same = lib.memory([0, 1]);
check(game.every((b, i) => b === same[i]), 'a chamber starts from the memory that the lockstep starts from');
const stock = { game, cost: JSON.parse(fs.readFileSync(at('port/cost.json'), 'utf8')) };

// a scene with changes, and a view that only listens
function open(scene, change = {}) {
  const sc = Object.assign(Object.create(scene), change), v = { pops: [], said: '', touched: false, paused: false, say(t) { this.said = plain(t); }, pop(x, y, t) { this.pops.push(t); }, restart() { this.again = true; } };
  const st = v.st = GauntletStage.create(stock, sc);
  if (sc.begin) sc.begin(st, v);
  return { sc, v, st, run(n, until) { for (let i = 0; i < n && !v.again && !v.paused; i++) { if (sc.tick) sc.tick(st, v); st.frame(); if (until && until(st)) return true; } return st; } };
}

// ---- How it works
for (const [task, want] of Object.entries({ shoot: [2, 3, 2, 3], break: [2, 3, 2, 3], pound: [2, 3, null, null] })) {
  const got = HEROES.map((_, h) => { const x = open(S.lane(S.tasks[task]), { heroes: [h, (h + 1) % 4] }); x.run(1200); return x.st.over ? x.st.did : null; });
  check(got.join() === want.join(), S.tasks[task].label + ', by hero: ' + got.map(n => n || 'never').join(', '));
}
{
  const got = HEROES.map((_, h) => { const x = open(S.lane(S.tasks.magic), { heroes: [h, (h + 1) % 4] }); x.run(300); return x.st.monsters().map(m => m.level).sort().join('+') || 'none'; });
  check(got.join() === '1,1+2,none,1+2', 'a potion among grunts of levels 1, 2 and 3 leaves, by hero: ' + got.join(', '));
}
{
  const blows = [1, 2, 3].map(level => { const x = open(S.habits, { kind: 'grunt', level }); x.run(260); return x.v.pops.filter(p => p[0] === '−')[0]; });
  check(blows.join() === '−5,−8,−10', 'a grunt\'s blow by level takes ' + blows.join(', '));
  const x = open(S.habits, { kind: 'lobber', level: 1 }), first = x.st.monster(0);
  x.st.clearMonsters(); x.st.add(KINDS.lobber, 1, 4, 5); x.sc.fill = () => {}; x.run(120);
  check(x.st.monster(0).x > 4, 'a lobber two squares from the hero backs away');
  const d = open(S.habits, { kind: 'death', level: 1 }); d.run(1500, st => st.lost && st.lost[0] >= 196);
  check(d.st.lost[0] >= 196 && d.st.lost[0] <= 200, 'Death\'s touches take ' + d.st.lost[0] + ' in all');
  const q = open(S.habits, { kind: 'death', level: 1 }); q.run(20); q.st.magic(0); q.run(60);
  check(q.st.count() === 0, 'and a potion removes it');
}
{
  const html = fs.readFileSync(at('mechanics.html'), 'utf8'), file = html.match(/S\.maze\.file = '([^']+)'/)[1];
  check(Buffer.from(file, 'base64').equals(Buffer.from(lib.LEVELS[1])), 'the maze from above is level 2\'s file');
  const x = open(S.maze, { file }), far = () => x.st.monsters().filter(m => !x.st.P.monster_on_screen(m.i)).map(m => m.x + ',' + m.y).sort().join(' ');
  const before = far(), near = x.st.count() - before.split(' ').length;
  x.run(200);
  check(before.split(' ').every(p => far().includes(p)) && x.st.moved.size > 0, 'of its monsters only those near the screen move (' + near + ' at the start), and the rest stand');
}
{
  const x = open(S.idle), M = x.st.M, count = t => { let n = 0; for (let a = 0x0C00; a < 0x1000; a++) if (t(M[a] & 0x7F)) n++; return n; };
  M[N.idle_count] = 3; x.run(400, () => M[N.idle_stage] === 1); x.run(10);
  check(count(t => t === 0x11 || t === 0x12 || t === 0x1F) === 0, 'after the first count the doors and the key are gone');
  const left = M[N.idle_count]; M[N.idle_count] = 3; x.run(400, () => M[N.idle_stage] === 2); x.run(10);
  check(left >= 149 && count(t => t > 0 && t < 0x11) === 0 && count(t => t === 0x36) > 60, 'after ' + left + ' more the walls are exits');
}
{
  const f = open(S.floor), walk = (x, y, n = 400) => { f.st.walk(0, x, y); f.run(n, st => Math.abs(st.hero(0).x - x) < 0.5 && Math.abs(st.hero(0).y - y) < 0.5); };
  walk(3, 1); f.st.walk(0, null); f.run(20); check(f.st.M[N.keys_held] === 1, 'the hero takes the key');
  walk(6, 1, 200); walk(8, 1, 600); check(f.st.tile(7, 2) === 0, 'and the door opens, all of it');
  walk(4, 3); walk(3, 5); walk(3, 6); f.st.walk(0, null); f.run(60); check(f.st.tile(7, 5) === 0, 'the trap takes the wall away');
}

// ---- Discoveries
for (const [health, want] of [[50, 'FF'], [1250, '11'], [2050, '1F']]) {
  const x = open(S.poison, { health: [health] }); x.run(500);
  check(x.v.said.includes('bytes: ' + want + ' '), 'poison at ' + health + ' health: ' + x.v.said);
}
{
  const got = S.PRICE.map((_, shots) => { const x = open(S.price, { shots }); x.run(900, st => st.gone); x.run(2); return x.st.paid; });
  check(got.join() === S.PRICE.join(), 'a potion on Death after 0 to 7 shots scores ' + got.join(', '));
}
for (const [h, end] of [[2, false], [3, false], [0, true]]) {
  const x = open(S.points, { heroes: [h, 1] }); x.run(620);
  check(end ? x.st.blows === 1 && x.st.score(0) === 10 : x.st.blows > 35 && x.st.score(0) === 10 * x.st.blows && x.st.tile(7, 2) === 0x24, 'the ' + HEROES[h] + ' at a generator: ' + x.v.said);
}
{
  const x = open(S.armour); x.st.P.power_apply(0, 1); x.run(700);
  check(Math.abs(x.st.lost[0] - x.st.lost[1]) <= 10 && x.st.lost[0] > 300, 'with extra armour the Valkyrie loses ' + x.st.lost[0] + ' to blows and the Wizard ' + x.st.lost[1]);
}
{
  const touch = JSON.parse(fs.readFileSync(at('discoveries.html'), 'utf8').match(/const TOUCH = (\{.*?\});/)[1]);
  for (const level of [1, 3]) { const x = open(S.ghosts, { level }); x.run(1600, st => Object.keys(st.toll).length === 8); const got = S.ways.map((w, k) => x.st.toll[k]); check(got.every((n, k) => n === touch[S.ways[k]][0]), 'ghosts of level ' + level + ' cost ' + got.join(', ')); }
}
{
  const x = open(S.pays); x.run(600, st => st.drank && !st.message()); x.run(3);
  check(x.st.M[N.health_hi] === 0x18 && x.st.M[N.health_hi_p2] === 0x19, x.v.said);
  for (const [score, left] of [[1590, 0], [1490, 12]]) { const b = open(S.blast, { score }); b.run(260); check(b.st.count() === left, 'a generator at ' + score + ' points: ' + b.v.said); }
  const late = [false, true].map(powers => { const l = open(S.late, { powers }); l.run(300); return l.st.monsters().map(m => m.level).join('+') || 'none'; });
  check(late.join() === '2+2+2,none', 'the Wizard\'s potion leaves ' + late.join(' when he joined late, and ') + ' when he came back');
  const w = open(S.blows); w.run(900); check(w.st.set.join() === '30,150', 'a blow puts the idle timer at ' + w.st.set.join(' for player one and ') + ' for player two');
}
{
  const x = open(S.seam); x.run(300, st => st.aim);
  check(x.st.aim.p === 1 && x.st.monster(0).x > 26, 'across the edge the grunt goes for the Valkyrie, at 6 squares, and not for the Warrior, at 5');
}

// ---- Graphics and Controls
{ const x = open(S.layers), seen = new Set(); for (let i = 0; i < 100 && seen.size < 4; i++) { x.run(15); seen.add(x.sc.leg); } check(seen.size === 4 && x.st.hero(0).in, 'in the room of Graphics the hero walks right round'); }
{
  const held = h => { const x = open(S.controls); x.sc.held = Object.assign({ joy1: 0, joy2: 0, keys: [] }, h); const from = [0, 1].map(p => x.st.hero(p)); x.run(90); return { walked: [0, 1].map(p => x.st.hero(p).x !== from[p].x || x.st.hero(p).y !== from[p].y), used: x.st.used, shot: x.st.M[N.shot_type + 2] !== 0 }; };
  let r = held({ keys: ['SPACE'] }); check(r.used[0] === 1 && r.shot && !r.walked[0], 'Space uses a potion, shoots and stands');
  r = held({ joy1: 16, keys: ['SPACE'] }); check(r.used[0] === 0, 'with fire held, Space uses none');
  r = held({ joy1: 8, keys: ['F1'] }); check(r.used[1] === 0 && r.walked[0], 'while player one pushes right, F1 uses none');
  r = held({ keys: ['F1'] }); check(r.used[1] === 1, 'and by itself it uses one');
  r = held({ keys: ['CTRL', '1'] }); check(r.walked[0] && !r.walked[1], 'Ctrl and 1 walk player one');
}
console.log(fails ? 'FAIL: ' + fails : 'ok');
process.exitCode = fails ? 1 : 0;
