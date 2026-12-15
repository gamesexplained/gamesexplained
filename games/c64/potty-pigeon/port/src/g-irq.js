// The play interrupt (irq_play, $1000): six raster bands a frame, at lines 0, $53, $78, $9B, $AF
// and $B3, each placing sprite 1 (a bird, then the walker) and sprites 4-7 (the sky pairs, the
// scenery, the cars) for the band below it, and running pieces of the game's logic chained by
// JMP: the birds, cars and planes, the cat, the walker and the rival pigeon in the top band; the
// balloons in band 1; the carried twig in band 3; the controls and the sound effects in the
// bottom band. Each band leaves through the KERNAL's interrupt exit ($EA81).
(function (root) {
'use strict';
const G = root.PPGroups = root.PPGroups || {};
G.irq = function (P) {
  const M = P.M;
  const io = P.io;
  const vic = (r, v) => io.vicWrite(r, v & 255);
  const vr = r => io.vicRead(r);
  const sid = (r, v) => io.sidWrite(r, v & 255);

  // $D010's bit for a sprite cleared when set, then set when the high byte at a is not 0
  const msb = (bit, a) => {
    if (vr(0x10) & bit) vic(0x10, vr(0x10) - bit);
    if (M[a]) vic(0x10, vr(0x10) + bit);
  };
  // the same for sprite 1, through msb_clear_sprite1 ($154F) and msb_set_sprite1 ($1556): SEC, SBC #2
  // and CLC, ADC #2 on the value read
  P.msb_clear_sprite1 = r => { vic(0x10, r.a - 2); };
  P.msb_set_sprite1 = r => { vic(0x10, r.a + 2); };
  const msb1 = a => {
    if (vr(0x10) & 2) P.msb_clear_sprite1({ a: vr(0x10) });
    if (M[a]) P.msb_set_sprite1({ a: vr(0x10) });
  };

  // irq_play ($1000)
  P.irq_play = function () {
    vic(0x19, 0x79);
    M[0x0FFF] = (M[0x0FFF] + 1) & 255;
    if (M[0x0FFF]) { P.irq_later_band({ a: M[0x0FFF] }); return; }
    P.sprite1_red({ a: 2 });
    vic(0x26, 0);
    P.pause_gate_border();
    vic(0x25, 1);
    vic(0x03, 0x46);
    vic(0x02, M[0x1770]);
    M[0x07F9] = M[0x1771];
    vic(0x16, 0x18);
    vic(0x21, 0x06);
    msb(2, 0x1772);
    vic(0x17, 0); vic(0x1D, 0);
    vic(0x2B, 0x0E); vic(0x2C, 0x0E);
    vic(0x2D, M[0x177F]); vic(0x2E, M[0x1780]);
    for (let y = 0, x = 0; y < 4; y++, x += 2) {
      vic(0x08 + x, M[0x1773 + x]);
      vic(0x09 + x, M[0x1774 + x]);
      M[0x07FC + y] = M[0x177B + y];
    }
    vic(0x1B, 0xF0);
    for (let x = 0; x < 4; x++) {
      const bit = M[0x17D8 + x];
      if (vr(0x10) & bit) vic(0x10, vr(0x10) - bit);
      if (M[0x1781 + x]) vic(0x10, vr(0x10) + bit);
    }
    vic(0x12, 0x53);
    vic(0x19, 1);
    vic(0x06, M[0x1785]); vic(0x07, M[0x1786]);
    msb(8, 0x1788);
    vic(0x2A, 2);
    M[0x07FB] = M[0x1787];
    M[0x07FA] = M[0x178B];
    vic(0x04, M[0x1789]); vic(0x05, M[0x178A]);
    msb(4, 0x178C);
    vic(0x29, 8);
    P.move_birds();
  };
  // sprite1_red ($9CA8), Cosmi's: sprite 1's colour from A, the border light blue
  P.sprite1_red = function (r) { vic(0x28, r.a); vic(0x20, 0x0E); };
  // pause_gate_border ($9C4D): running, border_light_blue ($1D11)
  P.pause_gate_border = function () { if (M[0x0800]) P.border_light_blue(); };
  P.border_light_blue = function () { vic(0x20, 0x0E); };
  // irq_later_band ($0FFC) through border_grey ($1D17) and set_fine_scroll ($132F)
  P.irq_later_band = function (r) {
    vic(0x20, 0x0C);
    P.set_fine_scroll(r);
  };
  P.set_fine_scroll = function (r) {
    if (r.a === 1) vic(0x16, M[0x17BA]);
    P.irq_dispatch_band(r);
  };
  // irq_dispatch_band ($1139): band 1 here, the others by their own routines
  P.irq_dispatch_band = function (r) {
    if (r.a !== 1) {
      if (r.a === 2) P.irq_band2(); else P.irq_band3(r);
      return;
    }
    vic(0x12, 0x78);
    vic(0x19, 1);
    vic(0x02, M[0x178D]);
    vic(0x03, 0x69);
    M[0x07F9] = M[0x178E];
    msb1(0x178F);
    P.pause_gate_balloons();
  };
  // pause_gate_balloons ($9C58)
  P.pause_gate_balloons = function () { if (M[0x0800]) P.move_balloons(); };
  P.irq_band2 = function () {
    vic(0x12, 0x9B);
    vic(0x02, M[0x1790]);
    vic(0x03, 0x87);
    M[0x07F9] = M[0x1791];
    msb1(0x1792);
    vic(0x17, 0xF0); vic(0x1D, 0xF0);
    for (let y = 0, x = 0; y < 4; y++, x += 2) {
      vic(0x08 + x, M[0x1793 + y]);
      M[0x07FC + y] = M[0x1797 + y];
    }
    for (let x = 0; x < 4; x++) {
      const bit = M[0x17D8 + x];
      if (vr(0x10) & bit) vic(0x10, vr(0x10) - bit);
      if (M[0x179B + x]) vic(0x10, vr(0x10) + bit);
    }
    for (let y = 0, x = 0; y < 4; y++, x += 2) { vic(0x09 + x, 0x88); vic(0x2B + y, 0x0D); }
  };
  P.irq_band3 = function (r) {
    if (r.a !== 3) { P.irq_band4(r); return; }
    vic(0x02, M[0x179F]);
    vic(0x03, 0xA9);
    M[0x07F9] = M[0x17A0];
    msb1(0x17A1);
    vic(0x12, 0xAF);
    P.carry_twig();
  };
  P.irq_band4 = function (r) {
    if (r.a !== 4) { P.irq_band5(); return; }
    vic(0x19, 1);
    vic(0x04, M[0x17A2]);
    M[0x07FA] = M[0x17A3];
    vic(0x05, M[0x17A5]);
    if (vr(0x10) & 4) vic(0x10, vr(0x10) - 4);
    if (M[0x17A4]) vic(0x10, vr(0x10) + 4);
    vic(0x12, 0xB3);
    vic(0x29, 9);
  };
  P.irq_band5 = function () {
    M[0x0FFF] = 0xFF;
    vic(0x12, 0);
    vic(0x19, 1);
    for (let x = 0; x < 4; x++) vic(0x2B + x, M[0x17B2 + x]);
    for (let x = 0, y = 0; x < 4; x++, y += 2) {
      vic(0x08 + y, M[0x17A6 + x]);
      M[0x07FC + x] = M[0x17AA + x];
      const bit = M[0x17D8 + x];
      if (vr(0x10) & bit) vic(0x10, vr(0x10) - bit);
      if (M[0x17AE + x]) vic(0x10, vr(0x10) + bit);
    }
    vic(0x0D, 0xBE); vic(0x0F, 0xBE);
    vic(0x09, 0xBF); vic(0x0B, 0xBF);
    vr(0x17); vr(0x1D);
    vic(0x1B, 0);
    vic(0x02, M[0x17B6]);
    M[0x07F9] = M[0x17B7];
    vic(0x28, 2);
    vic(0x03, M[0x17B9]);
    msb1(0x17B8);
    P.read_controls();
  };

  // read_controls ($133C): the left-right control in $CB, from the keyboard and joystick 2
  P.read_controls = function () {
    io.ciaWrite(0, 0x80);
    M[0xCB] = 0x40;
    if (!(io.ciaRead(1) & 0x10)) M[0xCB] = 0x0C;
    if (!(P.read_key_column7().a & 0x80)) M[0xCB] = 0x17;
    io.ciaWrite(0, 0xFF);
    if (!(io.ciaRead(0) & 0x08)) M[0xCB] = 0x17;
    if (!(io.ciaRead(0) & 0x04)) M[0xCB] = 0x0C;
    P.play_effects();
  };
  // read_key_column7 ($15A0)
  P.read_key_column7 = function () { io.ciaWrite(0, 0x40); return { a: io.ciaRead(1) }; };

  // play_effects ($565C): the dropping's whistle and splat on voice 1, then twig_sounds
  P.play_effects = function () {
    const s = M[0x5622];
    if (s === 1) {
      sid(0x04, 0);
      sid(0x01, 0xFF - M[0x1786]);
      sid(0x05, 0x12);
      sid(0x04, 0x21);
      if (M[0x1787] !== 0xB9) M[0x5622] = 2;
    } else if (s === 2) {
      sid(0x04, 0);
      sid(0x05, 0x08);
      const x = M[0x1787];
      sid(0x01, x << 1);
      sid(0x04, 0x81);
      if (x === 0xFE) M[0x5622] = 0;
    }
    P.twig_sounds();
  };
  // twig_sounds ($5743): the pick-up's rising tone and the nest's falling one, on voice 2
  P.twig_sounds = function () {
    let skip = false;
    if (M[0x5627]) {
      M[0x5628] = (M[0x5628] + 1) & 255;
      if (M[0x5628] >= 0x14) {
        M[0x5628] = 0;
        M[0x5627] = (M[0x5627] + 0x0A) & 255;
        if (M[0x5627] >= 0x50) { M[0x5627] = 0; M[0x5628] = 0; skip = true; }
      }
      if (!skip) {
        sid(0x0B, 0);
        sid(0x08, M[0x5627] + M[0x5628]);
        sid(0x0C, 0x07);
        sid(0x0B, 0x11);
      }
    }
    skip = false;
    if (M[0x5629]) {
      M[0x562A] = (M[0x562A] + 1) & 255;
      if (M[0x562A] >= 0x14) {
        M[0x562A] = 0;
        M[0x5629] = (M[0x5629] - 0x0A) & 255;
        if (M[0x5629] < 0x1E) { M[0x5629] = 0; M[0x562A] = 0; skip = true; }
      }
      if (!skip) {
        sid(0x0B, 0);
        sid(0x08, M[0x5629] - M[0x562A]);
        sid(0x0C, 0x07);
        sid(0x0B, 0x11);
      }
    }
  };

  // move_birds ($15DE): the four birds, then through the pause gate to move_cars
  P.move_birds = function () {
    P.move_bird({ y: 0x00 });
    P.move_bird({ y: 0x1D });
    P.move_bird({ y: 0x20 });
    P.move_bird({ y: 0x2F });
    if (M[0x0800]) P.move_cars();
  };
  // move_bird ($15A9) for the object at $1770 + y: a bird (frame $C6-$C8) through the pause gate
  P.move_bird = function (r) {
    const y = r.y, f = M[0x1771 + y];
    if (f < 0xC6 || f >= 0xC9) return;
    if (!M[0x0800]) return;
    P.step_bird(r);
  };
  // step_bird ($15B8) and step_bird_count ($15F6): the shared flap count, every 11th call a wing
  // step; then 2 pixels left
  P.step_bird = function (r) {
    const y = r.y;
    M[0x15F5] = (M[0x15F5] + 1) & 255;
    if (M[0x15F5] >= 0x0B) {
      M[0x15F5] = 0;
      let a = (M[0x1771 + y] + 1) & 255;
      M[0x1771 + y] = a;
      if (a >= 0xC9) M[0x1771 + y] = 0xC6;
    }
    const d = M[0x1770 + y] - 2;
    M[0x1770 + y] = d & 255;
    M[0x1772 + y] = (M[0x1772 + y] - (d < 0 ? 1 : 0)) & 1;
  };

  // x and high byte: add or take v, the high byte kept to its low bit
  const addx = (lo, hi, v) => { const s = M[lo] + v; M[lo] = s & 255; M[hi] = (M[hi] + (s > 255 ? 1 : 0)) & 1; };
  const subx = (lo, hi, v) => { const d = M[lo] - v; M[lo] = d & 255; M[hi] = (M[hi] - (d < 0 ? 1 : 0)) & 1; };
  P.addx = addx; P.subx = subx;

  // move_cars ($160F): the cars, and the planes of the two sky pairs with their propellers
  P.move_cars = function () {
    if (M[0x17AA] === 0xA7) for (let y = 0; y < 2; y++) addx(0x17A6 + y, 0x17AE + y, M[0x17C2]);
    if (M[0x17AC] === 0xA4) for (let y = 0; y < 2; y++) subx(0x17A8 + y, 0x17B0 + y, M[0x17C3]);
    if (M[0x177B] === 0x98) {
      let x = (M[0x177C] + 1) & 255; M[0x177C] = x;
      if (x >= 0x9C) M[0x177C] = 0x99;
      addx(0x1773, 0x1781, M[0x17C5]);
      addx(0x1775, 0x1782, M[0x17C5]);
    }
    if (M[0x177C] === 0x9C) {
      let x = (M[0x177B] + 1) & 255; M[0x177B] = x;
      if (x >= 0xA0) M[0x177B] = 0x9D;
      subx(0x1773, 0x1781, M[0x17C5]);
      subx(0x1775, 0x1782, M[0x17C5]);
    }
    if (M[0x177D] === 0x98) {
      M[0x177E] = (M[0x177E] + 1) & 255;
      if (M[0x177E] >= 0x9C) M[0x177E] = 0x99;
      addx(0x1777, 0x1783, M[0x17C4]);
      addx(0x1779, 0x1784, M[0x17C4]);
    }
    if (M[0x177E] === 0x9C) {
      M[0x177D] = (M[0x177D] + 1) & 255;
      if (M[0x177D] >= 0xA0) M[0x177D] = 0x9D;
      subx(0x1777, 0x1783, M[0x17C4]);
      subx(0x1779, 0x1784, M[0x17C4]);
    }
    P.steer_plane();
  };

  // steer_plane ($1BE9): every third call a plane in the second pair moves a line toward the
  // pigeon; then through the pause gate ($9C40) to move_cat_or_walker
  P.steer_plane = function () {
    M[0x1BE8] = (M[0x1BE8] + 1) & 255;
    if (M[0x1BE8] >= 3 && (M[0x177D] === 0x98 || M[0x177E] === 0x9C)) {
      const py = vr(0x01), y = M[0x1778];
      if (y !== py) {
        if (y > py) { const v = (y - 1) & 255; M[0x1778] = v; M[0x177A] = v; }
        else {
          let a = (y + 1) & 255;
          M[0x1778] = a;
          if (a >= 0x64) { a = M[0x177A]; M[0x1778] = a; }
          M[0x177A] = a;
        }
      }
      M[0x1BE8] = 0;
    }
    if (M[0x0800]) P.move_cat_or_walker();
  };
  // move_cat_or_walker ($C8D3)
  P.move_cat_or_walker = function () {
    if (M[0x5632]) P.move_walker();
    else P.move_cat({ a: M[0x17A3] });
  };
  // move_cat ($1C3B): walks right, its legs on rival_pace 1, until X $73-$7C; then the leap
  P.move_cat = function (r) {
    if (r.a !== 0xFE) {
      if (M[0x17C7] === 0) {
        if (M[0x17CD] === 1) {
          const x = (M[0x17A3] + 1) & 255; M[0x17A3] = x;
          if (x >= 0xBD) M[0x17A3] = 0xBA;
        }
        addx(0x17A2, 0x17A4, 2);
        if (M[0x17A4] === 0 && M[0x17A2] >= 0x73 && M[0x17A2] < 0x7D) M[0x17C7] = 1;
      } else {
        const x = M[0x17C7];
        addx(0x17A2, 0x17A4, M[0x1F3F + x]);
        M[0x17A5] = (M[0x17A5] - M[0x1F40 + x]) & 255;
        const n = (x + 2) & 255;
        M[0x17C7] = n;
        if (n >= 0x68) { M[0x17C7] = 0; M[0x17A3] = 0xBC; }
        else M[0x17A3] = 0xBD;
      }
    }
    P.move_walker();
  };
  // move_walker ($1CC2): a step of walker_path every second call
  P.move_walker = function () {
    if (M[0x17B7] !== 0xFE) {
      M[0x17C9] = (M[0x17C9] + 1) & 255;
      if (M[0x17C9] >= 2) {
        M[0x17C9] = 0;
        const x = M[0x17C8];
        subx(0x17B6, 0x17B8, M[0x1FAE + x]);
        M[0x17B9] = (M[0x17B9] - M[0x1FAF + x]) & 255;
        M[0x17B7] = M[0x1FB0 + x];
        const n = (x + 3) & 255;
        M[0x17C8] = n;
        if (n >= 0x47) M[0x17C8] = 0;
      }
    }
    P.move_rival();
  };
  // move_rival ($1D1F): on the main loop's other passes its Y moves a line toward the pigeon's,
  // kept below $9E; then rival_pace_step
  P.move_rival = function () {
    if (M[0x178B] === 0xFE) return;
    if (M[0xC955] === 0) {
      const py = vr(0x01), ry = M[0x178A];
      if (py !== ry) {
        if (py < ry) M[0x178A] = (ry - 1) & 255;
        else {
          M[0x178A] = (ry + 1) & 255;
          if (M[0x178A] >= 0x9E) M[0x178A] = (M[0x178A] - 1) & 255;
        }
      }
    }
    P.rival_pace_step();
  };
  // rival_pace_step ($1DE5) and rival_check_state ($1F0E)
  P.rival_pace_step = function () {
    M[0x17CD] = (M[0x17CD] + 1) & 255;
    if (M[0x17CD] >= 7) M[0x17CD] = 0;
    const y = M[0x17CC];
    if (y !== M[0x17CA] && y < 3) M[0x17CC] = 0;
    if (M[0x17CB] === 0) M[0x17CA] = 0;
    if (M[0x17C9] === 1) P.steer_rival({ a: M[0x17CB] });
    else P.move_rival_x();
  };
  // steer_rival ($1D4D): toward X $AC, a step of speed up to the level's cap (the operands at
  // $1D82 and $1D9E, which set_rival_speed writes) or down when it must turn
  P.steer_rival = function (r) {
    if (r.a === 0) M[0x17CA] = 0;
    const right = M[0x178C] === 0 ? M[0x1789] < 0xAC : M[0x1789] >= 0xAC;
    if (right) {
      if (M[0x17CA] === 1) M[0x17CB] = (M[0x17CB] - 1) & 255;
      else {
        M[0x17CA] = 2;
        M[0x17CB] = (M[0x17CB] + 1) & 255;
        if (M[0x17CB] >= M[0x1D82]) M[0x17CB] = (M[0x17CB] - 1) & 255;
      }
    } else {
      if (M[0x17CA] === 2) M[0x17CB] = (M[0x17CB] - 1) & 255;
      else {
        M[0x17CA] = 1;
        M[0x17CB] = (M[0x17CB] + 1) & 255;
        if (M[0x17CB] >= M[0x1D9E]) M[0x17CB] = (M[0x17CB] - 1) & 255;
      }
    }
    P.move_rival_x();
  };
  // move_rival_x ($1DA4)
  P.move_rival_x = function () {
    if (M[0x17CB] === 0) M[0x17CA] = 0;
    const d = M[0x17CA];
    if (d === 1) subx(0x1789, 0x178C, M[0x17CB]);
    else if (d > 1) addx(0x1789, 0x178C, M[0x17CB]);
    P.animate_rival();
  };
  // animate_rival ($1DFA): on rival_pace 2, the turns and the flapping (src comments in the
  // listing: its left flap $97-$93, its turns 3 front to right, 4 front to left, 5 left to front,
  // 6 right to front)
  P.animate_rival = function () {
    if (M[0x17CD] !== 2) return;
    if (M[0x17CA] === 0) {
      if (M[0x17CC] === 2) { M[0x17CC] = 6; M[0x178B] = 0x88; }
      else if (M[0x17CC] === 1) { M[0x17CC] = 5; M[0x178B] = 0x91; }
    }
    if (M[0x17CC] === 0) {
      if (M[0x17CA] === 2) { M[0x17CC] = 3; M[0x178B] = 0x86; }
      else if (M[0x17CA] === 1) { M[0x17CC] = 4; M[0x178B] = 0x8F; }
    }
    const s = M[0x17CC];
    const dec = () => { M[0x178B] = (M[0x178B] - 1) & 255; return M[0x178B]; };
    const inc = () => { M[0x178B] = (M[0x178B] + 1) & 255; return M[0x178B]; };
    if (s === 0) { if (dec() < 0x80) M[0x178B] = 0x85; return; }
    if (s === 1) { if (dec() < 0x93) M[0x178B] = 0x97; return; }
    if (s === 2) { if (dec() < 0x89) M[0x178B] = 0x8E; return; }
    if (s === 6) { if (dec() < 0x86) M[0x17CC] = 0; return; }
    if (s === 4) { if (inc() >= 0x92) M[0x17CC] = 1; return; }
    if (s === 5) { if (dec() < 0x8F) { M[0x178B] = 0x85; M[0x17CC] = 0; } return; }
    if (s === 3) { if (inc() >= 0x89) M[0x17CC] = 2; }
  };

  // move_balloons ($C67D), in band 1: a balloon ($C5) in the second pair's left half steered on
  // rival_pace counts 1 and 3, one in its right half on count 2
  P.move_balloons = function () {
    if (M[0x177D] === 0xC5) {
      M[0xF9] = 1; P.balloon_chase({ x: 0, y: 0 });
      M[0xF9] = 3; P.balloon_chase({ x: 0, y: 0 });
    }
    if (M[0x177E] === 0xC5) { M[0xF9] = 2; P.balloon_chase({ x: 2, y: 1 }); }
  };
  // balloon_chase ($C61C): x indexes the half's X and Y ($1777 + x, $1778 + x), y its high byte
  P.balloon_chase = function (r) {
    const x = r.x, y = r.y;
    if (M[0x17CD] === M[0xF9]) {
      const py = vr(0x01), by = M[0x1778 + x];
      if (py !== by) {
        if (py > by) {
          M[0x1778 + x] = (by + 1) & 255;
          if (M[0x1778 + x] >= 0x64) M[0x1778 + x] = (M[0x1778 + x] - 1) & 255;
        } else M[0x1778 + x] = (by - 1) & 255;
      }
    }
    const bx = M[0x1777 + x];
    let toRight;
    if (M[0x1783 + y] === 0) { if (bx === 0xAC) return; toRight = bx < 0xAC; }
    else toRight = bx >= 0xAC;
    if (toRight) addx(0x1777 + x, 0x1783 + y, M[0x17C6]);
    else subx(0x1777 + x, 0x1783 + y, M[0x17C6]);
  };

  // carry_twig ($581A), in band 3: a dropping let go while a twig is carried puts the twig back
  // where it lay; a twig carried shows under the pigeon as the dropping's sprite (frame $D5)
  P.carry_twig = function () {
    if (M[0x17C1] === 1) {
      if (M[0x5624] === 1) {
        M[0x5624] = 0;
        const p = M[0x5625] | M[0x5626] << 8;
        M[0xFA] = p & 255; M[0xFB] = p >> 8;
        M[p] = 0x71; M[(p + 1) & 0xFFFF] = 0x72;
      }
      return;
    }
    if (M[0x5624] !== 1) return;
    M[0x1786] = vr(0x01);
    M[0x1785] = 0xAC;
    M[0x1788] = 0;
    M[0x1787] = 0xD5;
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
