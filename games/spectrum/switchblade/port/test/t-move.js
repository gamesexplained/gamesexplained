'use strict';
// The object, movement and touch groups checked alone against the game's code (check.js): every
// routine they name, on the moments the sessions call it. Names on the command line check just
// those; GROUP=object|move|touch checks one group.
const { check, prefetch } = require('./check.js');
const { loadPort } = require('./port.js');
const SB = loadPort();
const groups = (process.env.GROUP || 'object,move,touch').split(',');
const E = {};
for (const g of groups) {
  const P = SB.makePort(new Uint8Array(65536), {}, { only: [g] });
  for (const [a, n] of Object.entries(P.CODE)) E[n] = +a;
}
// registers the callers read
const OUTS = {
  near_hiro: ['cf', 'zf'], toward_hiro: ['a'], cell_at: ['a', 'l'], cell_pixels_a: ['d', 'e'], cell_pixels: ['d', 'e'],
  free_slot: ['cf', 'h'], free_slot_at: ['cf', 'h'], template_of: ['de'], spawn: ['de'], span_x: ['a', 'b', 'c'], span_y: ['a', 'b', 'c'],
  floor_under: ['a'], ladderAt: [], block_kind: ['a'],
};
const args = process.argv.slice(2);
const names = (args.length ? args : Object.keys(E)).filter(n => E[n] !== undefined && n !== 'main_loop');
prefetch(names.map(n => E[n]), { play: 'mix', per: 6 });
let fails = 0;
for (const n of names) fails += check({ name: n, entry: E[n], play: 'mix', per: 6, outs: OUTS[n] || [] }).fails;
process.exitCode = fails ? 1 : 0;
