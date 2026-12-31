#!/usr/bin/env node
// Holds the pages' drives to the game: every recorded drive, clip and scene is played again by the
// game's own code from listing.json, with the joystick of the recording, and each step's road,
// background, speed, fuel and sprites must be the ones the page shows. The road the pages draw is
// held to the characters the game puts on its screen, on all nine stages.
//   node games/c64/led-storm/test_rides.js
'use strict';
const assert = require('assert');
const { g, make, begin, step, seen, scene, SCENES } = require('./harness.js');
for (const b of ['led-core', 'led-draw']) g.sameBlock(b);
const { Led } = g.run('levels.html', 'led-core', 'Led'), L = Led(g.listing().ram, C64.PAL);
const packed = (page) => g.read(page).match(/'[A-Za-z0-9+/]{1500,}=*'/g).map((s) => s.slice(1, -1));
const SEED = [90, 90, 90, 90, 90, 33, 90, 90, 7], checks = [];
const sprite = (r, i) => [r[0x593 + i] * 2, r[0x5A8 + i], r[0x5BD + i], r[0x5D2 + i]];
// Plays the joystick list and compares from step `from` on. all: the whole sprite list in the order
// the interrupt gets it, with the number of the car's own.
function replay(S, joys, ride, from, all) {
  const r = S.ram; let by = 0;
  joys.forEach((joy, t) => step(S, joy, () => {
    by = (by + r[0x17]) & 31; const st = ride[t - from]; if (!st) return;
    const want = { fine: r[0x1A] | r[0x10] << 2, col: r[0x18], fc: r[0x0F], bx: -Math.round(S.bgx / 32) & 15, by, v: r[0x17], own: all ? r[0x33] : 0, fuel: r[0x26], joy };
    const got = {}; for (const k in want) got[k] = st[k];
    assert.deepStrictEqual(got, want, `step ${t}`);
    const under = 21 + [4, 6, 0, 2][want.fine >> 2], top = ((r[0x1B] | r[0x1C] << 8) - 0x9C00) * 4 + 4 + (want.fine & 3);
    assert.strictEqual(st.y0, top * 8 - under);
    assert.deepStrictEqual(st.sp, all ? Array.from({ length: r[0x30] }, (_, i) => sprite(r, r[0x500 + i])) : seen(r), `sprites of step ${t}`);
    if (t % 97 !== 40) return;
    const s = L.stage(r[0x2F]); let same = 0;       // the page's characters against the game's screen, under the panel
    for (let y = 3; y < 24; y++) for (let x = 0; x < 40; x++) {
      const cy = (top + y - 3) & 2047, cx = (((st.col + x) % 80) + 80) % 80;
      if (r[0xC400 + y * 40 + x] === L.m[0xB000 + (cy & 3) * 0x400 + (cx & 3) * 0x100 + s.grid[cy >> 2][cx >> 2]]) same++;
    }
    assert.strictEqual(same, 840, `stage ${r[0x2F] + 1}, the screen of step ${t}`); checks.push(t);
  }));
}
// the joystick of the clip in which the protected car meets a stone: value and steps
const BUG = '0028 0118 111 0135 111 0117 111 0117 191 0917 0112 111 015 056 016 111 0117 111 015 0912 016 056 111 0117 111 015 096 0130 151 055 0112 191 095 0132 054 0156 058 0120 094 014 064 084 064 0232 094 084 0a4 0236 0a4 0090'.split(' ').flatMap((q) => new Array(+q.slice(2)).fill(parseInt(q.slice(0, 2), 16)));
(async () => {
  const drives = packed('levels.html'); assert.strictEqual(drives.length, 9);
  for (let st = 0; st < 9; st++) {
    const ride = L.rides(await L.unzip(drives[st])), S = begin(st, SEED[st]);
    replay(S, ride.map((q) => q.joy), ride, 0);
    step(S, 1); assert.strictEqual(S.ram[0x41], 0xFF, `stage ${st + 1} is driven to its end`);
  }
  assert.deepStrictEqual(packed('index.html'), [drives[0]]);
  for (const r of packed('how-it-works.html')) assert(drives.includes(r), 'a drive of How it works');

  { // the sprite list on the Graphics page, and which hardware sprite takes each entry
    const clip = L.rides(await L.unzip(packed('graphics.html')[0])), joys = L.rides(await L.unzip(drives[1])).map((q) => q.joy);
    replay(begin(1, SEED[1]), joys.slice(0, 170 + clip.length), clip, 170, true);
    const { hand } = g.run('graphics.html', 'led-hands', 'hand');
    for (const own of [2, 4, 6]) {
      const S = make(0), r = S.ram, hw = []; r[0x33] = own; r[0x30] = 20; r[0x4857] = 1; S.chip[0x12] = 0xFF;
      for (let i = 0; i < 20; i++) { r[0x500 + i] = i; r[0x593 + i] = 40; r[0x5A8 + i] = 60 + i * 8; r[0x5BD + i] = 100 + i; }
      S.hooks[0x4913] = (c) => c.rts(); S.hooks[0x4983] = (c) => c.rts(); S.hooks[0x494A] = (c) => { hw.push(c.y); };
      S.call(0x4856); S.call(0x48C0); S.call(0x4929);
      assert.deepStrictEqual(hw, Array.from({ length: 12 }, (_, i) => hand(i + 8, own)), `${own} sprites of the car`);
    }
  }
  { // the barrier's bug, with nothing but the joystick: 38 steps of protection are left
    const clip = L.rides(await L.unzip(packed('discoveries.html')[0])), start = (r) => { r[0x2B14] = 5; };
    assert.strictEqual(clip.length, BUG.length - 360); replay(begin(1, SEED[1], start), BUG, clip, 360);
    const S = begin(1, SEED[1], start), r = S.ram; let end = null;
    for (const j of BUG) { const left = r[0x5E]; step(S, j); if (!end && r[0x203D] === 6) end = [r[0x1B] | r[0x1C] << 8, left]; }
    assert.deepStrictEqual(end, [0x9D5F, 38]);
  }
  for (const [page, name] of [['graphics.html', 'CAST'], ['discoveries.html', 'MEET']]) {
    const src = JSON.parse(g.read(page).match(new RegExp('const ' + name + ' = (\\{.*?\\})[,;]'))[1]), raw = await L.unzip(src.z);
    src.idx.forEach(([k, a], i) => {
      const got = L.rides(raw.subarray(a, i + 1 < src.idx.length ? src.idx[i + 1][1] : raw.length)).map((q) => q.sp);
      assert.deepStrictEqual(got, scene(SCENES[k]), 'scene ' + k);
    });
  }
  console.log(`ok: nine drives, two clips and ${Object.keys(SCENES).length} scenes are the game's own; ${checks.length} screens match`);
})().catch((e) => { console.error(e); process.exit(1); });
