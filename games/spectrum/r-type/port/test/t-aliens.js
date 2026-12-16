'use strict';
// The aliens' engine routines alone against the game's.
const { check, prefetch } = require('./check.js');
const A = { attack_table: 0x8FDD, alien_fire: 0xC2FB, move_bullets: 0xC348, boss_explosion: 0xC0F9, checkpoints: 0xC2D6, kill_ship: 0x91F2, explode_alien: 0xA599 };
const O = { levels: [1, 2, 3, 4, 5, 6, 7, 8], seeds: [1, 2], frames: 1500, per: 25 };
prefetch(Object.values(A), O);
let f = 0;
const t = o => { f += check(Object.assign({ cases: 200, addr: A[o.name] }, O, o)).fails ? 1 : 0; };
const stub = P => { P.play_effect = () => {}; };
t({ name: 'attack_table', call: P => { stub(P); P.attack_table(); }, noOut: true });
t({ name: 'alien_fire', call: (P, r) => P.alien_fire(r.b, r.c, r.iy) });
t({ name: 'move_bullets', call: P => { stub(P); P.move_bullets(); }, noOut: true, ignore: [[0xF87C, 0xFC0A]] });
t({ name: 'boss_explosion', call: P => { stub(P); P.boss_explosion(); }, noOut: true, ignore: [[0xF87C, 0xFC0A]] });
t({ name: 'checkpoints', call: P => P.checkpoints() });
// a boss is destroyed seldom in seeded play: boss_killed on the moments checkpoints is called
t({ name: 'boss_killed', addr: 0xC19C, at: A.checkpoints, call: P => P.boss_killed() });
t({ name: 'kill_ship', call: P => { stub(P); P.kill_ship(); }, noOut: true, ignore: [[0xF87C, 0xFC0A]] });
process.exitCode = f ? 1 : 0;
