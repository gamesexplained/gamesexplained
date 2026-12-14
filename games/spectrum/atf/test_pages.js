'use strict';
// The widgets of How it works, Discoveries, Graphics and Map held to the game's own code. Each page
// carries the port's groups and port/page/pages.js as blocks; every page's copy of a block must be
// the same, and the copy in how-it-works.html is run here in node beside the game's own routines on the
// kit's Z80, on the memory listing.json holds (with the ROM's first 4 KB from rom-excerpt.json,
// which the game reads for its noise).
// - How it works: the security code for every question from 0 to 500 against the check at $E8FD,
//   and the page's working of it the same; the title tune on the sound chip ($E26B), its register
//   writes frame by frame, and on the beeper ($ED2F), its changes of level; each sound effect on the
//   beeper and the chip ($C96A), frame by frame; the page's war turn the same as war_turn ($CCF6),
//   byte for byte, and the counts the page states for 200 wars left to the turns alone at ROOKIE
//   and ATF ACE; the landscape drawn with its lines on and off.
// - Discoveries: the unused noise ($CA9A) from the bits the page carries, change for change; the
//   counts the page states for 2,000 wars (those whose bases the wrap splits another way, and those
//   that give the enemy the first base); the split the code meant has the same sizes.
// - Map: every war of 50 has 64 objects, half of each kind the enemy's, and its factories at least
//   100 units from the other factories and from the comms bases.
// - Graphics: every tile's routine draws without an error over two of its loops.
//   node games/spectrum/atf/test_pages.js
const path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const { CPU } = require(path.join(ROOT, 'kit/spectrum/z80.js'));
const g = game(__dirname);
globalThis.window = globalThis;

let fails = 0;
const fail = (...w) => { fails++; console.log('FAIL', ...w); };
const ok = (...w) => console.log('ok', ...w);

// every page's port blocks agree, and how-it-works.html's are run
const PAGES = ['how-it-works.html', 'discoveries.html', 'graphics.html', 'levels.html'];
const names = new Set();
for (const p of PAGES) for (const m of g.read(p).matchAll(/^\/\* (port\/\S+\.js) \*\/$/gm)) names.add(m[1]);
for (const n of names) g.sameBlock(n);
for (const m of g.read('how-it-works.html').matchAll(/^\/\* (port\/\S+\.js) \*\/$/gm)) g.run('how-it-works.html', m[1], 'ATPort');
const A = globalThis.ATPages;
const data = (page, id) => JSON.parse(new RegExp('<script type="application/json" id="' + id + '">\\n([^<]*)\\n</script>').exec(g.read(page))[1]);
const unb64 = s => new Uint8Array(Buffer.from(s, 'base64'));

const L = g.listing();
const ex = g.json('rom-excerpt.json');
// the game's memory with the ROM's first 4 KB, for the kit's Z80
const memory = () => { const M = L.ram.slice(); M.set(Buffer.from(ex.hex, 'hex'), ex.from); return M; };
// the game's routine at pc on the Z80, from a return address of $0000 until it returns there;
// out(port, value, T) gets each write with the T-states counted from the call
function call(M, pc, regs = {}, out = () => {}, inp = () => 0xFF, max = 2e8) {
  const cpu = new CPU(M, { io: { in: inp, out: (p, v) => out(p, v, cpu.tstates) } });
  cpu.sp = 0xF000; cpu.push(0); cpu.pc = pc; cpu.tstates = 0;
  Object.assign(cpu, regs);
  while (!(cpu.pc === 0 && cpu.sp === 0xF000)) { cpu.step(); if (cpu.tstates > max) throw new Error('$' + pc.toString(16) + ' ran on'); }
  return cpu;
}
// the beeper's changes from a list of writes [[T, value], ...]
const levels = (writes, from = 0) => { const e = []; let l = from; for (const [T, v] of writes) { const n = (v >> 4) & 1; if (n !== l) { e.push([T, n]); l = n; } } return e; };
// two lists of changes the same, counted from their first: the first difference, or null
function sameEdges(a, b) {
  if (a.length !== b.length) return 'changes ' + a.length + ' and ' + b.length;
  for (let i = 0; i < a.length; i++) if (a[i][1] !== b[i][1] || a[i][0] - a[0][0] !== b[i][0] - b[0][0]) return 'change ' + i + ': ' + JSON.stringify(a[i]) + ' and ' + JSON.stringify(b[i]);
  return null;
}

// ---- How it works: the security code
{
  const ask = A.machine(L).P.securityAnswer;
  let bad = null;
  for (let q = 0; q <= 500 && bad === null; q++) {
    const M = memory(); M[0xE9A2] = q & 255; M[0xE9A3] = q >> 8;
    const cpu = new CPU(M, {}); cpu.sp = 0xF000; cpu.pc = 0xE8FD;
    while (cpu.pc !== 0xE921) cpu.step();
    const de = cpu.d << 8 | cpu.e;
    if (ask(q) !== de) bad = q + ': the page ' + ask(q) + ', the game ' + de;
  }
  if (bad) fail('the security code for question ' + bad); else ok('the security code for all 501 questions, 178 giving', ask(178));
  if (ask(178) !== 221) fail('question 178 answered', ask(178), 'where the game took 221');
}

