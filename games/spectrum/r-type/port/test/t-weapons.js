'use strict';
// The ship, the Force and the weapons alone against the game's.
const { check, prefetch } = require('./check.js');
const A = {
  read_controls: 0x8B06, ship: 0x94F1, fly_in: 0x8C8B, force: 0x95F6, missiles: 0x93D0,
  fire: 0x9A2C, move_shots: 0x9DA5, bit_shots: 0x9DFA, beam: 0x9E6B, lasers: 0xA01F,
  hits_and_scores: 0xA495, hits_noted: 0xA490, carriers_and_bits: 0x982A,
};
const only = process.argv.slice(2);
// each seed hands the ship its own power-ups: the reflecting laser with everything, the ring laser
// at level 2, the counter-air laser with the bits, and the Force alone
const gifts = { 1: [3, 3, 3, 7, 8, 9], 2: [4, 4, 7], 3: [5, 5, 5, 8, 9], 4: [4], 5: [4, 4, 4, 7, 8, 9] };
const O = { levels: [1, 2, 3, 4, 5, 6, 7, 8], seeds: [1, 2, 3, 4, 5], frames: 3000, per: 10, every: 11, after: 170, god: true, gifts };
prefetch(Object.entries(A).filter(([k]) => !only.length || only.includes(k)).map(([, v]) => v), O);
let f = 0;
const S = [[0xF87C, 0xFC0A]];
const stub = P => { P.play_effect = () => {}; };
const t = o => {
  if (only.length && !only.includes(o.name)) return;
  f += check(Object.assign({ cases: 400, addr: A[o.name], noOut: true, ignore: S }, O, o)).fails ? 1 : 0;
};
t({ name: 'read_controls', call: P => P.read_controls() });
t({ name: 'hits_and_scores', call: P => { stub(P); P.hits_and_scores(0); } });
t({ name: 'hits_noted', call: P => { stub(P); P.hits_noted(); } });
t({ name: 'move_shots', call: P => { stub(P); P.move_shots(); } });
t({ name: 'bit_shots', call: P => { stub(P); P.bit_shots(); } });
t({ name: 'beam', call: P => { stub(P); P.beam(); } });
t({ name: 'lasers', call: P => { stub(P); P.lasers(); } });
t({ name: 'fire', call: P => { stub(P); P.fire(); } });
t({ name: 'missiles', call: P => { stub(P); P.missiles(); } });
t({ name: 'carriers_and_bits', call: P => { stub(P); P.carriers_and_bits(); } });
t({ name: 'force', call: P => { stub(P); P.force(); } });
t({ name: 'ship', call: P => { stub(P); P.ship(); } });
t({ name: 'fly_in', call: P => { stub(P); return P.fly_in(); } });
process.exitCode = f ? 1 : 0;
