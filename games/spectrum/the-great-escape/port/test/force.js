'use strict';
// The rare events in lockstep: a moment of play from work/states made ready for one (items put in
// the hero's hands, the hero put somewhere, morale lowered), then the port and the game run side
// by side from it with keys pressed on cue. Each scenario names the routines it must reach, so a
// scenario that no longer gets there fails rather than passing for want of trying.
//   node port/test/force.js [name filter]
// The hero is moved by the port's own routines run on the machine's memory before the lockstep
// starts (transition, as a door or the papers move him), so the room or the map is built as the
// game builds it; the port's version of those routines is the one this file checks elsewhere.
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../../../../..');
const { describe } = require(path.join(ROOT, 'kit/spectrum/lockstep.js'));
const session = require('./session.js');
const TGE = globalThis.TGE;

const word = (M, a) => M[a] | (M[a + 1] << 8);
const setWord = (M, a, v) => { M[a] = v & 0xFF; M[a + 1] = v >> 8; };
// item n in hand 0 or 1, as pick_up leaves it: found, in no room, no place on the screen
function give(M, hand, n) {
  M[0x8215 + hand] = n;
  const r = 0x76C8 + 7 * n;
  M[r] |= 0x80; M[r + 1] = 0; M[r + 5] = 0; M[r + 6] = 0;
}
// the hero moved to room `room` (0 outdoors) at three position bytes, as a door moves him
function place(Q, room, x, y, h) {
  const M = Q.M, keep = M.slice(0xFF00, 0xFF03);
  M[0xFF00] = x; M[0xFF01] = y; M[0xFF02] = h;
  M[0x801C] = room;
  try { Q.transition(0x8000, 0xFF00); } catch (e) { if (e !== TGE.RESTART) throw e; }
  M.set(keep, 0xFF00);
}
const wear = M => setWord(M, 0x8015, 0xCEA6);
// keys by frame from the start: [frame, keys] holds them from that frame, [frame] lets go
const tap = (at, ...keys) => [[at, keys], [at + 8]];
const FIRE_UP = ['Q', 'SPACE'], FIRE_DOWN = ['A', 'SPACE'], USE_1 = ['O', 'SPACE'], USE_2 = ['P', 'SPACE'];
const BREAK = ['CAPS', 'SPACE'];

const SCENARIOS = [];
const S = (name, o) => SCENARIOS.push({ name, passes: 300, ...o });
// the edge of the map, with each pair of items the escape screen tells apart
const escape = (name, items, o = {}) => S(name, { state: 'day-04501', passes: 200, script: tap(40, 'SPACE'),
  prep: (Q, M) => { items.forEach((n, i) => give(M, i, n)); if (o.wear) wear(M); setWord(M, o.y ? 0x801A : 0x8018, o.y ? 0x0450 : 0x06D0); },
  expect: ['escaped', ...(o.expect || [])] });
escape('escape-empty', [], { expect: ['solitary'] });
escape('escape-empty-south', [], { y: true, expect: ['solitary'] });
escape('escape-compass-papers', [0x0F, 0x03], { expect: ['reset_game'] });
escape('escape-compass-purse', [0x0F, 0x0E], { expect: ['reset_game'] });
escape('escape-uniform', [0x06], { wear: true, expect: ['reset_game'] });
escape('escape-papers', [0x03], { expect: ['solitary'] });
escape('escape-compass', [0x0F], { expect: ['solitary'] });
escape('escape-purse-radio', [0x0E, 0x0D], { expect: ['solitary'] });
// BREAK, answered N outdoors and indoors, and Y
S('break-no-outdoors', { state: 'day-04501', passes: 60, script: [...tap(20, ...BREAK), ...tap(80, 'N')], expect: ['ask_yes_no', 'redraw_outdoors'] });
S('break-no-indoors', { state: 'day-09001', passes: 60, script: [...tap(20, ...BREAK), ...tap(80, 'N')], expect: ['ask_yes_no', 'enter_room'] });
S('break-yes', { state: 'day-04501', passes: 60, script: [...tap(20, ...BREAK), ...tap(80, 'Y')], expect: ['ask_yes_no', 'reset_game'] });
// morale gone: the controls are taken away and the game walks the hero
S('morale-zero', { state: 'rnd-04001', passes: 600, random: 5, prep: (Q, M) => { M[0xA13C] = 1; }, seen: M => M[0xA13B] === 0xFF });
// the papers at the main gate, in the uniform and out of it
S('papers-uniform', { state: 'day-04501', passes: 400, script: tap(20, ...USE_1), random: { from: 60, seed: 7 },
  prep: (Q, M) => { place(Q, 0, 0xD4, 0x92, 6); give(M, 0, 0x03); wear(M); }, expect: ['use_papers', 'reward_big'] });
S('papers-plain', { state: 'day-04501', passes: 200, script: tap(20, ...USE_1),
  prep: (Q, M) => { place(Q, 0, 0xD4, 0x92, 6); give(M, 0, 0x03); }, expect: ['use_papers', 'solitary'] });
// the bribe offered among the prisoners in the yard, then the hero waits for one to take it
S('bribe', { state: 'day-04501', passes: 500, script: tap(20, ...USE_1), prep: (Q, M) => give(M, 0, 0x05), expect: ['use_bribe', 'take_bribe'] });
// the uniform put on, walked about in and dropped
S('uniform', { state: 'rnd-03501', passes: 800, script: tap(20, ...USE_1), random: { from: 60, seed: 11 },
  prep: (Q, M) => give(M, 0, 0x06), expect: ['use_uniform', 'reward_big'] });
