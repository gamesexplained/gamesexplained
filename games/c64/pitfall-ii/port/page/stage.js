// The game on a page beside Play: the whole program as the Play tab runs it (page/runtime.js on the
// port, src/), begun at a place in the cavern that a demonstration chooses. Every rule in it is the
// port's; a demonstration only sets the scene, holds the stick and looks at the game's memory. No DOM:
// page/view.js draws it, and ../../test_stages.js plays the pages' scenes in node.
//
//   const stock = PFStage.stock({ ram, cost })     ram the listing's 64 KB, cost port/cost.json
//   const st = PFStage.create(stock, { col, row, x, h, state, score, cross: [col, row], taken: [[col, row], ...] })
//     col 0-7, row the map row 0-28; x harry_x (the sprite's x halved); h his height over the band's
//     floor line; state his state's number (standing, facing right); cross the last one touched
//     calm: true leaves the creatures out of every band, for a scene that is about something else
//   st.frame(bits)       a frame of time with the stick held: 1 up, 2 down, 4 left, 8 right, 16 fire
//   st.harry()           { col, row, x, y, h, state, shape, balloon }: x, y his sprite's top left corner in
//                        the cavern's own pixels (PFStage.WIDE by TALL, three rows of jungle at the top)
//   st.things()          the creatures and items of the bands on show, [{ x, y, shape, colour, tall, kind, item, row }]
//   st.score(), st.lineY(line); st.ran, the state whose handler ran last; st.keys, the names of keys held down
//   scene.screen         true when the page draws the game's own screen (C64.renderFrame): the site's C64 then
//                        compares all the memory on every few lines to draw a frame as the beam did, most of a
//                        frame's work, which a stage drawn from above goes without
//   PFStage.cavern(stock)   every band's creature and item at once: .tick(clock) moves them all by the port's
//                        fly_heights and move_creatures, as in bands Harry is not in; .things
(function (root) {
'use strict';
const COL = 0x4E, NEXT = 0x4D, VIEW = 0x1D, FINE = 0x1E, BAND = 0x1C, X = 0x19, Y = 0x1A, H = 0x99, STATE = 0xA1, CLOCK = 0x27,
  FLAGS = 0x9A, THINGS = 0x33, CX = 0x29, DIR = 0x2E, CFRAME = 0x38, IFRAME = 0x3F;
const WIDE = 2560, TALL = 1536;
// a sprite's x at the screen's left edge, and the text's first line at fine scroll 0; a sprite shows a
// line below the one its register names, which is the + 1 of its y
const LEFT_EDGE = 24, TOP = 55;
const UNSEEN = new Uint8Array(0x10000);               // no byte of memory watched
const pass = function* (P) { for (;;) yield* P.main_loop(); };
const b64 = a => { let s = ''; for (let i = 0; i < a.length; i += 0x4000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x4000)); return btoa(s); };

// What every stage of a page starts from: the machine a few frames into a new game, made once
function stock({ ram, cost }) {
  const rt = root.PFPage.create({ data: { image: b64(ram.subarray(0x8000, 0xC000)), at: 0x8000 }, cost }), M = rt.M;
  for (let i = 0; i < 40; i++) rt.runFrame();
  for (let i = 0; i < 20 && M[2] !== 0x80; i++) { rt.input.keys = new Set(['F1']); rt.runFrame(); }
  rt.input.keys = new Set();
  for (let i = 0; i < 20 || M[0x51]; i++) rt.runFrame();
  if (M[2] !== 0x80) throw new Error('the game did not start');
  return { rt: { image: b64(ram.subarray(0x8000, 0xC000)), at: 0x8000 }, cost, state: rt.save(), mem: M.slice() };
}
const index = M => M[VIEW] + (M[FINE] >= 2 ? 1 : 0);  // the template row of band 0
// the cavern's line that raster line l shows
const lineY = (M, l) => l - TOP + M[FINE] + 48 * M[VIEW];
const bandLine = (M, b) => { let a = 0x3C - M[FINE]; if (a >= 0x3B) a -= 0x30; return a + 48 * b; };

function thingsOf(M, out, cells) {                   // the creature and item of band slot x, at the cavern's (left, top)
  for (const [x, col, top, taken] of cells) {
    const row = Math.round((top + TOP - 12) / 48) - 3;
    const t = M[THINGS + x], kind = t & 15, k = taken ? 0 : t >> 4;
    if (kind) out.push({ kind, col, row, x: 320 * col + 2 * M[CX + x] - LEFT_EDGE, y: top + 1 + M[0x1F + kind], shape: M[CFRAME + x], colour: kind === 7 ? (M[CLOCK] * 7 >> 2 ^ M[CLOCK]) & 1 : M[0xA387 + kind] });
    if (k) out.push({ item: k, col, row, x: 320 * col + 2 * M[0xA3A7 + k] - LEFT_EDGE, y: top + 1 + M[0xA3AF + k], shape: M[IFRAME + x], colour: M[0xA397 + k], tall: k === 7 });
  }
  return out;
}

function create(stk, scene = {}) {
  const rt = root.PFPage.create({ data: stk.rt, cost: stk.cost }), M = rt.M, P = rt.P;
  const st = { rt, M, P, scene, frames: 0 };
  st.keys = [];
  const update = P.harry_update; P.harry_update = () => { st.ran = M[STATE] & 0x7F; update(); };
  const run = () => { const f = rt.runFrame(); if (!scene.screen && f.keep.reads !== UNSEEN) { f.keep.reads = UNSEEN; delete f.keep.S; } return f; };
  st.lineY = l => lineY(M, l);
  st.row = () => index(M) + M[BAND] - 3;
  st.setScore = n => { const d = String(n).padStart(6, '0'); M[0x47] = parseInt(d.slice(0, 2), 16); M[0x46] = parseInt(d.slice(2, 4), 16); M[0x45] = parseInt(d.slice(4), 16); };
  st.score = () => +[0x47, 0x46, 0x45].map(a => M[a].toString(16).padStart(2, '0')).join('');
  st.harry = () => ({ col: M[COL], row: st.row(), h: M[H], hx: M[X], state: M[STATE] & 0x7F, shape: M[0x7FFC], x: 320 * M[COL] + 2 * M[X] - LEFT_EDGE, y: lineY(M, M[Y]) + 1,
    balloon: (M[STATE] & 0x7E) === 18 ? M[0x7FFD] : 0 });
  st.things = () => thingsOf(M, [], [0, 1, 2, 3, 4].map(x => [x, M[COL], lineY(M, bandLine(M, x)), M[0x74 + index(M) + x] & M[0xA3B7 + M[COL]]]));
  st.take = (col, row) => { M[0x74 + row + 3] |= M[0xA3B7 + col]; };
  // Harry put somewhere: the view moved to that place, the screen drawn there and its bands loaded
  st.place = (o) => {
    const col = o.col === undefined ? M[COL] : o.col, row = o.row === undefined ? st.row() : o.row;
    const foot = M[Y] + M[H] - 48 * M[BAND];          // his line in band 0 with his feet on its floor
    let band = 2, view = row + 3 - band - (M[FINE] >= 2 ? 1 : 0);
    if (view < 0) { band += view; view = 0; }
    if (view > 27) { band += view - 27; view = 27; }
    M[COL] = M[NEXT] = col; M[VIEW] = view; M[BAND] = band; M[0x51] = 0; M[0x9F] = 0; M[0x28] = 0xC0; M[0x52] = 1;
    M[X] = o.x === undefined ? 0x40 : o.x; M[H] = o.h || 0; M[Y] = foot + 48 * band - M[H];
    M[STATE] = 0x80 | (o.state || 0); M[0xA6] = 0; M[0xA7] = 0; M[0x4B] = 0x80;
    P.draw_screen(); P.load_bands();
    for (let i = 0; i < 14; i++) run();         // held still while the second screen is filled
    M[0x4B] = 0;
  };
  st.frame = bits => { rt.input.joy = 0x1F & ~(bits || 0); rt.input.keys = new Set(st.keys); st.held = bits || 0; st.frames++; return st.last = run(); };
  st.cold = () => { rt.start(); st.frames = 0; };
  rt.restore(stk.state, pass);
  if (scene.calm) { const load = P.load_band; P.load_band = x => { load(x); M[(THINGS + x) & 255] &= 0xF0; }; }
  if (scene.score !== undefined) st.setScore(scene.score);
  for (const [c, r] of scene.taken || []) st.take(c, r);
  if (scene.cross) { M[0x4F] = scene.cross[0]; M[0x1B] = scene.cross[1] + 3; }
  if (scene.col !== undefined) st.place(scene);
  if (scene.setup) scene.setup(st);
  return st;
}

// ---- every band of the cavern at once
function cavern(stk) {
  const M = stk.mem.slice(), none = () => 0;
  const P = root.PFPort.makePort(M, { read: none, write: none, vicRead: none, vicWrite: none, sidRead: none, sidWrite: none, ciaRead: none, ciaWrite: none, cia2Read: none, cia2Write: none });
  const cells = [], T = [CX, THINGS, CFRAME, DIR, IFRAME, FLAGS];
  M[0x77] = 0; M[0x51] = 0;
  for (let row = 0; row < 29; row++) for (let col = 0; col < 8; col++) {
    M[COL] = col; M[VIEW] = row + 3; M[FINE] = 0; P.load_band(0);
    if (M[THINGS]) cells.push({ row, col, keep: T.map(t => M[t]), top: 48 * (row + 3) - TOP + 12 });
  }
  const cv = { cells, things: [], M };
  // where Harry can stand on a band's floor: true for each harry_x the game lets him reach, from 19 on
  cv.floor = (col, row) => {
    M[COL] = col; M[VIEW] = row + 3; M[FINE] = 0; M[BAND] = 0; P.load_band(0);
    return Array.from({ length: 0x9A - 0x13 + 1 }, (_, i) => { M[X] = 0x13 + i; P.floor_zones(); return P.on_floor() !== 0; });
  };
  cv.flags = (col, row) => M[0xAAE3 + 8 * row + col];
  cv.tick = clock => {
    M[CLOCK] = clock & 255; M[BAND] = 0x80; M[STATE] = 0;
    P.fly_heights();
    cv.things = [];
    for (let i = 0; i < cells.length; i += 5) {
      const five = cells.slice(i, i + 5);
      for (let x = 0; x < 5; x++) T.forEach((t, k) => { M[t + x] = five[x] ? five[x].keep[k] : 0; });
      P.move_creatures();
      five.forEach((c, x) => { c.keep = T.map(t => M[t + x]); thingsOf(M, cv.things, [[x, c.col, c.top, 0]]); });
    }
    return cv.things;
  };
  return cv;
}
root.PFStage = { stock, create, cavern, WIDE, TALL, lineY, bandLine, UP: 1, DOWN: 2, LEFT: 4, RIGHT: 8, FIRE: 16 };
})(typeof window !== 'undefined' ? window : globalThis);
