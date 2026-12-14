/* port/src/anim.js */
// Animation ($B5CE-$B759): every slot on screen, the hero's included, walks by its animation. An
// animation is a header (frames, direction when run backwards, direction forwards, the map's
// scrolling direction) and frames of four bytes: the change in x, y and height, and the sprite.
// The slot's input and direction choose the animation from the table at $CDAA; each pass the
// next frame's move is tried (touch) and, if nothing stops it, taken.
(function (G) {
  'use strict';
  const TGE = G.TGE;
  TGE.parts.push(function (P, M) {
    const word = a => TGE.word(M, a), setWord = (a, v) => TGE.setWord(M, a, v);
    const lo = (hl, n) => (hl & 0xFF00) | ((hl + n) & 0xFF);
    const sext = v => (v & 0x80) ? v | 0xFF00 : v;

    // $B5CE: each of the eight slots in use takes its next frame. While it moves, bit 7 of its
    // flags keeps it out of its own way (bump). A new input (bit 7 of IY+$0D), or the end of the
    // animation either way, chooses the next animation (choose_anim). Forwards the frame's change
    // is added to the position and the counter at IY+$0C goes up; backwards (bit 7 of the
    // counter) the change is taken away, with the frame before's sprite, and the counter goes
    // down. A move made gives the slot its new screen position (screen_pos).
    P.animate_all = function () {
      for (let iy = 0x8000, b = 8; b; b--, iy = (iy + 0x20) & 0xFFFF) {
        if (M[iy + 1] === 0xFF) continue;
        M[iy + 1] |= 0x80;
        let fresh = false;
        if (M[iy + 0x0D] & 0x80) { M[iy + 0x0D] &= 0x7F; fresh = true; }
        else {
          const hl = word(iy + 0x0A), a = M[iy + 0x0C];
          if (a & 0x80) {
            const i = a & 0x7F;
            if (!i) fresh = true;
            else {
              const de = (hl + (((i + 1) * 4) & 0xFF)) & 0xFFFF;
              P.anim_back(iy, de, M[(de - 1) & 0xFFFF]);
            }
          } else if (a === M[hl]) fresh = true;
          else P.anim_forward(iy, (hl + (((a + 1) * 4) & 0xFF)) & 0xFFFF);
        }
        if (fresh) P.choose_anim(iy);
        if (M[iy + 1] !== 0xFF) M[iy + 1] &= 0x7F;
      }
    };

    // $B605: the frame at de taken backwards: its change taken from the slot's position into
    // $81A4, tried with sprite a_ (touch), and if made the counter goes down.
    P.anim_back = function (iy, de, a_) {
      setWord(0x81A4, word(iy + 0x0F) - sext(M[de]));
      setWord(0x81A6, word(iy + 0x11) - sext(M[(de + 1) & 0xFFFF]));
      setWord(0x81A8, word(iy + 0x13) - sext(M[(de + 2) & 0xFFFF]));
      if (!P.touch(iy, a_)) return;
      M[iy + 0x0C] = (M[iy + 0x0C] - 1) & 0xFF;
      P.screen_pos(iy);
    };

    // $B65A: the frame at de taken forwards, with its own sprite, the counter going up.
    P.anim_forward = function (iy, de) {
      setWord(0x81A4, word(iy + 0x0F) + sext(M[de]));
      setWord(0x81A6, word(iy + 0x11) + sext(M[(de + 1) & 0xFFFF]));
      setWord(0x81A8, word(iy + 0x13) + sext(M[(de + 2) & 0xFFFF]));
      if (!P.touch(iy, M[(de + 3) & 0xFFFF])) return;
      M[iy + 0x0C] = (M[iy + 0x0C] + 1) & 0xFF;
      P.screen_pos(iy);
    };

    // $B6C2: the next animation: number (table at $CDAA, by 9 x direction + input) from the
    // slot's own table of animations (IY+8). Forwards it starts at frame 0 with its forward
    // direction; with bit 7 set it starts at its end and runs backwards with the other direction,
    // showing its last sprite. Its first frame is taken at once.
    P.choose_anim = function (iy) {
      const e = (M[iy + 0x0E] * 9 + M[iy + 0x0D]) & 0xFF;
      const c = M[(0xCDAA + e) & 0xFFFF];
      const de = word((word(iy + 8) + ((c * 2) & 0xFF)) & 0xFFFF);
      M[iy + 0x0A] = de & 0xFF; M[iy + 0x0B] = de >> 8;
      const first = (de + 4) & 0xFFFF;
      if (!(c & 0x80)) {
        M[iy + 0x0C] = 0;
        M[iy + 0x0E] = M[(de + 2) & 0xFFFF];
        return P.anim_forward(iy, first);
      }
      const n = M[de];
      M[iy + 0x0C] = n | 0x80;
      M[iy + 0x0E] = M[(de + 1) & 0xFFFF];
      P.anim_back(iy, first, M[(first + (((n * 4) - 1) & 0xFF)) & 0xFFFF]);
    };

    // $B71B: the slot at hl's position copied to $81A4 and its screen position worked out.
    P.slot_screen_pos = function (hl) {
      M.copyWithin(0x81A4, lo(hl, 0x0F), lo(hl, 0x0F) + 6);
      P.screen_pos(hl);
    };

    // $B729: the screen position of the position at $81A4 put in the slot at hl: across,
    // (y + $200 - x) x 2 at +$18; down, $800 - x - height - y at +$1A.
    P.screen_pos = function (hl) {
      const x = word(0x81A4), y = word(0x81A6), h = word(0x81A8);
      const v = ((((y + 0x200) & 0xFFFF) - x) * 2) & 0xFFFF;
      M[lo(hl, 0x18)] = v & 0xFF; M[lo(hl, 0x19)] = v >> 8;
      let r = 0x800 - x, cy = r < 0 ? 1 : 0;
      r = (r & 0xFFFF) - h - cy; cy = r < 0 ? 1 : 0;
      r = ((r & 0xFFFF) - y - cy) & 0xFFFF;
      M[lo(hl, 0x1A)] = r & 0xFF; M[lo(hl, 0x1B)] = r >> 8;
    };
  });
})(typeof window !== 'undefined' ? window : globalThis);
// end of port/src/anim.js
