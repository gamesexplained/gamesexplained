'use strict';
// Checks what the pages' demonstrations rest on (port/page/lab.js, the port run without a clock):
// - the city of every level, built step by step by lab.build(), equal cell for cell to the one the
//   game's own code builds from the same record and the same random numbers, on kit/cpu's 6502, over
//   the steps before the ship arrives and 60 more;
// - levels 30 and 86: a ship flown at the wall that never breaks gets through only over the false
//   starcells in it, and is destroyed everywhere else;
// - a two-hit brick takes three shots from a new heading and then two, a six-hit one seven, and five
//   hits on a six-hit brick break a two-hit one at the next;
// - level 128's third worker keeps its line with the interrupt vector's byte as its turns;
// - on every darkcell level the starcells lie on the map as characters $5D to $65, which are blank,
//   and the ship takes one by touching it; on the others they are $C0 to $C8. The third colour of a
//   level's characters is white, and purple on a darkcell level;
// - bit 4 of the flags, which swings the cells' turning, is off in all 128 levels;
// - sound effects 5 and 6: absent from every table and every instruction that asks for an effect.
//   node games/c64/hunters-moon/test_lab.js
const assert = require('assert'), path = require('path');
const ROOT = path.resolve(__dirname, '..', '..', '..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const g = game(__dirname);
g.lib('c64');
const { CPU } = require(path.join(ROOT, 'kit/cpu/cpu6502.js'));
require('./port/test/port.js').loadPort();
require('./port/page/lab.js');
const L = g.listing(), ram = L.ram, Lab = globalThis.HunterLab, N = globalThis.HunterNames;
const noise = () => { let s = 1; return () => { s = Math.imul(s, 1103515245) + 12345 & 0x7FFFFFFF; return s >> 16 & 255; }; };

// ---- the cities
let cells = 0;
for (let n = 0; n < 128; n++) {
  // the lab's own set-up draws random numbers too: the game's code starts from the same place
  const both = noise(), rnd = noise();
  let at = 0;
  const a = Lab.create({ ram, random: () => { at++; return both(); } });
  a.level(n, { grow: true });
  for (let i = 0; i < at; i++) rnd();
  const mem = a.M.slice(), cpu = new CPU(mem, { port: 0x35, io: { read: r => { if (r === 0xD41B) return rnd(); throw new Error('read $' + r.toString(16)); }, write() {} } });
  for (let k = 0; k < ram[0xE000 + 64 * n + 6] + 60; k++) {
    a.build();
    mem[N.erase_done] = 0;
    for (const f of ['cells_erase', 'workers', 'cells_place']) cpu.call(L.sym(f), {}, { maxSteps: 1e6 });
  }
  for (let i = 0xA000; i < 0xC000; i++) { cells++; if (a.M[i] !== mem[i]) assert.fail(`level ${n + 1}: map cell ${i.toString(16)} is ${a.M[i]}, the game's ${mem[i]}`); }
}
console.log(`ok: the cities of all 128 levels, ${cells} map cells`);

// ---- the walls with a door in them. The ship is put five cells from a wall, heading for it
function fly(level, heading, col, row, wait) {
  const lab = Lab.create({ ram, random: () => 128 }), M = lab.M, dx = heading === 3 ? 1 : 0, dy = heading === 1 ? -1 : 0;
  lab.level(level - 1);
  M[N.shield_on] = 0xFF;                               // so that spores do not decide it
  for (let i = 0; i < wait; i++) lab.frame();
  for (const a of [N.view_col, N.next_x, N.prev_x, N.prev2_x]) M[a] = col - 5 * dx - 19 & 127;
  for (const a of [N.view_row, N.next_y, N.prev_y, N.prev2_y]) M[a] = row - 5 * dy - 14 & 63;
  M[N.heading] = heading; lab.P.ship_frames(2 * heading); M[N.stopped] = 0xFF; M[N.ship_lost] = M[N.exploding] = 0;
  lab.P.render_to(0x7000); lab.P.render_to(0x7400);
  let over = false;
  const push = heading === 1 ? 0x1E : 0x17;
  for (let i = 0; i < 120; i++) {
    lab.stick = i < 4 ? push & 0x0F : push;            // fire held, so that it leaves at full speed
    lab.frame();
    const c = M[N.prev2_x] + 19 & 127, r = M[N.prev2_y] + 14 & 63, v = M[0xA000 + 64 * c + r];
    if (v >= 0xC0 && v < 0xC9) over = true;
    if (M[N.exploding] & 0x80) return 'destroyed';
    if ((((c - col) * dx + (r - row) * dy + 96) % 64) - 32 >= 3) return over ? 'over a false starcell' : 'through the wall';
  }
  return 'nowhere';
}
for (const [level, heading, spots] of [[86, 1, [...Array(60).keys()].map(c => [c, 13])], [30, 3, [27, 28, 29, 30, 31, 32, 33, 34].map(r => [46, r])]]) {
  const n = {};
  for (const [c, r] of spots) for (let wait = 0; wait < 600; wait += level === 86 ? 40 : 10) { const k = fly(level, heading, c, r, wait); n[k] = (n[k] || 0) + 1; }
  console.log(`level ${level}:`, JSON.stringify(n));
  assert.ok(n['over a false starcell'] > 20 && n.destroyed > 20 && !n['through the wall'] && !n.nowhere, 'level ' + level);
}

// ---- the hard bricks
{
  const lab = Lab.create({ ram }), { M, P } = lab;
  lab.level(0);
  const shots = (heading, need) => { M[N.heading] = heading; for (let n = 1; n < 20; n++) { M[N.brick_broken] = 0; P.shot_tough(need); if (M[N.brick_broken] & 0x80) return n; } return 0; };
  M[N.tough_heading] = 0xFF;
  assert.deepStrictEqual([shots(3, 2), shots(3, 2), shots(4, 2), shots(4, 6), shots(5, 6)], [3, 2, 3, 6, 7]);
  for (let i = 0; i < 5; i++) P.shot_tough(6);
  assert.strictEqual(shots(5, 2), 1);
  console.log('ok: the hard bricks');
}

// ---- level 128's third worker, whose turns are the low byte of the NMI vector
{
  const path_ = turns => { const lab = Lab.create({ ram }); lab.M[0xFFFA] = turns; lab.level(127, { grow: true }); const p = []; for (let i = 0; i < 255; i++) { lab.build(); p.push([lab.M[N.lvl_worker_cols + 2], lab.M[N.lvl_worker_rows + 2]].join()); } return p.join(' '); };
  assert.strictEqual(path_(0xF8), path_(0x00));
  assert.notStrictEqual(path_(0xF8), path_(0x11));
  console.log('ok: level 128, whose third worker never turns');
}

// ---- the switch no level sets
for (let n = 0; n < 128; n++) assert.ok(!(ram[0xE000 + 64 * n + 5] & 0x10));

// ---- the darkcells
{
  const hidden = [];
  let dark = 0, seen = 0;
  for (let n = 0; n < 128; n++) {
    const lab = Lab.create({ ram }), M = lab.M, rec = k => ram[0xE000 + 64 * n + k], isDark = !!(rec(5) & 0x40);
    lab.level(n); lab.safe = true;
    // the starcells lie whole on the map, but where bricks go over them
    const first = isDark ? 0x5D : 0xC0;
    let whole = false;
    for (let i = 0; i < 160 && !whole; i++) {
      lab.frame();
      for (let k = 0; k <= rec(7); k++) whole = whole || [0, 1, 2, 3, 4, 5, 6, 7, 8].every(i => M[0xA000 + 64 * (rec(8 + k) - 1 + i % 3 & 127) + (rec(12 + k) - 1 + (i / 3 | 0) & 63)] === first + i);
    }
    if (whole) seen++; else hidden.push(n + 1);
    assert.strictEqual(lab.colour[500] & 7, isDark ? 4 : 1, 'the third colour of level ' + (n + 1));
    if (!isDark) continue;
    dark++;
    assert.ok(M.subarray(0x7800 + 8 * 0x5D, 0x7800 + 8 * 0x66).every(v => v === 0), 'blank');
    for (const a of [N.view_col, N.next_x, N.prev_x, N.prev2_x]) M[a] = rec(8) - 19 & 127;
    for (const a of [N.view_row, N.next_y, N.prev_y, N.prev2_y]) M[a] = rec(12) - 14 & 63;
    for (let i = 0; i < 20; i++) lab.frame();
    assert.ok(M[N.starcell_taken] & 0x80, 'taken on level ' + (n + 1));
  }
  assert.strictEqual(dark, 19); assert.ok(seen > 120, hidden.join());
  console.log('ok: the darkcells of 19 levels; starcells under bricks on levels ' + (hidden.join(', ') || 'none'));
}

// ---- effects 5 and 6. Every write to the three request bytes is an instruction that names one (or
// the first with an index), and takes its value from the instruction before it or from these tables
{
  const asked = new Set([...ram.subarray(N.note_sounds, N.note_sounds + 8), ...ram.subarray(N.gate_sound_v2, N.gate_sound_v2 + 11), ...ram.subarray(N.gate_sound_v3, N.gate_sound_v3 + 11)]);
  assert.ok(!asked.has(5) && !asked.has(6));
  const fs = require('fs'), src = fs.readdirSync(path.join(__dirname, 'port/src')).filter(f => f.startsWith('g-')).map(f => fs.readFileSync(path.join(__dirname, 'port/src', f), 'utf8')).join('\n');
  let sites = 0;
  for (const m of src.matchAll(/P?\.?\breq\(([^)]*)\)|sfx_request(?:_[23])?(?:\]| *,) *=? *([^;)]+)/g)) {
    sites++;
    for (const v of (m[1] || m[2] || '').split(',').map(x => x.trim())) if (/^(0x[0-9A-F]+|\d+)$/i.test(v)) assert.ok(![5, 6].includes(Number(v)), m[0]);
  }
  assert.ok(sites > 20, 'the requests are found');
  console.log(`ok: effects 5 and 6 at none of ${sites} requests`);
}
