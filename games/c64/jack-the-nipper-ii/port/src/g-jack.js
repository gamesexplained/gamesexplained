// Jack ($8FBA-$9C05): his ten states, jack_update's handlers (jack_state_handlers, $8F86), and the
// tests on the screen's characters around him. Jack's sprite never moves on the screen: each state
// sets the view's speeds and directions (scroll_view moves the world), his picture, and the next
// state. The cells it tests are fixed screen addresses around his feet ($466A-$466C, row 15),
// his body ($4642-$4644, row 14) and his head ($45CB, $45CC, row 11).
(function (root) {
'use strict';
const G = root.JackGroups = root.JackGroups || {};
G.jack = function (P) {
  const M = P.M, io = P.io;
  const joy = () => io.ciaRead(0x00);
  const UP = 1, DOWN = 2, LEFT = 4, RIGHT = 8, FIRE = 16;
  const held = b => !(joy() & b);
  const fx = () => (M[0x02B5] & 0x0F) >> 1;                // fine x within the character, 0-7 pixels
  const fy = () => (M[0x02B7] & 0x0F) >> 1;
  const rest = () => M[0x02BC] = M[0xFC20 + M[0x02C6]];   // the standing picture for his facing
  const idleReset = () => { M[0x03C0] = M[0x02FD] & 1; M[0x03C1] = 0; M[0x03C3] = 0; M[0x03C2] = 0xFA; };

  // The character classes ($9B3B-$9C05): each takes a character code in A, returns 1 or 0.
  const range = (a, lo, hi) => a >= lo && a < hi;
  P.is_ground_char = r => ({ a: range(r.a, 0x01, 0x2B) || range(r.a, 0x35, 0x54) ? 1 : 0 });
  P.is_solid = r => {
    const a = r.a;
    if (!M[0x02FE] && a === 0xF9) return { a: 1 };
    return { a: range(a, 0x01, 0x2B) || range(a, 0x35, 0x54) || range(a, 0x88, 0x90) || range(a, 0x94, 0x9A) ||
      range(a, 0xA3, 0xA7) || a === 0xC1 ? 1 : 0 };
  };
  P.is_wall = r => ({ a: range(r.a, 0x01, 0x2B) || range(r.a, 0x88, 0x90) ? 1 : 0 });
  P.is_ledge = r => ({ a: range(r.a, 0x35, 0x54) ? 1 : 0 });
  P.is_slope_up = r => ({ a: range(r.a, 0x8C, 0x90) ? 1 : 0 });
  P.is_slope_down = r => ({ a: range(r.a, 0x88, 0x8C) ? 1 : 0 });
  P.is_liana_left = r => ({ a: [0x2B, 0x2D, 0x2F, 0x31, 0x33].includes(r.a) ? 1 : 0 });
  P.is_liana_right = r => ({ a: [0x2C, 0x2E, 0x30, 0x32, 0x34].includes(r.a) ? 1 : 0 });
  const solid = a => P.is_solid({ a }).a, wall = a => P.is_wall({ a }).a;

  // no_floor_below ($9AC2): 1 when nothing solid is under Jack's feet (row 15, columns 19 and 20;
  // column 19 alone when the view is half way across a tile).
  P.no_floor_below = () => ({ a: !solid(M[0x466B]) && (!solid(M[0x466C]) || fx() === 4) ? 1 : 0 });
  // no_floor_left ($9AE2): 1 when nothing solid is at row 15, column 18.
  P.no_floor_left = () => ({ a: solid(M[0x466A]) ? 0 : 1 });
  // slope_below ($9AF0), slope_below_left ($9B09), slope_under_jack ($9B22): 1 for a slope
  // rising to the right under him, 2 for one falling, 0 for none.
  const slope = (up, down) => ({ a: P.is_slope_up({ a: M[up] }).a ? 1 : P.is_slope_down({ a: M[down] }).a ? 2 : 0 });
  P.slope_below = () => slope(0x466C, 0x466B);
  P.slope_below_left = () => slope(0x466B, 0x466A);
  P.slope_under_jack = () => slope(0x466B, 0x466B);

  // check_slippery ($BEA4): on a slippery character ($A3-$A6) under his feet Jack slips.
  P.check_slippery = function () {
    if (M[0x03C5]) return;
    const c = M[0x466B];
    if (c < 0xA3 || c >= 0xA7) return;
    M[0x02C5] = 8; M[0x02C4] = 0;
    M[0x02BC] = M[0xFC2A + M[0x02C6]];
    M[0x02B1] = M[0x02C6];
    M[0x02AF] = 0; M[0x02B0] = 0;
    M[0x04BB] = 1; M[0x04BC] = 4;
  };
  // ride_check ($C274): on a creature that carries him (find_ride), the view moves with it at
  // speed 2; carry set unless up is held. Not riding, carry clear.
  P.ride_check = function () {
    if (!M[0x0474]) return { c: 0 };
    M[0x02B1] = M[0x0475] ? 1 : 0;
    M[0x02AF] = 2;
    return { c: held(UP) ? 0 : 1 };
  };

  // start_jump ($908B): state 3, with the jump's kind in jack_move from the stick (1 left, 2
  // right, 3 both, 0 straight up) ORed with the view's fine x, and the jump's sound.
  P.start_jump = function () {
    M[0x02C5] = 3; M[0x02C7] = 0; M[0x02C4] = 0; M[0x02CA] = 0;
    M[0x04BB] = 1; M[0x04BC] = 2;
    M[0x02C8] = (((joy() & 0x0C) ^ 0x0C) >> 2) | fx();
  };
  // start_fall ($9145): state 4, every count of the fall cleared, and the fall's sound.
  P.start_fall = function () {
    M[0x02C5] = 4; M[0x02C4] = 0; M[0x02C8] = 0;
    for (const a of [0x03C4, 0x03C5, 0x03C6, 0x03CB, 0x03CC]) M[a] = 0;
    M[0x04BB] = 1; M[0x04BC] = 3;
    return P.jack_falling();
  };
  // start_slide ($9178): state 6 down the slope A (1 or 2), and the slide's sound.
  P.start_slide = function (r) {
    M[0x02C8] = r.a; M[0x02C5] = 6; M[0x02C4] = 0; M[0x02CA] = 1;
    M[0x04BB] = 1; M[0x04BC] = 4;
    return P.jack_sliding();
  };
  const slideIf = (r, flip) => { if (!r.a) return false; M[0x02CC] = flip; P.start_slide(r); return true; };

  // idle_animation ($9198): with the stick let go, one of two idle sequences ($FC5E or $FC7C, the
  // pictures and how long each shows), picked at random each time one ends.
  P.idle_animation = function () {
    if (M[0x0474]) return;
    M[0x03C3] = (M[0x03C3] + 1) & 255;
    if (M[0x03C3] !== M[0x03C2]) return;
    M[0x03C3] = 0;
    const x = (M[0x03C1] * 2) & 255;
    M[0x03C1]++;
    if (M[0x03C1] === 0x0F) { M[0x03C1] = 0; M[0x03C0] = M[0x02FD] & 1; }
    const t = M[0x03C0] ? 0xFC7C : 0xFC5E;
    M[0x03C2] = M[t + x]; M[0x02BC] = M[t + x + 1];
  };

  // jack_standing ($8FBA), state 0.
  P.jack_standing = function () {
    P.check_slippery();
    if (M[0x02C5] === 8) return P.jack_slipping();
    if (!P.ride_check().c) {
      if (M[0x02B5] & 2) { M[0x02AF] = 2; return; }
      if (M[0x02B5] & 4) { M[0x02AF] = 4; return; }
      M[0x02AF] = 0;
    }
    if (P.no_floor_below().a) return P.start_fall();
    if ((joy() & 0x1F) === 0x1F) return P.idle_animation();
    idleReset();
    if (M[0x02CA]) {
      M[0x02CA]++;
      if (M[0x02CA] !== 5) return;
      M[0x02CA] = 0;
    } else if (!held(M[0x02C6] ? RIGHT : LEFT)) { M[0x02CA] = 1; return; }
    if (held(UP)) {
      if (P.is_liana_left({ a: M[0x4643] }).a || (fx() && P.is_liana_right({ a: M[0x4643] }).a)) {
        M[0x02C5] = 2; M[0x02C4] = 0; M[0x02C8] = 0;
        return P.jack_climbing();
      }
      P.start_jump();
      return P.jack_jumping();
    }
    if (held(DOWN)) {
      if (P.is_liana_left({ a: M[0x4693] }).a || (fx() && P.is_liana_right({ a: M[0x4693] }).a)) {
        M[0x02C5] = 2; M[0x02C4] = 0; M[0x02C8] = 1;
        return P.jack_climbing();
      }
    }
    if (held(LEFT)) { M[0x02C6] = 0; M[0x02C5] = 1; M[0x02C4] = 0; return P.jack_walking(); }
    if (held(RIGHT)) { M[0x02C6] = 1; M[0x02C5] = 1; M[0x02C4] = 0; return P.jack_walking(); }
    if (held(DOWN)) { M[0x02C5] = 5; M[0x02C4] = 0; return P.jack_ducking(); }
    if (P.no_floor_below().a) return P.start_fall();
    slideIf(P.slope_below(), 0);
  };

  // jack_walking ($91EA), state 1: four half pixels a frame, a picture a frame from $F970.
  P.jack_walking = function () {
    P.check_slippery();
    if (M[0x02C5] === 8) return P.jack_slipping();
    const n = M[0x02C4];
    if (n) {
      if (n === 0x10) { M[0x02C5] = 0; M[0x02AF] = 0; return P.jack_standing(); }
      if (!(n & 1)) {
        if (held(UP)) { M[0x02C5] = 0; M[0x02AF] = 0; return P.jack_standing(); }
        if (P.no_floor_below().a) return P.start_fall();
        if (slideIf(P.slope_below(), 0)) return;
        if (!held(M[0x02C6] ? RIGHT : LEFT)) {
          M[0x02C5] = 0; M[0x02AF] = 0; M[0x02BC] = M[0x02C6] ? 0x73 : 0x76;
          return;
        }
      }
    }
    if (fx() === 4 && wall(M[M[0x02C6] ? 0x4644 : 0x4642])) {
      M[0x02C5] = 0; M[0x02AF] = 0; rest();
      return;
    }
    M[0x02AF] = 4;
    M[0x02B1] = M[0x02C6];
    M[0x02BC] = M[0xF970 + ((M[0x02C6] * 16 + M[0x02C4]) & 255)];
    M[0x02C4]++;
    if (M[0x0474] && M[0x0475] !== M[0x02C6]) M[0x02AF] = 0;
  };

  // jack_climbing ($92C4), state 2: up or down a liana, four half pixels a frame; jack_move 1 and 2
  // are the steps from a ledge onto it, and back.
  const climbStep = (down, last, then) => {
    M[0x02B2] = down; M[0x02C7] = down; M[0x02B0] = 4;
    M[0x02BC] = 0x89;
    M[0x02C4]++;
    if (M[0x02C4] === last) then();
  };
  P.jack_climbing = function () {
    M[0x02B0] = 0;
    const m = M[0x02C8];
    if (!m) {
      M[0x02BC] = M[0xF990 + M[0x02C4]];
      if (!held(UP)) {
        if (held(DOWN)) {
          if (!fy()) {
            if (M[0x466B] === 0) return P.start_fall();
            if (solid(M[0x466B])) {
              M[0x02C5] = 0; M[0x02B0] = 0; M[0x02C8] = 0; M[0x02C4] = 0; rest();
              return;
            }
          }
          M[0x02B2] = 1; M[0x02C7] = 1; M[0x02B0] = 4;
          if (++M[0x02C4] === 0x0A) M[0x02C4] = 0;
        }
        return;
      }
      if (!fy()) {
        if ((joy() & 0x0C) !== 0x0C) { P.start_jump(); return P.jack_jumping(); }
        if (P.is_ledge({ a: M[0x4643] }).a) { M[0x02C8] = 1; M[0x02C4] = 0; return climbOff(); }
      }
      if (fy() === 4 && wall(M[0x45CB])) return;
      M[0x02B2] = 0; M[0x02C7] = 0; M[0x02B0] = 4;
      if (++M[0x02C4] === 0x0A) M[0x02C4] = 0;
      return;
    }
    return climbOff();
  };
  const climbOff = function () {
    const first = !M[0x02C4];
    let down;
    if (first) {
      if (held(UP)) down = 0;
      else if (held(DOWN)) down = 1;
      else return;
    } else down = M[0x02C7] ? 1 : 0;
    if (M[0x02C8] === 1) {
      climbStep(down, 2, () => { M[0x02C8] = 2; M[0x02C4] = 0; });
    } else if (!down) {
      climbStep(0, 3, () => { M[0x02C5] = 0; M[0x02B0] = 0; M[0x02C8] = 0; M[0x02C4] = 0; rest(); });
    } else {
      climbStep(1, 2, () => { M[0x02C8] = 0; M[0x02C4] = 0; });
    }
  };

  // jack_jumping ($9479), state 3: a frame of the jump's tables ($F99A straight up, $F9DA left,
  // $FADA right; each frame's directions and speeds), landing on what is under him, a bump on the
  // head cutting the rise short, and a wall stopping the move across.
  P.jack_jumping = function () {
    if (M[0x02C8] === 0xFF) { M[0x02C5] = 0; M[0x02AF] = 0; return P.jack_standing(); }
    const n = M[0x02C4];
    if (n === 0x1F && (M[0x02C8] & 3) === 1 && !fy()) {
      if (P.no_floor_left().a) return P.start_fall();
      if (slideIf(P.slope_below_left(), 1)) return;
      if (slideIf(P.slope_below(), 0)) return;
    } else if (n === 0x20) {
      if (P.no_floor_below().a) return P.start_fall();
      if (fx() ? slideIf(P.slope_below_left(), 0) : slideIf(P.slope_below(), 0)) return;
      M[0x02C5] = 0; M[0x02AF] = 0; M[0x02B0] = 0; rest();
      return P.jack_standing();
    }
    if (M[0x02C7] && !fy()) {
      let air;
      if ((M[0x02C8] & 3) === 1) {
        if (slideIf(P.slope_below_left(), 1)) return;
        const c = fx();
        air = c === 0 || c === 4 ? P.no_floor_below().a : P.no_floor_left().a;
      } else {
        if (fx()) {
          if (slideIf((M[0x02C8] & 3) ? P.slope_below_left() : P.slope_under_jack(), 0)) return;
        } else if (slideIf(P.slope_below(), 0)) return;
        air = P.no_floor_below().a;
      }
      if (!air) {
        // landed
        if (!M[0x02C6]) {
          M[0x02BC] = 0x76;
          if (M[0x02AF]) { M[0x02AF] = 4; M[0x02B0] = 0; M[0x02C8] = 0xFF; return; }
        } else M[0x02BC] = 0x73;
        M[0x02C5] = 0; M[0x02AF] = 0; M[0x02B0] = 0;
        return P.jack_standing();
      }
    }
    // in the air
    if (!M[0x02C7] && fy() === 4) {
      if (wall(M[0x45CB]) || (fx() !== 4 && wall(M[0x45CC]))) {
        M[0x02C4] = (M[0x02C4] + M[0xFC1A + (M[0x02C4] >> 1)]) & 255;
        M[0x02CA] = 1;
      }
    }
    const k = M[0x02C8] & 3, x = M[0x02C4];
    if (!k) {
      M[0x02BC] = M[(M[0x02C6] ? 0xFBFA : 0xFBDA) + x];
      const i = (x * 2) & 255;
      M[0x02C7] = M[0x02B2] = M[0xF99A + i];
      M[0x02B0] = M[0xF99B + i];
      M[0x02C4]++;
    } else {
      M[0x02BC] = M[(k === 1 ? 0xFBDA : 0xFBFA) + x];
      let i = (x * 4) & 255;
      if (M[0x02C8] & 4) i |= 0x80;
      const t = k === 1 ? 0xF9DA : 0xFADA;
      M[0x02C6] = M[0x02B1] = M[t + i];
      M[0x02AF] = M[t + i + 1];
      M[0x02C7] = M[0x02B2] = M[t + i + 2];
      M[0x02B0] = M[t + i + 3];
      M[0x02C4]++;
      if (M[0x02C8] & 0x80 || (fx() === 4 && (M[0x02C6]
        ? wall(M[0x45F4]) || wall(M[0x461C]) || wall(M[0x4644])
        : wall(M[0x45F2]) || wall(M[0x461A]) || wall(M[0x4642])))) {
        M[0x02AF] = 0;
        M[0x02C8] |= 0x80;
      }
    }
    if (M[0x02CA]) {
      M[0x02CA]++;
      if (M[0x02CA] === 5) { M[0x02CA] = 0; return; }
      M[0x02B0] = 0;
    }
  };

  // jack_falling ($971C), state 4: down four half pixels a frame (two under the parachute), a
  // tumbling picture from $FC9A once he has fallen too far ($32 frames: he dies on landing), and the
  // nappy opened as a parachute with fire between frames $1E and $31, if fire was not held before
  // and he is not in the dark.
  P.jack_falling = function () {
    if (M[0x02C8] === 0xFF) {
      M[0x02C5] = 0; M[0x02AF] = 0;
      if (M[0x03C5]) {
        M[0x03C7] = 1; M[0x03C8] = 0; M[0x02F7] = 1; M[0x04B7] = 0x96;
        io.vicWrite(0x27, 0x0A);
        M[0x04BB] = 1; M[0x04BC] = 7;
        return;
      }
      if (M[0x03CB]) { M[0x03CD] = 1; M[0x03CE] = 0; M[0x02F7] = 1; return; }
      rest();
      return P.jack_standing();
    }
    if (!fy()) {
      if (!fx()) {
        const r = P.slope_below();
        if (r.a) { M[0x02BD] = 0x70; M[0x02CC] = 0; return P.start_slide(r); }
      } else {
        const r = P.slope_below_left();
        if (r.a) { M[0x02BD] = 0x70; M[0x02CC] = r.a === 1 ? 0 : 1; return P.start_slide(r); }
      }
      if (solid(M[0x466B])) {
        M[0x02C8] = 0xFF; M[0x02AF] = 0; M[0x02B0] = 0;
        const c = fx();
        if (c && c !== 4) { M[0x02B1] = 0; M[0x02C6] = 0; M[0x02AF] = 4; }
        return;
      }
    }
    if (M[0x03C5]) {
      M[0x02BC] = M[0xFC9A + M[0x03C6]];
      if (++M[0x03C6] === 0x18) M[0x03C6] = 0;
    } else if (!M[0x03CB]) M[0x02BC] = M[0xFC22 + M[0x02C6]];
    M[0x02AF] = 0; M[0x02B2] = 1; M[0x02C7] = 1;
    M[0x02B0] = M[0x03CB] ? 2 : 4;
    M[0x03C4]++;
    if (M[0x03CB]) return;
    const c = M[0x03C4];
    if (c < 0x1E) { if (!M[0x03CC]) M[0x03CC] = (joy() & 0x10) ^ 0x10; return; }
    if (c >= 0x32) { if (c === 0x32) M[0x03C5] = 1; return; }
    if (M[0x03CC] || M[0x03DE] || (joy() & FIRE)) return;
    M[0x03CB] = 1;
    M[0x02BC] = 0x8C;
    io.vicWrite(0x02, (io.vicRead(0x00) + 2) & 255);
    io.vicWrite(0x03, (io.vicRead(0x01) - 0x15) & 255);
    io.vicWrite(0x10, io.vicRead(0x10) & 1 ? io.vicRead(0x10) | 2 : io.vicRead(0x10) & 0xFD);
    M[0x02BD] = 0x8D;
    io.vicWrite(0x28, 0x07);
  };

  // jack_ducking ($98B3), state 5: held while down is.
  P.jack_ducking = function () {
    M[0x02AF] = 0; M[0x02B0] = 0;
    P.ride_check();
    if (!held(DOWN)) { M[0x02C5] = 0; rest(); return P.jack_standing(); }
    if (M[0x02C4] >= 0x0A) { M[0x02BC] = M[0xFC24 + M[0x02C6]]; return; }
    M[0x02BC] = M[0xFC2C + M[0x02C6]];
    M[0x02C4]++;
  };

  // jack_sliding ($98F4), state 6: down a slope ($FC32 one way, $FC4A the other: each frame's
  // directions and speeds), first across to the next half character.
  P.jack_sliding = function () {
    if (M[0x02CA] === 0xFF) { M[0x02C5] = 0; M[0x02AF] = 0; M[0x02BC] = 0x76; return P.jack_standing(); }
    M[0x02BC] = M[0xFC26 + ((M[0x02C8] - 1) & 255)];
    if (M[0x02CA]) {
      M[0x02B0] = 0;
      if (fx()) {
        M[0x02B1] = (M[0x02CC] ? 2 - M[0x02C8] : M[0x02C8] - 1) & 255;
        M[0x02AF] = 4;
        return;
      }
      M[0x02CA] = 0; M[0x02AF] = 0;
    }
    const n = M[0x02C4];
    if (M[0x02C8] === 1) {
      if (n === 6) {
        if (fy() || P.is_slope_up({ a: M[0x466B] }).a) return;
        if (P.no_floor_left().a) return P.start_fall();
        M[0x02B0] = 0; M[0x02CA] = 0xFF;
        return;
      }
    } else if (n === 5) {
      if (fy() || P.is_slope_down({ a: M[0x466B] }).a) return;
      if (P.no_floor_below().a) return P.start_fall();
      M[0x02C5] = 0; M[0x02AF] = 0; M[0x02B0] = 0; M[0x02BC] = 0x73;
      return P.jack_standing();
    }
    const t = (M[0x02C8] === 1 ? 0xFC32 : 0xFC4A) + ((n * 4) & 255);
    M[0x02B1] = M[0x02C6] = M[t];
    M[0x02AF] = M[t + 1];
    M[0x02B2] = M[0x02C7] = M[t + 2];
    M[0x02B0] = M[t + 3];
    M[0x02C4]++;
  };

  // The end of a timed state: standing again, the idle sequence started afresh.
  const backToStanding = () => { M[0x02C5] = 0; idleReset(); rest(); return P.jack_standing(); };
  // jack_throwing ($99FD), state 7: 20 frames still, throwing what use_item let go.
  P.jack_throwing = function () {
    M[0x02BC] = M[0xFC28 + M[0x02C6]];
    M[0x02AF] = 0; M[0x02B0] = 0;
    P.ride_check();
    if (++M[0x02C4] === 0x14) return backToStanding();
  };
  // jack_slipping ($9A42), state 8: 16 frames sliding at four half pixels a frame.
  P.jack_slipping = function () {
    if (M[0x02C4] !== 0x10) { M[0x02AF] = 4; M[0x02C4]++; return; }
    M[0x02C5] = 0; M[0x02AF] = 0;
    idleReset(); rest();
    return P.jack_standing();
  };
  // jack_shooting ($9A7D), state 9: 15 frames still, the pea-shooter's picture.
  P.jack_shooting = function () {
    M[0x02BC] = M[0xFC2E + M[0x02C6]];
    M[0x02AF] = 0; M[0x02B0] = 0;
    P.ride_check();
    if (++M[0x02C4] === 0x0F) return backToStanding();
  };

  // Jack's states' handlers by state, named so that a call goes through P (a page charges each)
  P.JACK_STATES = ['jack_standing', 'jack_walking', 'jack_climbing', 'jack_jumping', 'jack_falling',
    'jack_ducking', 'jack_sliding', 'jack_throwing', 'jack_slipping', 'jack_shooting'];
};
})(typeof window !== 'undefined' ? window : globalThis);
