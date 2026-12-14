'use strict';
// The drawing routines alone against the game's, as play calls them.
const { check, prefetch } = require('./check.js');
prefetch(['move_sprite', 'move_sprite_de', 'draw_sprite_de', 'erase_sprite_de', 'erase_sprite', 'colour_sprite', 'add_score',
  'draw_lives', 'draw_panel', 'draw_platforms', 'load_aliens', 'build_rocket', 'save_old']);
let f = 0;
const t = o => { f += check(Object.assign({ cases: 200 }, o)).fails ? 1 : 0; };
t({ name: 'move_sprite', call: (P, r) => P.move_sprite(r.ix) });
t({ name: 'move_sprite_de', call: (P, r) => P.move_sprite_de(r.ix, r.de) });
t({ name: 'draw_sprite_de', call: (P, r) => P.draw_sprite_de(r.ix, r.de) });
t({ name: 'erase_sprite_de', call: (P, r) => P.erase_sprite_de(r.de) });
t({ name: 'erase_sprite', call: (P, r) => P.erase_sprite() });
t({ name: 'colour_sprite', call: (P, r) => P.colour_sprite(r.ix) });
t({ name: 'add_score', call: (P, r) => P.add_score(r.bc) });
t({ name: 'draw_lives', call: (P, r) => P.draw_lives() });
t({ name: 'draw_panel', call: (P, r) => P.draw_panel() });
t({ name: 'draw_platforms', call: (P, r) => P.draw_platforms() });
t({ name: 'load_aliens', call: (P, r) => P.load_aliens() });
t({ name: 'build_rocket', call: (P, r) => P.build_rocket(r.a) });
t({ name: 'save_old', call: (P, r) => P.save_old(r.ix) });
process.exitCode = f ? 1 : 0;
