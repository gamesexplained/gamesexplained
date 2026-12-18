/* anc-scene */
// Scenes of Ancipital for the pages' widgets: the Play tab's machine (anc-play.js, running the port
// anc-port.js) started from the loader's hand-over and driven by a script, so that every picture
// and sound a widget shows is the port's, which test_play.js holds against the game's own code.
// And readers of the game's data: a room's record, its help text, a sprite set unpacked.
//
//   const sc = AncipitalScene.create(D)   D from C64.load('listing.json')
//   sc.S, sc.M, sc.keep                    the machine (AncipitalPlay), its memory, its drawing record
//   sc.frames(n)                           runs n frames (a PAL frame of the machine's clock each)
//   sc.play()                              fire on the title, then on to the first turn of play. Here
//                                          and in enter() the frames run untracked (anc-play.js,
//                                          track), so a frame drawn just after shows the memory as
//                                          the frame began; the next frames are whole
//   sc.enter(room)                         at the next turn, the player leaves through the wall he
//                                          stands on for the given room: the game's own way into a
//                                          room (leave_room, then enter_room), with WEST and NORTH set
//                                          for it; then runs until the room's first turn
//   sc.go(room)                            the same way into a room, set up for the next turn only: the
//                                          caller runs the frames (a page that plays the sound of
//                                          leaving one room and arriving in the next as it goes)
//   sc.draw(canvas, scale)                 the last whole frame, through C64.drawFrame
//   sc.sid()                               the SID writes since the last call, as the Play tab feeds
//                                          them to C64Sid's live host
//   sc.turns, sc.crashed                   turns of play so far; true once the port has stopped where
//                                          the game crashes (room 68)
//
//   AncipitalScene.record(M, room, at)     a room's record ({ blocks, mc, title, tables, set, end }),
//                                          from room_data_lo/hi, or from the address at
//   AncipitalScene.help(M, room)           the room's help, three lines of 20 characters
//   AncipitalScene.unpack(M, from)         a packed sprite set, as unpack_sprites writes it to $0800
//   AncipitalScene.text(codes)             the game's screen codes as text
//   AncipitalScene.TABLES                  the twenty wave tables, in the record's order
globalThis.AncipitalScene = (function () {
  'use strict';
  const A = {
    room_number: 0x17, leave_flag: 0x1A, west_count: 0x1D, north_count: 0x1E, object_gravity: 0x4124,
    room_data_lo: 0xC000, room_data_hi: 0xC064, help: 0xA000,
  };
  const TABLES = ['gravity', 'item', 'lands', 'first_frame', 'last_frame', 'bounce_frames', 'lifetime', 'when_shot',
    'when_touched', 'speed_x', 'speed_y', 'after_life', 'after_landing', 'first_slot', 'score', 'colour',
    'spawn_period', 'start_x', 'start_y', 'fall_delay'];
  // the change of room for each way out, by the player's gravity >> 1: up, right, down, left
  const STEP = [-10, 1, 10, -1];

  function create(D, opts = {}) {
    const keep = {};
    let turns = 0, onTurn = null;
    const S = AncipitalPlay.create({ M: D.ram.slice(), Port: AncipitalPort, Collide: C64Collide, keep,
      onPass() { turns++; if (onTurn) { const f = onTurn; onTurn = null; f(); } } });
    const F = AncipitalPlay.FRAME;
    let target = 0, sidAt = 0;
    const sc = {
      S, M: S.M, keep, get turns() { return turns; }, get crashed() { return S.crashed; },
      frames(n) { for (let i = 0; i < n; i++) { target += F; S.run(target); if (S.crashed) break; } },
      until(f, limit = 3000) { for (let i = 0; i < limit && !f(); i++) sc.frames(1); return f(); },
      play() {
        // the title waits a moment, then fire, held for a few frames, starts the game; no frame on
        // the way is drawn (track, anc-play.js)
        S.track = false;
        sc.frames(60); S.joy = 0x0F; sc.frames(4); S.joy = 0x1F;
        const ok = sc.until(() => turns > 0);
        S.track = true;
        return ok;
      },
      go(room, then) {
        // leaving through the bottom wall goes ten rooms on, through the top ten rooms back
        const down = room >= 10, d = down ? 2 : 0, from = room - STEP[d];
        onTurn = () => {
          const M = S.M;
          M[A.object_gravity] = d * 2;
          M[A.room_number] = from; M[A.west_count] = room % 10; M[A.north_count] = (Math.floor(room / 10) - STEP[d] / 10) & 255;
          M[A.leave_flag] = 0xFF;
          if (then) then();
        };
      },
      enter(room) {
        let done = false;
        S.track = false;
        sc.go(room, () => { done = true; });
        sc.until(() => done);
        const t = turns;
        const ok = sc.until(() => S.crashed || (turns > t + 1 && S.M[A.room_number] === room));
        S.track = true;
        return ok;
      },
      draw(cv, scale = 2) {
        const f = S.shown;
        if (!f) return false;
        C64.drawFrame(cv, { lines: 312, cycles: 63, vic: f.vic, cia2: f.cia2, writes: f.writes, mem: f.mem, colourMem: f.colour, keep }, scale);
        return true;
      },
      sid() { const out = []; for (const f of S.sound.splice(0)) for (const s of f) out.push(s); return out; },
    };
    return sc;
  }

  function text(codes) {
    return Array.from(codes, (c) => (c >= 1 && c <= 26 ? String.fromCharCode(c + 64) : c >= 32 && c < 64 ? String.fromCharCode(c) : c === 0 ? '@' : ' ')).join('');
  }
  function record(M, room, at) {
    let p = at !== undefined ? at : M[A.room_data_lo + room] | M[A.room_data_hi + room] << 8;
    const start = p, blocks = [];
    while (M[p] !== 0xFF) { blocks.push({ column: M[p], row: M[p + 1], down: !!(M[p + 2] & 0x80), length: M[p + 2] & (M[p + 2] & 0x80 ? 0x1F : 0xFF) }); p += 3; }
    p++;
    const mc = [M[p], M[p + 1]]; p += 2;
    let title = [];
    while (M[p]) title.push(M[p++]);
    p++;
    const tables = {};
    for (const t of TABLES) { tables[t] = Array.from(M.subarray(p, p + 8)); p += 8; }
    // room 73's record ends with its tables, and load_room gives it set B ($1700) by its number
    const set = at === undefined && room === 73 ? 0x1700 : M[p] ? M[p] << 8 | M[p + 1] : 0;
    return { start, blocks, mc, title: text(title), tables, set, end: p };
  }
  function help(M, room) {
    const a = A.help + room * 60;
    return [0, 1, 2].map((i) => text(M.subarray(a + i * 20, a + i * 20 + 20)));
  }
  // unpack_sprites: a byte other than 0 or $FF is copied once; 0 or $FF and a count n make n copies;
  // 0 or $FF and a count of 0 end the set
  function unpack(M, from) {
    const out = [];
    let p = from;
    for (let guard = 0; guard < 4096; guard++) {
      const a = M[p];
      if (a === 0 || a === 0xFF) {
        const n = M[p + 1];
        if (!n) break;
        for (let i = 0; i < n; i++) out.push(a);
        p += 2;
      } else { out.push(a); p++; }
    }
    return Uint8Array.from(out);
  }
  return { create, record, help, unpack, text, TABLES, STEP };
})();
if (typeof module !== 'undefined') module.exports = globalThis.AncipitalScene;
