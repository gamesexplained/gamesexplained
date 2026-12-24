'use strict';
// Holds the Discoveries tab's "swing-over" widget (block friday-swing in discoveries.html), which
// runs Jason's hunt in the church with the game's own code. Checked:
//  - every blow lands on every friend but 3 and 7; on those two, the shortest, it lands from the
//    right (the left half of the room) and never from the left (the right half);
//  - the pictures the page shows say the same: a blow lands exactly when the second touches, the
//    first never does, the third always does, and the blow that misses is one pixel too high;
//  - Jason reaches a friend wherever the page lets the reader put them;
//  - the widget's swing is the one of a whole round: seed 4, where Jason swings at friend 7 by the
//    font to the end, shows the same pictures at the same places, frame by frame;
//  - with the player in another room, the blows land on friend 7 too, and the friend dies;
//  - with someone's sprite over friend 7's (here the player's), the blows land, as they did in the
//    round of seed 48 each time friend 8 walked through;
//  - the blocks shared with gameplay.html are the same in both pages.
const path = require('path');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const kit = require(path.resolve(__dirname, '../../../kit/cpu/cpu6502.js'));
const g = game(__dirname);
g.sameBlock('friday-camp'); g.sameBlock('createScreamDriver');
const { fridayCamp } = g.run('discoveries.html', 'friday-camp', 'fridayCamp');
global.fridayCamp = fridayCamp;
const { fridaySwing, swingFloor } = g.run('discoveries.html', 'friday-swing', 'fridaySwing', 'swingFloor');
const ram = g.listing('parts/game/listing.json').ram;
let bad = 0;
const fail = t => { console.log('FAIL ' + t); bad++; };

for (let friend = 0; friend < 10; friend++) for (const [x, y] of [[160, 39], [196, 83], [116, 57], [112, 57], [80, 61], [60, 83]]) {
  const S = fridaySwing(ram, kit, { friend, x, y, strength: 79 }), right = x >= 116, safe = (friend & 3) === 3 && right;
  while (S.swings < 6) S.frame();
  const [a, b, c] = S.stages, name = `friend ${friend} at ${x}, ${y}`;
  if (S.m[0x08ED + S.J] - S.x !== (right ? -12 : 12)) fail(`${name}: Jason should stand 12 pixels to the ${right ? 'left' : 'right'}`);
  if (S.landed !== (safe ? 0 : 5)) fail(`${name}: ${S.landed} of 5 blows landed`);
  if (a.touch.hit.length || !c.touch.hit.length || (b.touch.hit.length > 0) === safe) fail(`${name}: the pictures touch on ${a.touch.hit.length}, ${b.touch.hit.length} and ${c.touch.hit.length} pixels`);
  if (safe && b.touch.gap !== 0) fail(`${name}: the second picture should pass right above the head, is ${b.touch.gap} rows off`);
  if (right !== (a.blow.x > 256)) fail(`${name}: the first picture is at x ${a.blow.x}`);
}

let spots = 0;
for (let y = 39; y <= 83; y += 4) for (let x = 44; x <= 220; x += 16) {
  const p = swingFloor(x, y);
  if (p[0] !== x) continue;
  const S = fridaySwing(ram, kit, { friend: 7, x: 128, y: 57 });
  for (let f = 0; f < 30; f++) S.frame();
  S.place(x, y); S.m[0x0939 + 7] = 79; spots++;
  let f = 0; const from = S.swings;
  while (S.swings < from + 3 && f < 700) { S.frame(); f++; }
  if (f === 700) fail(`Jason does not reach a friend at ${x}, ${y}: he is at ${S.m[0x08ED + S.J]}, ${S.m[0x08F8 + S.J]}`);
}

{
  const C = fridayCamp(ram, kit, { seed: 4 }), S = fridaySwing(ram, kit, { friend: 7, x: 160, y: 39 }), m = C.m;
  while (!C.over && !(m[0x0992] === 6 && m[0x0993] === 7 && m[0x08E2 + 6] === 0x81 && m[0x08ED + 6] === 148 && m[0x08F8 + 6] === 39)) C.step();
  const say = c => {
    const v = c.vic, out = [], at = s => `${v[s * 2] + (v[0x10] >> s & 1 ? 256 : 0)},${v[s * 2 + 1]}`;
    for (let s = 0; s < 4; s++) if ((v[0x15] >> s & 1) && c.m[0x09BB + s] === 8) out.push(`friend ${at(s)} #${c.m[0x57F8 + s]}`);
    for (let s = 0; s < 4; s++) if ((v[0x15] >> s & 1) && c.m[0x09BB + s] === 7) out.push(`Jason ${at(s)}`);
    if (v[0x15] >> 5 & 1) out.push(`blow ${at(5)} #${c.m[0x57FD]}`);
    return out.join(', ');
  };
  // from the first frame of a swing in each, the pictures shown, each once
  const swing = (c, frame) => {
    const list = [];
    for (let f = 0, on = 0; f < 400 && list.length < 400; f++) {
      frame();
      const first = (c.vic[0x15] >> 5 & 1) && c.m[0x57FD] === 0xFD;
      if (!on && !first) on = 1; else if (on === 1 && first) on = 2;
      if (on === 2) list.push(say(c));
    }
    return list.slice(0, 200);
  };
  const a = swing(C, () => C.frame()), b = swing(S.C, () => S.frame());
  const set = l => [...new Set(l.filter(t => /friend/.test(t) && /Jason/.test(t)))].join(' | ');
  if (a.length < 200 || set(a) !== set(b)) fail(`the widget's swing differs from the round's:\n  ${set(a)}\n  ${set(b)}`);
}

{
  const S = fridaySwing(ram, kit, { friend: 7, x: 160, y: 39 });
  while (S.swings < 4) S.frame();
  if (S.landed) fail('no blow should land on friend 7 while the player is in the room');
  S.C.enter(36);
  for (let f = 0; f < 600 && !S.dead; f++) S.frame();
  if (!S.dead) fail(`friend 7 should die once the player is in another room; strength ${S.strength}`);
}
{
  const S = fridaySwing(ram, kit, { friend: 7, x: 160, y: 59, strength: 79 });
  S.m[0x08F7] = 164; S.m[0x0902] = 63;
  while (S.swings < 4) S.frame();
  if (S.landed !== 3) fail(`with the player's sprite over friend 7's, ${S.landed} of 3 blows landed`);
}
console.log(bad ? `${bad} failure(s)` : `swing-over: all checks pass, Jason reaching ${spots} spots; the blocks shared with gameplay.html are the same`);
process.exit(bad ? 1 : 0);
