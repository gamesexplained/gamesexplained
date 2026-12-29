'use strict';
// What the pages' scenes show, held to the game on a clean checkout. The scenes (port/page/scene.js,
// in How it works, Discoveries, Controls, Levels and Music) run the port of the Play tab, which
// test_play.js holds in step with the game's own code. This holds what the scenes add, and the facts
// the pages state beside them:
// - every page carries the port and the scenes as they are in port/, and the scenes start the port on
//   the memory the port's own tests start the game on;
// - the three character layers and the sprites, put back together, are the picture the video chip draws;
// - the game's own code, on the kit's C64: fighters fly through the Manta and it lives;
// - the message past the last Dreadnought, its place and what it is made of; where every ship can be
//   landed on; the gates of Quadmium passed on edge and not level; a landing level and facing right,
//   and none facing left or on edge; the take-off's length and the edge that overtakes; the unused
//   pieces 18 and 27; the waves after Land now!, which score nothing.
//   node games/c64/uridium/test_scenes.js
const path = require('path'), assert = require('assert');
const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const g = game(__dirname);
globalThis.window = globalThis;
g.lib('c64', 'sid');
const SRC = ['core', 'names', 'g-enemies', 'g-flow', 'g-irq', 'g-lib', 'g-manta', 'g-map', 'g-sound', 'g-title'].map(f => 'port/src/' + f + '.js').concat('port/page/runtime.js', 'port/page/scene.js');
for (const page of ['how-it-works.html', 'discoveries.html', 'controls.html', 'levels.html', 'music.html'])
  for (const f of SRC) assert(g.block(page, f).text.replace(/^\s*\/\*.*?\*\/\s*/, '').replace(/<\\\/script/g, '</script').trim() === g.read(f).trim(), page + ' has another ' + f + ': run kit/scripts/port_pages.py');
for (const f of SRC) require(path.join(__dirname, f));
const S = globalThis.UridiumScene, N = globalThis.UridiumNames, lib = require('./port/test/lib.js'), ram = g.listing().ram;
const ok = what => console.log('ok   ' + what);
const { UP, FIRE } = S;

{ // the start
  const a = S.load(ram), b = lib.memory();
  for (let i = 2; i < 0x10000; i++) if (a[i] !== b[i]) assert.fail('the scenes start on another memory, first at $' + i.toString(16));
  ok('the scenes start where the port\'s tests start the game');
}

{ // the layers, put together, against the video chip's picture
  class Img { constructor(w, h) { this.width = w; this.height = h; this.data = new Uint8ClampedArray(w * h * 4); } }
  const canvas = () => ({ width: 0, height: 0, getContext() { return { createImageData: (w, h) => new Img(w, h), putImageData() {} }; } });
  globalThis.document = globalThis.document || { createElement: canvas };
  const rt = S.boot(ram, { level: 5, safe: true, seed: 11, setup(M, N_, P, rt) { S.place(rt, 600, 1, 5); } });
  let same = 0, all = 0;
  for (let f = 0; f < 200; f++) {
    rt.stick(S.steer(rt, 130) | (f % 20 < 3 ? FIRE : 0));
    rt.runFrame();
    if (f % 20 !== 19) continue;
    // the beam shows in the next frame what the game has drawn in this one
    S.layers(rt); const sp = S.sprites(rt), frame = rt.runFrame();
    const px = globalThis.C64.renderFrame(frame).px, pal = rt.rgb;
    for (let y = 0; y < 136; y++) for (let x = 8; x < 311; x++) {
      if (sp.some(q => q.on && x >= q.sx - 9 && x < q.sx + 33 && y >= q.py - 9 && y < q.py + 30)) continue;      // the sprites have their own tiles
      let c = [0, 0, 0]; for (const l of rt.layers) { const o = (y * 320 + x) * 4; if (l.d.data[o + 3]) c = [l.d.data[o], l.d.data[o + 1], l.d.data[o + 2]]; }
      all++; const w = pal[px[(y + 83) * 384 + x + 32]]; if (c[0] === w[0] && c[1] === w[1] && c[2] === w[2]) same++;
    }
  }
  assert(same === all, `the layers make the picture: ${same} of ${all} pixels`);
  ok(`the layers make the picture: ${same} of ${all} pixels`);
}

