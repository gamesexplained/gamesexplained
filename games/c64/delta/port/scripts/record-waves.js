'use strict';
// Records a stage's attack waves from the port, in the form reference/waves/README.md describes, for
// the player on the Levels tab: the scene (port/page/scene.js) plays the stage with nobody at the
// controls, and every enemy is written down once a frame.
// Two stand-ins for a player: nothing hurts the ship ($1117 and $112B, sprites that touched, are
// cleared; $2BC9 and $2BDA at 0 leave enemy fire and the icons without effect), and a wave that is
// still there after 751 frames is hit, every enemy on every frame, until the next begins.
//   node games/c64/delta/port/scripts/record-waves.js 29        writes reference/waves/stage-29.json
//   node games/c64/delta/port/scripts/record-waves.js --check   plays the game from its first stage to
//        its last and compares every stage with its file: about two minutes
//   node games/c64/delta/port/scripts/record-waves.js --c64     the same with the game's own code
const fs = require('fs'), path = require('path');
const lib = require('../test/lib.js'), { V, GAME } = lib;
const SHOTS_AFTER = 751;
const file = n => path.join(GAME, 'reference/waves/stage-' + String(n).padStart(2, '0') + '.json');

// stand-ins common to the port and the game's own code
const harmless = M => { M[0x2BC9] = 0; M[0x2BDA] = 0; };
const shoot = M => { for (let x = 1; x < 8; x++) if (M[V.ALIVE + x] && !M[V.EXPLODING + x] && !M[V.FINAL + x]) M[V.SHOT + x] = 1; M[V.ANY_HIT] = 1; };

// Takes the game's memory once a frame, when the main loop comes round ($17D0), and keeps what each
// stage's file holds. at: the frame's number, when some are missed
function recorder(done) {
  let cur = null, list = -1, slots = [], last = -1;
  const r = { shooting: false, frame(M, at) {
    if (!M[V.IN_STAGE] || at === last) return;           // a late turn of the main loop: seen already
    last = at;
    const n = M[V.STAGE] + 1;
    if (!cur || cur.stage !== n) {
      if (cur) done(cur);
      cur = { stage: n, frames: 0, mc: [M[V.MULTI1] & 15, M[V.MULTI2] & 15], groups: [], enemies: [], shapes: {} };
      list = -1; slots = []; r.first = at;
    }
    const f = at - r.first;
    if (M[V.WAVE] !== list) { list = M[V.WAVE]; cur.groups.push([f, 0, list, 0, 0, -1]); r.shooting = false; }
    const g = cur.groups[cur.groups.length - 1];
    g[1] = f - g[0] + 1; g[3] = M[V.WAVE_NOW]; g[4] = M[V.SHOP] ? 1 : 0; cur.frames = f + 1;
    if (g[1] > SHOTS_AFTER && !r.shooting) { r.shooting = true; g[5] = f; }
    for (let x = 1; x < 8; x++) {
      if (!M[V.ALIVE + x]) { slots[x] = null; continue; }
      let X = M[V.X + x] | M[V.XHI + x] << 8; if (X >= 448) X -= 512;
      const Y = M[V.Y + x], p = M[V.FRAME + x], shape = Buffer.from(M.subarray(0x4000 + p * 64, 0x4000 + p * 64 + 63)).toString('base64');
      if (!(shape in cur.shapes)) cur.shapes[shape] = Object.keys(cur.shapes).length;
      const now = [M[V.HITS_LEFT + x], M[V.COLOUR + x] & 15, M[V.EXPLODING + x] ? 1 : 0, M[V.FINAL + x] ? 1 : 0, M[V.CHANGES + x] ? 1 : 0, M[V.POINTS + x], M[V.MAY_FIRE + x] >> 6 & 1, cur.shapes[shape], p];
      let e = slots[x];
      if (!e) { e = slots[x] = { at: [f, 1, x, cur.groups.length - 1, X, Y, '', []], X, Y, was: '' }; cur.enemies.push(e.at); }
      else { e.at[1]++; e.at[6] += String.fromCharCode(48 + X - e.X, 48 + Y - e.Y); e.X = X; e.Y = Y; }
      if (now.join() !== e.was) { e.was = now.join(); e.at[7].push([e.at[1] - 1, ...now]); }
    }
  } };
  return r;
}
// the shapes by number, as the file has them
const pack = s => Object.assign({}, s, { shapes: Object.fromEntries(Object.entries(s.shapes).map(([b, i]) => [i, b])) });

