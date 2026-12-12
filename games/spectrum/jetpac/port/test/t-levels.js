'use strict';
// The object handlers on waves 2 to 8 (levels 1-7), where each kind of alien comes.
const { check, prefetch } = require('./check.js');
const H = {
  jetman_flying: 0x73B2, jetman_walking: 0x7571, alien_meteor: 0x6DD3, rocket_part: 0x651F,
  alien_ball: 0x6CF5, alien_darter: 0x6C2F, alien_diver: 0x63DA, explosion: 0x68B1, rocket_on_pad: 0x6707,
  rocket_takeoff: 0x66C7, rocket_landing: 0x66EB, sound_rising: 0x6854, sound_low: 0x684B, bonus_item: 0x6498,
  alien_chaser: 0x6AEF, laser: 0x6FFC, alien_bouncer: 0x6A6C, spawn_fuel: 0x6630,
};
const levels = process.argv[2] ? process.argv[2].split(',').map(Number) : [1, 2, 3, 4, 5, 6, 7];
let f = 0;
for (const level of levels) {
  const o = { seeds: [1, 2, 3], frames: 2500, per: 40, level };
  prefetch(Object.values(H), o);
  console.log('level ' + level);
  for (const [name, addr] of Object.entries(H)) {
    const r = check(Object.assign({ name, addr, cases: 120, show: 2, call: (P, r) => P[name](r.ix) }, o));
    if (r.fails) f++;
  }
}
process.exitCode = f ? 1 : 0;
