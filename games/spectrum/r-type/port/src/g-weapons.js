// The weapons ($9A2C-$A46A) and what a hit does ($A490-$A598): the shot and the charged beam, the
// shots the Force fires when it is out, the three lasers it gives when it is held (the reflecting
// laser that runs along walls, the ring laser that bends round corners, and the counter-air
// laser's bouncing shots), the bits' shots and the homing missiles' launch.
(function (root) {
'use strict';
const G = root.RTGroups = root.RTGroups || {};
G.weapons = function (P) {
  const M = P.M, w = P.w, setw = P.setw;
  const pg = (hl, n) => (hl & 0xFF00) | ((hl + n) & 255);
  const fireHeld = () => (M[0x74FA] & 0x10) !== 0;
  const passable = a => P.hits_alien(a).c;

  // fire ($9A2C): fire held charges the beam ($7ABF up to $3E, two a pass; the meter on the panel
  // grows a block every fourth step up to $28; the charge sprite turns in front of the ship); let
  // go below $0C it is a shot, from $0C a beam of three strengths ($7AC0: 10, 20 or 30 aliens'
  // hits). Then the Force's own weapons for its level and the missiles.
  P.def(0x9A2C, 'fire', () => {
    let bc;
    if (!fireHeld()) {
      if (M[0x7ABF] >= 0x0C) {
        let d = 0x18, e = 0x1E;
        if (M[0x7ABF] < 0x24) { d = 0x17; e = 0x14; if (M[0x7ABF] < 0x14) { d = 0x16; e = 0x0A; } }
        let c = M[0x7AA1];
        if (M[0x7AA3]) c = (c + 3) & 255;
        M[0x83E2] = d; M[0x83E3] = M[0x7AA2]; M[0x83E4] = c;
        M[0x7AC0] = e;
        P.play_effect(0x0543);
      } else P.spawn_shot(M[0x7AA2], (M[0x7AA1] + 1) & 255);
      M[0x7ABF] = 0; M[0x7ABA] = 0; M[0x7A97] = 0;
      bc = 0x1400 | P.print_text(0x72DE, 0x14, 0x0B).c;
    } else {
      if (M[0x7ABF] === 0x0C) P.play_effect(0x0283);
      M[0x7ABA] = (M[0x7ABA] + 2) & 0x0F;
      const spr = (M[0x7ABA] >> 1) + 0x63;
      let a = (M[0x7ABF] + 2) & 255;
      if (a !== 0x40) M[0x7ABF] = a;
      if (a < 0x28) {
        let de = 0x70DA;
        if (!(a & 3)) { M[0x7A97]++; de++; }
        P.print_text(de, 0x14, (M[0x7A97] + 0x0B) & 255);
      }
      let c = (M[0x7AA1] + 3) & 255;
      const b = (M[0x7AA2] - 1) & 255;
      if (M[0x7AA3] === 1) c = (c + 3) & 255;
      const s = P.engine_sprite(spr);
      const r = P.draw_sprite(b, c, s.de, s.hl);
      bc = r.b << 8 | r.c;
    }
    // the Force's weapons
    if (M[0x7AA8] && !M[0x7AA3]) {
      // level 1, out: a shot from it with every press
      if (!fireHeld()) P.spawn_shot((M[0x7AAA] + 1) & 255, M[0x7AA9]);
      return P.bits_fire();
    }
    if (M[0x7AAB]) {
      if (fireHeld()) return P.bits_fire();
      if (!M[0x7AA3]) { P.force_two_shots((M[0x7AAD] + 1) & 255, M[0x7AAC]); return P.bits_fire(); }
      const k = M[0x7ABD];
      if (k === 3) {
        M[0x9D3F] = 0; P.counter_air(0x7AAB, 0x7AAC, 0x71D4);
        M[0x9D3F] = 3; P.counter_air(0x7AAB, 0x7AAC, 0x71DA);
      } else if (k === 2) return P.ring_start(3, bc);
      else return P.reflect_start(3);
    }
    if (M[0x7AAE] && !fireHeld()) {
      if (!M[0x7AA3]) { P.force_four_shots(M[0x7AB0], M[0x7AAF]); return P.missiles_fire(); }
      const k = M[0x7ABD] & 0x7F;
      if (k === 1) return P.reflect_start(0x0F);
      if (k === 2) return P.ring_start(7, bc);
      if (k === 3) return P.bounce_start();
    }
    P.missiles_fire();
  });

  // reflect_start ($9BDE): the reflecting laser, three beams from in front of the ship (behind it
  // with the Force behind), into the records at $5F00, $5F34 and $5F68 that are free, each with
  // its time ($7AF3-$7AF5); a is how long their trails are (3: four places, 15: sixteen), written
  // into reflect_move's code
  P.def(0x9BDE, 'reflect_start', a => {
    M[0xA161] = a; M[0xA174] = a; M[0xA1C6] = (a + 1) & 255;
    let e = M[0x7AA1];
    const d = M[0x7AA2];
    let dirs;
    if (M[0x7AA3] === 2) { e = (e - 3) & 255; dirs = [1, 3, 5]; } else { e = (e + 5) & 255; dirs = [2, 4, 6]; }
    const one = (hl, bc, a2) => {
      if (M[hl]) return;
      M[hl] = 1; M[hl + 1] = e; M[hl + 2] = d; M[hl + 3] = a2;
      M[bc] = (M[0x7A89] + 0x20) & 255;
    };
    one(0x5F00, 0x7AF3, dirs[0]); one(0x5F34, 0x7AF4, dirs[1]); one(0x5F68, 0x7AF5, dirs[2]);
    P.missiles_fire();
  });
  // ring_start ($9C42): the ring laser, two beams up and down from the ship (records $5EE4 and
  // $5FA5), when neither is out; a (3 or 7) is how long their trails are; which way they turn at a
  // wall is written into ring_move's code. bc is where the processor's BC stands, which this code
  // writes the time to as if it were a timer's address (it is the ROM, and nothing changes).
  P.def(0x9C42, 'ring_start', (a, bc) => {
    M[0xA277] = a; M[0xA3B6] = a; M[0xA3CA] = a; M[0xA3D7] = (a + 1) & 255;
    if (!((M[0x5EE4] + M[0x5FA5]) & 255)) {
      let e = M[0x7AA1], d = M[0x7AA2];
      let turn;
      if (M[0x7AA3] === 2) { e = (e - 1) & 255; turn = 0xA3A4; } else { e = (e + 5) & 255; turn = 0xA3A9; }
      setw(0xA2A1, turn); setw(0xA2AD, turn);
      M[0x83EE] = 0; M[0x83EF] = 0; M[0x83F0] = 0;
      d = (d - 1) & 255;
      const one = (hl, a2) => {
        M[hl] = 1; M[hl + 1] = e; M[hl + 2] = d; M[hl + 3] = a2;
        if (bc >= 0x4000) M[bc] = (M[0x7A89] + 0x20) & 255;
      };
      one(0x5EE4, 1); one(0x5FA5, 2);
      P.play_effect(0x1C41);
    }
    P.missiles_fire();
  });
  // bounce_start ($9B89): the counter-air laser's shot, into $83E5 or else $83E9, forwards (1, up
  // to column 31) or backwards ($81) from three rows above the ship
  P.def(0x9B89, 'bounce_start', () => {
    let hl = 0x83E5;
    if (M[hl]) { hl = 0x83E9; if (M[hl]) return P.missiles_fire(); }
    P.play_effect(0x1641);
    const d = (M[0x7AA2] - 3) & 255;
    if (M[0x7AA3] === 2) { M[hl] = 0x81; M[hl + 1] = 0xFB; M[hl + 2] = (M[0x7AA1] - 2) & 255; M[hl + 3] = d; }
    else { M[hl] = 1; M[hl + 1] = 0x1F; M[hl + 2] = (M[0x7AA1] + 2) & 255; M[hl + 3] = d; }
    P.missiles_fire();
  });
  // missiles_fire ($9C99): with the missiles collected, none out and $83ED run down, two
  // missiles leave the ship: one from the row above it on the path at $7D82, whose first step
  // moves it up a row, the other on the ship's own row on the path at $7D8D, which keeps its row
  P.def(0x9C99, 'missiles_fire', () => {
    if (M[0x7AA7] && !M[0x83ED] && !M[0x7AE7] && !M[0x7AED]) {
      M[0x83ED] = 0x20;
      const c = M[0x7AA1], b = (M[0x7AA2] - 1) & 255;
      M[0x7AE7] = 0x7D; M[0x7AE8] = 0x82; M[0x7AE9] = c; M[0x7AEA] = b;
      M[0x7AEB] = 0; M[0x7AF1] = 0;
      M[0x7AEC] = 1; M[0x7AF2] = 1;
      M[0x7AF0] = (b + 1) & 255; M[0x7AEF] = c;
      M[0x7AEE] = 0x8D; M[0x7AED] = 0x7D;
      P.play_effect(0x0681);
    }
    P.bits_fire();
  });
  // bits_fire ($9CF2): while fire is up, each bit fires the counter-air laser's shots with the
  // level-3 Force held
  P.def(0x9CF2, 'bits_fire', () => {
    if (M[0x7AA5] && !fireHeld()) { M[0x9D3F] = 0; P.counter_air(0x7AAE, 0x7AB1, 0x71D4); }
    if (M[0x7AA6] && !fireHeld()) { M[0x9D3F] = 1; P.counter_air(0x7AAE, 0x7AB3, 0x71DA); }
  });
  // counter_air ($9D0E with $71D4, $9D13 with $71DA): with the Force at (state 1 or 2) held and
  // the counter-air laser, a shot into the first of two free records, going the way the Force
  // faces ($40 forwards, $80 back) from the place at de, its row moved by the number written at
  // $9D3F
  P.def(0x9D16, 'counter_air', (bc, de, hl) => {
    const s = M[bc];
    if (!s || s >= 3 || !M[0x7AA3] || M[0x7ABD] !== 3) return;
    for (let k = 0; k < 2; k++, hl += 3) {
      if (M[hl]) continue;
      const a = M[0x7AA3];
      M[hl] = ((a >> 2) | (a << 6)) & 255;
      M[hl + 1] = M[de];
      M[hl + 2] = (M[de + 1] + M[0x9D3F]) & 255;
      return;
    }
  });

  // ---- the plain shots: 16 records of three at $5EB4 (kind, column, row)
  // free_shot ($9D96): the first free record, or -1
  const freeShot = () => { for (let hl = 0x5EB4, b = 0x10; b; b--, hl += 3) if (!M[hl]) return hl; return -1; };
  const put = (hl, a, e, d) => { M[hl] = a; M[hl + 1] = e; M[hl + 2] = d; };
  // spawn_shot ($9D5C): a shot ($18: right) at row d, column e
  P.def(0x9D5C, 'spawn_shot', (d, e) => {
    const hl = freeShot();
    if (hl < 0) return;
    put(hl, 0x18, e, d);
    P.play_effect(0x0121);
  });
  // force_two_shots ($9D6F): the level-2 Force out fires up-right ($19) and down-right ($1A)
  P.def(0x9D6F, 'force_two_shots', (d, e) => {
    let hl = freeShot(); if (hl < 0) return; put(hl, 0x19, e, d);
    hl = freeShot(); if (hl < 0) return; put(hl, 0x1A, e, d);
    P.play_effect(0x0121);
  });
  // force_four_shots ($9D6C): the level-3 Force out adds a shot right ($21, a column on) and down
  // ($32, a row on) to the two
  P.def(0x9D6C, 'force_four_shots', (d, e) => {
    (() => {
      let hl = freeShot(); if (hl < 0) return; e = (e + 1) & 255; put(hl, 0x21, e, d);
      hl = freeShot(); if (hl < 0) return; d = (d + 1) & 255; put(hl, 0x32, e, d);
    })();
    P.force_two_shots(d, e);
  });
  // move_shots ($9DA5): each shot moves by its kind's low four bits, twice for the straight up and
  // down ones (below 3), else with a column more; sprite $2D + its high four bits, drawn with hits
  // noted; off the playfield, into the background or once it has hurt something it ends
  P.def(0x9DA5, 'move_shots', () => {
    for (let hl = 0x5EB4, n = 0x10; n; n--, hl += 3) {
      const a = M[hl];
      if (!a) continue;
      let r = P.move_by_step(a, M[hl + 2], M[hl + 1]);
      if ((a & 0x0F) < 3) r = P.move_by_step(a, r.b, r.c); else r.c = (r.c + 1) & 255;
      const spr = ((a >> 4) + 0x2D) & 255;
      if (r.b >= 0x14 || r.c >= 0x1F || P.map_cell(r.b, r.c).a >= 0xFB) { M[hl] = 0; continue; }
      M[hl + 2] = r.b; M[hl + 1] = r.c;
      P.draw_noting(spr, r.b, r.c, 0);
      if (P.hits_and_scores(1)) M[hl] = 0;
    }
  });
  // bit_shots ($9DFA): the counter-air shots (four records at $71D4: $40 right, $80 left), two
  // columns a pass, ending at the edge, at anything that cannot be hurt or with background in the
  // next four characters; sprite $33 drawn by turns plain and flipped (mirrored going left)
  P.def(0x9DFA, 'bit_shots', () => {
    for (let hl = 0x71D4, n = 4; n; n--, hl += 3) {
      const a = M[hl];
      if (!a) continue;
      let c = (M[hl + 1] + 2) & 255;
      const b = M[hl + 2];
      if (a & 0x80) c = (c - 4) & 255;
      let end = c >= 0x1F;
      if (!end) {
        const m = P.map_cell(b, c);
        end = !passable(m.a) || M[(m.de + 4) & 0xFFFF] >= 0xFB;
      }
      if (end) { M[hl] = 0; continue; }
      const odd = M[0x7A89] & 1;
      const f = a & 0x80 ? (odd ? 0x9A16 : 0x9A0E) : (odd ? 0x9A06 : 0x99FE);
      setw(0x9E59, f);
      P.callPlain(f, 0x33, b, c);
      P.hits_and_scores(1);
      M[hl + 2] = b; M[hl + 1] = c;
    }
  });
  // beam ($9E6B): the charged beam ($83E2: its sprite, row, column) moves two columns a pass,
  // drawn twice (the second time at the same place, which only notes what is there), plain and
  // flipped by turns; it ends at the edge, at background within four characters ahead, or when
  // its strength ($7AC0) is used up
  P.def(0x9E6B, 'beam', () => {
    const spr = M[0x83E2];
    if (!spr) return;
    const b = M[0x83E3];
    const c = M[0x83E4] = (M[0x83E4] + 2) & 255;
    const end = () => { M[0x83E2] = 0; M[0x7AC0] = 0; };
    if (c >= 0x1F) return end();
    const m = P.map_cell(b, c);
    if (!m.c) return end();
    for (let k = 1; k <= 4; k++) if (M[(m.de + k) & 0xFFFF] >= 0xFB) return end();
    const draw = () => { if (M[0x7A89] & 1) P.draw_noting(spr, b, c, 1); else P.draw_noting(spr, b, c, 0); P.hits_and_scores(1); };
    draw();
    if (!M[0x7AC0]) return end();
    draw();
    if (!M[0x7AC0]) return end();
  });

  // ---- the counter-air laser's bouncing shots
  // bounces ($9ED5): the two shots, $83E5 and $83E9 (four bytes each: a step count with bit 7 set
  // going left, the column's limit, the column and the row), each moved along the path of rows at
  // $7DB1 (or $7DD6 going left), two rows apart, the lower one flipped; $63 ends the path
  P.def(0x9ED5, 'bounces', () => {
    if (P.bounce(0x83E5) === 'out') return;
    if (P.bounce(0x83E9) === 'out') return;
    P.own_colours();
  });
  // bounce ($9EE4): one shot moved a step. The step ($9F6E) ends the shot at the path's end or past its column's limit,
  // in sprites' own colours. Background ahead ends it too, but there the game clears the record's
  // second byte, the limit, in place of the first: the shot goes on one more step, and the return
  // taken off the stack is bounces' own, so the second shot is not moved in that pass ('out').
  P.def(0x9EE4, 'bounce', hl => {
    setw(0x7AD3, hl);
    let a = M[hl];
    if (!a) return;
    const left = a >= 0x80;
    if (left) a &= 0x7F;
    M[hl] = (M[hl] + 1) & 255;
    let e = ((left ? 0xD6 : 0xB1) + ((a - 1) * 2)) & 255;
    const dc = M[0x7D00 | e];
    if (dc === 0x63) { M[hl] = 0; P.own_colours(); return; }
    const lim = M[pg(hl, 1)];
    const col = (M[pg(hl, 2)] + dc) & 255;
    if (!(col >= 0xFA || col < lim)) { M[hl] = 0; P.own_colours(); return; }
    M[pg(hl, 2)] = col;
    e = (e + 1) & 255;
    const d = M[0x7D00 | e], b = M[pg(hl, 3)];
    M[0x7ACF] = col; M[0x7AD0] = b; M[0x7AD1] = e; M[0x7AD2] = d;
    const wall = () => { M[pg(hl, 1)] = 0; P.own_colours(); return 'out'; };
    const m = P.map_cell((b + 3) & 255, (col + (left ? 5 : 1)) & 255);
    if (m.a >= 0xFB) return wall();
    for (let k = 1; k <= 5; k++) if (M[(m.de & 0xFF00) | ((m.de + (left ? -k : k)) & 255)] >= 0xFB) return wall();
    const odd = M[0x7A89] & 1;
    const s1 = d === 0x43 ? 0x42 : d;
    M[0x8EB1] = odd * 2 + 0x43;
    if (left) P.draw_noting(s1, b, col, d === 0x43 ? 0 : 2);
    else P.draw_noting(s1, b, col, d === 0x43 ? 2 : 0);
    P.hits_and_scores(1);
    M[0x8EB1] = (odd ^ 1) * 2 + 0x43;
    if (left) P.draw_noting(s1, (b + 3) & 255, col, d === 0x43 ? 1 : 3);
    else P.draw_noting(s1, (b + 3) & 255, col, d === 0x43 ? 3 : 1);
    P.hits_and_scores(1);
    if (M[0x7AD5]) M[w(0x7AD3)] = 0;
  });

  // ---- the reflecting laser: $5F00, $5F34, $5F68 (a step count; column, row, way: 1 up-left,
  // 2 up-right, 3 left, 4 right, 5 down-left, 6 down-right), each with a trail of its last places
  // after it, drawn as sprite $33 + the way; it runs along walls by the tables at $7593-$75B6
  P.def(0xA01F, 'lasers', () => {
    M[0x8EB1] = (M[0x7A89] & 3) + 0x43;
    P.reflect(0x5F00, 0x7AF3); P.reflect(0x5F34, 0x7AF4); P.reflect(0x5F68, 0x7AF5);
    P.own_colours();
    P.rings();
  });
  P.def(0xA04A, 'reflect', (hl, de) => {
    if (!M[hl]) return;
    M[0x7AD3] = M[hl];
    P.reflect_step(hl); P.reflect_step(hl);
    P.reflect_trail(hl, de);
  });
  // around ($A17F): the nine map values round (b, c) into $5F9C-$5FA4, row by row. A row below
  // the playfield gives zeros, but written a page apart ($5F9C, $609C, $619C: into the back
  // screen), and the rows after it follow on from there.
  const around = (b, c) => {
    b = (b - 1) & 255; c = (c - 1) & 255;
    let hl = P.map_cell(b, c).de, de = 0x5F9C;
    for (let r = 0; r < 3; r++, b = (b + 1) & 255) {
      if (b >= 0x14) {
        for (let k = 0; k < 3; k++) { M[de] = 0; hl = (hl + 1) & 0xFFFF; de = (de + 0x100) & 0xFFFF; }
      } else for (let k = 0; k < 3; k++) { M[de] = M[hl]; hl = (hl + 1) & 0xFFFF; de = (de + 1) & 0xFFFF; }
      hl = (hl + 0x1D) & 0xFFFF;
    }
  };
  P.def(0xA060, 'reflect_step', hl => {
    const t = M[hl];
    M[0x7ABB] = t; M[hl] = (t + 1) & 255;
    let c = M[hl + 1], b = M[hl + 2];
    const slot = mask => (((M[0x7ABB] - 1) & M[mask]) + 1) & 255;
    if (((c - 1) & 255) >= 0x1E || b >= 0x14) {
      M[pg(hl + 2, slot(0xA174) * 3 - 1)] = 0;
      return;
    }
    around(b, c);
    const X = k => M[0x5F9C + k];
    let way = M[hl + 3], nw;
    const table = (iy, a, d, e) => {
      M[iy] = a; M[iy + 1] = d; M[iy + 3] = e;
      const t2 = k => M[iy + k];
      if (passable(a)) {
        if (passable(t2(3))) { b = (b + t2(4)) & 255; c = (c + t2(6)) & 255; return t2(7); }
        c = (c + t2(6)) & 255; return t2(8);
      }
      if (!passable(t2(1))) return t2(2);
      if (passable(t2(3))) { b = (b + t2(4)) & 255; c = (c + t2(6)) & 255; return t2(7); }
      b = (b + t2(4)) & 255; return t2(5);
    };
    if (way === 1) nw = table(0x7593, X(3), X(1), X(0));
    else if (way === 2) nw = table(0x759C, X(5), X(1), X(2));
    else if (way === 3) { if (passable(X(3))) { c = (c - 1) & 255; nw = 3; } else nw = 4; }
    else if (way === 4) { if (passable(X(5))) { c = (c + 1) & 255; nw = 4; } else nw = 3; }
    else if (way === 5) nw = table(0x75A5, X(3), X(7), X(6));
    else nw = table(0x75AE, X(5), X(7), X(8));
    if (nw !== M[hl + 3]) P.play_effect(0x1841);
    M[hl + 3] = nw; M[hl + 2] = b; M[hl + 1] = c;
    P.copy(hl + 1, pg(hl + 1, slot(0xA161) * 3), 3);
  });
  // reflect_trail ($A1B5): at its time's end the laser's record is cleared; else each place of its
  // trail is drawn with hits noted, sprite $33 + the way, unless it is an alien that cannot be
  // hurt (the place then ends); with no place left the laser ends
  P.def(0xA1B5, 'reflect_trail', (hl, de) => {
    if (M[0x7A89] === M[de]) return P.fill_zero(hl, 0x34);
    const n = M[0xA1C6];
    M[0x7ABB] = n;
    let at = pg(hl, 4);
    for (let k = 0; k < n; k++) {
      for (;;) {
        if (!M[at]) { at = pg(at, 3); M[0x7ABB]--; break; }
        const c = M[at], b = M[pg(at, 1)], spr = (M[pg(at, 2)] + 0x33) & 255;
        const v = P.map_cell(b, c).a;
        if (v >= 0x80 && v < 0xA0 && P.alien_slot_full(v).z) { M[at] = 0; continue; }
        P.draw_noting(spr, b, c, 0);
        P.hits_and_scores(0);
        at = pg(at, 3);
        break;
      }
    }
    if (!M[0x7ABB]) M[hl] = 0;
  });

  // ---- the ring laser: $5EE4 (going up) and $5FA5 (down): a step count; column, row, way: 1 up,
  // 2 down, 3 up-left... it follows walls, turning the way ring_start wrote at $A2A1/$A2AD
  P.def(0xA216, 'rings', () => {
    M[0x83F1] = 0; P.ring(0x5EE4);
    M[0x83F1] = 1; P.ring(0x5FA5);
    P.bounces();
  });
  P.def(0xA22E, 'ring', hl => {
    if (!M[hl]) return;
    M[0x83EE] = 0; P.ring_step(hl);
    M[0x83EE] = 1; P.ring_step(hl);
    P.ring_trail(hl);
  });
  // ring_around ($A431): the eight map values round (b, c) into $5F9D-$5FA4
  const ringAround = (b, c) => {
    let hl = P.map_cell((b - 1) & 255, (c - 1) & 255).de;
    const X = 0x5F9C;
    M[X + 1] = M[hl]; hl = pg(hl, 1); M[X + 2] = M[hl]; hl = pg(hl, 1); M[X + 3] = M[hl];
    hl = (hl + 0x1E) & 0xFFFF; M[X + 4] = M[hl]; hl = pg(hl, 2); M[X + 5] = M[hl];
    hl = (hl + 0x1E) & 0xFFFF; M[X + 6] = M[hl]; hl = pg(hl, 1); M[X + 7] = M[hl]; hl = pg(hl, 1); M[X + 8] = M[hl];
  };
  // ring_step ($A248): each way tests the places round the beam's head in its own order and turns
  // to the first way open: 1 and 3 go up a row, 2 and 4 down, 5 left a column and 6 right. Going
  // straight up or down and blocked, it turns the way ring_start wrote into the jumps at $A2A0 and
  // $A2AC. Going sideways it slips back a column every fourth or eighth pass (the mask at $A277),
  // keeping its place on the scrolling screen. Off the playfield, or on its edge, the place is
  // cleared from the trail.
  const RING = { 0xA390: [1, -1, 0], 0xA395: [2, 1, 0], 0xA39A: [3, -1, 0], 0xA39F: [4, 1, 0], 0xA3A4: [5, 0, -1], 0xA3A9: [6, 0, 1] };
  P.def(0xA248, 'ring_step', hl => {
    const t = M[hl];
    M[0x7ABC] = t; M[hl] = (t + 1) & 255;
    let c = M[pg(hl, 1)], b = M[pg(hl, 2)];
    const slot = mask => (((M[0x7ABC] - 1) & M[mask]) + 1) & 255;
    const cm = (c - 1) & 255;
    if (cm >= 0x1E || !cm || b >= 0x14 || !b) { M[pg(hl, 2 + slot(0xA3CA) * 3 - 1)] = 0; return; }
    const way = M[pg(hl, 3)];
    if (way >= 3 && !M[0x83EE] && !(M[0x7A89] & M[0xA277])) c = (c - 1) & 255;
    ringAround(b, c);
    const X = k => P.hits_alien(M[0x5F9C + k]).c;
    let to;
    if (way === 1) to = X(2) ? 0xA390 : w(0xA2A1);
    else if (way === 2) to = X(7) ? 0xA395 : w(0xA2AD);
    else if (way === 3) {
      if (!X(2)) to = X(4) ? 0xA3A4 : X(5) ? 0xA3A9 : 0xA39F;
      else to = !X(4) || !X(5) ? 0xA39A : !X(6) ? 0xA3A4 : 0xA3A9;
    } else if (way === 4) {
      if (!X(7)) to = X(4) ? 0xA3A4 : X(5) ? 0xA3A9 : 0xA39A;
      else to = !X(4) || !X(5) ? 0xA39F : !X(1) ? 0xA3A4 : 0xA3A9;
    } else if (way === 5) {
      if (!X(4)) to = X(2) ? 0xA39A : X(7) ? 0xA39F : 0xA3A9;
      else to = !X(2) || !X(7) ? 0xA3A4 : !X(3) ? 0xA39A : 0xA39F;
    } else {
      if (!X(5)) to = X(2) ? 0xA39A : X(7) ? 0xA39F : 0xA3A4;
      else to = !X(2) || !X(7) ? 0xA3A9 : !X(1) ? 0xA39A : 0xA39F;
    }
    const r = RING[to];
    if (!r) throw new Error('ring_step: no way at ' + to.toString(16));
    b = (b + r[1]) & 255; c = (c + r[2]) & 255;
    M[pg(hl, 3)] = r[0]; M[pg(hl, 2)] = b; M[pg(hl, 1)] = c;
    P.copy(pg(hl, 1), pg(hl, 1 + slot(0xA3B6) * 3), 3);
  });
  // ring_trail ($A3D5): each place of the trail drawn with hits noted, sprite $3A + the laser's
  // count ($83EF/$83F0); a place that hurt something and the laser's first hit on something that
  // cannot be hurt ends it
  P.def(0xA3D5, 'ring_trail', hl => {
    const n = M[0xA3D7];
    M[0x7ABC] = n;
    let at = pg(hl, 4);
    for (let k = 0; k < n; k++) {
      if (!M[at]) { at = pg(at, 3); M[0x7ABC]--; continue; }
      const c = M[at], b = M[pg(at, 1)];
      at = pg(at, 3);
      const spr = (P.table_83ef() + 0x3A) & 255;
      P.draw_noting(spr, b, (c - 1) & 255, 0);
      const z = P.hits_and_scores(0);
      if (z && !M[0x7AD5]) M[0x8300 | ((0xEF + M[0x83F1]) & 255)] = 1;
      if (P.table_83ef()) { M[pg(at, -3)] = 0; M[0x7ABC]--; }
    }
    if (!M[0x7ABC]) M[hl] = 0;
  });

  // ---- what a hit does
  // hits_and_scores ($A490 with flag 1, $A495 with 0): each hit noted this pass ($7AD8 up): an egg
  // ($FA) is broken (its place and the egg next to it drawn cracked) with a sound; an alien (map
  // values $80-$F9, $DC up its big parts) loses a hit point (to 0: its +0 cleared) and is marked
  // hit; one that cannot be hurt ($3F) stops the beam. Returns true (the processor's zero) when
  // something was hurt.
  P.def(0xA495, 'hits_and_scores', flag => {
    if (flag) M[0x71D0] = 1;
    M[0x7AD5] = 0; M[0x71E0] = 0;
    M[0x7A96] = 1;
    let hl = 0x7AD7;
    for (;;) {
      M[hl] = 0; hl++;
      const a = M[hl];
      if (!a) { M[0x7A95] = 0; M[0x71E0] = 0; M[0x71D0] = 0; return !M[0x7A96]; }
      if (a < 0x80) continue;
      if (a === 0xFA) {
        const i = M[0x71E0]; M[0x71E0] = (i + 1) & 255;
        const at = (0xE1 + i * 2) & 255;
        P.break_egg(M[0x7100 | ((at + 1) & 255)], M[0x7100 | at]);
        P.play_effect(0x0F21);
        M[0x7A96] = 0;
        continue;
      }
      if (a >= 0xFA) continue;
      const s = P.alien_slot_full(a >= 0xDC ? a - 0xDC : a);
      const hp = M[s.hl] & 0x3F;
      if (hp) {
        if (hp === 0x3F) {
          M[0x7AD5] = 0x3F;
          if (M[0x7AC0]) { M[0x7AC0] = 0; P.clear_hit_records(); return false; }
        } else {
          M[s.hl] = (M[s.hl] - 1) & 255;
          if (hp === 1) M[s.hl] = 0;
          M[pg(s.hl, 8)] |= 0x80;
        }
      }
      if (M[0x7AC0]) M[0x7AC0]--;
      M[0x7A96] = 0;
    }
  });
  P.def(0xA490, 'hits_noted', () => P.hits_and_scores(1));
  // break_egg ($A4E5): the egg at row b, column c is wiped from the map and the shown map, and
  // drawn broken on the screen (sprite $48, or $48-$4F by the pass when an egg is to its right);
  // an egg to its left is drawn broken the other way ($50-$57, or $58 with the scroll stopped)
  // and stays an egg
  P.def(0xA4E5, 'break_egg', (b, c) => {
    M[0x7A9C] = 0;
    const de = P.map_cell(b, c).de;
    P.draw_to_screen();
    M[de] = 0;
    const l = pg(de, -1);
    const left = M[l];
    M[l] = 0;
    M[l + 0x300] = 0; M[de + 0x300] = 0;
    const right = M[pg(de, 1)];
    P.egg_piece(right === 0xFA ? (M[0x7A89] & 7) + 0x48 : 0x48, b, c);
    if (left === 0xFA) {
      P.egg_piece(M[0x7A8E] ? 0x58 : ((M[0x7A89] - 1) & 7) + 0x50, b, c);
      M[l] = 0xFA;
    }
    P.draw_to_back();
  });
  // egg_piece ($A53A): level sprite a one column left of (b, c), coloured green on black
  P.def(0xA53A, 'egg_piece', (a, b, c) => {
    const s = P.level_sprite(a);
    P.draw_sprite(b, (c - 1) & 255, s.de, s.hl);
    P.colour_block(b, (c - 1) & 255, 0x0102, 0x44);
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
