'use strict';
// The stage that the pages' demonstrations run on (port/page/stage.js), and what they show.
// - The stage against the Play tab's machine (port/page/runtime.js, which test_play.js holds to the
//   game's own code): taken over in the middle of a game and played with the same paddle, the ball, the
//   Vaus, the bricks, the enemies, the capsule, the laser, the score and the clock are the same on every
//   frame, and so is nearly every picture, in every pixel.
// - What the pages say happens in ordinary play does, in games that a simple player plays:
//   a ball at the left wall destroys an enemy far off; an S capsule is undone on the next frame; an
//   enemy's sideways push is always away from the Vaus; a silver brick loses hits; one that falls past the
//   Vaus turns along the sprite pointers.
// - The numbers the pages give: the speed after three minutes with the ball caught and without; a silver
//   brick between two others that never breaks; the second gate; the Break exit's score; the six zones.
//   node games/c64/arkanoid/test_stage.js
const fs = require('fs'), path = require('path');
globalThis.window = globalThis;
require('../../../site/lib/c64.js');
const src = path.join(__dirname, 'port/src');
for (const f of ['core.js', 'names.js', ...fs.readdirSync(src).filter(f => /^g-/.test(f)).sort()]) require(path.join(src, f));
require('./port/page/runtime.js'); require('./port/page/stage.js');
const { C64, ArkanoidStage, ArkanoidPage, ArkanoidNames: N } = globalThis;
const ram = require('./port/test/lib.js').memory();
let bad = 0;
const check = (ok, what) => { if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + what); };
const rng = s => n => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) % n; };

{ // beside the Play tab's machine
  const rt = ArkanoidPage.create({ data: require('./port/scripts/pack-data.js').pack().state, cost: JSON.parse(fs.readFileSync(path.join(__dirname, 'port/cost.json'), 'utf8')) });
  for (let g = 0; rt.stage !== 'play' && g < 4000; g++) {
    rt.input.joy = 0x1F; rt.input.joy1 = 0x1F; rt.input.keys = new Set();
    if ((rt.stage === 'title' || rt.stage === 'attract') && g % 30 < 5) rt.input.joy = 0x0F;
    if (rt.stage === 'menu') { if (g % 60 < 6) rt.input.keys = new Set(['P']); else if (g % 60 > 20 && g % 60 < 26) rt.input.joy1 = 0x1B; }
    rt.runFrame();
  }
  for (let i = 0; i < 100; i++) rt.runFrame();
  const st = ArkanoidStage.create(ram).adopt(rt), KEYS = ['ball_x', 'ball_y', 'ball_speed', 'vaus_x', 'bricks_left', 'capsule_type', 'capsule_y', 'enemy_x', 'enemy_y', 'laser_y', 'score_p1', 'frame_counter'];
  let same = 0, whole = 0, off = 0, before = [], n = 0;
  const FRAMES = 2500;
  for (let i = 0; i < FRAMES; i++) {
    const x = rt.M[N.ball_x] - 8 + i % 13 - 6, fire = i % 31 < 4;
    rt.input.pot[0] = 255 - x; rt.input.joy1 = fire ? 0x1B : 0x1F;
    const F = rt.runFrame(); st.step({ x, fire });
    if (KEYS.every(k => rt.M[N[k]] === st.M[N[k]])) same++;
    if (before.length === 2 && i % 5 === 0) {           // the chip shows the objects two frames on
      const r = C64.renderFrame(F).px, p = before[0]; let d = 0;
      for (let y = 0; y < 200; y++) for (let c = 0; c < 320; c++) if (r[(y + 35) * 384 + c + 32] !== p[y * 320 + c]) d++;
      n++; off += d; if (!d) whole++;
    }
    before.push(Uint8Array.from(st.pixels())); if (before.length > 2) before.shift();
  }
  check(same === FRAMES, 'in step with the Play tab\'s machine for ' + same + ' of ' + FRAMES + ' frames');
  check(whole > n / 2 && off / n < 100, whole + ' of ' + n + ' pictures the same in every pixel, ' + (off / n).toFixed(0) + ' pixels different on average');
}

{ // ordinary play
  const st = ArkanoidStage.create(ram), { M, P } = st, r = rng(99), n = { far: 0, s: 0, undone: 0, away: 0, toward: 0, lost: 0, floor: 0 };
  let sideways = false, watch = 0, speed = 0;
  const { ball_enemy_h: h, enemy_destroyed: d, capsule_slow: s, enemy_steer: e, silver_brick_hit: b, enemy_steer_v: v } = P;
  P.ball_enemy_h = (x, y) => { sideways = true; h(x, y); sideways = false; };
  P.enemy_destroyed = (x, y) => { if (sideways && M[N.enemy_x + y] - M[N.ball_x + x] > 26) n.far++; return d(x, y); };
  P.capsule_slow = () => { speed = M[N.ball_speed]; n.s++; s(); watch = 3; };
  P.enemy_steer = x => { const was = M[N.enemy_dx + x]; e(x); const dx = M[N.enemy_dx + x]; if (!was && dx && M[N.enemy_y + x] < 0xB8) n[(dx === 1) === (M[N.obj_x] >= M[N.enemy_x + x]) ? 'toward' : 'away']++; };
  P.silver_brick_hit = y => { const at = P.word(N.scr_ptr) + y; for (let k = M[N.metal_count]; k; k--) if (P.word(N.metal_pos + 2 * k) === at && M[N.metal_hits + k] && M[N.metal_state + k] & 0x80) n.lost++; return b(y); };
  P.enemy_steer_v = x => { if (M[N.enemy_y + x] >= 0xE0 && M[N.enemy_dy + x] === 1 && M[N.enemy_block_down + x] & 0x80) n.floor++; v(x); };
  let frames = 0;
  for (let g = 0; g < 40; g++) {
    st.start(1 + r(32));
    for (let f = 0, aim = 0; f < 30000 && st.stage !== 'over'; f++) {
      frames++; if (f % 40 === 0) aim = r(24) - 10;
      st.step({ x: M[N.capsule_type] && M[N.ball_y] < 150 ? M[N.capsule_x] : st.under(aim), fire: r(6) === 0 });
      if (watch && !--watch && speed > 1 && M[N.ball_speed] >= speed) n.undone++;
    }
  }
  console.log('     ' + Math.round(frames / 3000) + ' minutes of play:', JSON.stringify(n));
  check(n.far > 5, 'a ball at the left wall destroys enemies far away');
  check(n.undone > n.s / 5, 'S capsules are undone by the clock');
  check(n.away > 100 && !n.toward, 'the sideways push is always away from the Vaus');
  check(n.lost > 5, 'silver bricks lose hits while they shine');
  check(n.floor > 0, 'enemies turn along the sprite pointers below the screen');
}

