'use strict';
// site/lib/scumm.js on resources written by hand, each byte's meaning beside it: the packed stream's
// three kinds of code, a room with an object that depends on another, multicolour and plain cells,
// and an actor's limbs in version 0's costume format and in version 1's. Nothing here comes from a
// game's disks. The same file is held against the games' own code by test_rooms.js and
// test_costumes.js in their folders. Exits 1 on any failure.
//   node kit/scumm/test_scumm_draw.js
const assert = require('assert'), path = require('path');
require(path.join(__dirname, '..', '..', 'site', 'lib', 'scumm.js'));
const S = globalThis.Scumm;
const b64 = (a) => Buffer.from(a).toString('base64');
const take = (d, n) => Array.from({ length: n }, () => d());
const word = (v) => [v & 255, v >> 8];

// The stream: four common bytes, then the codes
{
  const s = [10, 20, 30, 40, 0x01, 7, 8, 0x42, 9, 0x81, 0xA0, 0xC0, 0xE2, 0x00, 5];
  const want = [7, 8, 9, 9, 9, 10, 10, 20, 30, 40, 40, 40, 5];
  assert.deepStrictEqual(take(S.decoder(s, 0), want.length), want, 'copied, repeated and common bytes');
  assert.deepStrictEqual(take(S.decoder([99, 99, ...s], 2), want.length), want, 'the same from index 2');
  assert.deepStrictEqual([...S.bytes(b64([0, 127, 255]))], [0, 127, 255], 'bytes');
}

// A room of 3 by 2 cells: object 1 (at 1, 0) is drawn over the background, and object 2 (at 2, 1, two
// cells wide, so its right half is off the room) only while object 1 is not drawn
const lit = (a) => { const o = [0, 0, 0, 0]; for (let i = 0; i < a.length; i += 64) { const p = a.slice(i, i + 64); o.push(p.length - 1, ...p); } return b64(o); };
{
  const cs = new Array(2048).fill(0);
  cs[8] = 0x1B;                                   // character 1, first row: pixel pairs 00 01 10 11
  const room = { w: 3, h: 2, bg: 6, c1: 1, c2: 2, cs: lit(cs), mn: 8, mch: b64([...word(8), 0, 0, 0, 0, 0x47, 0xFF]),
    pic: lit([1, 2, 3, 4, 5, 6]), col: lit([8 + 5, 0, 5, 0, 0, 0]), mask: lit([0, 1, 2, 3, 4, 5]),        // a column at a time
    objs: [[1, 'one', 1, 0, 1, 1, 0, 0, 1, lit([1, 5, 77])], [2, 'two', 2, 1, 2, 1, 1, 0, 0, lit([50, 51, 60, 61, 70, 71])]] };
  let c = S.roomCells(room, [false, false]);
  assert.deepStrictEqual([...c.chr], [1, 3, 5, 2, 4, 6], 'the characters, row by row');
  assert.deepStrictEqual([...c.mask], [0, 2, 4, 1, 3, 5], 'the mask, row by row');
  assert.deepStrictEqual([...c.mch], new Array(8).fill(255), 'the mask characters, past their size');
  assert.deepStrictEqual(c.shown, [false, false]);
  c = S.roomCells(room, [true, true]);
  assert.deepStrictEqual(c.shown, [true, false], 'object 2 waits for object 1 to be gone');
  assert.deepStrictEqual([c.chr[1], c.col[1], c.mask[1], c.chr[5]], [1, 5, 77, 6], "object 1's cell");
  c = S.roomCells(room, [false, true]);
  assert.deepStrictEqual([c.chr[5], c.col[5], c.mask[5], c.chr[3]], [50, 60, 70, 2], "object 2's left half, and nothing round the edge");
  const p = S.roomPixels(S.roomCells(room, [true, false]), room);
  assert.deepStrictEqual([p.w, p.h], [24, 16]);
  assert.deepStrictEqual([...p.px.slice(0, 16)], [6, 6, 1, 1, 2, 2, 5, 5, 6, 6, 6, 5, 5, 6, 5, 5], 'a multicolour cell, then a plain one');
}

const row = (col, r) => [...col.slice(r * 3, r * 3 + 3)];

