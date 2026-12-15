'use strict';
// The characters' routines ($A017-$A991), each checked alone against the game's (check.js), on the
// moments a player who goes through doors (lib.explorer) meets them.
//   node test/t-ai.js [name ...]
const { check, prefetch } = require('./check.js');
const o = { seeds: [1, 2, 3, 4, 5, 6], frames: 5000, per: 40, every: 2, player: { explore: true } };
const ixOut = (cpu, r) => ({ carry: [cpu.f & 1, r.c ? 1 : 0], ix: [cpu.ix, r.ix] });
const T = {
  find_route_segment: [(P, r) => P.find_route_segment(r.bc, r.de, r.ix), { outs: ixOut }],
  measure_segment_ends: [(P, r) => P.measure_segment_ends(r.a, r.ix)],
  load_waypoint: [(P, r) => P.load_waypoint(r.ix)],
  step_character: [P => P.step_character()],
  ai_think: [(P, r) => P.ai_think(r.ix)],
  ai_next_waypoint: [(P, r) => P.ai_next_waypoint(r.ix)],
  ai_at_door: [P => P.ai_at_door()],
  ai_enter_room: [(P, r) => P.ai_enter_room(r.ix)],
  ai_leave_room: [(P, r) => P.ai_leave_room(r.ix)],
  ai_in_street: [(P, r) => P.ai_in_street(r.ix)],
  ai_reached: [(P, r) => P.ai_reached(r.ix)],
  thief_check: [(P, r) => P.thief_check(r.ix)],
  ai_plan_path: [(P, r) => P.ai_plan_path(r.ix)],
  set_route: [(P, r) => P.set_route(r.hl, r.ix, r.a, r.b, r.c)],
  ai_walk_steps: [(P, r) => P.ai_walk_steps(r.ix, r.hl), { addr: 0xA4FF }],
  ai_find_crossing: [P => P.ai_find_crossing()],
  ai_route_choice: [(P, r) => P.ai_route_choice(r.hl, r.de)],
  draw_characters: [P => P.draw_characters()],
  greet_player: [(P, r) => P.greet_player(r.ix)],
  pickpocket: [(P, r) => P.pickpocket(r.ix)],
  print_names: [P => P.print_names()],
};
const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(T);
prefetch(names.map(n => (T[n][1] && T[n][1].addr) || n), o);
let fails = 0;
for (const name of names) {
  const [call, x] = T[name];
  fails += check(Object.assign({ name, call }, o, x || {})).fails;
}
process.exitCode = fails ? 1 : 0;