// ---- How it works: the title tune
{
  const page = A.tuneChip(L), M = memory();
  M[0xE4BD] |= 0x82;
  let reg = 0, bad = null;
  for (let f = 0; f < page.length && bad === null; f++) {
    const w = [];
    call(M, 0xE26B, { h: 0xE4, l: 0xBD }, (p, v) => { if (p === 0xFFFD) reg = v & 15; else if (p === 0xBFFD) w.push(reg, v); });
    if (w.join() !== page[f].join()) bad = f;
  }
  if (bad !== null) fail('the tune on the sound chip differs at frame', bad); else ok('the tune on the sound chip,', page.length, 'frames');
  const pb = A.tuneBeeper(L), writes = [];
  call(memory(), 0xED2F, {}, (p, v, T) => { if ((p & 0xFF) === 0xFE) writes.push([T, v]); }, () => 0xFF, 1e9);
  const d = sameEdges(pb.edges, levels(writes));
  if (d) fail('the tune on the beeper:', d); else ok('the tune on the beeper,', pb.edges.length, 'changes');
}

// ---- How it works: the sound effects
{
  const noise = unb64(data('how-it-works.html', 'at-noise'));
  for (const bit of [0x02, 0x04, 0x08, 0x10, 0x20]) {
    for (const chip of [false, true]) {
      const page = A.effect(L, noise, bit, chip);
      const M = memory();
      Object.assign(M, { [0xFF57]: chip ? 2 : 1, [0xFF59]: 0, [0xFF58]: bit, [0xFF5A]: 0, [0xFF20]: 0 });
      let reg = 0, bad = null;
      const frames = chip ? page.length : Math.ceil(page.T / 69888) + 3, writes = [];
      for (let f = 0; f < frames && bad === null; f++) {
        const w = [];
        call(M, 0xC96A, {}, (p, v, T) => { if (p === 0xFFFD) reg = v & 15; else if (p === 0xBFFD) w.push(reg, v); else if ((p & 0xFF) === 0xFE) writes.push([f * 69888 + T, v]); });
        if (chip && w.join() !== page[f].join()) bad = 'frame ' + f;
      }
      if (!chip) { const d = sameEdges(page.edges, levels(writes)); if (d) bad = d; }
      if (bad) fail('the effect $' + bit.toString(16) + (chip ? ' on the chip' : ' on the beeper') + ':', bad);
    }
  }
  ok('the five effects on the beeper and the chip');
}

// ---- Discoveries: the unused noise, from the bits the page carries
{
  const bits = unb64(data('discoveries.html', 'at-rombits'));
  const page = A.unusedNoise(bits, 0), writes = [];
  const cpu = call(memory(), 0xCA9A, {}, (p, v, T) => { if ((p & 0xFF) === 0xFE) writes.push([T, v]); });
  const game = levels(writes);
  const exact = page.edges.length === game.length && page.edges.every((e, i) => e[0] === game[i][0] && e[1] === game[i][1]);
  if (!exact || page.T !== cpu.tstates) fail('the unused noise:', sameEdges(page.edges, game) || 'its length', page.T, cpu.tstates);
  else ok('the unused noise,', game.length, 'changes in', page.T, 'T-states');
}

// ---- Discoveries and Map: wars
{
  const at = i => 0x6500 + 6 * i;
  const KIND = [[0, 16], [16, 16], [32, 16], [48, 8], [56, 8]];
  let wrapped = 0, firstToEnemy = 0, badWar = null;
  for (let seed = 1; seed <= 2000; seed++) {
    const m = A.machine(L), { M, P } = m;
    M[0xF167] = seed & 255; M[0xF168] = seed >> 8;
    P.new_war({});
    const wd = a => M[a] | M[a + 1] << 8, dist = (i, j) => P.distance({ args: [wd(at(i) + 1), wd(at(j) + 1), wd(at(i) + 3), wd(at(j) + 3)] }).hl;
    const meant = seed <= 500 ? A.meantSides(m) : null, list = A.objects(M);
    for (const [first, n] of KIND.slice(0, seed <= 500 ? 5 : 1)) {
      const own = list.filter(b => b.i >= first && b.i < first + n);
      const enemy = own.filter(b => b.enemy);
      if (own.length !== n || enemy.length !== n / 2 || (meant && own.filter(b => meant.has(b.i)).length !== n / 2)) badWar = badWar || seed + ': the sides of kind at ' + first;
      if (first !== 0) continue;
      if (M[at(first)] & 0x80) firstToEnemy++;
      const far = own.map(b => [b.i, dist(first, b.i)]).sort((a, b) => b[1] - a[1]).slice(0, n / 2).map(x => x[0]);
      if (!enemy.every(b => far.includes(b.i))) wrapped++;
    }
    if (seed <= 50) {
      for (let i = 56; i < 64; i++) for (let j = 48; j < 64; j++) if (i !== j && dist(i, j) < 100) badWar = badWar || seed + ': factory ' + i + ' and object ' + j + ' ' + dist(i, j) + ' apart';
    }
  }
  if (badWar) fail('a war:', badWar); else ok('2,000 wars: 64 objects, half of each kind the enemy\'s, as the game and (in 500) as meant; factories 100 apart from comms bases');
  // the counts Discoveries states: about one war in 140, and one in 500
  if (wrapped !== 14 || firstToEnemy !== 4) fail('in 2,000 wars the wrap split the bases another way', wrapped, 'times and gave the enemy the first base', firstToEnemy, 'times; the page says about 1 in 140 and 1 in 500 (14 and 4)');
  else ok('in 2,000 wars the wrap split the bases another way 14 times and gave the enemy the first base 4 times, as the page says');
}