// Version 0: limb 0 has a run of two pictures, every other limb an empty one. From byte 9 on: the low
// bytes of the pictures' addresses at 2, a frame's place in them at 6, the high bytes at 9, the
// commands at 12 and the animation at 28
{
  const pics = [[1, 2, 0, 0, 0, 2, 0x1B, 0xFF], [1, 1, 1, 0, 0, 0, 0xE4], [1, 0, 0, 0, 0, 0]], at = [];
  let p = 44;
  for (const q of pics) { at.push(p); p += q.length; }
  const cmds = [8, 9, 9, 9, 9, 9, 9, 9, 10, 13, 6, 7, 0xFF, 8, 8, 0xFF];       // limb 0's run at 10, the others' at 13
  const costume = (limb0) => [0, 0, 0, 0, 9, ...word(12), ...word(28), 0, 0, ...at.map((a) => a & 255), 0, 0, 1, 2, ...at.map((a) => a >> 8),
    ...cmds, limb0, 0, 0, 0, 0, 0, 0, 0, limb0, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF, ...pics.flat()];
  const D = costume(0), st = S.v0.state(), seen = [];
  S.v0.start(D, st, 0, 1);                                                      // once more after the first time
  for (let i = 0; i < 5; i++) { S.v0.step(D, st); seen.push(S.v0.picture(D, st, 0) - 9); }
  assert.deepStrictEqual(seen, [at[1], at[0], at[1], at[1], at[1]], 'the run played, repeated once and held');
  assert.deepStrictEqual(row(S.v0.drawLimbs(D, st, 100), 100), [0, 0xE4, 0], 'the second picture, one byte in');
  const M = costume(0x80), sm = S.v0.state();
  S.v0.start(M, sm, 0, 255); S.v0.step(M, sm); S.v0.step(M, sm);
  let col = S.v0.drawLimbs(M, sm, 100);
  assert.deepStrictEqual([row(col, 100), row(col, 101), row(col, 102)], [[0, 0, 0xE4], [0, 0, 0xFF], [0, 0, 0]], 'the first picture mirrored');
  col = new Uint8Array(768).fill(0xAA);
  assert.strictEqual(S.v0.drawPicture(D, 9 + at[0], 100, col, 0), 2, 'how far up the next limb starts');
  assert.deepStrictEqual(row(col, 100), [0x9B, 0xAA, 0xAA], 'a transparent pixel leaves what is behind');
  assert.strictEqual(S.v0.drawPicture(D, 9 + at[0], 0x92, col, 0), null, 'a picture off the column');
  assert.throws(() => S.v0.drawPicture([3, 1, 1, 0, 0, 0, 0, 0, 0], 0, 100, col, 0), /fatal error 4/);
}

// Version 1: animation 0 loops limb 0 over two frames and hides limb 1; animation 1 plays them once
{
  const pics = [[1, 2, 0, 0, 0, 0, 0x82, 0x1B], [2, 1, 1, 0, 0, 0, 0x02, 0xFF, 0xE4]];
  const anims = 0x18, frames = anims + 8, limb = frames + 2, p0 = limb + 4, p1 = p0 + pics[0].length;
  const D = [1, 0x57, ...word(frames), ...new Array(8).fill(word(limb)).flat(), ...word(anims), ...word(anims + 4),
    0xC0, 0, 1, 0xFF, 0x80, 0, 0x81, 0,           // limbs 0 and 1: from frame 0 one more, hidden; limb 0: the same, once
    0, 0x81,                                      // frame 1 asks for the sound
    ...word(p0), ...word(p1), ...pics.flat()];
  const run = (anim, mirror) => { const st = S.v1.state(), out = []; S.v1.start(D, st, anim); for (let i = 0; i < 3; i++) { const r = S.v1.drawLimbs(D, st, 100, mirror); out.push([row(r.col, 98), row(r.col, 99), r.animating, r.sound]); } return out; };
  const first = [[0, 0, 0], [0x1B, 0, 0], 1, 0], second = [[0, 0, 0], [0, 0xFF, 0xE4], 1, 1];
  assert.deepStrictEqual(run(0, false), [second, first, second], 'a looping limb');
  assert.deepStrictEqual(run(1, false), [second, [...second.slice(0, 2), 0, 1], [...second.slice(0, 2), 0, 1]], 'a limb that plays once holds its last');
  assert.deepStrictEqual(run(0, true)[0].slice(0, 2), [[0, 0, 0], [0x1B, 0xFF, 0]], 'facing left');
  const st = S.v1.state();
  for (const a of [2, 0xF8]) S.v1.start(D, st, a);
  assert.deepStrictEqual(st, S.v1.state(), 'an animation the costume lacks, and a turn');
  assert.throws(() => S.v1.drawPicture([3, 1, 1, 0, 0, 0, 0, 0], 0, 100, new Uint8Array(384), false), /fatal error 7/);
}
console.log('scumm.js: the stream, a room, and a costume of versions 0 and 1 draw as written');
