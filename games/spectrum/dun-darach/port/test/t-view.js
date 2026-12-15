'use strict';
// The street view's routines, each checked alone against the game's (check.js).
const { check, prefetch } = require('./check.js');
const o = { seeds: [1, 2, 3, 4], frames: 3000, per: 40, every: 2 };
prefetch(['scroll_view', 'find_segment', 'draw_whole_view', 'draw_screen', 'redraw_location', 'enter_location', 'show_district'], o);
let fails = 0;
const t = (name, call, x = {}) => { fails += check(Object.assign({ name, call }, o, x)).fails; };
t('scroll_view', P => P.scroll_view());
t('find_segment', P => P.find_segment());
t('draw_whole_view', P => P.draw_whole_view());
t('draw_screen', P => P.draw_screen());
t('redraw_location', P => P.redraw_location());
t('enter_location', (P, r) => P.enter_location(r.a));
t('show_district', P => P.show_district(), { outs: (cpu, a) => ({ a: [cpu.a, a] }) });
process.exitCode = fails ? 1 : 0;
