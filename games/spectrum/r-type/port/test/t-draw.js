'use strict';
// The drawing routines alone against the game's, as play calls them.
const { check, prefetch } = require('./check.js');
const A = { draw_sprite: 0x8CFD, draw_mirrored: 0x8D65, draw_flipped: 0x8DD3, draw_both: 0x8E29, engine_sprite: 0x8E8C, level_sprite: 0x8E85, run_explosions: 0xC40E };
prefetch(Object.values(A));
let f = 0;
const t = o => { f += check(Object.assign({ cases: 200, addr: A[o.name] }, o)).fails ? 1 : 0; };
for (const n of ['draw_sprite', 'draw_mirrored', 'draw_flipped', 'draw_both'])
  t({ name: n, call: (P, r) => P[n](r.b, r.c, r.de, r.hl), outs: (cpu, res) => ({ hl_: [cpu.h_ << 8 | cpu.l_, res.hl], bc: [cpu.b << 8 | cpu.c, res.b << 8 | res.c], de: [cpu.d << 8 | cpu.e, res.d << 8 | res.e], hl: [cpu.h << 8 | cpu.l, res.h << 8 | res.l] }) });
t({ name: 'engine_sprite', call: (P, r) => P.engine_sprite(r.a), outs: (cpu, res) => ({ de: [cpu.d << 8 | cpu.e, res.de], hl: [cpu.h << 8 | cpu.l, res.hl] }) });
t({ name: 'level_sprite', call: (P, r) => P.level_sprite(r.a), outs: (cpu, res) => ({ de: [cpu.d << 8 | cpu.e, res.de], hl: [cpu.h << 8 | cpu.l, res.hl] }) });
t({ name: 'run_explosions', call: (P, r) => P.run_explosions() });
process.exitCode = f ? 1 : 0;