{ // three minutes, the ball caught at each return and not
  const speed = k => {
    const st = ArkanoidStage.create(ram).start(4).bare(), { M } = st; let held = 0;
    st.ball({ x: 70, y: 120 });
    for (let f = 0; f < 9000; f++) {
      M[N.enemy_spawn_timer] = 0; M[N.ball_loop_count] = 0; M[N.catch_power] = k; M[N.bricks_left] = 0x60;
      held = k && M[N.ball_held] ? held + 1 : 0;
      st.step({ x: st.under([4, -4, 2, -6][(f >> 6) & 3]), fire: held > 8 && held % 8 < 4 });
    }
    return M[N.ball_speed];
  };
  const a = speed(0), b = speed(1);
  check(a === 8 && b === 2, 'after three minutes the ball is at speed ' + a + ', and ' + b + ' when it is caught');
}

{ // the zones of the Vaus: for each distance left of the dividing line, the angle and the side
  const st = ArkanoidStage.create(ram).start(1).bare(), { M } = st, got = [];
  for (let d = 12; d >= -12; d--) {
    st.ball({ x: 0x80 + 6 - d, y: 0xEB, dx: 1, dy: 1 }); M[N.obj_y] = 0xE0; M[N.vaus_x] = 0x80; M[N.vaus_stretch] = 4; M[N.catch_power] = 0;
    st.P.bat_collision();
    const ry = M[N.ball_rate_y], rx = M[N.ball_rate_x];
    got.push((M[N.ball_dx] === 1 ? 'R' : 'L') + (ry === 0x80 ? 'h' : rx === 0x40 ? 's' : 'd'));
  }
  const want = [...Array(5).fill('Lh'), ...Array(4).fill('Ls'), ...Array(4).fill('Ld'), ...Array(3).fill('Rs'), ...Array(4).fill('Rd'), ...Array(5).fill('Rh')];
  check(got.join() === want.join(), 'the six zones: ' + got.join(' '));
}

{ // the second gate, and the way out
  const st = ArkanoidStage.create(ram).start(1).bare(), { M } = st;
  for (let i = 0; i < 2000; i++) { M[N.gate_side] = 1; M[N.bricks_left] = 0x60; st.step({ x: st.under(), fire: true }); }
  check(M[N.enemy_entry + 2] === 1 && M[N.enemy_y + 2] === 0x1E && !M[N.enemy_state + 2], 'an enemy sent to the second gate waits above it');
  st.start(1); for (let i = 0; i < 300; i++) st.step({ x: st.under(3), fire: i < 9 });
  M[N.break_state] = 1; M[N.capsule_type] = 0; const score = () => M.slice(N.score_p1, N.score_p1 + 3).join();
  let last = '', k = 0; for (; k < 900 && M[N.round_p1] === 0; k++) { M[N.ball_y] = Math.min(M[N.ball_y], 0xC8); if (M[N.exiting] && !last) last = score(); st.step({ x: 250 }); }
  check(M[N.round_p1] === 1 && last && last === score(), 'the Break exit leads to round 2 and adds nothing to the score');
}
{ // the background's tiles (the Graphics tab): the shaded copies against the lit ones with grey made black
  const off = k => {
    const from = (k & 2 ? 0xEE00 : 0xEC00) + 8 * (ram[N.background_char_base_by_round + k] - 0x40);
    let n = 0;
    for (let i = 0; i < 128; i++) for (let b = 0; b < 8; b += 2) { const lit = ram[from + i] >> b & 3; if ((ram[from + 128 + i] >> b & 3) !== (lit === 1 ? 0 : lit)) n++; }
    return n;
  };
  const got = [0, 1, 2, 3].map(off).join();
  check(got === '406,1,2,13', 'pixels of the shaded tiles that are not the lit ones with grey made black: ' + got);
  let same = true;
  for (let r = 15; r < 23; r++) for (let c = 0; c < 26; c++) if (ram[0x7B90 + 26 * r + c] !== 0x40 + ((r % 3 + 1) % 3) * 4 + (c + 2 & 3)) same = false;
  check(same, "Doh's background repeats every three rows and four columns");
}

console.log(bad ? bad + ' failure(s)' : 'arkanoid stage: in step with the Play tab, and the pages\' findings hold');
process.exit(bad ? 1 : 0);