{ // the game's own code: a fighter on top of a Manta flying low, and nothing else near
  let met = 0, through = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const m = lib.boot({}), pl = lib.player('one', seed), v = lib.view(m), M = m.ram; let on = false;
    for (let f = 0; f < 3000; f++) {
      if (M[N.game_mode] < 2 || M[N.landing] & 0x80) pl(v); else m.joy = 0x1F;
      m.runCycles(lib.FRAME);
      if (M[N.game_mode] !== 2) { on = false; continue; }
      if (M[N.manta_lost]) {
        if (on) {
          const p = M[N.under_manta] | M[N.under_manta_hi] << 8, wall = [0, 1, 2, -511, 513].some(o => M[p + o] >= 0x80 && M[p + o] < 0x90);
          const other = [0, 1, 2, 3, 4, 5].some(i => [4, 10].includes(M[N.enemy_state + i] & 14) && Math.abs(m.vic[2 * i] - 0xAA) < 20);
          assert(wall || other, 'a fighter ended a flight');
        }
        on = false; continue;
      }
      const touch = [0, 1, 2, 3, 4, 5].some(i => (M[N.enemy_state + i] & 14) === 2 && !(m.vic[16] >> i & 1) && Math.abs(m.vic[2 * i] - 0xAA) <= 8 && Math.abs(m.vic[2 * i + 1] - M[N.manta_y]) <= 8 && M[N.manta_height] === 16);
      if (touch && !on) met++; else if (!touch && on) through++;
      on = touch;
    }
  }
  assert(met >= 10 && through === met, `${met} met, ${through} flown through`);
  ok(`the game's own code: ${met} fighters flown into, ${through} flown through`);
}

const at = (M, c, r) => M[0x8200 + r * 512 + c], wall = c => c >= 0x80 && c < 0x90;
const quiet = f => (M, N_, P, rt) => { P.wave_control = P.spawn_mine = () => {}; f(M, P, rt); };
{ // the ships
  const land = {};
  for (let lv = 1; lv <= 15; lv++) {
    const { M } = S.boot(ram, { level: lv }), q = [];
    for (let r = 0; r < 17; r++) for (let c = 0; c < 512; c++) if (at(M, c, r) === 0x6F) q.push([c, r]);
    land[lv] = q;
    if (lv === 15) {
      const cols = []; let codes = new Set();
      for (let c = 290; c < 512; c++) for (let r = 0; r < 17; r++) if (at(M, c, r) !== 0x20) { cols.push(c); codes.add(at(M, c, r)); }
      assert.deepStrictEqual([Math.min(...cols), Math.max(...cols)], [302, 479], 'the message\'s place');
      assert([...codes].every(c => c < 0x80), 'the message has no walls and no targets');
      let end = 0; for (let c = 0; c < 290; c++) for (let r = 0; r < 17; r++) if (at(M, c, r) !== 0x20) end = c;
      assert.strictEqual(end, 284, 'the ship ends before it');
    }
  }
  for (let lv = 1; lv <= 15; lv++) assert.strictEqual(land[lv].length, lv === 8 ? 10 : 5, 'landing tiles of level ' + lv);
  assert.strictEqual(Math.min(...land[15].map(q => q[0])), 200);
  for (let lv = 1; lv < 15; lv++) assert(Math.min(...land[lv].map(q => q[0])) >= 376, 'level ' + lv);
  assert.deepStrictEqual([...new Set(land[8].map(q => q[1]))].sort((a, b) => a - b), [2, 3, 4, 12, 13, 14], 'Tungsten\'s two runways');
  ok('the message past the last ship, one runway on fourteen ships and two on Tungsten');
}

{ // the gates of Quadmium, level and on edge
  const fly = edge => {
    const rt = S.boot(ram, { level: 12, safe: true, setup: quiet((M, P, rt) => { S.place(rt, (432 - 19) * 8, -1, 4); M[N.manta_y] = 114; }) }), M = rt.M;
    let n = 0;
    while (S.mapX(M) > (367 - 19) * 8 && n++ < 400) {
      const on = (M[N.manta_state] & 3) !== 1;
      rt.stick(edge && !on && n < 40 ? (n < 3 ? 0 : n < 13 ? FIRE : FIRE | UP) : S.steer(rt, 114)); rt.runFrame();
    }
    return rt.struck;
  };
  assert(fly(false) > 0, 'level, the Manta hits the gates'); assert.strictEqual(fly(true), 0, 'on its edge it passes');
  ok('Quadmium\'s gates stop a level Manta and let it through on its edge');
}

{ // the three approaches to Zinc's runway
  const come = way => {
    const rt = S.boot(ram, { level: 1, safe: true, setup: quiet((M, P, rt) => { M[N.landing] = 1; S.place(rt, (408 - 19 + (way === 'left' ? 42 : -42)) * 8, way === 'left' ? -1 : 1, 4); M[N.manta_y] = 186; }) }), M = rt.M;
    for (let n = 0; n < 160; n++) {
      const on = (M[N.manta_state] & 3) !== 1;
      rt.stick(way === 'edge' && !on && n < 40 ? (n < 3 ? 0 : n < 13 ? FIRE : FIRE | UP) : S.steer(rt, 186)); rt.runFrame();
      if (M[N.landing] & 0x80) return true;
    }
    return false;
  };
  assert.deepStrictEqual(['right', 'left', 'edge'].map(come), [true, false, false]);
  ok('the Manta lands level and facing right, and neither facing left nor on its edge');
}

