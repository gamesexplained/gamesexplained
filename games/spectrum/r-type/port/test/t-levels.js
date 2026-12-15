'use strict';
// Each level's aliens: move_aliens ($9109) on the moments the game calls it, through the whole
// level (the ship cannot be killed while the cases are collected, so the level goes on to its end).
//   node t-levels.js [level ...]
const { check } = require('./check.js');
const levels = process.argv.slice(2).map(Number);
const gifts = { 1: [3, 3, 7], 2: [4, 4, 4, 8, 9], 3: [5, 5, 5, 7] };
let f = 0;
for (const n of levels.length ? levels : [1, 2, 3, 4, 5, 6, 7, 8]) {
  const O = { levels: [n], seeds: [1, 2, 3], frames: 9000, per: 120, every: 23, god: true, gifts };
  f += check(Object.assign({
    addr: 0x9109, name: 'move_aliens level ' + n, readsR: { 1: [0xF708, 0xF711], 3: [0xF539], 4: [0xF6C5, 0xF6CE], 5: [0xE328, 0xE34C, 0xE385], 7: [0xF6DC, 0xF6E5] }[n] || [], cases: 400, noOut: true, ignore: [[0xF87C, 0xFC0A]],
    call: P => { P.play_effect = () => {}; P.move_aliens(); },
  }, O)).fails ? 1 : 0;
}
process.exitCode = f ? 1 : 0;
