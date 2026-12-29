'use strict';
// The demonstrations on the How it works, Levels, Graphics, Controls and Discoveries tabs, on a clean
// checkout: reference/delta-port.js (the port in a scene, port/page/scene.js) and
// reference/delta-demos.js, run in node as the pages load them, beside the game's own code on the
// kit's C64 (port/test/lib.js).
// - delta-port.js is what port/scripts/build-scenes.js makes of the port.
// - The recorded game of the crash (Discoveries), given to the scene and to the C64 with the same
//   stick on every frame: the sprites, the lives, the credits and the state of the fire are the same
//   on each frame from the start of the game to its end, a minute later, the pictures are the same
//   but for a few lines, both begin the next game with 239 credits, and the C64 stops in its shop.
// - What the pages say of the game: the loop the random numbers run in, which weapons bring the
//   bombs, that a wave with a weak enemy goes with it, that a wave's cost is taken when it is shot
//   to the last, where a bomb is sent, that a tap moves the ship eight pixels, the flights to the
//   shop's icons, the end of the game, and the numbers in the wear table.
// - The attack waves of stage 29, recorded again from the port, are the ones the Levels tab plays
//   (port/scripts/record-waves.js, which with --check does the same for every stage).
//   node games/c64/delta/test_pages.js
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const g = game(__dirname);
globalThis.window = globalThis;
g.lib('c64', 'collide');
require('./reference/delta-port.js');
require('./reference/delta-demos.js');
const { DeltaScene, DeltaDemos: D, C64 } = globalThis;
const lib = require('./port/test/lib.js'), ram = lib.memory(), V = globalThis.DeltaVars;
let fails = 0;
const T0 = Date.now(), check = (ok, what) => { if (!ok) fails++; console.log((ok ? 'ok   ' : 'FAIL ') + what + ' (' + ((Date.now() - T0) / 1000).toFixed(0) + ' s)'); };

check(fs.readFileSync(path.join(__dirname, 'reference/delta-port.js'), 'utf8') === require('./port/scripts/build-scenes.js').make(), 'reference/delta-port.js is what port/ makes');