{ // the take-off
  const rt = S.boot(ram, { level: 1, takeoff: true, safe: true, seed: 3 }), M = rt.M; let n = 0, first = 0, passed = 0;
  while (M[N.next_level] === 1 && n < 2000) {
    rt.runFrame(); n++;
    const v = (M[N.vapour] | M[N.vapour + 1] << 8) - 0x8200; if (v >= 480) continue;
    let off = 16; for (let x = 1; x <= 17; x++) off = Math.min(off, M[N.vapour_heights + x]);
    const gap = (S.mapX(M) + 158 >> 3) - (v + 1 + off); if (!first) { first = n; assert(gap <= -12, 'it starts ' + -gap + ' characters behind'); } if (!passed && gap > 0) passed = n - first;
  }
  assert.strictEqual(n, 568, 'the take-off\'s frames, as recorded in the emulator'); assert(passed > 90 && passed < 180, 'level after ' + passed + ' frames');
  ok(`the take-off lasts ${n} frames, and the destruction passes the Manta after ${passed}`);
}

{ // the last take-off passes over the message, to the end of it
  const rt = S.boot(ram, { level: 15, takeoff: true, seed: 4 }), M = rt.M; let far = 0, n = 0;
  while (M[N.next_level] === 15 && n++ < 2000) { rt.runFrame(); far = Math.max(far, (S.mapX(M) >> 3) + 39); }
  assert(n < 2000 && far > 479, 'the flight home from level 15 reaches column ' + far);
  ok('the flight home from the last Dreadnought passes over the whole message');
}

{ // the flight home goes through walls: the flag is set and the game never reads it
  const L = g.listing().listing.records, reads = L.filter(r => r.t === 'code' && r.oa === N.manta_lost && r.m === 'lda').map(r => r.a);
  assert.deepStrictEqual(reads, [0x0D41, 0x2268, 0x2488], 'manta_lost is read by play_loop, demo and manta_explodes alone');
  let walls = 0;
  const rt = S.boot(ram, { level: 12, takeoff: true, seed: 12, setup(M, N_, P) { const look = P.manta_collide; P.manta_collide = () => { const was = M[N.manta_lost]; M[N.manta_lost] = 0; look(); if (M[N.manta_lost]) walls++; M[N.manta_lost] |= was; }; } }), M = rt.M, lives = M[N.lives];
  for (let n = 1; n < 1500 && M[N.level] === 12; n++) { rt.stick(S.steer(rt, 110 + 90 * Math.abs(Math.sin(n / 40)))); rt.runFrame(); }
  assert(walls > 10 && M[N.level] === 13 && M[N.lives] === lives, `${walls} frames on a wall, then level ${M[N.level]}`);
  ok(`the flight home over Quadmium: ${walls} frames on a wall, and the next Dreadnought with every life left`);
}

{ // the two pieces that are never laid: piece 27 is a target worth 10
  const rt = S.boot(ram, { level: 1, safe: true, setup: quiet((M, P, rt) => { M[0x8200 + 8 * 512 + 100] = ram[0xE3AA]; S.place(rt, (74 - 19) * 8, 1, 3); M[N.manta_y] = 152; }) }), M = rt.M;
  assert.strictEqual(ram[0xE3AA], 0x9E); assert.strictEqual(ram[0xE32B], 6);
  for (let n = 0; n < 60; n++) { rt.stick(S.steer(rt, 151) | (n % 12 < 3 ? FIRE : 0)); rt.runFrame(); }
  assert.strictEqual(M[0x8200 + 8 * 512 + 100], 0x7E, 'shot'); assert.strictEqual(M[N.score + 3], 0x10, '10 points');
  ok('piece 27, put on the hull, is shot for 10 points');
}

{ // after Land now!: fighters shot down, and the score where it was
  const run = index => {
    const rt = S.boot(ram, { level: 1, safe: true, seed: 5, setup(M, N_, P, rt) { P.spawn_mine = () => {}; P.landing_check = () => { M[N.manta_lost] = 0; }; P.hit_feature = () => {}; M[N.wave_index] = index; S.place(rt, 900, 1, 4); } }), M = rt.M;
    let down = 0, was = [], way = S.RIGHT;
    for (let n = 0; n < 2500; n++) {
      const x = S.mapX(M) >> 3; way = x > 350 ? S.LEFT : x < 70 ? S.RIGHT : way;
      const sp = S.sprites(rt), q = sp.find(q => q.i < 6 && q.state === 2 && q.sx > 0 && q.sx < 300);
      rt.stick(S.steer(rt, q ? q.y - 2 : 150) | way | (n % 10 < 3 ? FIRE : 0)); rt.runFrame();
      const now = [0, 1, 2, 3, 4, 5].map(i => M[N.enemy_state + i] & 14); now.forEach((v, i) => { if (v === 6 && was[i] === 2) down++; }); was = now;
    }
    return [down, [0, 1, 2, 3].map(i => M[N.score + i].toString(16).padStart(2, '0')).join('')];
  };
  const [down, score] = run(8), [early, points] = run(0);
  assert(down > 3 && +score === 0, `${down} shot down for ${score}`); assert(early > 3 && +points > 0, `${early} shot down for ${points} before it`);
  ok(`after Land now!, ${down} fighters shot down for 0 points; before it, ${early} for ${+points}`);
}
console.log('OK - the scenes show what the game does');
