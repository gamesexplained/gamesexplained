'use strict';
// The object handlers alone against the game's, as the main loop calls them (IX the record).
const { check, prefetch } = require('./check.js');
const H = {
  empty_slot: 0x691B, jetman_flying: 0x73B2, jetman_walking: 0x7571, alien_meteor: 0x6DD3, rocket_part: 0x651F,
  alien_ball: 0x6CF5, alien_darter: 0x6C2F, alien_diver: 0x63DA, explosion: 0x68B1, rocket_on_pad: 0x6707,
  rocket_takeoff: 0x66C7, rocket_landing: 0x66EB, sound_rising: 0x6854, sound_low: 0x684B, bonus_item: 0x6498,
  alien_chaser: 0x6AEF, laser: 0x6FFC, alien_bouncer: 0x6A6C, spawn_fuel: 0x6630, fire_laser: 0x6F91,
};
const only = process.argv.slice(2);
const names = Object.keys(H).filter(n => !only.length || only.includes(n));
const o = { seeds: [1, 2, 3, 4, 5, 6], frames: 3000, per: 80 };
prefetch(names.map(n => H[n]), o);
let f = 0;
for (const name of names) {
  const r = check(Object.assign({ name, addr: H[name], cases: 400, show: 2, call: (P, r) => P[name](r.ix) }, o));
  if (r.fails) f++;
}
process.exitCode = f ? 1 : 0;