// ---- How it works: the war between sorties
{
  // the page's turn, war_turn's six calls one by one, against war_turn itself on a twin (from the
  // Play tab's copy of the main program's group)
  g.run('play.html', 'port/src/g-main.js', 'ATPort');
  let bad = null;
  for (let seed = 1; seed <= 20 && !bad; seed++) {
    const a = A.machine(L), b = A.machine(L);
    for (const m of [a, b]) { m.M[0xF167] = seed; m.M[0xF168] = 0; m.M[0xFF51] = seed & 7; m.P.new_war({}); }
    for (let t = 0; t < 6 && !bad; t++) {
      A.warTurn(a, 100);
      b.P.count_forces({}); b.M[0xFF72] = 100; b.M[0xFF73] = 0; b.P.war_turn({});
      for (let i = 0; i < 0x10000; i++) if (a.M[i] !== b.M[i]) { bad = 'war ' + seed + ', turn ' + (t + 1) + ': $' + i.toString(16); break; }
    }
  }
  if (bad) fail('the page\'s war turn differs from war_turn at', bad); else ok('the page\'s war turn is war_turn, byte for byte, over 120 turns');
  // the counts the page states: 200 wars left to the turns alone, the ATF on its base
  const alone = rating => {
    const turns = []; let won = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const m = A.machine(L);
      m.M[0xF167] = seed & 255; m.M[0xF168] = seed >> 8; m.M[0xFF51] = rating;
      m.P.new_war({});
      let t = 0, r = 0;
      while ((m.P.count_forces({}), !(r = m.P.war_over({}).a)) && t < 100) { A.warTurn(m, 100); t++; }
      turns.push(t); if (r === 1) won++;
    }
    turns.sort((x, y) => x - y);
    return { middle: turns[100], won };
  };
  const rookie = alone(0), ace = alone(7);
  if (rookie.middle !== 7 || rookie.won !== 3 || ace.middle !== 4) fail('200 wars left alone: ROOKIE', rookie, 'ATF ACE', ace, '; the page says 7 turns and 3 won, and 4 turns');
  else ok('200 wars left alone: the middle case 7 turns at ROOKIE, 3 won by the player, and 4 turns at ATF ACE, as the page says');
  // the landscape and the security code's working
  try {
    const m = A.machine(L), stepL = A.landscape(m, 1);
    for (let k = 0; k < 80; k++) stepL(k % 32, k >= 40);
    ok('the landscape draws with its lines on and off');
  } catch (e) { fail('the landscape:', e.message); }
  const cm = A.machine(L), ask = cm.P.securityAnswer;
  let badQ = null;
  for (let q = 0; q <= 500 && badQ === null; q++) if (A.securityWorking(cm, q).answer !== ask(q)) badQ = q;
  if (badQ !== null) fail('the code\'s working differs at question', badQ); else ok('the code\'s working gives the same answer for all 501 questions');
}

// ---- Graphics: the tiles' routines run
{
  const m = A.machine(L), { M, P } = m;
  P.draw_horizon = () => ({});
  try {
    for (let k = 0; k < 60; k++) {
      M.fill(0, 0xE000, 0xF000);
      Object.assign(M, { [0xFF5D]: k % 25, [0xFF1A]: (k % 9 - 4) & 255, [0xFF0D]: 18, [0x917B]: 0 });
      M[0xFF25] = k & 1; P.draw_undercarriage({});
      P.draw_shadow({}); P.draw_atf({});
      M.fill(0, 0x9764, 0x9764 + 36);
      Object.assign(M, { [0x9764]: 1, [0x9765]: 1 + (k & 1), [0x9767]: 0x80, [0x9768]: M[0x99D4 + (k % 81)] });
      P.draw_enemy_aircraft({});
      if (k % 4 === 0) P.new_shell({});
      P.move_shells({}); P.draw_shells({});
      for (let d = 0; d < 6; d++) P.draw_sprite({ h: 44, l: 0x80, de: M[0xD989 + 2 * (k % 30)] | M[0xD98A + 2 * (k % 30)] << 8 });
    }
    ok('the Graphics tab\'s routines draw');
  } catch (e) { fail('a Graphics tile:', e.message); }
}

console.log(fails ? 'FAIL: ' + fails : 'ok');
process.exitCode = fails ? 1 : 0;
