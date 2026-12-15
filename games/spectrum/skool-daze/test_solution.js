'use strict';
// The Solution page held to the game, on a clean checkout, from the committed listing's bytes:
// 1. Its list of battles is Mr Creak's question table at $E2F0 (21 records of 24 bytes, the year
//    then the name, each half ending at a 0), every year and name.
// 2. Its table of shields is the skool's map: a shield is a cell on map row 2, 8 or 14 whose colour
//    byte ($9880 + 256 x row + column) has an ink and a paper that are both not black (hit_shield).
// 3. The places it names are the game's: the headmaster's study ends at column 7 and the staffroom
//    at column 9 in the rooms tables ($7790, $779C), and the safe is at row $A1, column $0A in
//    jump_reach ($F726).
// 4. Its helper lists each order of the last three letters once, Mr Wacker's letter first, three to
//    a round.
//   node games/spectrum/skool-daze/test_solution.js
const path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const g = game(__dirname);
const L = g.listing();
const page = g.read('solution.html');
let fails = 0;
const fail = (...w) => { fails++; console.log('FAIL', ...w); };
const text = (a, n) => { let s = ''; for (let i = 0; i < n && L.ram[a + i]; i++) s += String.fromCharCode(L.ram[a + i]); return s; };

// 1. the battles
{
  const m = /const BATTLES = (\[[\s\S]*?\]\]);/.exec(page);
  const have = m ? Function('return ' + m[1])() : [];
  const want = [];
  for (let i = 0; i < 21; i++) want.push([text(0xE2F0 + 24 * i, 12), text(0xE2F0 + 24 * i + 12, 12)]);
  if (JSON.stringify(have) !== JSON.stringify(want)) fail('the battles differ from the table at $E2F0:', JSON.stringify(have), 'v', JSON.stringify(want));
  else console.log('the battles: all 21 years and names as the table at $E2F0 has them');
}

// 2. the shields, floor by floor
{
  const rows = [...page.matchAll(/<tr><td>(Top|Middle|Bottom)<\/td><td>([\d, ]+)<\/td><td>(\d+)<\/td>/g)];
  const FLOOR = { Top: [2, 100], Middle: [8, 200], Bottom: [14, 400] };
  let n = 0;
  for (const [, floor, cols, pts] of rows) {
    const [row, points] = FLOOR[floor];
    const want = [];
    for (let c = 0; c < 96; c++) { const a = L.ram[(0x98 + row) << 8 | 0x80 | c]; if ((a & 7) && (a & 0x38)) want.push(c); }
    if (cols.split(', ').join(',') !== want.join(',')) fail('the ' + floor + ' floor\'s shields: the page has ' + cols + ', the map ' + want.join(', '));
    if (+pts !== points) fail('the ' + floor + ' floor\'s shields: the page says ' + pts + ' points, the panel shows ' + points);
    n += want.length;
  }
  if (rows.length !== 3 || n !== 15) fail('the shields table: ' + rows.length + ' floors and ' + n + ' shields');
  else console.log('the shields: the 15 of the skool\'s map, at the columns the page gives');
}

// 3. the study, the staffroom and the safe
{
  const firstOf = (at, room) => { let a = at; while (L.ram[a + 1] !== room) a += 2; return L.ram[a] - 1; };
  const study = firstOf(0x7790, 0), staff = firstOf(0x779C, 0);
  if (study !== 7 || !/study, which runs from column 0 to column 7/.test(page)) fail('the head\'s study ends at column ' + study);
  if (staff !== 9) fail('the staffroom ends at column ' + staff);
  const b = L.bytes(0xF72F, 7);
  if (b[0] !== 0xFE || b[1] !== 0xA1 || b[4] !== 0xFE || b[5] !== 0x0A) fail('jump_reach no longer tests row $A1, column $0A');
  if (!/middle floor at column 10, one column past the end of the staffroom/.test(page)) fail('the page does not place the safe at column 10');
  if (!fails) console.log('the places: the study to column ' + study + ', the staffroom to column ' + staff + ', the safe at column 10');
}

// 4. the helper's orders
{
  const m = /function orders\(rest\) \{[\s\S]*?\n\}/.exec(page);
  const orders = Function(m[0] + '\nreturn orders;')();
  const all = orders(['R', 'T', 'C']).map(o => 'K' + o.join(''));
  if (new Set(all).size !== 6 || all.some(s => s[0] !== 'K')) fail('the helper\'s orders: ' + all.join(' '));
  else console.log('the helper: six orders of the last three letters, Mr Wacker\'s first');
}

console.log(fails ? 'FAIL: ' + fails : 'ok');
process.exitCode = fails ? 1 : 0;
