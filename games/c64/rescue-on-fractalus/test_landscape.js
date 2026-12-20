#!/usr/bin/env node
// The landscape widget (how-it-works.html, rof-landscape) against the game's own code:
// - rofBuild(seed, level) gives the same 256 heights at $0200 and the same seed $10/$11 as
//   build_landscape ($E6BF) then flatten_quarter ($E79D) run on the listing in the kit's 6502, as
//   the descent at $1BA6 runs them, on 11 boundary seeds and 600 random ones, at levels 1, 2, 8, 99,
//   0 and 255 (flatten_quarter tests level 1 by counting it down);
// - what the copy says, from the port over every seventh seed at level 5: 129 to 180 valley points;
//   every map with a dig over a side edge, 4.5 of them on average; 37 % of maps (5,910 of 9,363 in
//   one network) in two to seven networks of valleys on the map as flown; every valley joined in the
//   digger's own counting (one row of 256 points);
// - the page's levels table: rofLevel against set_level_rules ($207C), and its blows and its colours
//   against the game's own instructions (jaggi_attack at $EB17-$EB25, landed_systems_off at
//   $C3F6-$C41F) copied to a scratch page and run for every level from 1 to 99.
//   node games/c64/rescue-on-fractalus/test_landscape.js
'use strict';
const path = require('path');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const g = game(__dirname);
const { CPU } = require(path.resolve(__dirname, '../../../kit/cpu/cpu6502.js'));
const P = g.run('how-it-works.html', 'rof-landscape', 'rofBuild', 'rofOverEdge', 'rofNetworks');
const { rofLevel } = g.run('how-it-works.html', 'rof-levels', 'rofLevel');
const L = g.listing();
let bad = 0, cases = 0;
const fail = (...w) => { if (bad++ < 20) console.log('FAIL', ...w); };
const io = { read(a) { throw new Error('read $' + a.toString(16)); }, write(a) { throw new Error('write $' + a.toString(16)); } };
const regs = { a: 0, x: 0, y: 0, d: 0 };

// ---- the port against build_landscape and flatten_quarter
function original(seed, level) {
  const m = L.ram.slice();
  m[0x10] = seed & 255; m[0x11] = seed >> 8; m[0x68] = level;
  const cpu = new CPU(m, { port: 0x35, io });
  cpu.call(0xE6BF, regs, { maxSteps: 5e6 });
  cpu.call(0xE79D, regs, { maxSteps: 5e6 });
  return { map: m.slice(0x200, 0x300), seed: m[0x10] | m[0x11] << 8 };
}
const seeds = [0, 1, 2, 0xFF, 0x100, 0x7FFF, 0x8000, 0xFFFE, 0xFFFF, 0x9C41, 0x100E];
let s = 99;
for (let i = 0; i < 600; i++) { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; seeds.push((s >>> 0) & 0xFFFF); }
for (const seed of seeds) for (const level of [1, 2, 8, 99, 0, 255]) {
  const o = original(seed, level), p = P.rofBuild(seed, level);
  cases++;
  if (o.seed !== p.seed) fail('seed', seed, 'level', level, 'seed after', o.seed, p.seed);
  for (let i = 0; i < 256; i++) if (o.map[i] !== p.map[i]) { fail('seed', seed, 'level', level, 'point', i, o.map[i], p.map[i]); break; }
}
console.log('landscape: ' + cases + ' seeds and levels against the game\'s code');
if (cases !== 3666) fail('the caption says 3,666 cases, the test ran', cases);

// ---- the numbers the copy gives
function linear(map) {                               // the digger's counting: one row of 256 points
  const seen = new Uint8Array(256); let n = 0;
  for (let i = 0; i < 256; i++) {
    if (map[i] & 0x80 || seen[i]) continue;
    n++; const todo = [i]; seen[i] = 1;
    while (todo.length) { const k = todo.pop(); for (const j of [(k + 1) & 255, (k + 255) & 255, (k + 16) & 255, (k + 240) & 255]) if (!(map[j] & 0x80) && !seen[j]) { seen[j] = 1; todo.push(j); } }
  }
  return n;
}
let maps = 0, one = 0, most = 0, least = 999, top = 0, edges = 0, noEdge = 0, split = 0, linOne = 0, flat = 0;
for (let seed = 0; seed < 65536; seed += 7) {
  const b = P.rofBuild(seed, 5), n = P.rofNetworks(b.map).count, e = b.steps.filter(P.rofOverEdge).length;
  const v = b.map.filter(x => !(x & 0x80)).length;
  maps++; if (n === 1) one++; else split++; most = Math.max(most, n);
  least = Math.min(least, v); top = Math.max(top, v); edges += e; if (!e) noEdge++;
  if (b.flat) flat++; else if (linear(b.map) === 1) linOne++;
}
const noFlat = maps - flat;
console.log('maps ' + maps + ', one network ' + one + ', split ' + split + ' (up to ' + most + '), valley ' + least + '-' + top +
  ', digs over the edge ' + (edges / maps).toFixed(2) + ' a map, joined in the digger\'s counting ' + linOne + ' of ' + noFlat + ' without a plain');
