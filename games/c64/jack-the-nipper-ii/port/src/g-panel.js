// The panel and the game's ends ($C2CB-$C39B, $CEC4-$CFC8), run by the main program: the pocket's
// picture, the score, the Naughtyometer, the lives, the way out's tune and the game over.
(function (root) {
'use strict';
const G = root.JackGroups = root.JackGroups || {};
G.panel = function (P) {
  const M = P.M, io = P.io;
  const vr = r => io.vicRead(r), vw = (r, v) => io.vicWrite(r, v & 255);

  // draw_pocket ($CEC4): a pocket just filled (pick_up sets $0485 to 1 or 2) shows the middle
  // sixteen pixels by sixteen lines of the thing's sprite as four characters of the panel's set
  // ($4A-$4D at $5250, or $4E-$51 at $5270), its address set into the store's own operand.
  P.draw_pocket = function () {
    const n = P.irqByte(0x0485);
    if (!n) return;
    const x = ((n - 1) * 4) & 255;
    M[0x0485] = 0; M[0x0E] = 0;
    const pic = M[0x045B + x];
    M[0x0D] = (pic << 6) & 255; M[0x0E] = ((pic >> 2) + 0x40) & 255;
    const dest = x ? 0x5270 : 0x5250;
    M[0xCF16] = dest & 255; M[0xCF17] = dest >> 8;
    const src = P.w(0x0D);
    for (let i = 0, y = 0x0F; ;) {
      M[dest + i] = M[(src + y) & 0xFFFF];
      y = (y + 3) & 255; i++;
      if (i === 0x20) return;
      if (i & 7) continue;
      y = i & 8 ? (y - 0x17) & 255 : (y - 1) & 255;
    }
  };

  // add_points ($CF3A): points due (100 hundreds for a trick, a creature's tens) added to the score, one at the
  // digit $04BA names, the carry running up to the second digit; then the score drawn.
  P.add_points = function () {
    if (!P.irqByte(0x0465)) return;
    P.add_score();
    P.draw_score();
  };
  P.add_score = function () {
    let y = P.irqByte(0x0465);
    do {
      let x = M[0x04BA];
      do {
        M[0x0466 + x] = (M[0x0466 + x] + 1) & 255;
        if (M[0x0466 + x] !== 0x0A) break;
        M[0x0466 + x] = 0;
        x = (x - 1) & 255;
      } while (x !== 0);
      y = (y - 1) & 255;
    } while (y !== 0);
    M[0x0465] = 0;
  };
  // draw_score ($CF47): the seven digits at $478D.
  P.draw_score = function () {
    for (let x = 0; x < 7; x++) M[0x478D + x] = (M[0x0466 + x] + 0x40) & 255;
  };
  // trick_done ($CF7B): a trick scores 10,000 points (100 at the hundreds), gives a life, plays its sound
  // and moves the Naughtyometer on.
  P.trick_done = function () {
    if (!P.irqByte(0x046D)) return;
    M[0x046D] = 0; M[0x0465] = 0x64; M[0x04BA] = 4;
    M[0x0499] = (P.irqByte(0x0499) + 1) & 255;
    M[0x04BB] = 1; M[0x04BC] = 0x17;
    P.draw_naughtyometer();
  };
  // draw_naughtyometer ($CF9D): ten characters at $477E, the first as many as the tricks done in
  // two alternating bars ($52, $53), the rest spaces.
  P.draw_naughtyometer = function () {
    for (let x = 0; x < 10; x++) M[0x477E + x] = x < P.irqByte(0x046E) ? (x & 1) + 0x52 : 0x20;
  };
  // draw_lives ($CFBB): the lives left as a digit at $4774, below ten.
  P.draw_lives = function () {
    const n = P.irqByte(0x0499);
    if (n < 0x0A) M[0x4774] = (n + 0x40) & 255;
  };

  // Each INC of $04B9 reads it too, so each goes through irqByte.
  // game_won_check ($C2CB): after the way out ($04B9 = 1, from its creature), the view warps 200
  // steps right; then Jack is shown walking out ($73) and the way out's sprite moved across, and
  // the winning tune (4) plays three times; then carry set, for a new game.
  P.game_won_check = function* () {
    const s = P.irqByte(0x04B9);
    if (!s) return { c: 0 };
    if (s === 1) {
      M[0x04B9] = (P.irqByte(0x04B9) + 1) & 255; M[0x02F2] = 1; M[0x02F3] = 0xC8; M[0x02F4] = 1; M[0x02F5] = 0; M[0x02F6] = 0;
      return { c: 0 };
    }
    if (s === 2) {
      M[0x04B9] = (P.irqByte(0x04B9) + 1) & 255; M[0x02BC] = 0x73;
      vw(0x00, vr(0x00) - 0x80);
      for (let x = 0; x < 6; x++) {
        if (M[0x0340 + x] === 0x1A && M[0x0346 + x] === 1) { vw(0x04 + x * 2, vr(0x04 + x * 2) + 0x40); break; }
      }
      return { c: 0 };
    }
    // (a wait reads the tune's flag through irqByte until its first turn, and from M after: the
    // game's loop reads it many times a line, kit/c64/lockstep.js)
    do {
      P.start_tune({ a: 4 });
      for (let v = P.irqByte(0xE006); v; v = M[0xE006]) yield;
      M[0x04B9] = (P.irqByte(0x04B9) + 1) & 255;
    } while (P.irqByte(0x04B9) !== 6);
    return { c: 1 };
  };
  // game_over_check ($C344): with no life left, the title's sprites swapped in, the frame drawn and
  // "SORRY WIMP BUT ITS GAME OVER" printed; the game over tune ($0C) plays to its end with the
  // screen shown, and then carry set, for a new game.
  P.game_over_check = function* () {
    if (!P.irqByte(0x04B8)) return { c: 0 };
    P.swap_title_sprites();
    P.draw_credits_frame();
    P.print_game_over();
    P.start_tune({ a: 0x0C });
    M[0x8014] = 0;
    for (let v = P.irqByte(0xE006); v; v = M[0xE006]) yield;
    M[0x8014] = 1;
    P.swap_title_sprites();
    return { c: 1 };
  };
  // print_game_over ($C36D): the text at $C37D printed at $4568.
  P.print_game_over = function () {
    M[0x13] = 0x7D; M[0x14] = 0xC3;
    return P.print_text({ a: 0x68, y: 0x45 });
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
