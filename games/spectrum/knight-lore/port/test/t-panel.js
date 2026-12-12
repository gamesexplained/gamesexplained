'use strict';
// Text, the panel, the inventory, the sun and moon, and the rectangles copied, each against the
// game's, on moments of play.
const { check } = require('./check.js');
let fails = 0;
const c = o => { fails += check(Object.assign({ from: 'build_draw_list', cases: 10 }, o)).fails; };
const pos = (k, r) => { k.regs.b = r(192); k.regs.c = r(256); k.regs.h = r(192); k.regs.l = r(256); };
c({ name: 'buffer_address', setup: pos, outs: ['bc', 'hl'], cases: 40 });
c({ name: 'screen_address', setup: pos, outs: ['de'], cases: 40 });
c({ name: 'attr_address', setup: pos, outs: ['de', 'hl'], cases: 40 });
c({ name: 'print_char', setup: (k, r) => { k.regs.a = r(40); k.regs.h = 0xD9 + r(0x14); k.regs.l = r(256); }, outs: ['hl'] });
c({ name: 'print_at', setup: (k, r) => { k.regs.h = 0x20 + r(0x9F); k.regs.l = r(0xC0); k.regs.d = 0xBD; k.regs.e = 0xBA; }, outs: ['de'] });
c({ name: 'print_string', setup: (k, r) => { k.regs.h = 0x20 + r(0x9F); k.regs.l = r(0xC0); k.regs.d = 0xBB; k.regs.e = 0x4C; }, outs: ['de'] });
c({ name: 'draw_menu_text', setup: (k, r) => { k.M[0x5BB8] = r(2); } });
c({ name: 'menu_highlight', setup: (k, r) => { k.M[0x5BA4] = r(16); } });
c({ name: 'print_bcd', setup: (k, r) => { k.regs.h = 0xDA; k.regs.l = r(256); k.regs.d = 0x5B; k.regs.e = 0xB9; k.regs.b = 1 + r(2); }, outs: ['hl', 'de'] });
c({ name: 'calc_rating', setup: (k, r) => { for (let a = 0x5BE8; a < 0x5C08; a++) k.M[a] = r(2) ? r(256) : 0; k.M[0x5BBB] = r(15); } , cases: 30 });
for (const name of ['draw_days', 'draw_lives_icon', 'draw_lives', 'draw_day_label', 'draw_panel', 'draw_border', 'colour_panel',
  'colour_sun_window', 'draw_inventory', 'build_tables']) c({ name });
c({ name: 'update_inventory', setup: (k, r) => { k.M[0x5BB4] = r(2); } });
c({ name: 'sun_moon_tick', setup: (k, r) => { k.M[0x5BA2] = r(2) ? 0 : r(256); k.M[0xC44D + 0x1A] = r(2) ? 0xE0 : r(256); k.M[0x5BB9] = [0x39, 0x12, 0x05][r(3)]; k.M[0xC44D] ^= r(2); } , cases: 30 });
c({ name: 'fill_rect', setup: (k, r) => { k.regs.h = 0xD9 + r(0x10); k.regs.l = r(256); k.regs.b = 1 + r(8); k.regs.c = 1 + r(20); k.regs.a = r(256); } });
c({ name: 'copy_rect', setup: (k, r) => { k.regs.h = 0xD9 + r(0x10); k.regs.l = r(256); k.regs.b = 1 + r(30); k.regs.c = 1 + r(8); k.regs.d = 0x57; k.regs.e = 0xE0 + r(20); }, outs: ['hl', 'de'] });
c({ name: 'copy_panel_cells', setup: (k, r) => { k.regs.b = r(0x30); k.regs.c = r(256); } });
process.exitCode = fails ? 1 : 0;
