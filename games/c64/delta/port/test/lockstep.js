'use strict';
// The whole port beside the game (kit/c64/lockstep.js), from the entry at $1770: title,
// demonstration, games, high scores and all. The main loop goes round once a frame, and each time
// all of RAM is compared (but the processor port and the stack), with colour RAM and the registers
// written to the video chip and the SID.
//   node port/test/lockstep.js [frames, default 8000] [kind, or all] [seeds, default 1]
// kind is a player of lib.js, or one of the forced sessions below. A forced session changes the
// same bytes of the game's memory and the port's at the start of a frame, to reach what random play
// seldom does. SEEN=<file> writes a byte for each address, 1 where the game ran an instruction.
const path = require('path');
const lib = require('./lib.js');
const { Lockstep, describe } = require(path.join(lib.REPO, 'kit/c64/lockstep.js'));
const { loadPort } = require('./port.js');
const { V } = lib;

const alive = M => M[V.IN_STAGE] && !M[V.GAME_OVER] && !M[V.LAUNCH] && !M[V.SHIP_HIT] && !M[V.STAGE_START] && !M[V.DEATH] && !M[V.RESTART] && !M[V.CLEARED];
// the ship put on the enemy in slot x, where it could fly: lines $36 to $DE, eight at a time
function shipOn(x, poke, M) {
  const y = 0x36 + (M[V.Y + x] - 0x32 & 0xF8);
  if (!M[V.ALIVE + x] || M[V.Y + x] < 0x36 || y > 0xDE) return;
  poke(V.X, M[V.X + x]); poke(V.XHI, M[V.XHI + x]); poke(V.Y, y); poke(V.MOVE_UP, 0); poke(V.MOVE_DOWN, 0);
}
// a place in the stage's list just before a group that sends its enemies one after another
function singleGroup(M, r) {
  const list = M[0x808A] << 8, at = [];
  for (let i = 2; i < 250; i++) if (M[0xAB04 + 8 * M[list + i]] & 0x38) at.push(i - 2);
  return at[r(at.length)];
}
const FORCED = {
  // every weapon owned, lives that never run out, and a stage cleared every few hundred frames: all
  // 32 stages, the ending, and the second and third time round
  armed(n, poke, M, r) {
    if (!alive(M)) return;
    poke(V.LIVES, 5);
    if (n % 40 === 0) for (let i = 0; i < 7; i++) if (r(4)) poke(V.OWNED + i, i === 0 ? r(4) : i === 1 ? r(3) : 1);
    if (n % 50 === 0) poke(V.SHIELD_LEFT, 1 + r(3));
    if (n % 400 === 399) poke(V.CLEARED, 1);
  },
  // the same in stages played for longer
  stages(n, poke, M, r) {
    if (!alive(M)) return;
    poke(V.LIVES, 5);
    if (n % 300 === 0) { poke(V.OWNED + r(7), 1); poke(V.SHIELD_LEFT, 3); }
    if (n % 1800 === 1799) poke(V.CLEARED, 1);
  },
  // money in the shop, and the ship on one of its icons
  shop(n, poke, M, r) {
    if (!alive(M)) return;
    poke(V.LIVES, 5);
    if (n % 200 === 0) poke(V.CREDITS, r(12));
    if (M[V.SHOP] && n % 40 === 0) { const x = 1 + r(7); shipOn(x, poke, M); }
    if (n % 2000 === 1999) poke(V.CLEARED, 1);
  },
  // groups shot to the last enemy, which earn a credit or cost one
  sharp(n, poke, M, r) {
    if (!alive(M)) return;
    poke(V.LIVES, 5);
    if (n % 5 === 0) { const x = 1 + r(7); if (M[V.ALIVE + x] && !M[V.EXPLODING + x] && M[V.HITS_LEFT + x] !== 0xFF && M[V.XHI + x] === 0 && M[V.X + x] > 0x40) poke(V.HITS_LEFT + x, 1 + r(2)), poke(V.SHOT + x, 1); }
    if (n % 1500 === 1499) poke(V.CLEARED, 1);
  },
  // the last stage and its boss
  boss(n, poke, M, r) { if (alive(M) && M[V.STAGE] < 30) { poke(V.STAGE, 30); poke(V.CLEARED, 1); } FORCED.late(n, poke, M, r); },
  // the last groups of each stage
  late(n, poke, M, r) {
    if (!alive(M)) return;
    poke(V.LIVES, 5);
    if (n % 60 === 0) { poke(V.OWNED + r(7), 1); poke(V.SHIELD_LEFT, 3); }
    if (n % 12 === 0) for (let x = 1; x < 8; x++) if (M[V.ALIVE + x] && !M[V.EXPLODING + x] && M[V.HITS_LEFT + x] !== 0xFF && r(3)) poke(V.SHOT + x, 1);
  },
  // the last life lost with a score for the table
  names(n, poke, M, r) {
    if (alive(M) && n % 300 === 299) { for (let i = 1; i < 6; i++) poke(V.SCORE + i, r(10)); poke(V.LIVES, 1); poke(V.SHIP_HIT, 1); }
  },
  pairs(n, poke, M, r) { FORCED.names(n, poke, M, r); if (alive(M) && n % 700 === 650) poke(V.LIVES, 2); },
  // the last wave's group on its own ($6E), where the boss follows the ship and fires bullets
  last(n, poke, M, r) {
    if (!alive(M)) return;
    poke(V.LIVES, 5); poke(V.SHIP_HIT, 0);
    if (M[V.STAGE] !== 31) { poke(V.STAGE, 30); poke(V.CLEARED, 1); return; }
    if (n % 7 === 0 && M[V.CAN_AIM + 1]) for (let x = 1; x < 8; x++) poke(V.MAY_FIRE + x, 0x40);
    if (n % 3 === 0 && M[V.WAVE_NOW] !== 0x6E) for (let x = 1; x < 8; x++) if (M[V.ALIVE + x] && !M[V.EXPLODING + x]) { if (M[V.HITS_LEFT + x] !== 0xFF) poke(V.HITS_LEFT + x, 1); poke(V.SHOT + x, 1); }
  },
  // stage 32 cleared, the stages gone round again, a group that costs a credit, and the game given up
  // from the pause
  ending(n, poke, M, r) {
    if (!alive(M)) return;
    poke(V.LIVES, 5);
    if (n < 700) { poke(V.STAGE, M[V.STAGE] === 0 ? 0x15 : 31); poke(V.CLEARED, 1); return; }
    if (n % 40 === 0) { poke(V.ESCAPED, 0); poke(V.EARNS, 0); poke(V.COSTS, 1); if (!M[V.PAYING]) poke(V.CREDITS, 3); poke(V.WHOLE_WAVE, 0); poke(V.GONE, 7); poke(V.WAVE_WAIT, 0); }
    if (n % 400 === 399) poke(V.PAUSED, 1);
    if (n > 1500 && n % 700 < 5) { for (let i = 1; i < 6; i++) poke(V.SCORE + i, 0); poke(V.LIVES, 1); poke(V.SHIP_HIT, 1); }   // the last life, and no score for the table
  },
  // enemies that aim, wherever they are met
  aimed(n, poke, M, r) {
    if (!alive(M)) return;
    poke(V.LIVES, 5);
    if (n % 5 === 0) for (let x = 1; x < 8; x++) if (M[V.ALIVE + x]) { poke(V.CAN_AIM + x, 2 + r(4)); poke(V.MAY_FIRE + x, 0x40); }
    if (n % 40 === 0) poke(V.OWNED + 4, r(2));
    if (n % 97 === 0) poke(V.WAVE_NOW, 0x6E);
    if (n % 900 === 899) poke(V.CLEARED, 1);
  },
  // bullets in the air, seven at a time, every way they go
  bullets(n, poke, M, r) {
    if (!alive(M)) return;
    poke(V.LIVES, 5); poke(V.OWNED + 6, 1); poke(V.SHIELD_LEFT, 3);
    poke(V.CAN_AIM + 1, n >> 9 & 1); poke(V.CAN_AIM + 2, 1);
    for (let x = 1; x < 8; x++) { if (M[V.ALIVE + x]) poke(V.MAY_FIRE + x, 0x40); }
    if (n % 3 === 0) poke(V.RANDOM, 1 + r(120));
    if (n % 50 === 0) poke(V.OWNED + 4, r(2));
    if (n % 64 < 32 && n % 8 === 0) poke(V.IN_FLIGHT, r(3) ? 0 : 0x24);
    if (n % 41 === 0) for (let i = 0; i < 7; i++) if (r(3) === 0) { poke(V.BULLET_DX + i, [0, 1, 255][r(3)]); poke(V.BULLET_DY + i, [0, 1, 255][r(3)]); }
    if (n % 77 === 0) { poke(V.SHOT_DX, r(2) ? 0 : 0x20 + r(0xC0)); poke(V.BOMB_DX, r(256)); }
    if (n % 1500 === 1499) poke(V.CLEARED, 1);
  },
  // icons bought and running out, one after another
  icons(n, poke, M, r) {
    if (!alive(M)) return;
    poke(V.LIVES, 5);
    if (!M[V.BLINKS] && n % 50 === 0) { poke(V.BLINK_ICON, r(7)); poke(V.BLINKS, 0x0E); poke(V.TOUCHED + 1 + r(7), 1); }
    if (n % 11 === 0) { const y = 1 + r(7); if (M[0x0F36 + y] > 2) poke(0x0F36 + y, 2); if (M[0x0F2F + y] > 3) poke(0x0F2F + y, 1 + r(3)); }
  },
  // the wave list's rarer groups: spawned one after another, changing shape when shot
  odd(n, poke, M, r) {
    if (!alive(M)) return;
    poke(V.LIVES, 5);
    if (n % 150 === 0) poke(V.WAVE, r(2) ? singleGroup(M, r) : r(100));
    if (n % 120 === 0) poke(V.SPAWNER, 0);
    if (n % 9 === 0) { const x = 1 + r(7); if (M[V.ALIVE + x] && !M[V.EXPLODING + x] && M[V.HITS_LEFT + x] !== 0xFF) { poke(V.HITS_LEFT + x, 1); poke(V.SHOT + x, 1); poke(V.CHANGES + x, r(2)); } }
    if (n % 33 === 0) poke(V.POINTS + 1 + r(7), [100, 60, 5, 25][r(4)]);
    if (n % 600 === 599) poke(V.CLEARED, 1);
  },
  // groups that send their enemies one after another, the shots at their most, and the music's stop,
  // which none of the game's tunes asks for
  singles(n, poke, M, r) {
    if (n % 500 === 250) poke(0xC32E, 0xC0);
    if (n % 500 === 300) poke(V.TUNE, 1 + r(13));
    if (!alive(M)) return;
    poke(V.LIVES, 5);
    if (n % 200 === 0 && M[V.GONE]) { poke(V.SPAWNER, 2); poke(V.TO_COME, 0); poke(V.SPAWNED, r(4)); }
    if (n % 300 === 0) poke(V.WAVE, singleGroup(M, r));
    if (n % 60 === 0) poke(0x90AE, 1 + r(8));
    if (n % 70 === 0) poke(V.SHIELD_LEFT, 1 + r(3));
    if (n % 31 === 0) { poke(0x0F70, r(7)); if (r(2)) poke(0x0F79, 1); }
  },
  // the icons that go round (speed and fire rate), the shield bought, and names on the keys
  bought(n, poke, M, r) {
    // a game that ends in the shop with credits in hand leaves them to wrap below 0, and the next shop
    // then crashes the C64 (facts.md): not here
    if (M[V.GAME_OVER] || M[V.NAME_ENTRY]) { poke(V.CREDITS, 0); poke(V.PAYING, 0); poke(V.SHOP, 0); poke(V.SHOP_LAST, 0); }
    if (n % 900 === 899 && alive(M) && !M[V.PAYING]) { for (let i = 1; i < 6; i++) poke(V.SCORE + i, r(10)); poke(V.CREDITS, 0); poke(V.LIVES, 1); poke(V.SHIP_HIT, 1); return; }
    if (!alive(M)) return;
    if (!M[V.BLINKS] && n % 40 === 0) { const y = r(2); poke(V.BLINK_ICON, y); poke(V.OWNED + y, y ? 2 : 3); poke(V.BLINKS, 1 + r(3)); }
    if (n % 300 === 0) poke(V.CREDITS, 7);
    if (M[V.SHOP] && n % 9 === 0) shipOn(7, poke, M);
    if (n % 600 === 599 && !M[V.PAYING]) poke(V.CREDITS, 0);
  },
  // two players sent on through the stages with rows of hazards, and killed there
  turns(n, poke, M, r) {
    if (!alive(M)) return;
    if (n % 200 === 199) poke(V.CLEARED, 1); else if (n % 330 === 329) poke(V.SHIP_HIT, 1);
    if (n % 100 === 0) { poke(V.LIVES, 3); poke(V.OTHER_LIVES, 3); poke(V.LOOPS, r(4)); }
  },
  // the same in a stage with hazards at the top and the bottom
  rows(n, poke, M, r) { if (alive(M) && M[V.ROWS] !== 2) { poke(V.LIVES, 5); if (n % 100 === 99) poke(V.CLEARED, 1); } else { if (alive(M) && n % 300 === 1) poke(V.SHOT_ON, 1); FORCED.names(n, poke, M, r); } },
  // scores that pass each extra life
  rich(n, poke, M, r) { if (alive(M)) { if (n % 1000 === 0) { poke(0x43F0, 9); poke(V.SCORE + 2, 9); } if (n % 90 === 0) poke(V.PENDING + 2 + r(5), r(100)); if (n % 500 === 0) poke(V.LIVES, 9); } },
};
const KIND = { armed: 'one', stages: 'one', shop: 'one', sharp: 'music', boss: 'one', late: 'keys', names: 'one', pairs: 'two', rows: 'one', rich: 'one', last: 'one', ending: 'one', aimed: 'one', bullets: 'one', icons: 'music', odd: 'one', singles: 'music', bought: 'keys', turns: 'two' };
const KINDS = ['idle', 'poke', 'one', 'two', 'keys', 'music', ...Object.keys(FORCED)];