// ---- the recorded game, in the scene and on the C64
{
  const joy = D.unpack(D.crash.joy), s = DeltaScene.create(ram), m = lib.boot(), rec = m.screen();
  // both compared where the band at line $F9 begins
  const S = new Uint8Array(65536), band = s.P.irq_band_frame_top;
  let first = 0, last = m.line, crashed = '', over = 0, n = 0, begin = [0, 0], end = 0;
  s.P.irq_band_frame_top = () => { S.set(s.M); return band(); };
  const c64 = () => { for (let wrapped = false; ;) { m.runCycles(40); const l = m.line; if (l < last) wrapped = true; last = l; if (wrapped && l >= 200 && ((m.ram[V.BAND] === 0xA0 && !m.depth) || l >= 248)) return; } };
  const same = [[0x28, 0x47], [0x90, 0x97], [0x0F00, 0x0F06], [0x0F70, 0x0F75], [0x1070, 0x107D], [0x10A0, 0x10AF], [0x11C0, 0x11C6], [0x11E0, 0x12BF], [0x12F7, 0x12FB]];
  try {
    for (let i = 0; i < joy.length + 60; i++) {
      s.joy = m.joy = joy[i] === undefined ? 0x1F : joy[i];
      if (s.M[1] === 0x35) s.frame();
      c64();
      if (i > 300 && !over) {
        n++;
        if (!first) for (const [a, b] of same) for (let x = a; x <= b; x++) if (S[x] !== m.ram[x]) first = first || i + ', $' + x.toString(16) + ': ' + S[x] + ' for ' + m.ram[x];
        if (!m.ram[V.LIVES]) over = i;
      }
      if (over && i > over + 60 && s.playing() && !begin[0]) begin = [s.M[V.CREDITS], m.ram[V.CREDITS]];
      end = i;
    }
  } catch (e) { crashed = e.message; }
  check(!first && n > 2500, 'the recorded game: the same on each of ' + n + ' frames, to the last life' + (first ? ', until frame ' + first : ''));
  check(begin[0] === 239 && begin[1] === 239, 'the next game begins with ' + begin.join(' and ') + ' credits');
  check(/ROM/.test(crashed) && s.M[1] !== 0x35 && Math.abs(end - joy.length) < 5, 'and the C64 stops in its first shop, on frame ' + end + ': ' + crashed.slice(0, 60));
}
// ---- the pictures, beside the C64's
{
  const joy = D.unpack(D.crash.joy), s = DeltaScene.create(ram), m = lib.boot(), rec = m.screen();
  let drawn = 0, same = 0, worst = 0;
  rec.frame();                                     // the C64 reads the stick a frame later than it starts
  for (let i = 0; i < 2900; i++) {
    const look = i > 300 && i % 23 === 0;
    s.joy = m.joy = joy[i]; const f = s.frame(look), F = rec.frame();
    if (!look || !s.playing()) continue;
    const a = C64.renderFrame(f).px, b = C64.renderFrame(F).px, rows = new Set();
    for (let k = 0; k < a.length; k++) if (a[k] !== b[k]) rows.add(k / 384 | 0);
    drawn++; if (!rows.size) same++; worst = Math.max(worst, rows.size);
    if (process.env.ROWS && rows.size) console.log(i, [...rows].join());
  }
  check(drawn > 70 && same > drawn * 0.9 && worst <= 4, same + ' of ' + drawn + ' pictures of play the same in every pixel as the C64\'s, the rest but for ' + worst + ' lines');
}
const scene = stage => { const s = DeltaScene.create(ram); if (stage) s.toStage(stage); else s.toPlay(); return s; };
// ---- chance
{
  const next = n => ram[0x3000 + n] >> 1;
  let into = 0;
  for (let k = 0; k < 128; k++) { let x = k; for (let i = 0; i < 200; i++) x = next(x); if (D.LOOP.includes(x)) into++; }
  const loop = D.LOOP.every((x, i) => next(x) === D.LOOP[(i + 1) % 8]);
  const s = scene(), seen = new Set(); let draws = 0; const f = s.P.enemy_ai_step; s.P.enemy_ai_step = () => { draws++; return f(); };
  s.unhurt = true; for (let i = 0; i < 1600; i++) { s.frame(); seen.add(s.M[V.RANDOM]); }
  check(loop && into === 126 && D.LOOP.includes(ram[V.RANDOM]) && seen.size === 8 && [...seen].every(x => D.LOOP.includes(x)) && draws === 800, 'the random numbers: a loop of eight, reached from ' + into + ' of 128 places, begun in it, a draw every second frame');
}
// ---- the weapons and the bombs
{
  const count = (stage, own) => {
    const s = scene(stage), M = s.M, o = { bomb: 0, steer: 0, shot: 0 }; s.unhurt = true;
    const was = new Uint8Array(8);
    for (let f = 0; f < 2500 && M[V.STAGE] === stage - 1; f++) {
      M[V.OWNED + 4] = own & 1; M[V.OWNED + 6] = own >> 1; M[V.SHIELD_LEFT] = 3; s.joy = f % 200 < 100 ? 0x1E : 0x1D; s.frame();
      for (let n = 0; n < 8; n++) { const on = M[(n < 2 ? V.BOMB_ON : V.SHOT_ON - 2) + n]; if (on && !was[n]) { if (n > 1) o.shot++; else { o.bomb++; if (M[0x0FA5 + n]) o.steer++; } } was[n] = on; }
    }
    return o;
  };
  const [none, orb, shield, both] = [0, 1, 2, 3].map(w => count(4, w)), boss = count(19, 0);
  check(!none.bomb && !shield.bomb && orb.bomb && !orb.steer && both.bomb > orb.bomb && both.steer === both.bomb && boss.steer, 'bombs in stage 4: none ' + none.bomb + ', shield ' + shield.bomb + ', orbiter ' + orb.bomb + ', both ' + both.bomb + ' that steer; the boss of stage 19 ' + boss.steer);
}
// ---- waves
{
  const s = scene(), M = s.M, start = s.snap(); s.unhurt = true;
  const fly = (rec, f) => { s.load(start); s.unhurt = true; s.onlyRecords(rec); s.joy = 0x1F; return f(); };
  const weak = fly(0x0D, () => { M[V.OWNED + 1] = 2; M[V.OWNED + 3] = 1; M[0x0F38] = M[0x0F3A] = 0x20; let min = 9; for (let i = 0; i < 4000; i++) { s.joy = D.hunt(s, 7); s.frame(); let n = 0; for (let x = 1; x < 8; x++) if (M[V.ALIVE + x] && M[V.EXPLODING + x]) n++; if (n === 7) return true; min = Math.min(min, M[V.HITS_LEFT + 7]); } return false; });
  check(weak, 'stage 1\'s last wave: shot down whole by hitting the weak one');
  const cost = all => fly(0x4E, () => { s.run(2); M[V.CREDITS] = 5; for (let i = 0; i < 500; i++) { if (i % 14 === 0) for (let x = 7; x; x--) if (M[V.ALIVE + x] && !M[V.EXPLODING + x] && D.posX(s, x) < 300 && D.posX(s, x) > 60 && (all || x < 7)) { M[V.SHOT + x] = 1; M[V.HITS_LEFT + x] = 0; M[V.ANY_HIT] = 1; break; } s.frame(); if (M[V.WAVE] === 1) break; } s.run(4); return M[V.CREDITS]; });
  const a = cost(true), b = cost(false);
  check(a === 4 && b === 5, 'a wave that costs a credit: ' + a + ' of 5 left when all are shot, ' + b + ' when one escapes');
  check(D.recordsUsed(ram).length === 154 && new Set(D.recordsUsed(ram).map(r => ram[0xAB05 + 8 * r])).size === 70, '154 waves on 70 paths');
  const hits = r => ram[0xA100 + 7 * ram[0xAB00 + 8 * r]];
  check(['0:5', '2:5', '32:2', '255:6'].join() === [0x3E, 0x26, 0x41, 0x23].map(r => hits(r) + ':' + D.stageOf(ram, r)).join() && [0x3E, 0x26, 0x41, 0x23, 0x57].every(r => ram[0xAB01 + 8 * r] === 0x44), 'one shape: one hit and two in stage 5, 32 in stage 2, none that counts in stage 6');
}
// ---- the aim
{
  const s = scene();
  const right = D.aim(s, [250, 100], [60, 120], false), kept = D.aim(s, [250, 100], [60, 120], true);
  let steep = 0, less = 0;
  for (let x = 20; x < 300; x += 16) for (let y = 20; y < 190; y += 8) { const [dx, dy] = D.aim(s, [160, 40], [x, y], false), m = D.aim(s, [160, 40], [x, y], true); if (dx) steep = Math.max(steep, Math.abs(dy) - Math.abs(dx)); if (Math.abs(m[1]) > Math.abs(dy)) less++; }
  check(right.join() === kept.join() && steep <= 0 && less > 20, 'a bomb that moves across never moves further down than that, and falls short of the ship from ' + less + ' places');
}
// ---- where the pages draw a character: a shot's ball, cut out of its two glyphs, is where its cells are
{
  const s = scene(), M = s.M; s.unhurt = true; s.onlyRecords(...D.FIRING); M[V.STAGE] = 15; s.P.fire_rate_set();
  let n = 0, right = 0;
  for (let f = 0; f < 500; f++) {
    const F = s.frame(f > 100 && f % 9 === 0); if (!F) continue;
    const m = F.mem, px = C64.renderFrame(F).px;
    for (let k = 0; k < 6; k++) {
      const at = (m[V.SHOT_CELL + 2 * k] | m[V.SHOT_CELL + 1 + 2 * k] << 8) - 0x4400, x = D.map.CX(at % 40), y = D.map.CY(Math.floor(at / 40));
      if (!m[V.SHOT_ON + k] || at % 40 > 35) continue;
      n++; let ok = true;
      for (let r = 0; r < 8; r++) for (let c = 0; c < 16; c++) if (!(m[0x4800 + 8 * (m[0x4400 + at + (c >> 3)] & 0x3F) + r] >> (7 - (c & 7)) & 1) && !px[(y + r) * 384 + x + c]) ok = false;
      if (ok) right++;
    }
  }
  check(n > 30 && right > n * 0.9, 'the cells drawn over a shot: ' + right + ' of ' + n + ' hold its ball');
}
// ---- the ship
{
  let ok = true; const took = [];
  for (let level = 0; level < 4; level++) { const s = scene(), M = s.M; s.unhurt = true; M[V.OWNED] = level; M[0x0F37] = 0x30; s.run(4); const y = M[V.Y]; s.joy = 0x1D; s.frame(); s.joy = 0x1F; let n = 1; while (M[V.MOVE_DOWN] && n < 20) { s.frame(); n++; } s.run(20); took.push(n); if (M[V.Y] - y !== 8) ok = false; }
  check(ok && took.join() === '8,4,2,1', 'one tap down is eight pixels, in ' + took.join(', ') + ' frames at the four speeds');
}
// ---- the shop
{
  const got = [];
  for (let k = 1; k < 8; k++) { const s = scene(), M = s.M; s.onlyRecords(0x45); s.run(2); M[V.CREDITS] = k; M[V.LIVES] = 3; let b = 0; for (const j of D.unpack(D.FLIGHTS[k]).slice(0, 280)) { s.joy = j; s.frame(); if (M[V.BOUGHT] && !b) b = M[V.PRICE]; } got.push(M[V.LIVES] === 3 ? b : -b); }
  check(got.join() === '1,2,3,4,5,6,7', 'the shop: a flight to each icon buys ' + got.join(', '));
  const s = scene(), M = s.M; s.unhurt = true; s.onlyRecords(0x67); const last = [];
  for (let i = 0; i < 7; i++) { M[V.OWNED + i] = 1; for (const t of [0x0F26, 0x0F46, 0x0F30, 0x0F37]) M[t + i] = 0; M[0x0F37 + i] = M[0x0F3E + i]; } M[V.SHIELD_LEFT] = 3;
  const said = [0, 1, 2, 3, 4, 5, 6].map(i => D.weaponFrames(s, i)), flash = [];
  for (let f = 1; f < 5000; f++) { M[V.SHIELD_LEFT] = 3; s.frame(); if (M[0x0F46 + 5] && !flash.length) flash.push(f); if (!M[V.OWNED + 5]) { last.push(f); break; } }
  check(Math.abs(last[0] - 4096) < 6 && last[0] - flash[0] > 480 && last[0] - flash[0] < 540 && said.join() === '24576,16384,7168,8192,12288,4096,8192', 'the slow-down lasts ' + last[0] + ' frames and flashes for the last ' + (last[0] - flash[0]) + '; the others ' + said.join(', '));
}
// ---- the attack waves the Levels tab plays
{
  const R = require('./port/scripts/record-waves.js'), said = R.differs(JSON.parse(fs.readFileSync(R.file(29))), R.record(29, 29)[0]);
  check(!said, 'the recording of stage 29 is what the port plays' + (said ? ': ' + said : ''));
}
// ---- the stages
{
  const s = scene(32), M = s.M; M[V.CLEARED] = 1; let tune = 0; const set = s.P.set_tune; s.P.set_tune = n => { if (n === 12) tune = 12; return set(n); };
  for (let i = 0; i < 1500 && !(M[V.LOOPS] === 1 && s.playing()); i++) s.frame();
  check(tune === 12 && M[V.LOOPS] === 1 && M[V.STAGE] === 0, 'after stage 32: tune 12, then stage 1 again, a second time round');
  const words = new Set(); for (let i = 0; i < 32; i++) { const b = ram[0xF880 + 2 * i], c = ram[0xF881 + 2 * i]; [b >> 4, (b & 15) + 4, c + 17].forEach(w => words.add(D.word(ram, w))); }
  check(!words.has('LOST') && !words.has('DRAGONS') && D.word(ram, 13) === 'LOST' && D.word(ram, 28) === 'DRAGONS', 'LOST and DRAGONS: in the list, in no stage\'s name');
  check(D.hazardStages(ram).length === 14, '14 stages with rows of scenery');
}
console.log(fails ? 'FAIL: ' + fails : 'ok');
process.exitCode = fails ? 1 : 0;
