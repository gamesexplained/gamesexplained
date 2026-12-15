#!/usr/bin/env node
// Run every replay of reference/amc-scenes.js (the How it works and Discoveries pages' scenes) on the
// port in node, as the pages run them, and check that each shows what the pages say it shows:
// - title: the title page with the logo's four sprites ($DF-$E2) in place, before any game;
// - fight: camel 1 in view and hit (its shield falls at least two levels), the ship's four
//   shields taken by bolts one at a time, and the ship destroyed, all between from and to;
// - far: camel 1 standing at camel_x 128 or more for most of the scene, the bullet on its top half
//   in many samples there, and none of them counted as a hit; some hits counted below 128; four
//   bolts start between frames 560 and 940 (the Discoveries clock), each with the clock $A2 in the
//   open half (0, 1 or $82-$FF) as aim_bolt starts it, and two of them at $82;
// - near: the ship facing left at the right of the screen, camel 6 walking from the left to
//   camel_x 128 and more, hits counted below 128, the bullet on its top half there and none counted;
// - warp: the hyperwarp started by the last camel's destruction, the rockets dodged, and the ship
//   arriving in sector 2 with all five jets;
// - through: a camel's sign at the scanner's end ($04C6) and SECTOR DEFENCES PENETRATED written,
//   with the ship never touched before;
// - llama: with the leading camel's sign moved on, the sign at the scanner's end and then the high
//   score's LLAMA replaced by 0000000, both between from and to;
// - nasty: a nasty bolt ($55 = $FF) in flight, and the ship destroyed with its four shields.
// The port itself is held against the game by test_play.js.
//   node games/c64/attack-of-the-mutant-camels/test_scenes.js
const path = require('path'), ROOT = path.resolve(__dirname, '../../..');
globalThis.C64Sid = null; globalThis.C64 = null;
require(path.join(ROOT, 'site/lib/collide.js'));
const { loadListing } = require(path.join(ROOT, 'kit/c64/machine.js'));
require(path.join(__dirname, 'reference/amc-core.js'));
for (const g of ['amc-g1-ship.js', 'amc-g2-camels.js', 'amc-g3-game.js']) require(path.join(__dirname, 'reference', g));
const AmcPlay = require(path.join(__dirname, 'reference/amc-play.js'));
const AmcScenes = require(path.join(__dirname, 'reference/amc-scenes.js'));
const M0 = loadListing(path.join(__dirname, 'listing.json'));
let fails = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) fails++; };

function run(name, each) {
  const sc = AmcScenes.SCENES[name], list = AmcScenes.inputs(sc);
  const M = M0.slice(), S = AmcPlay.create({ M, groups: globalThis.AMC_GROUPS }), st = {};
  const t = { touchHi: 0, hitHi: 0, touchLo: 0, hitLo: 0 };
  const read = S.P.mid_jump_entry;
  S.P.mid_jump_entry = function () {
    const a = read.apply(this, arguments);
    if (M[0x23] !== 0xFF && (a & 2) && (a & 0x18)) {
      const hit = (a & 0x7A) === 0x0A || (a & 0x7A) === 0x12, hi = M[0x42] >= 128;
      if (hi) { t.touchHi++; if (hit) t.hitHi++; } else { t.touchLo++; if (hit) t.hitLo++; }
    }
    return a;
  };
  for (let f = 0; f < sc.to; f++) {
    const i = list[f] || { joy: 0x1F };
    if (i.pokes) for (const [a, v] of i.pokes) M[a] = v;
    S.joy = i.joy === 'dodge' ? AmcScenes.dodge(S, st) : i.joy;
    S.run((f + 1) * AmcPlay.FRAME);
    each(f + 1, M, S, t);
  }
  return t;
}
const vec = (M) => M[0x0314] | M[0x0315] << 8;