function run(o) {
  const F = o.port || loadPort();                  // port: the one a page carries (../../test_play.js)
  const m = lib.boot();
  if (o.seen) { const st = m.cpu.step; m.cpu.step = function () { o.seen[this.pc] = 1; return st.apply(this, arguments); }; }
  if (o.prepare) o.prepare(m);                     // for the pacing (../scripts/time-routines.js)
  const P = F.makePort(new Uint8Array(65536), {});
  const used = new Set();
  for (const k of Object.keys(P)) if (typeof P[k] === 'function' && /_/.test(k)) { const f = P[k]; P[k] = function (...a) { used.add(k); if (o.count) o.count(k); return f.apply(this, a); }; }
  const play = lib.player(KIND[o.kind] || o.kind, o.seed || 1), v = lib.view(m), r = lib.rng((o.seed || 1) * 31 + 7);
  const ls = new Lockstep({ machine: m, port: P, program: Q => Q.main(), entry: lib.START, checkpoints: F.CHECKPOINTS, irqs: { 0x1800: () => P.irq_handler() }, irqBytes: F.IRQ_BYTES,
    compare: [[2, 0xFF], [0x200, 0xFFFF]], chips: ['colour', 'vic', 'sid'], timing: o.timing ? st => o.timing(st, P, m) : undefined });
  const res = ls.run({ passes: 1e9, stopOnDiff: true, onPass: (n, mm) => {
    if (o.onPass) o.onPass(n, mm, ls);
    if (FORCED[o.kind]) FORCED[o.kind](n, (a, x) => { mm.ram[a] = x; P.M[a] = x; }, mm.ram, r);
    play(v);
    if (mm.frames >= o.frames) ls.stopped = true;
  } });
  return { res, m, P, used, F };
}

