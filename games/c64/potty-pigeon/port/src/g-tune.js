// The tunes and the twigs: play_tune_step ($CC67), the three-voice player the title, the attract
// mode, the death and the game over call once a pass; ingame_tune ($CF29), the in-game tune on
// voices 3 and 2, which ends in twig_or_nest_check ($56B1), the twig picked up and the nest grown.
// Only $9C72 calls ingame_tune, and the main loop calls $9C75 after it: so in the game as sold the
// tune never plays and the twigs cannot be picked up (P.opts.repaired calls it).
(function (root) {
'use strict';
const G = root.PPGroups = root.PPGroups || {};
G.tune = function (P) {
  const M = P.M;
  const io = P.io;
  const vr = r => io.vicRead(r);
  const sid = (r, v) => io.sidWrite(r, v & 255);
  const R = a => P.irqByte(a);

  // play_tune_step ($CC67): each voice's timer counted down; at 0 the voice's next note (frequency
  // high, low, length) from its pointer, which moves on three bytes
  const VOICES = [
    { timer: 0x5647, ptr: 0xDC, reg: 0x00, ad: 0x1C, wave: 0x41 },
    { timer: 0x5648, ptr: 0xDE, reg: 0x07, ad: 0x1B, wave: 0x21 },
    { timer: 0x5649, ptr: 0xE0, reg: 0x0E, ad: 0x1B, wave: 0x41 },
  ];
  P.play_tune_step = function () {
    for (const v of VOICES) {
      M[v.timer] = (M[v.timer] - 1) & 255;
      if (M[v.timer]) continue;
      sid(v.reg + 4, 0);
      const p = M[v.ptr] | M[v.ptr + 1] << 8;
      sid(v.reg + 1, M[p]);
      sid(v.reg, M[(p + 1) & 0xFFFF]);
      M[v.timer] = M[(p + 2) & 0xFFFF];
      sid(v.reg + 5, v.ad);
      sid(v.reg + 4, v.wave);
      const q = (p + 3) & 0xFFFF;
      M[v.ptr] = q & 255; M[v.ptr + 1] = q >> 8;
    }
  };

  // ingame_tune ($CF29): a step every third call; the melody on voice 3 from $8900 and the bass on
  // voice 2 from $8CBD, both starting again when the melody's pointer reaches $8CBD
  P.ingame_tune = function () {
    let restart = M[0xE3] >= 0x8C && M[0xE2] >= 0xBD;
    for (;;) {
      if (restart) {
        M[0xE2] = 0;
        M[0xCFD1] = 1; M[0xCFD2] = 1;
        M[0xE3] = 0x89;
        M[0xE4] = 0xBD; M[0xE5] = 0x8C;
      }
      M[0xCF28] = (M[0xCF28] + 1) & 255;
      if (M[0xCF28] >= 3) {
        M[0xCF28] = 0;
        M[0xCFD1] = (M[0xCFD1] - 1) & 255;
        if (!M[0xCFD1]) P.ingame_voice(0xE2, 0x0E, 0x89, 0xCFD1);
        M[0xCFD2] = (M[0xCFD2] - 1) & 255;
        if (!M[0xCFD2]) P.ingame_voice(0xE4, 0x07, 0x7C, 0xCFD2);
      }
      // a melody pointer below $8900 starts the tune again, and counts this call a second time
      if (M[0xE3] >= 0x89) break;
      restart = true;
    }
    P.twig_or_nest_check();
  };
  P.ingame_voice = function (ptr, reg, ad, timer) {
    sid(reg + 4, 0);
    const p = M[ptr] | M[ptr + 1] << 8;
    sid(reg + 1, M[p]);
    sid(reg, M[(p + 1) & 0xFFFF]);
    sid(reg + 5, ad);
    sid(reg + 4, 0x11);
    M[timer] = M[(p + 2) & 0xFFFF];
    const q = (p + 3) & 0xFFFF;
    M[ptr] = q & 255; M[ptr + 1] = q >> 8;
  };

  // twig_or_nest_check ($56B1): the character under the pigeon, on its row's column $12 (from
  // $0388, a row each 8 lines below line 4). The nest ($45) turns the pigeon round, beeps, and
  // takes a carried twig; a twig ($71) is picked up when none is carried, and the twig row's two
  // characters are cleared
  P.twig_or_nest_check = function () {
    let x = ((vr(0x01) - 4) & 255) >> 3;
    let p = 0x0388;
    for (;;) {
      x = (x - 1) & 255;
      if (!x) break;
      p = (p + 0x28) & 0xFFFF;
    }
    M[0xFA] = p & 255; M[0xFB] = p >> 8;
    const ch = M[(p + 0x12) & 0xFFFF];
    M[0x5623] = ch;
    if (ch === 0x45) {
      if (M[0x17BC] >= 1) P.reverse_direction();
      sid(0x04, 0); sid(0x01, 0x03); sid(0x05, 0x09); sid(0x04, 0x11);
      if (R(0x5624) === 1) P.score_twig();
      return;
    }
    if (ch !== 0x71 || R(0x5624) !== 0) return;
    const lo = M[0x17CF] + 0x12;
    const t = (lo & 255) | (((M[0x17D0] + 0xA0 + (lo >> 8)) & 255) << 8);
    M[0x5625] = t & 255; M[0xFA] = t & 255;
    M[0x5626] = t >> 8; M[0xFB] = t >> 8;
    M[0x5624] = 1;
    M[t] = 0x69;
    M[(t + 1) & 0xFFFF] = 0x69;
    M[0x5627] = 0x0A; M[0x5628] = 0x0A;
  };
  // reverse_direction ($C838): flying left becomes right and right left
  P.reverse_direction = function () {
    const d = M[0x17BB];
    if (!d) return;
    M[0x17BB] = d >= 2 ? d - 1 : d + 1;
  };
  // score_twig ($5BB4): 200 points, then grow_nest ($57D4): the nest's falling tone, and the next
  // piece of the nest: the left half's character up to $4B, then the right half's from $4B to $51
  P.score_twig = function () {
    for (let y = 0; y < 0x14; y++) P.add_ten_points();
    M[0x562A] = 0; M[0x5629] = 0x5A;
    M[0x5624] = 0;
    if (M[0x40BB] === 0x46) M[0x40BB]++;
    if (M[0x40BB] < 0x4B) M[0x40BB]++;
    else {
      if (M[0x40C9] === 0x47) M[0x40C9] = 0x4B;
      if (M[0x40C9] < 0x51) M[0x40C9]++;
    }
    M[0x05CA] = M[0x40BB];
    M[0x05CB] = M[0x40C9];
    M[0x1787] = 0xFE;
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
