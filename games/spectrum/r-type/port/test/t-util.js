'use strict';
// The small routines alone against the game's, as play calls them.
const { check, prefetch } = require('./check.js');
const A = { print_text: 0xC084, print_tall: 0xC081, add_score: 0xC23F, draw_lives: 0x9234, draw_panel: 0xC44B, check_extra_life: 0xFDA5,
  random_byte: 0xC05D, map_cell: 0xC0E4, clear_map_block: 0xC20B, colour_block: 0xC3F9, alien_slot_full: 0x8FCB, hits_shot: 0xA46B,
  hits_alien: 0xA470, table_83ef: 0xA486, explosion_slot: 0xA5A5, clear_hit_records: 0xC06A, fill_bytes: 0xFDF0, move_by_step: 0xC3D1, table_word: 0x91E6 };
prefetch(Object.values(A));
let f = 0;
const t = o => { f += check(Object.assign({ cases: 150, addr: A[o.name] }, o)).fails ? 1 : 0; };
const F = cpu => cpu.f;
t({ name: 'print_text', call: (P, r) => P.print_text(r.hl, r.b, r.c), outs: (cpu, res) => ({ hl: [cpu.h << 8 | cpu.l, res.hl], c: [cpu.c, res.c] }) });
t({ name: 'print_tall', call: (P, r) => P.print_tall(r.hl, r.b, r.c), outs: (cpu, res) => ({ hl: [cpu.h << 8 | cpu.l, res.hl], c: [cpu.c, res.c] }) });
t({ name: 'add_score', call: (P, r) => P.add_score(r.d, r.e) });
t({ name: 'draw_lives', call: (P, r) => P.draw_lives(r.a, r.b, r.c) });
t({ name: 'draw_panel', call: (P, r) => P.draw_panel() });
t({ name: 'check_extra_life', call: (P, r) => P.check_extra_life() });
t({ name: 'random_byte', call: (P, r) => P.random_byte(), outs: (cpu, res) => ({ a: [cpu.a, res] }) });
t({ name: 'map_cell', call: (P, r) => P.map_cell(r.b, r.c), outs: (cpu, res) => ({ a: [cpu.a, res.a], de: [cpu.d << 8 | cpu.e, res.de], c: [!!(cpu.f & 1), res.c], z: [!!(cpu.f & 64), res.z] }) });
t({ name: 'clear_map_block', call: (P, r) => P.clear_map_block(r.b, r.c, r.hl) });
t({ name: 'colour_block', call: (P, r) => P.colour_block(r.b, r.c, r.hl, r.a) });
t({ name: 'alien_slot_full', call: (P, r) => P.alien_slot_full(r.a), outs: (cpu, res) => ({ hl: [cpu.h << 8 | cpu.l, res.hl], z: [!!(cpu.f & 64), res.z] }) });
t({ name: 'hits_shot', call: (P, r) => P.hits_shot(r.a), outs: (cpu, res) => ({ c: [!!(cpu.f & 1), res.c] }) });
t({ name: 'hits_alien', call: (P, r) => P.hits_alien(r.a), outs: (cpu, res) => ({ c: [!!(cpu.f & 1), res.c] }) });
t({ name: 'table_83ef', call: (P, r) => P.table_83ef(), outs: (cpu, res) => ({ a: [cpu.a, res] }) });
t({ name: 'explosion_slot', call: (P, r) => P.explosion_slot(), outs: (cpu, res) => ({ hl: [cpu.h << 8 | cpu.l, res.hl], z: [!!(cpu.f & 64), res.z] }) });
t({ name: 'clear_hit_records', call: (P, r) => P.clear_hit_records() });
t({ name: 'fill_bytes', call: (P, r) => P.fill_bytes(r.hl, r.bc, r.a) });
t({ name: 'move_by_step', call: (P, r) => P.move_by_step(r.a, r.b, r.c), outs: (cpu, res) => ({ b: [cpu.b, res.b], c: [cpu.c, res.c] }) });
t({ name: 'table_word', call: (P, r) => P.table_word(r.a, r.hl), outs: (cpu, res) => ({ hl: [cpu.h << 8 | cpu.l, res] }) });
process.exitCode = f ? 1 : 0;