if (require.main === module) {
  const frames = +(process.argv[2] || 8000), want = process.argv[3] || 'all', seeds = +(process.argv[4] || 1);
  const seen = new Uint8Array(65536), used = new Set();
  let ok = 0, n = 0, all = null;
  for (const kind of want === 'all' ? KINDS : want.split(',')) for (let seed = 1; seed <= seeds; seed++) {
    n++;
    let out;
    try { out = run({ kind, seed, frames, seen: process.env.SEEN ? seen : null }); } catch (e) { console.log(kind + ' ' + seed + ': ' + (e.stack || e.message).split('\n').slice(0, 9).join('\n  ')); continue; }
    all = out; for (const u of out.used) used.add(u);
    console.log(kind + ' ' + seed + ': ' + describe(out.res).split('\n').join('\n  ') + '; ' + out.m.frames + ' frames, stage ' + (out.m.ram[V.STAGE] + 1) + ', loops ' + out.m.ram[V.LOOPS]);
    if (out.res.ok) ok++;
  }
  if (all) { const left = Object.keys(all.P).filter(k => typeof all.P[k] === 'function' && /_/.test(k) && !used.has(k)); console.log('not run: ' + (left.join(' ') || 'none')); }
  if (process.env.SEEN) require('fs').writeFileSync(process.env.SEEN, Buffer.from(seen));
  console.log(ok + '/' + n + ' sessions in step');
  process.exitCode = ok === n ? 0 : 1;
}
module.exports = { run, KINDS, FORCED, KIND };