{ // title
  let logo = false, game = false;
  run('title', (f, M, S) => { if (f === 420) logo = [0, 1, 2, 3].every((n) => M[0x07F8 + n] >= 0xDF && M[0x07F8 + n] <= 0xE2) && (S.vic[0x15] & 15) === 15; if (vec(M) === 0x1AA8) game = true; });
  check(logo && !game, 'title: the logo\'s four sprites on the title page, no game started');
}
{ // fight
  const sc = AmcScenes.SCENES.fight; let low = 6, shields = [], lost = 0, inView = 0;
  run('fight', (f, M) => {
    if (f < sc.from) return;
    if (M[0x23] === 1) { inView++; low = Math.min(low, M[0x22E8]); }
    if (shields.length && M[0x61] !== shields[shields.length - 1]) shields.push(M[0x61]); else if (!shields.length) shields.push(M[0x61]);
    if (M[0x6C] === 4 && !lost) lost = f;
  });
  check(inView > 100 && low <= 4, `fight: camel 1 in view ${inView} frames, its shield down to level ${low}`);
  check(shields.join() === '4,3,2,1,0,4', `fight: the ship's shields ${shields.join(' ')}`);
  check(lost > 0 && lost <= sc.to, `fight: the ship destroyed at frame ${lost}`);
}
{ // far
  const sc = AmcScenes.SCENES.far; let hi = 0, all = 0;
  const t = run('far', (f, M) => { if (f >= sc.from && M[0x23] === 1) { all++; if (M[0x42] >= 128) hi++; } });
  check(hi > all / 2, `far: camel 1 at camel_x 128 or more in ${hi} of its ${all} frames in view`);
  check(t.touchHi >= 50 && t.hitHi === 0, `far: the bullet on its top half ${t.touchHi} times at 128 or more, ${t.hitHi} counted`);
  check(t.hitLo > 0, `far: ${t.hitLo} hits counted below 128`);
  // the clock's value as aim_bolt starts each bolt, as the Discoveries dial marks it
  const starts = []; let frame = 0;
  run('far', (f, M, S) => {
    frame = f;
    if (f === 1) { const aim = S.P.aim_bolt; S.P.aim_bolt = function () { if (frame >= 559 && frame < 940) starts.push(M[0xA2]); return aim.apply(this, arguments); }; }
  });
  const open = (a) => a < 2 || a >= 0x82;
  check(starts.length === 4 && starts.every(open) && starts.filter((a) => a === 0x82).length === 2, `far: bolts started at $A2 ${starts.join(', ')} between frames 560 and 940`);
}
{ // near
  const sc = AmcScenes.SCENES.near; let right = 0, faceLeft = true;
  const t = run('near', (f, M, S) => {
    if (f < sc.from) return;
    if (M[0x23] >= 1 && M[0x23] <= 6 && M[0x42] >= 128) right++;
    if (M[0x11]) faceLeft = false;
  });
  check(faceLeft && right > 50, `near: the ship facing left, the camel at camel_x 128 or more in ${right} frames`);
  check(t.touchHi >= 30 && t.hitHi === 0 && t.hitLo > 0, `near: the bullet on its top half ${t.touchHi} times at 128 or more, ${t.hitHi} counted; ${t.hitLo} hits below 128`);
}
{ // warp
  const sc = AmcScenes.SCENES.warp; let warp = 0, end = 0;
  const M = { m: null };
  run('warp', (f, m) => { M.m = m; if (m[0x55] === 0x80 && !warp) warp = f; if (warp && !end && m[0x55] !== 0x80) end = f; });
  const m = M.m;
  check(warp >= sc.from && end > warp && end <= sc.to, `warp: the hyperwarp from frame ${warp} to ${end}`);
  check(m[0x6F] === 2 && m[0x6C] === 5 && vec(m) === 0x1AA8, `warp: sector ${m[0x6F]}, jets ${m[0x6C]} at the end`);
}
{ // through
  const sc = AmcScenes.SCENES.through; let at = 0, text = false, shot = false;
  run('through', (f, M) => {
    if (M[0x04C6] === 0x24 && !at) at = f;
    if (at && String.fromCharCode(...Array.from(M.subarray(0x07C6, 0x07E0)).map((c) => (c < 32 ? c + 64 : c))).includes('PENETRATED')) text = true;
    if (M[0x61] !== 4 && vec(M) === 0x1AA8 && !at) shot = true;
  });
  check(at >= sc.from && at <= sc.to, `through: a camel's sign at the scanner's end at frame ${at}`);
  check(text, 'through: SECTOR DEFENCES PENETRATED on the screen');
  check(!shot, 'through: the ship untouched before it');
}
{ // llama
  let at = 0, hs = 0;
  run('llama', (f, M) => {
    if (M[0x04C6] === 0x24 && !at) at = f;
    if (!hs && String.fromCharCode(...M.subarray(0x1078, 0x107F)) === '0000000') hs = f;
  });
  const sc = AmcScenes.SCENES.llama;
  check(at >= sc.from && hs > at && hs <= sc.to, `llama: the sign at the scanner's end at frame ${at}, the high score LLAMA replaced by 0000000 at ${hs}`);
}
{ // nasty
  let nasty = 0, shieldsThen = -1, lost = 0;
  run('nasty', (f, M) => { if (M[0x55] === 0xFF && !nasty) { nasty = f; shieldsThen = M[0x61]; } if (M[0x6C] === 4 && !lost) lost = f; });
  check(nasty > 0 && shieldsThen === 4 && lost > nasty, `nasty: a nasty bolt from frame ${nasty} with the ship's shields at ${shieldsThen}, the ship destroyed at ${lost}`);
}
if (fails) { console.log(fails + ' failed'); process.exit(1); }
console.log('all scenes show what their pages say');