// the parcel opened outdoors and in a hut, and what was in it picked up
S('parcel-outdoors', { state: 'day-04501', passes: 120, script: [...tap(20, ...USE_1), ...tap(100, ...FIRE_UP)],
  prep: (Q, M) => give(M, 0, 0x0C), expect: ['use_parcel', 'item_screen_pos_out', 'reward_small'] });
S('parcel-indoors', { state: 'day-09001', passes: 120, script: [...tap(20, ...USE_1), ...tap(100, ...FIRE_UP)],
  prep: (Q, M) => give(M, 0, 0x0C), expect: ['use_parcel', 'drop_indoors', 'item_screen_pos_in'] });
// the food, poisoned and not, put down among the dogs, by a hero in the guard's uniform (out of it
// the guard who walks there takes him to solitary before a dog reaches the food), between roll
// calls (the one missed brings every guard on screen); he walks off, since a dog stops at him
const dogs = (name, poison) => S(name, { state: 'day-04001', passes: 450,
  script: [...(poison ? [...tap(20, ...USE_2), ...tap(80, ...FIRE_DOWN)] : tap(80, ...FIRE_DOWN)), [120, ['A']], [200]],
  prep: (Q, M) => { place(Q, 0, 0x86, 0xA0, 6); give(M, 0, 0x07); if (poison) give(M, 1, 0x08); wear(M); },
  expect: poison ? ['use_poison', 'drop_item'] : ['drop_item'], seen: poison ? M => M[0xC891] > 0x20 : M => M[0xC891] > 0 });
dogs('food-dogs', false);
dogs('poison-dogs', true);
// keys and the lockpick at locked doors outdoors (13, 12, 14) and indoors (22, 34)
const door = (name, item, at, o = {}) => S(name, { state: o.state || 'day-04501', passes: o.passes || 200,
  script: tap(20, ...USE_1), random: o.random, prep: (Q, M) => { place(Q, ...at); give(M, 0, item); }, expect: o.expect,
  seen: o.lock ? M => !(M[o.lock] & 0x80) : null });
door('yellow-key-door-13', 0x0A, [0, 0xDF, 0xE3, 6], { lock: 0xF05F, expect: ['use_key', 'reward_big'], random: { from: 60, seed: 3 } });
door('red-key-door-13', 0x09, [0, 0xDF, 0xE3, 6], { expect: ['use_key'] });
door('green-key-door-14', 0x0B, [0, 0x97, 0xD3, 6], { lock: 0xF061, expect: ['use_key', 'reward_big'] });
door('lockpick-door-12', 0x02, [0, 0xF7, 0xE3, 6], { lock: 0xF060, passes: 400, expect: ['use_lockpick', 'picking_lock', 'stop_lock_or_wire'] });
door('red-key-door-22', 0x09, [19, 0x24, 0x36, 0x18], { lock: 0xF065, expect: ['use_key', 'reward_big'], random: { from: 60, seed: 9 } });
door('lockpick-door-34', 0x02, [8, 0x36, 0x1C, 0x18], { lock: 0xF062, passes: 400, expect: ['use_lockpick', 'picking_lock', 'stop_lock_or_wire'] });
door('yellow-key-door-34', 0x0A, [8, 0x36, 0x1C, 0x18], { expect: ['use_key'] });
// the wire cutters at an upright fence and at one across, then through it
S('snips-upright', { state: 'day-04501', passes: 400, script: tap(20, ...USE_1), random: { from: 500, seed: 13 },
  prep: (Q, M) => { place(Q, 0, 0x8C, 0xA0, 6); give(M, 0, 0x00); }, expect: ['use_snips', 'cut_wire', 'cutting_wire'] });
S('snips-across', { state: 'day-04501', passes: 400, script: tap(20, ...USE_1), random: { from: 500, seed: 17 },
  prep: (Q, M) => { place(Q, 0, 0xA0, 0x7C, 6); give(M, 0, 0x00); }, expect: ['use_snips', 'cut_wire', 'cutting_wire'] });
// the shovel at the fallen earth in room 50, and the tunnels with the torch and without it
S('shovel', { state: 'day-09001', passes: 200, script: tap(20, ...USE_1), random: { from: 60, seed: 19 },
  prep: (Q, M) => { give(M, 0, 0x01); place(Q, 50, 0x38, 0x56, 0x0C); }, expect: ['use_shovel', 'reward_big'], seen: M => M[0x7077] === 0xFF });
S('tunnel-torch', { state: 'day-09001', passes: 600, random: 23, prep: (Q, M) => { give(M, 0, 0x04); place(Q, 29, 0x38, 0x0A, 0x0C); }, seen: M => M[0xAB6A] === 0x02 });
S('tunnel-dark', { state: 'day-09001', passes: 600, random: 29, prep: (Q, M) => place(Q, 29, 0x38, 0x0A, 0x0C), seen: M => M[0xAB6A] === 0x01 });
// out of bed at night (got up, as read_controls gets him up, and put where a light passes): the
// searchlights
S('night-yard', { state: 'day-06501', passes: 300, random: { from: 200, seed: 31 }, prep: (Q, M) => { M[0xA13F] = 0; M[0x6C61] = 0x09; place(Q, 0, 0x80, 0x80, 6); }, seen: M => M[0x81BD] === 0x1F });

const run = sc => session.run(sc);
module.exports = { SCENARIOS, run };
if (require.main === module) {
  const filter = process.argv[2] || '';
  let bad = 0;
  for (const sc of SCENARIOS.filter(s => s.name.includes(filter))) {
    const { r, missing, frames } = run(sc);
    const ok = r.ok && !missing.length;
    if (!ok) bad++;
    console.log(sc.name.padEnd(22), r.ok ? 'identical' : describe(r).slice(0, 400), `(${frames} frames)`,
      missing.length ? 'never reached: ' + missing.join(' ') : '');
  }
  process.exit(bad ? 1 : 0);
}
