// The rooms and the tunes as the How it works and Rooms tabs show them, made by the port itself
// (src/) on the page's machine (page/runtime.js). It runs in the browser and in node
// (../test_rooms.js).
//
//   const rooms = KLRooms.create({ data, cost })
//     rooms.ids          the 128 room numbers, in the order room_table ($6251) lists them
//     rooms.info(id)     { id, row, col, colour, size, at }: the room's record (row and column of
//                        the castle's 16 by 16 grid, its colour 0 to 7 and its size 0 to 3)
//     rooms.shot(id)     the screen (6,912 bytes) as the game draws the room on entering it
//   KLTunes.tune(data, at)    the tune at at as play_tune ($B2CF) plays it: { edges: the beeper's
//                        changes, [[T-state, level], ...] from 0; notes: [{ t, dur, pitch (0 a
//                        rest), len, hz }]; length in T-states }
//
// A room is drawn by the game's own program, from a game started as a player would start one (a
// key to stop the title tune, 0 to start). The program is sent into the room as an exit would send
// it (P.ROOM, after the room's number is put in Sabreman's records, as exit_room does), and the
// screen is taken when the room has been drawn whole, at the end of the second pass there. For the
// picture, Sabreman stands at the room's centre, raised above the top of the picture, where the
// drawing leaves him out (draw_object); his lives are kept topped up, as a room's dangers can kill
// him before it is drawn.
(function (root) {
'use strict';
const ROOM_TABLE = 0x6251, LEGS = 0x5C08;
function create(o) {
  const rt = root.KLPage.create({ data: o.data, cost: o.cost });
  const M = rt.M, P = rt.P;
  const run = (n, keys) => { rt.input.keys = new Set(keys || []); for (let i = 0; i < n; i++) rt.runFrame(); };
  const ids = [], at = {};
  for (let a = ROOM_TABLE; ids.length < 128; a += M[a + 1] + 1) { ids.push(M[a]); at[M[a]] = a; }
  let want = null, hide = false, cap = null, after = 0, shot = null, started = false;
  const save = P.save_old_rect, eop = P.end_of_pass;
  P.save_old_rect = function (r) {
    if (want !== null) {
      M[LEGS + 8] = M[LEGS + 0x28] = want;
      M[LEGS + 1] = M[LEGS + 0x21] = 0x80; M[LEGS + 2] = M[LEGS + 0x22] = 0x80;
      M[0x5BBA] = 5;
      want = null; hide = true;
      throw P.ROOM;
    }
    if (hide && (r.ix & 0xFFFF) === LEGS) { M[LEGS + 3] = 0xF0; M[LEGS + 0x23] = 0xFC; hide = false; }
    return save.call(this, r);
  };
  P.end_of_pass = function* (...a) {
    const r = yield* eop.apply(this, a);
    if (cap !== null && ++after === 2) { shot = M.slice(0x4000, 0x5B00); cap = null; }
    return r;
  };
  function start() {
    if (started) return;
    started = true;
    run(150); run(8, ['9']); run(40); run(8, ['0']);
    for (let n = 0; !(M[LEGS] >= 0x10 && M[LEGS] < 0x30) && n < 1500; n++) run(1);
  }
  const cache = {};
  return {
    ids,
    info(id) { const a = at[id], c = M[a + 2]; return { id, row: id >> 4, col: id & 15, colour: c & 7, size: c >> 3, at: a }; },
    shot(id) {
      if (cache[id]) return cache[id];
      start();
      want = id; cap = id; after = 0; shot = null;
      for (let k = 0; cap !== null && k < 300; k++) run(1);
      if (!shot) throw new Error('room $' + id.toString(16) + ' was not drawn');
      return (cache[id] = shot);
    },
  };
}
// a tune on a port of its own (no clock, no keys), from the tune's notes and note_table in the
// page's memory: each note played by play_note ($B2DA) in turn, as play_tune ($B2CF) plays them
// until the $FF that ends the tune
function tune(data, at) {
  const b64 = s => typeof Buffer !== 'undefined' ? new Uint8Array(Buffer.from(s, 'base64')) : Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const M = new Uint8Array(0x10000);
  M.set(b64(data.ram), data.from || 0x4000);
  const edges = [], notes = [];
  const P = root.KLPort.makePort(M, { in: () => 0xFF, out: (p, v, t) => edges.push([t, (v >> 4) & 1]), readR: () => 0, readAt: a => M[a & 0xFFFF] }, {});
  const t0 = P.T;
  for (let de = at; M[de] !== 0xFF; ) {
    const t = P.T - t0, n = M[de] & 0x3F, len = (M[de] >> 6) + 1;
    const e0 = edges.length;
    de = P.play_note({ de }).de & 0xFFFF;
    const dur = P.T - t0 - t;
    // its pitch: the speaker's cycles over the note's length
    notes.push({ t, dur, pitch: n, len, hz: n ? (edges.length - e0) / 2 / (dur / 3.5e6) : 0 });
  }
  return { edges: edges.map(([t, v]) => [t - t0, v]), notes, length: P.T - t0 };
}
root.KLRooms = { create };
root.KLTunes = { tune };
})(typeof window !== 'undefined' ? window : globalThis);