// The port from stage `from` to stage `to`. Returns the stages' recordings
function record(from, to) {
  const { DeltaScene } = globalThis, s = DeltaScene.create(lib.memory()), { M, P } = s, out = [];
  // a later stage is reached through the one before, with the wait between two enemies ($1290) run out,
  // as play leaves it
  if (from > 1) { s.toStage(from - 1); M[V.SPAWN_WAIT] = 0; }
  harmless(M);
  const r = recorder(x => out.push(pack(x))), anim = P.enemy_anim_step, timers = P.enemies_wave_timers, pass = P.sfx_queue_service;
  P.enemy_anim_step = () => { anim(); M[0x1117] = 0; M[0x112B] = 0; };
  P.enemies_wave_timers = () => { if (r.shooting) shoot(M); return timers(); };
  let n = 0;
  P.sfx_queue_service = () => { if (from > 1 || n > 100) r.frame(M, n); return pass(); };
  for (; n < 200000; n++) {
    if (from === 1) s.joy = n >= 100 && n < 106 ? 0x0F : 0x1F;
    s.frame();
    if (out.length && out[out.length - 1].stage >= to) return out.filter(x => x.stage >= from);
  }
  throw new Error('stage ' + to + ' never ended');
}
// The same from the game's own code on the kit's C64, with the cycles the video chip takes. There
// the interrupts of a heavy frame run past the main loop's turn now and then, and the loop misses the
// frame: it is then looked at when the frame ends. missed counts them, by stage
function recordC64(from, to) {
  const m = lib.boot(), M = m.ram, out = [];
  harmless(M); M[0x2C44] = 0;                      // AND #$01 at $2C43: the sprites that touched
  const r = recorder(x => out.push(pack(x)));
  m.hooks[0x9024] = () => { if (r.shooting) shoot(M); };
  const missed = {}; let seen = 0;
  m.onPass = () => { seen = 1; r.frame(M, Math.round(m.cpu.cycles / lib.FRAME)); return false; };
  for (let n = 0; n < 200000; n++) {
    m.joy = n >= 100 && n < 106 ? 0x0F : 0x1F;
    seen = 0; m.runCycles((n + 1) * lib.FRAME - m.cpu.cycles);
    if (!seen && M[V.IN_STAGE]) { const k = M[V.STAGE] + 1; missed[k] = (missed[k] || 0) + 1; r.frame(M, n + 1); }
    if (out.length && out[out.length - 1].stage >= to) return out.filter(x => x.stage >= from).map(x => Object.assign(x, { missed: missed[x.stage] || 0 }));
  }
  throw new Error('stage ' + to + ' never ended');
}

// where two recordings of a stage part, or ''. Stage 1's opening depends on when fire was pressed on
// the title, so its frames are counted from the first wave
function differs(a, b) {
  const by = a.stage === 1 ? b.groups[1][0] - a.groups[1][0] : 0;
  if (a.frames + by !== b.frames) return b.frames + ' frames for ' + a.frames;
  if (a.enemies.length !== b.enemies.length) return b.enemies.length + ' enemies for ' + a.enemies.length;
  for (let i = by ? 1 : 0; i < a.groups.length; i++) {
    const g = a.groups[i], h = b.groups[i];
    if (!h || g[0] + by !== h[0] || g[1] !== h[1] || g[2] !== h[2] || g[3] !== h[3] || g[4] !== h[4] || (g[5] < 0 ? h[5] >= 0 : g[5] + by !== h[5])) return 'group ' + (i + 1) + ': ' + h + ' for ' + g;
  }
  for (let i = 0; i < a.enemies.length; i++) {
    const [e, f] = [a, b].map((s, k) => JSON.stringify([s.enemies[i][0] + (k ? 0 : by), ...s.enemies[i].slice(1, 7), s.enemies[i][7].map(v => [...v.slice(0, 8), s.shapes[v[8]], v[9]])]));
    if (e !== f) return 'enemy ' + (i + 1) + ' of group ' + (b.enemies[i][3] + 1);
  }
  return '';
}

module.exports = { differs, record, recordC64, file };
if (require.main === module) {
  globalThis.window = globalThis;
  require(path.join(lib.REPO, 'kit/scripts/port_check.js')).game(GAME).lib('c64', 'collide');
  require('../../reference/delta-port.js');
  const what = process.argv[2];
  if (what === '--check' || what === '--c64') {
    let bad = 0;
    for (const x of (what === '--c64' ? recordC64 : record)(1, 32)) {
      const same = fs.existsSync(file(x.stage)) && differs(JSON.parse(fs.readFileSync(file(x.stage))), x);
      if (same !== '') bad++;
      console.log('stage ' + x.stage + ': ' + (same === false ? 'no file' : same || 'the same, ' + x.enemies.length + ' enemies') + (x.missed ? '; the main loop missed ' + x.missed + ' frames' : ''));
    }
    process.exitCode = bad ? 1 : 0;
  } else if (+what >= 1 && +what <= 32) {
    const x = record(1, +what).pop();
    fs.writeFileSync(file(x.stage), JSON.stringify(x));
    console.log(path.relative(process.cwd(), file(x.stage)) + ': ' + x.frames + ' frames, ' + x.groups.length + ' groups, ' + x.enemies.length + ' enemies');
  } else { console.log('record-waves.js <stage> | --check | --c64'); process.exitCode = 1; }
}