if (maps !== 9363 || one !== 5910) fail('maps and one network', maps, one);
if (Math.round(split * 100 / maps) !== 37) fail('37 % split', split, maps);
if (most !== 7) fail('up to seven networks', most);
if (least !== 129 || top !== 180) fail('129 to 180 valley points', least, top);
if (noEdge) fail('maps with no dig over the edge', noEdge);
if ((edges / maps).toFixed(1) !== '4.5') fail('4.5 digs over the edge', edges / maps);
if (linOne !== noFlat) fail('every valley joined in the digger\'s counting', linOne, noFlat);
const page = g.read('how-it-works.html');
for (const words of ['3,666 seeds', '129 to 180', '4.5 on average, over 9,363 seeds', 'In 37 % of maps', 'two to seven separate networks']) {
  if (!page.includes(words)) fail('the page no longer says', words);
}

// ---- the levels table against the game's code
const SCRATCH = 0xC000;                               // under the I/O area's code, not used by these runs
function fragment(m, from, to, ret) {                 // the game's bytes from..to copied, RTS at ret
  for (let a = from; a <= to; a++) m[SCRATCH + a - from] = L.ram[a];
  m[SCRATCH + ret - from] = 0x60;
}
let rows = 0;
for (let level = 1; level <= 99; level++) {
  const m = L.ram.slice(); m[0x68] = level;
  new CPU(m, { port: 0x35, io }).call(0x207C, regs);
  const p = rofLevel(level);
  if (m[0x0F62] !== p.quota) fail('level', level, 'quota', m[0x0F62], p.quota);
  if (m[0x0F67] !== p.guns) fail('level', level, 'guns', m[0x0F67], p.guns);
  if (m[0x0F6B] !== p.disguise) fail('level', level, 'disguise', m[0x0F6B], p.disguise);
  // jaggi_attack's blows: the low two bits of random_next plus $0F6A, 0 when negative, plus 1
  const blows = [];
  for (let r = 0; r < 4; r++) {
    const k = m.slice();
    k[SCRATCH] = 0xA9; k[SCRATCH + 1] = r;            // LDA #r in place of JSR random_next / AND #3
    for (let a = 0xEB19; a <= 0xEB25; a++) k[SCRATCH + 2 + a - 0xEB19] = L.ram[a];
    k[SCRATCH + 2 + 0xEB26 - 0xEB19] = 0x60;
    new CPU(k, { port: 0x35, io }).call(SCRATCH, regs);
    blows.push(k[0x1217]);
  }
  if (Math.min(...blows) !== p.blows[0] || Math.max(...blows) !== p.blows[1]) fail('level', level, 'blows', blows, p.blows);
  // landed_systems_off's colour for a Jaggi: Y = 1 (white) or 5 (green), for every random byte $10
  for (let r = 0; r < 256; r++) {
    const k = m.slice();
    k[0x0A1F] = 0x33; k[0x0433] = 0x80; k[0x10] = r;
    fragment(k, 0xC3F6, 0xC41F, 0xC420);
    let y = -1;
    new CPU(k, { port: 0x35, io }).call(SCRATCH, regs, { hooks: { [SCRATCH + 0xC420 - 0xC3F6]: c => { y = c.y; } } });
    const white = r > p.disguise;
    if (y !== (white ? 1 : 5)) { fail('level', level, 'random', r, 'colour', y, 'page', white ? 'white' : 'green'); break; }
  }
  rows++;
}
console.log('levels: ' + rows + ' levels against set_level_rules, jaggi_attack and landed_systems_off');
if (bad) { console.log(bad + ' failure(s)'); process.exit(1); }
console.log('ok');
