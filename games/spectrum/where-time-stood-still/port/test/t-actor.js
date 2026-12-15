'use strict';
// The actors' moves alone against the game's: as play calls them, then every move tried a little
// way off where the game tried it, onto other ground, into other actors and boxes.
const { check, entries } = require('./check.js');
const { labels } = require('./standin.js');
let f = 0;
const t = o => { f += check(Object.assign({ cases: 200, outs: [] }, o)).fails ? 1 : 0; };
const L = labels();
const at = name => entries(L.byName.get(name).a, -1, {});
t({ name: 'animate_actors' });
t({ name: 'follow_actor' });
t({ name: 'animation_event' });
t({ name: 'event_stun' });
t({ name: 'event_clear' });
t({ name: 'try_move', outs: ['zf'] });
t({ name: 'box_collide', outs: ['zf'] });
t({ name: 'actor_collide', outs: ['zf'] });
t({ name: 'ground_allows', outs: ['zf'] });
t({ name: 'ground_cell_at', outs: ['a', 'hl'] });
t({ name: 'ground_cell', outs: ['a', 'hl'] });
t({ name: 'ground_slope', outs: ['zf'] });
t({ name: 'clear_ground_flag', outs: ['zf'] });
t({ name: 'turn_aside', outs: ['zf'] });
t({ name: 'find_cell_near', outs: ['zf', 'h', 'l'] });
for (let g = 0x72; g <= 0x7F; g++) t({ name: 'ground_' + g.toString(16), outs: ['zf'] });
// the move tried a little way off: up to 24 units across and down, 16 up or down
const moves = at('try_move');
const near = (c, rnd) => {
  const M = c.M, nudge = (a, n) => { const v = ((M[a] | M[a + 1] << 8) + rnd(2 * n + 1) - n) & 0xFFFF; M[a] = v & 255; M[a + 1] = v >> 8; };
  nudge(0x8ED1, 24); nudge(0x8ED3, 24); nudge(0x8ED5, 16);
};
for (const name of ['try_move', 'ground_allows', 'box_collide', 'actor_collide']) t({ name, cases0: moves, cases: 400, setup: near, outs: ['zf'] });
// a cell value looked for near the leader
t({ name: 'find_cell_near', cases0: at('find_cell_near').concat(moves), cases: 200, outs: ['zf', 'h', 'l'], setup: (c, rnd) => {
  c.regs.a = 0x70 + rnd(16);
} });
// every special ground ($72 to $7F) under the move, for any actor, at any height; on the jetty
// ($72) at places across on its planks and off them
const put = (c, g) => {
  const M = c.M, w = a => M[a] | M[a + 1] << 8;
  const de = (((w(0x8ED1) + w(0x90E2)) & 0xFFF0) * 4) & 0xFFFF;
  const cell = (0xC000 + ((((w(0x8ED3) + w(0x90F0)) & 0xFFFF) >> 4) & 0x3F) + de) & 0xFFFF;
  c.banks[1][cell - 0xC000] = g;
  if ((c.paging & 7) === 1) M[cell] = g;
};
const special = g => (c, rnd) => {
  near(c, rnd);
  put(c, g);
  const M = c.M;
  if (rnd(3) === 0) { M[0x8ED5] = rnd(2) ? 0 : rnd(32); M[0x8ED6] = 0; }
  if (rnd(4) === 0) M[0x8ED0] = 0x75 + rnd(2);
};
for (let g = 0x72; g <= 0x7F; g++) t({ name: 'ground_allows', cases0: moves, cases: 60, setup: special(g), outs: ['zf'] });
t({ name: 'ground_allows', cases0: moves, cases: 60, outs: ['zf'], setup: (c, rnd) => {
  near(c, rnd);
  const x = 0x0204 + rnd(18);
  c.M[0x8ED1] = x & 255; c.M[0x8ED2] = x >> 8;
  put(c, 0x72);
} });
process.exitCode = f ? 1 : 0;
