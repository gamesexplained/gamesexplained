'use strict';
// Holds the rules the pages let a reader try (port/rules.js, and the pages' copies of it) and the
// pictures they draw (port/screen.js) to the game's own code, run on the kit's SM5A from the
// listing's bytes: the ticks in a step at every score from 0 to 999 in both games (set_step_length),
// and how long those steps last in play (within 0.03 s);
// the hole a new mole takes for each random number and each set of holes in use (choose_mole); the
// steps in which a mole starts through 400 moles in both games (next_mole); the garden drawn for
// each place of the man, each depth of each mole and each number of misses (draw_moles_and_man,
// draw_picture); and the hammer that comes down, for each place and each mole (check_reach).
const path = require('path');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const { romFromListing, physical } = require(path.resolve(__dirname, '../../../kit/gnw/lockstep.js'));
const SM5A = require(path.resolve(__dirname, '../../../kit/gnw/sm5a.js'));
const g = game(__dirname), HZ = 16384;
g.sameBlock('port/rules.js'); g.sameBlock('port/screen.js');
const R = g.run('how-it-works.html', 'port/rules.js', 'VERMIN_REACH', 'verminStepTicks', 'verminStepSeconds', 'verminPickHole', 'verminWaves');
const { verminGarden, verminDigits } = g.run('how-it-works.html', 'port/screen.js', 'verminGarden', 'verminDigits');
const rom = romFromListing(g.listing().ram), M = [0, 0x48, 0x49, 0x4c, 0x4a, 0x4b];
const at = (m, a) => { m.pc = physical(a); m.cb = a >> 10; m.skip = false; m.halt = false; m.prevOp = 0; m.rsub = false; m.s = a >> 6 & 15; };
function start(key) { const m = new SM5A(rom); m.alpha = m.beta = 1; const s = t => m.run(Math.round(t * HZ)); s(1); m.always = 1; s(0.2); m.always = 0; s(1); m.always = key; s(0.3); m.always = 0; s(0.5); return m; }
const A = start(4).save(), B = start(2).save();
const fresh = b => { const m = SM5A.load(rom, b ? B : A); m.alpha = m.beta = 1; return m; };
// runs m until the logical address `stop`; false when it does not come within n instructions
function until(m, stop, n) { let hit = false; m.hooks[physical(stop)] = () => { hit = true; }; while (!hit && n-- > 0) m.step(); delete m.hooks[physical(stop)]; return hit; }
let fails = 0;
const say = (ok, what) => { if (!ok) fails++; console.log((ok ? 'ok   ' : 'FAIL ') + what); };
{ // the ticks in a step
  let n = 0, bad = [];
  for (const b of [false, true]) for (let s = 0; s < 1000; s++) {
    const m = fresh(b); m.ram[0] = s / 100 | 0; m.ram[1] = (s / 10 | 0) % 10; m.ram[2] = s % 10;
    at(m, 0x362); const ok = until(m, 0x300, 4000), got = m.ram[0x26] * 10 + m.ram[0x27]; n++;
    if (!ok || got !== R.verminStepTicks(s, b)) bad.push((b ? 'B' : 'A') + s + ': ' + got + ' not ' + R.verminStepTicks(s, b));
  }
  say(!bad.length, n + ' scores: the ticks in a step ' + bad.slice(0, 5).join(', '));
}
{ // the hole for each random number; at least one hole free, mole 3 always home in Game A
  // each game run on to the moment the random number is first used
  const READY = [false, true].map(b => { const m = new SM5A(rom); m.alpha = m.beta = 1; m.run(HZ); m.always = 1; m.run(HZ / 5 | 0); m.always = 0; m.run(HZ); m.always = b ? 2 : 4; m.run(HZ / 3 | 0); m.always = 0; let at0 = null; m.hooks[physical(0x3A3)] = () => { at0 = at0 || m.save(); }; m.run(HZ * 5); return at0; });
  let n = 0, bad = [];
  for (const b of [false, true]) for (let draw = 0; draw < 4; draw++) for (let set = 0; set < 31; set++) {
    if (!b && set & 4) continue;
    const busy = [false]; for (let h = 1; h <= 5; h++) busy[h] = !!(set >> h - 1 & 1);
    if (!b && [1, 2, 4, 5].every(h => busy[h])) continue;
    const m = SM5A.load(rom, READY[+b]); for (let h = 1; h <= 5; h++) m.ram[M[h]] = busy[h] ? 2 : 4;
    m.acc = draw;
    const ok = until(m, 0x35A, 400), got = M.indexOf(m.bm << 4 | m.bl), want = R.verminPickHole(draw, busy, b).hole; n++;
    if (!ok || got !== want) bad.push((b ? 'B' : 'A') + ' draw ' + draw + ' busy ' + set.toString(2) + ': ' + got + ' not ' + want);
  }
  say(!bad.length, n + ' choices of a hole ' + bad.slice(0, 5).join(', '));
}
for (const b of [false, true]) { // the steps in which a mole starts, the man always under the mole that comes out
  const m = new SM5A(rom); m.alpha = m.beta = 1; m.run(HZ); m.always = 1; m.run(HZ / 5 | 0); m.always = 0; m.run(HZ); m.always = b ? 2 : 4; m.run(HZ / 3 | 0); m.always = 0;
  const got = [], times = {}; let step = -1, moles = 0, t0 = 0, ticks = 0;
  m.hooks[physical(0x3D4)] = () => { if (t0) (times[ticks] = times[ticks] || []).push((m.cycles - t0) / HZ); t0 = m.cycles; ticks = m.ram[0x26] * 10 + m.ram[0x27]; step++; got[step] = false; };
  m.hooks[physical(0x35A)] = () => { got[step] = true; moles++; };
  const place = [0, 0, 1, 0, 1, 2];
  while (moles < 400) { m.run(60); for (let h = 1; h <= 5; h++) if (m.ram[M[h]] <= 1 && !(m.ram[0x2a] & 2) && (m.ram[M[h]] === 0 || ![1, 2, 3, 4, 5].some(k => m.ram[M[k]] === 0))) m.ram[0x39] = place[h]; }
  const off = Object.keys(times).filter(t => times[t].length > 3).map(t => { const a = times[t].sort((x, y) => x - y), mid = a[a.length >> 1]; return [+t, mid, mid - R.verminStepSeconds(+t)]; });
  say(off.length > 4 && off.every(x => Math.abs(x[2]) < 0.03), 'Game ' + (b ? 'B' : 'A') + ': a step lasts ' + off.map(x => x[0] + ' ticks ' + x[1].toFixed(2) + ' s').join(', '));
  const w = R.verminWaves(b); let first = -1;
  for (let i = 0; i <= step - 1 && first < 0; i++) if (w.step() !== got[i]) first = i;
  say(first < 0, 'Game ' + (b ? 'B' : 'A') + ': ' + moles + ' moles in ' + step + ' steps start where the page starts them' + (first < 0 ? '' : ', but for step ' + first));
}
const same = (a, b) => a.length === b.length && [...a].sort().join() === [...b].sort().join();
const garden = m => m.lit().filter(s => !/^[012]\./.test(s));
{ // the garden
  let n = 0, bad = [];
  const draw = (man, depth, misses) => {
    const m = fresh(true); for (let h = 1; h <= 5; h++) m.ram[M[h]] = depth[h];
    m.ram[0x39] = man; m.ram[0x29] = 3 - misses; m.ram[0x3a] = 0;
    at(m, 0x35C); until(m, 0x362, 4000); const want = garden(m), got = verminGarden({ man, depth, misses }); n++;
    if (!same(want, got)) bad.push('man ' + man + ' depths ' + depth.slice(1) + ' misses ' + misses + ': ' + want.join(' ') + ' | ' + got.join(' '));
  };
  for (let man = 0; man < 3; man++) for (let i = 0; i < 5 ** 5; i += 7) { const d = [0]; let k = i; for (let h = 0; h < 5; h++) { d.push(k % 5); k = k / 5 | 0; } draw(man, d, i % 4); }
  say(!bad.length, n + ' gardens drawn ' + bad.slice(0, 2).join('; '));
}
{ // the digits, a score of each digit in each place
  const bad = [];
  for (let s = 0; s < 1000; s += 37) {
    const m = fresh(true); [m.ram[0], m.ram[1], m.ram[2]] = [s / 100 | 0, (s / 10 | 0) % 10, s % 10]; m.ram[0x3a] = 0;
    at(m, 0x35C); until(m, 0x362, 4000); if (!same(m.lit().filter(x => /^[012]\./.test(x)), verminDigits(s))) bad.push(s);
  }
  say(!bad.length, '28 scores drawn ' + bad.join(', '));
}
{ // the hammers
  let n = 0, bad = [];
  for (let man = 0; man < 3; man++) for (let hole = 1; hole <= 5; hole++) {
    const m = fresh(true); for (let h = 1; h <= 5; h++) m.ram[M[h]] = h === hole ? 0 : 4;
    m.ram[0x39] = man; m.ram[0x2a] = 0; m.ram[0x3a] = 2;
    at(m, 0x35C); const hit = until(m, 0x280, 6000), want = R.VERMIN_REACH[man].includes(hole); n++;
    if (hit) m.run(HZ * 0.05 | 0);
    const d = [0, 4, 4, 4, 4, 4]; d[hole] = 0;
    if (hit !== want || (hit && !same(garden(m), verminGarden({ man, depth: d, misses: 0, hit: hole })))) bad.push('man ' + man + ' hole ' + hole + ': ' + (hit ? garden(m).join(' ') : 'no hit') + ' | ' + verminGarden({ man, depth: d, misses: 0, hit: hole }).join(' '));
  }
  say(!bad.length, n + ' places and holes: the hammer comes down ' + bad.slice(0, 3).join('; '));
}
console.log(fails ? fails + ' FAILED' : 'all ok'); process.exit(fails ? 1 : 0);
