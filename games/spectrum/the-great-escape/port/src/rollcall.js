/* port/src/rollcall.js */
// The roll call, the papers and the question that ends a game ($EF9A-$F013): each checks where the
// hero stands against a box of map cells, his position at $81B8 (x) and $81B9 (y).
(function (G) {
  'use strict';
  const TGE = G.TGE;
  TGE.parts.push(function (P, M) {
    const lo = (hl, n) => (hl & 0xFF00) | ((hl + n) & 0xFF);
    // whether the hero is inside the box: x from x0 up to x1, y from y0 up to y1 (each top
    // value left out)
    const inside = (x0, x1, y0, y1) => {
      const x = M[0x81B8], y = M[0x81B9];
      return x >= x0 && x < x1 && y >= y0 && y < y1;
    };

    // $EF9A: roll call, an event of the timetable (entered with bc = $A130). If the hero stands
    // in the yard's roll call box (x $72-$7B, y $6A-$71), everyone in view faces the front (input
    // $80, direction 3). If not, the bell stops, MISSED ROLL CALL is queued and the alarm goes up.
    P.roll_call = function (a, bc) {
      if (!inside(0x72, 0x7C, 0x6A, 0x72)) {
        M[0xA130] = 0;
        P.queue_message(0x00, bc & 0xFF);
        return P.alarm();
      }
      for (let k = 0, hl = 0x800D; k < 8; k++, hl = lo(hl, 0x20)) { M[hl] = 0x80; M[hl + 1] = 0x03; }
    };

    // $EFCB: the papers, used at the main gate (x $69-$6C, y $49-$4A). In the guard's uniform
    // (sprite set $CEA6) they get the hero through: a reward, and he walks out to the road beyond
    // the gate (the position at $EFF9, outdoors). In anything else he is sent to solitary.
    P.use_papers = function () {
      if (!inside(0x69, 0x6D, 0x49, 0x4B)) return;
      if (M[0x8015] !== 0xA6) return P.solitary();
      P.reward_big();
      M[0x801C] = 0;
      return P.transition(0x8000, 0xEFF9);
    };

    // $EFFC: CONFIRM Y OR N, then wait for one: true for Y (the zero flag the game returns),
    // false for N.
    P.ask_yes_no = function* () {
      P.plot_text(0xF014);
      for (;;) {
        if (!(P.io.in(0xDFFE) & 0x10)) return true;
        if ((~P.io.in(0x7FFE)) & 0x08) return false;
        yield;
      }
    };
  });
})(typeof window !== 'undefined' ? window : globalThis);
// end of port/src/rollcall.js
