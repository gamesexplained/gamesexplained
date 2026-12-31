// The things on the road by their types, for the pages: what each is called, and its pictures as the
// game's own routines make them.
//   BuggyThings.TYPES[type]          { name, group }: group 'road' for a sprite, 'paint' for what the
//                                    main program draws into the screen, '' for a change with no picture
//   BuggyThings.LANES[lane]          where a record's lane is
//   BuggyThings.grow(ram, course, type)   the thing coming down the road: for each of its 60 steps
//                                    { step, line, sprites: [{ at, colour, ex, ey, x, y }], shape }, at the
//                                    shape's address in .ram, x and y from the first sprite's corner
//   BuggyThings.paint(ctx, g, frame, x, y, s)   one of those steps, its foot at y and its middle at x
(function (root) {
'use strict';
const N = root.BuggyNames;
const road = name => ({ name, group: 'road' }), paint = name => ({ name, group: 'paint' });
const TYPES = {
  0x01: road('Lamp on a pole'), 0x02: road('Blue flag'), 0x03: road('Purple flag'), 0x04: road('Red flag'), 0x05: road('Cyan flag'), 0x06: road('Yellow flag'),
  0x07: road('500 gate'), 0x08: road('White fence'), 0x09: road('Lamp on a pole'), 0x0A: road('Boulder'), 0x0B: road('Log'), 0x0C: road('Brick wall'), 0x0D: road('Tree'),
  0x0E: paint('Water, with the road as its bridge'), 0x0F: road('Small stones'), 0x10: road('Yellow fence'), 0x11: road('Barrels'), 0x12: road('Football'),
  0x13: paint('Tunnel'), 0x14: paint('Tunnel\'s end'), 0x15: paint('Water\'s end'), 0x16: paint('Ramp up the left bank'), 0x17: paint('Wall over the right of the road'),
  0x18: road('250 gate'), 0x19: road('100 gate'), 0x1A: road('TIME gate'), 0x1B: road('The other buggy'), 0x1C: { name: 'The flags change colour', group: '' }, 0x1D: road('Checkpoint'),
  0x1E: road('Fallen fir'), 0x1F: road('Tree stump'), 0x20: road('Palm'), 0x21: road('Thorn bush'), 0x22: road('Lamppost'), 0x23: road('Cactus'),
  0x24: paint('Wall over the left of the road'), 0x25: paint('Tunnel, lit from its far end'), 0x26: paint('The sea'), 0x27: paint('Rails of a bridge'), 0x28: paint('Double bridge'), 0x29: paint('Double bridge\'s end'),
  0x2A: { name: 'End of a ramp or a wall', group: '' },
};
const LANES = ['right kerb', 'left kerb', 'far right', 'far left', 'the road', 'left verge', 'right verge'];
const quiet = { read: () => 0, write() {}, vicRead: () => 0, vicWrite() {}, sidRead: () => 0, sidWrite() {}, colourRead: () => 0, colourWrite() {}, ciaRead: () => 255, ciaWrite() {}, cia2Read: () => 0, cia2Write() {} };
const made = new Map();
// a course's own shapes, swapped into place as before a race
function shapes(ram, c) {
  if (!made.has(ram)) made.set(ram, []);
  const kept = made.get(ram);
  if (!kept[c]) { const M = kept[c] = ram.slice(), P = root.BuggyPort.makePort(M, quiet); M[N.course] = c; P.reset_game_variables(); P.swap_course_graphics(); }
  return kept[c];
}
function grow(ram, c, type) {
  const M = shapes(ram, c).slice(), P = root.BuggyPort.makePort(M, quiet), slot = 2, out = [];
  M.set([0, type, slot], 0x0B00);
  M[N.stream_ptr_lo] = 0; M[N.stream_ptr_hi] = 0x0B;
  // a road wide enough that the thing never leaves the screen, and the buggy out of its way
  P.place_object_sideways = (y, x) => { M[N.race_sprite_x + y] = 0x80; M[N.slot_screen_row + y] = M[N.perspective_lines + x] - 0xA4; };
  P.test_hit_buggy = () => false;
  M[N.race_sprite_y] = 0; M[N.race_sprite_x] = 0;
  P.call_object_routine(N.object_start_routines, type, slot);
  const pair = M[N.race_sprite_shape + slot] === 0x6B;
  for (let i = 0; i < 60 && M[N.slot_object_type + slot]; i++) {
    M[N.moving_frames] = 1;
    P.call_object_routine(N.object_update_routines, type, slot);
    if (!M[N.slot_object_type + slot]) break;
    const sprites = [slot, slot + 1].slice(0, pair ? 2 : 1).map(k => {
      const bit = M[N.slot_set_masks + k], ex = M[N.lower_expand_x] & bit ? 2 : 1, ey = M[N.lower_expand_y] & bit ? 2 : 1;
      return { at: 0x4000 + 64 * M[N.race_sprite_shape + k], colour: M[N.race_sprite_colour + k] & 15, ex, ey, x: M[N.race_sprite_x + k] - M[N.race_sprite_x + slot], y: M[N.race_sprite_y + k] - M[N.race_sprite_y + slot] };
    });
    out.push({ step: M[N.slot_progress + slot], line: M[N.race_sprite_y + slot], shape: M[N.race_sprite_shape + slot], sprites });
  }
  return { M, type, steps: out };
}
function paint1(ctx, g, i, x, y, s, flap) {
  const f = g.steps[Math.max(0, Math.min(g.steps.length - 1, i))], w = Math.max(...f.sprites.map(q => q.x + 24 * q.ex)), h = Math.max(...f.sprites.map(q => 21 * q.ey));
  for (const q of f.sprites) {
    // a flag's shape goes to its other eight and back, every eighth frame (cycle_flag_shapes)
    const n = (q.at - 0x4000) / 64, at = flap && n >= 0x2F && n < 0x37 ? q.at + 8 * 64 : q.at;
    // the thorn bush alone is drawn in one colour and fine pixels (start_thorn_bush)
    if (g.type === 0x21) C64.drawSprite(ctx, g.M.subarray(at, at + 63), x + (q.x - w / 2) * s, y - h * s, s, C64.PAL[q.colour], q.ex, q.ey);
    else C64.drawSpriteMC(ctx, g.M.subarray(at, at + 63), x + (q.x - w / 2) * s, y - h * s, s, C64.PAL[q.colour], C64.PAL[0], C64.PAL[1], q.ex, q.ey);
  }
}
root.BuggyThings = { TYPES, LANES, grow, shapes, paint: paint1, quiet };
})(typeof window !== 'undefined' ? window : globalThis);
