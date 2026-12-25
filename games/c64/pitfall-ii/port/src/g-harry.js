// Harry: harry_update ($88FD) and the 30 state handlers it jumps to through state_lo and state_hi,
// with the helpers they call: set_state ($93D6), set_harry_frame ($88C8), first_frame ($9C6D),
// move_up ($9C77), floor_zones ($9C2A), on_floor ($9C46) and check_won ($88CF).
// stick ($0A) is inverted by harry_update before a handler runs: a bit set is a direction held
// (1 up, 2 down, 4 left, 8 right, 16 fire). A state stored with bit 7 set is on its first frame.
(function (root) {
'use strict';
const G = root.PFGroups = root.PFGroups || {};
G.harry = function (P) {
  const M = P.M;
  const STICK = 0x0A, X = 0x19, Y = 0x1A, BAND = 0x1C, FRAME = 0x44, H = 0x99, FLAGS = 0x9A, ZONES = 0xA0,
    STATE = 0xA1, STEP = 0xA4, WAIT = 0xA5, TEMP = 0x0D;
  const flags = d => P.zp(FLAGS, M[BAND] + d);     // band_flags of Harry's band + d (zp,X wraps)
  const set = a => { M[STATE] = a & 255; };        // set_state ($93D6)
  const frame = a => { M[0x7BFC] = a; M[0x7FFC] = a; };   // set_harry_frame ($88C8)

  P.set_state = set;
  P.set_harry_frame = frame;
  // first_frame ($9C6D): clears bit 7 of harry_state; returns the carry, set when it was set
  P.first_frame = function () {
    const s = M[STATE];
    M[STATE] = (s + 0x80) & 0x7F;
    return s >= 0x80;
  };
  // move_up ($9C77): Harry up by a pixels (down when a is negative): harry_y less a, harry_h plus
  // a, wrapping at 48 into the band above or below
  P.move_up = function (a) {
    a &= 255;
    M[TEMP] = a;
    M[Y] = (M[Y] - a) & 255;
    let h = (a + M[H]) & 255;
    if (h & 0x80) { h = (h + 0x30) & 255; M[BAND] = (M[BAND] + 1) & 255; }
    else if (h >= 0x30) { h -= 0x30; M[BAND] = (M[BAND] - 1) & 255; }
    M[H] = h;
  };
  // floor_zones ($9C2A): harry_x as the zone bits; returns them (A)
  P.floor_zones = function () {
    const x = M[X];
    let f = M[ZONES];
    for (let i = 6; i >= 0; i--) {
      if (x >= M[0xA3C1 + i]) f >>= 1;
      else f = (f >> 1) | (x >= M[0xA3C8 + i] ? 0x80 : 0);
    }
    M[ZONES] = f;
    return f;
  };
  // on_floor ($9C46): non-zero when Harry stands on floor where he is (A)
  P.on_floor = function () {
    const f = M[FLAGS + M[BAND] & 255];
    const y = (f >> 2) & 3;
    if (f & 0x80) return (M[0xA3D3 + y] & M[ZONES]) ? 0 : 0xFF;
    return M[0xA3CF + y] & M[ZONES];
  };
  // check_won ($88CF): the three treasures taken ends the game
  P.check_won = function () {
    if (!(M[0x78] & 0x01) || !(M[0x7C] & 0x08) || !(M[0x85] & 0x02)) return;
    M[STICK] = 0x1F;
    let a = (M[STATE] & 1) | 2;
    if (M[STEP] & 0x80) a |= 0x80;
    M[STATE] = a;
    M[0x4C] = (M[0x4C] - 1) & 255;
  };
  const standing = () => !M[H] && (P.floor_zones(), P.on_floor());
  // a frame of a jump's arc: step_wait counts down, and each second frame Harry moves by the arc's
  // step; returns true when the arc has ended (jump_step past 0)
  function arc(table) {
    M[WAIT] = (M[WAIT] - 1) & 255;
    if (!(M[WAIT] & 0x80)) return false;
    P.move_up(M[table + M[STEP]]);
    M[WAIT] = 1;
    M[STEP] = (M[STEP] - 1) & 255;
    return (M[STEP] & 0x80) !== 0;
  }

  // st_stand_r ($891D) and st_stand_l ($898D)
  function stand(right) {
    if (!standing()) return set(0x8E);
    frame(right ? 0x42 : 0x43);
    const s = M[STICK];
    let a = M[ZONES] & 0x38;
    if (a) {
      a &= right ? 0x20 : 0x08;
      M[TEMP] = a;
      if (s & 3) {
        if (s & 1) { if (flags(-1) & 0x40) return set(right ? 0x8D : 0x8C); }
        else if (flags(0) & 0x40) return set(right ? (M[TEMP] ? 0x8B : 0x8A) : (M[TEMP] ? 0x8A : 0x8B));
      }
    }
    if (s & 0x10) { P.play_sfx(1); return set(right ? 0x82 : 0x83); }
    if (s & 0x0C) {
      if (right) return set(s & 0x08 ? 0x84 : 0x81);
      return set(s & 0x08 ? 0x80 : 0x85);
    }
  }
  // st_jump_r ($89FD) and st_jump_l ($8A6F)
  function jump(right) {
    const high = M[0x1D] >= 7 && M[0x4E] === 4 ? 1 : 0;
    frame(right ? 0x38 : 0x39);
    if (P.first_frame()) { M[STEP] = M[0xA3FF + high]; M[WAIT] = 0; }
    if (arc(high ? 0xA3E7 : 0xA3D7)) {
      if (M[0x4C] & 0x80) {
        if (!M[0x70]) return set(right ? 0x83 : 0x82);
        M[0x02] = 0;
      }
      return set(right ? 0x80 : 0x81);
    }
    if (!high && M[STEP] >= 0x0E) {
      const a = M[STICK] & 0x0C;
      if (a) return set(a >= 6 ? 6 : 7);
    }
  }
  // st_walk_r ($8AE1) and st_walk_l ($8B6C)
  function walk(right) {
    frame((((M[FRAME] ^ 0xFF) & 0x0C) >> 1) + (right ? 0x3A : 0x3B));
    const s0 = M[STICK];
    if ((M[ZONES] & (right ? 0x30 : 0x18)) && (s0 & 3)) {
      if (s0 & 1) { if (flags(-1) & 0x40) return set(right ? 0x8D : 0x8C); }
      else if (flags(0) & 0x40) return set(right ? 0x8B : 0x8A);
    }
    const s = M[STICK];
    if (!(s & 0x0C)) return set(right ? 0x80 : 0x81);
    if (!(s & (right ? 0x08 : 0x04))) return set(right ? 0x81 : 0x80);
    if (!(M[FRAME] & 1)) {
      M[X] = (M[X] + (right ? 1 : -1)) & 255;
      P.floor_zones();
      if (!P.on_floor()) return set(right ? 0x8E : 0x8F);
      if (right ? M[X] > 0x9A : M[X] <= 0x12) {
        if (flags(0) & (right ? 1 : 2)) M[X] = right ? 0x9A : 0x12;
        else if (right) P.go_right(); else P.go_left();
      }
    }
    if (M[STICK] & 0x10) { P.play_sfx(1); return set(right ? 0x86 : 0x87); }
  }
  // the end of a running jump, state 6's (right) or state 7's: on with the arc, and at its end land
  // walking, or fall
  function runArc(right) {
    if (!arc(0xA3D7)) return;
    P.floor_zones();
    if (!P.on_floor()) return set(flags(0) & 0x80 ? (right ? 0x8E : 0x8F) : (right ? 0x90 : 0x91));
    return set(right ? 0x84 : 0x85);
  }
  // st_runjump_r ($8BF7)
  function runjumpR() {
    frame(0x38);
    if (P.first_frame()) { M[STEP] = 0x0F; M[WAIT] = 0; }
    if (!(M[FRAME] & 1)) {
      M[X] = (M[X] + 1) & 255;
      if (M[X] > 0x9A) {
        if (flags(0) & 1) { M[STATE] = 7; return runArc(false); }
        P.go_right();
      }
    }
    return runArc(true);
  }
  // st_runjump_l ($8C5F)
  function runjumpL() {
    frame(0x39);
    if (P.first_frame()) { M[STEP] = 0x0F; M[WAIT] = 0; }
    if (!(M[FRAME] & 1)) {
      M[X] = (M[X] - 1) & 255;
      if (M[X] <= 0x12) {
        if (flags(0) & 2) { M[STATE] = 6; return runArc(true); }
        P.go_left();
      }
    }
    return runArc(false);
  }
  // st_swim_r ($8CC7) and st_swim_l ($8D9C)
  function swim(right) {
    if (right && !(flags(0) & 0x20)) return set(0x8E);
    frame(((M[FRAME] & 0x18) >> 2) + (right ? 0x48 : 0x49));
    const s = M[STICK];
    if (s & 0x0C) {
      if (!(s & (right ? 0x08 : 0x04))) return set(right ? 0x89 : 0x88);
      if (!(M[FRAME] & 3)) {
        M[X] = (M[X] + (right ? 1 : -1)) & 255;
        if (M[X] === (right ? 0x81 : 0x2B) && (flags(-1) & (right ? 0x84 : 0x88)) === (right ? 0x04 : 0x08) && M[H] >= 0x22)
          return set(right ? 0x96 : 0x97);
        if (right) {
          if (M[X] > 0x9A) {
            if ((flags(0) & 1) || M[H] < 3) M[X] = 0x9A;
            else P.go_right();
          }
        } else if (M[X] <= 0x12) {
          if (flags(0) & 2) M[X] = 0x12;
          else P.go_left();
        }
      }
    }
    if (M[FRAME] & 3) return;
    const bob = () => {
      if (M[0xA7]) { M[0xA7] = (M[0xA7] - 1) & 255; return P.move_up(0xFF); }
      if (M[H] < 0x27) return P.move_up(1);
      M[0xA7] = 3;
      return P.move_up(0xFF);
    };
    if (M[STICK] & 2) {
      M[0xA7] = 0;
      if (M[H] < 4) { P.floor_zones(); if (P.on_floor()) return; }
      return P.move_up(0xFF);
    }
    if (M[H] < 0x22) return P.move_up(1);
    if (flags(-1) & 0x20) return P.move_up(1);
    if (!(M[STICK] & 1)) return bob();
    if (!(flags(-2) & 0x40)) return bob();
    if (!(P.floor_zones() & 0x10)) return bob();
    return set(right ? 0x94 : 0x95);
  }
  // st_ladder_down_r ($8E5E) and st_ladder_down_l ($8E90)
  function ladderDown(right) {
    frame(right ? 0x44 : 0x45);
    if (P.first_frame()) { M[X] = 0x56; P.move_up(0xF9); M[WAIT] = 7; }
    M[WAIT] = (M[WAIT] - 1) & 255;
    if (!(M[WAIT] & 0x80)) return;
    if (!(flags(-2) & 0x40)) return set(right ? 0x9C : 0x9D);
    return set(0x99);
  }
  // st_ladder_up_r ($8EC2), st_ladder_up_l ($8ED5)
  function ladderUp() { frame(0x46); P.move_up(5); M[X] = 0x56; set(0x99); }
  // st_fall_r ($8EE8) and st_fall_l ($8F5E)
  function fall(right) {
    const t = flags(0) & 0x80;
    M[TEMP] = t;
    frame(right ? 0x38 : 0x39);
    if (M[TEMP]) frame(right ? 0x42 : 0x43);
    M[Y] = (M[Y] + 1) & 255;
    M[H] = (M[H] - 1) & 255;
    if (M[H] & 0x80) {
      P.floor_zones();
      if (P.on_floor()) {
        M[Y] = (M[Y] - 1) & 255;
        M[H] = (M[H] + 1) & 255;
        if (M[TEMP]) { M[0xA6] = 0x10; P.play_sfx(4); P.lose_100(); }
        return set(right ? 0x80 : 0x81);
      }
      M[H] = 0x2F;
      M[BAND] = (M[BAND] + 1) & 255;
    } else if ((flags(0) & 0x20) && M[H] <= 0x25) return set(0x88);
    if (M[TEMP] && !(M[FRAME] & 0x7F) && (M[STICK] & 0x0C)) {
      if (right) {
        if (M[STICK] & 0x04) { M[X] = (M[X] - 1) & 255; return set(0x8F); }
        M[X] = (M[X] + 1) & 255;
      } else {
        if (M[STICK] & 0x08) { M[X] = (M[X] + 1) & 255; return set(0x8E); }
        M[X] = (M[X] - 1) & 255;
      }
    }
  }
  // st_drop_r ($8FD4) and st_drop_l ($901D)
  function drop(right) {
    frame(right ? 0x38 : 0x39);
    if (!M[H]) { P.floor_zones(); if (P.on_floor()) return set(right ? 0x80 : 0x81); }
    P.move_up(0xFF);
    if (flags(0) & 0x80) return set(right ? 0x8E : 0x8F);
    if (M[FRAME] & 1) return;
    M[X] = (M[X] + (right ? 1 : -1)) & 255;
    if (right ? M[X] > 0x9A : M[X] <= 0x12) {
      if (flags(0) & (right ? 1 : 2)) return set(right ? 0x91 : 0x90);
      if (right) P.go_right(); else P.go_left();
    }
  }
  // st_balloon_r ($9066) and st_balloon_l ($90D7)
  function balloon(right) {
    P.first_frame();
    frame(right ? 0x50 : 0x51);
    M[0x7BFD] = M[0x7FFD] = right ? 0x0C : 0x0D;
    M[TEMP] = 7;
    const s = M[STICK] & 3;
    if (!s) M[TEMP] >>= 2;
    else if (s & 1) M[TEMP] >>= 3;
    else M[TEMP] >>= 1;
    if (!(M[FRAME] & M[TEMP])) {
      P.move_up(1);
      if (M[H] > 0x0C && !(flags(-1) & 0x10)) {
        M[0x70] = 1;
        P.start_tune();
        P.play_sfx(3);
        return set(right ? 0x8E : 0x8F);
      }
    }
    if ((M[FRAME] & 1) || !(M[STICK] & 0x0C)) return;
    if (right) {
      if (!(M[STICK] & 0x08)) return set(0x13);
      M[X] = (M[X] + 1) & 255;
      if (M[X] > 0x9A) M[X] = 0x9A;
    } else {
      if (!(M[STICK] & 0x04)) return set(0x12);
      M[X] = (M[X] - 1) & 255;
      if (M[X] <= 0x12) M[X] = 0x12;
    }
  }
  // st_water_ladder_r ($9148), _l ($915E)
  function waterLadder() { frame(0x46); P.move_up((0x29 - M[H]) & 255); M[X] = 0x56; set(0x99); }
  // st_bank_r ($9174) and st_bank_l ($9186)
  function bank(right) { frame(right ? 0x38 : 0x39); P.move_up((0x30 - M[H]) & 255); set(right ? 0x86 : 0x87); }
  // st_hit ($9198)
  function hit() {
    if (P.first_frame()) {
      M[STEP] = M[0x7BFC];
      M[WAIT] = 0x80;
      M[0x70] = 4;
      P.start_tune();
    }
    M[ZONES] = 0;
    let carried = true;
    if (M[WAIT]) {
      M[ZONES] = (M[ZONES] + 1) & 255;
      M[WAIT] = (M[WAIT] - 1) & 255;
      if (M[WAIT]) carried = false;
      else { M[STEP] = 0x42; M[0x70] = 2; P.start_tune(); }
    }
    if (carried) {
      P.lose_7();
      const left = () => {
        M[STEP] = 0x43;
        M[X] = (M[X] - 1) & 255;
        if (M[X] <= 0x12) P.go_left();
        M[ZONES] = (M[ZONES] + 1) & 255;
      };
      const right = () => {
        M[STEP] = 0x42;
        M[X] = (M[X] + 1) & 255;
        if (M[X] > 0x9A) P.go_right();
        M[ZONES] = (M[ZONES] + 1) & 255;
      };
      const cc = M[0x4F], col = M[0x4E];
      if (cc !== col) { if (cc > col) right(); else left(); }
      else if (M[X] !== 0x31) { if (M[X] > 0x31) left(); else right(); }
      const row = (M[0x1D] + M[BAND] + (M[0x1E] >= 2 ? 1 : 0)) & 255;
      const up = () => { P.move_up(0xFF); M[ZONES] = (M[ZONES] + 1) & 255; };
      if (row === M[0x1B]) { if (M[H]) up(); }
      else if (row > M[0x1B]) { P.move_up(1); M[ZONES] = (M[ZONES] + 1) & 255; }
      else up();
    }
    frame(M[FRAME] & 8 ? M[STEP] : 0);
    if (M[ZONES]) return;
    const a = M[STEP];
    M[STEP] = 0xFF;
    set(a & 1);
  }
  // st_ladder ($9241)
  function ladder() {
    if (P.first_frame()) frame(0x46);
    if (M[FRAME] & 7) return;
    const h = M[H];
    const off = () => {
      const a = M[STICK] & 0x0C;
      if (!a) return null;
      return set(a & 0x08 ? 0x9A : 0x9B), true;
    };
    if (h >= 0x28) { if (!(M[STICK] & 2) && off()) return; }
    else if (h < 9 && !(M[STICK] & 1) && off()) return;
    const s = M[STICK] & 3;
    if (!s) return;
    const flip = () => frame(M[0x7BFC] ^ 1);
    if (!(s & 2)) {
      P.move_up(4);
      if (M[H] >= 0x29 && !(flags(-2) & 0x40)) { frame(0x43); return set(0x9D); }
      return flip();
    }
    P.move_up(0xFC);
    const g = M[H];
    if (g < 0x28 && g >= 0x23) {
      if (flags(-1) & 0x40) return flip();
      return set(0x8E);
    }
    if (g >= 4) return flip();
    if (flags(0) & 0x40) return flip();
    P.floor_zones();
    if (!P.on_floor()) return flip();
    P.move_up((-M[H]) & 255);
    return set(0x80);
  }
  // st_off_ladder_r ($92F8) and st_off_ladder_l ($9330)
  function offLadder(right) {
    if (P.first_frame()) { P.move_up(4); frame(right ? 0x38 : 0x39); }
    const h = M[H];
    if (!h) { if (P.floor_zones() & (right ? 0x08 : 0x20)) return set(right ? 0x84 : 0x85); }
    else P.move_up(h < 0x18 ? 0xFF : 1);
    if (!(M[FRAME] & 1)) M[X] = (M[X] + (right ? 1 : -1)) & 255;
  }
  // st_ladder_top_r ($9368) and st_ladder_top_l ($939F)
  function ladderTop(right) {
    frame(right ? 0x42 : 0x43);
    const s = M[STICK] & 0x0E;
    if (!s) return;
    if (!(s & 2)) {
      if (M[STICK] & 0x08) return set(right ? 0x9A : 0x9C);
      return set(right ? 0x9D : 0x9B);
    }
    if (M[FRAME] & 7) return;
    P.move_up(0xFC);
    frame(0x46);
    set(0x99);
  }

  // the handlers, by the address state_lo and state_hi give
  const HANDLERS = {
    0x891D: () => stand(true), 0x898D: () => stand(false), 0x89FD: () => jump(true), 0x8A6F: () => jump(false),
    0x8AE1: () => walk(true), 0x8B6C: () => walk(false), 0x8BF7: runjumpR, 0x8C5F: runjumpL,
    0x8CC7: () => swim(true), 0x8D9C: () => swim(false), 0x8E5E: () => ladderDown(true), 0x8E90: () => ladderDown(false),
    0x8EC2: ladderUp, 0x8ED5: ladderUp, 0x8EE8: () => fall(true), 0x8F5E: () => fall(false),
    0x8FD4: () => drop(true), 0x901D: () => drop(false), 0x9066: () => balloon(true), 0x90D7: () => balloon(false),
    0x9148: waterLadder, 0x915E: waterLadder, 0x9174: () => bank(true), 0x9186: () => bank(false),
    0x9198: hit, 0x9241: ladder, 0x92F8: () => offLadder(true), 0x9330: () => offLadder(false),
    0x9368: () => ladderTop(true), 0x939F: () => ladderTop(false),
  };
  // harry_update ($88FD): the stick as the handlers read it, then the state's handler
  P.harry_update = function () {
    let a = M[0x0B];
    if (!M[0x51]) { a = M[STICK]; M[0x0B] = a; }
    M[STICK] = a ^ 0xFF;
    const x = M[STATE] & 0x7F;
    M[0xA2] = M[0xA401 + x];
    M[0xA3] = M[0xA41F + x];
    const at = M[0xA2] | M[0xA3] << 8;
    const h = HANDLERS[at];
    if (!h) throw new Error('harry_update: no handler at $' + at.toString(16) + ' (state ' + x + ')');
    // the page's pacing prices each state's handler apart (scripts/fit-cost.js)
    P.count('st' + x);
    h();
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
