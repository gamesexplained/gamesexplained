/* port/src/night.js */
// Night ($AD29-$AF3D): three searchlights sweep the camp outdoors, each a round patch of yellow
// in the window's dark blue, drawn in the screen's colour attributes over the picture. A light
// that falls on the hero holds on him, the bell rings and his morale drops.
(function (G) {
  'use strict';
  const TGE = G.TGE;
  TGE.parts.push(function (P, M) {
    const word = a => TGE.word(M, a), setWord = (a, v) => TGE.setWord(M, a, v);

    // $AD59: the searchlight whose seven bytes are at hl moved a step along its path. Its bytes:
    // map x and y, steps left in this leg, the leg's direction, the leg number (bit 7 set while the
    // path is walked backwards) and the path's address, legs of two bytes (steps, direction) ended
    // by $FF. A light moves 2 across and 1 down a step: directions 0 and 1 up the map, 2 and 3 down,
    // 0 and 3 left, 1 and 2 right; backwards the direction is turned round (bit 1 flipped). At the
    // end of a leg the next is taken; at the path's end the light turns back along it.
    P.searchlight_move = function (hl) {
      let e = M[hl], d = M[hl + 1];
      M[hl + 2] = (M[hl + 2] - 1) & 0xFF;
      if (M[hl + 2]) {
        let a = M[hl + 3];
        if (M[hl + 4] & 0x80) a ^= 0x02;
        d = a < 2 ? (d - 1) & 0xFF : (d + 1) & 0xFF;
        e = (a === 0 || a === 3) ? (e - 2) & 0xFF : (e + 2) & 0xFF;
        M[hl + 1] = d; M[hl] = e;
        return;
      }
      const s = hl + 4;
      let a = M[s];
      if (a & 0x80) {
        a &= 0x7F;
        if (a) { M[s] = (M[s] - 1) & 0xFF; a = (a - 1) & 0xFF; }
        else M[s] &= 0x7F;
      } else { a = (a + 1) & 0xFF; M[s] = a; }
      let bc = (word(hl + 5) + ((a * 2) & 0xFF)) & 0xFFFF;
      if (M[bc] === 0xFF) { M[s] = ((M[s] - 1) & 0xFF) | 0x80; bc = (bc - 2) & 0xFFFF; }
      M[hl + 2] = M[bc];
      M[hl + 3] = M[(bc + 1) & 0xFFFF];
    };

    // $ADBD: the searchlights at night, after the window is drawn. Indoors the state at $81BD is
    // reset ($FF). $FF: each of the three lights at $AD29 moves (searchlight_move), checks for the
    // hero (searchlight_caught) and, if it is within 16 of the window, is drawn. $1F: a light has
    // the hero, and its place at $AE76 closes on him a step on each axis a pass, drawn alone.
    P.night_lights = function () {
      const st = M[0x81BD];
      if (st !== 0xFF) {
        if (M[0x68A0]) { M[0x81BD] = 0xFF; return; }
        if (st === 0x1F) {
          const v = word(0x81BB), e = ((v & 0xFF) + 4) & 0xFF, d = v >> 8;
          let l = M[0xAE76], h = M[0xAE77];
          if (l === e && h === d) return;
          if (l !== e) l = l > e ? (l - 1) & 0xFF : (l + 1) & 0xFF;
          if (h !== d) h = h > d ? (h - 1) & 0xFF : (h + 1) & 0xFF;
          M[0xAE76] = l; M[0xAE77] = h;
        }
        P.light_at(0xAE76);
        return;
      }
      for (let hl = 0xAD29, b = 3; b; b--, hl += 7) {
        P.searchlight_move(hl);
        P.searchlight_caught(hl);
        const v = word(0x81BB), e = v & 0xFF, d = v >> 8;
        if (((e + 0x17) & 0xFF) < M[hl]) continue;
        if (((M[hl] + 0x10) & 0xFF) < e) continue;
        if (((d + 0x10) & 0xFF) < M[hl + 1]) continue;
        if (((M[hl + 1] + 0x10) & 0xFF) < d) continue;
        P.light_at(hl);
      }
    };

    // $AE3F: the light whose map x and y are at hl drawn: its offset from the window's map
    // position gives the attribute address from $5846 (32 bytes to a map row), and $AE75 notes a
    // light left of the window's edge, whose columns are clipped.
    P.light_at = function (hl) {
      const v = word(0x81BB), e = v & 0xFF, d = v >> 8;
      let clip = 0;
      let c = (M[hl] - e) & 0xFF, b = 0;
      if (M[hl] < e) { b = 0xFF; clip = 0xFF; }
      let y = (M[hl + 1] - d) & 0xFF, h = M[hl + 1] < d ? 0xFF : 0;
      const at = ((((h << 8) | y) * 32) + ((b << 8) | c) + 0x5846) & 0xFFFF;
      M[0xAE75] = clip;
      P.searchlight_plot(at);
    };

    // $AE78: the light at hl falls on the hero when its place is within a few cells of the middle
    // of the window: 5 to 7 across, 5 to 9 down. Unless a light has him already ($81BD = $1F), it
    // takes him: its place is kept at $AE76, the bell rings for ever and morale falls by 10.
    P.searchlight_caught = function (hl) {
      const v = word(0x81BB), e = v & 0xFF, d = v >> 8;
      let b = (e + 0x0C) & 0xFF, a = (M[hl] + 5) & 0xFF;
      if (a >= b) return;
      a = (a + 5) & 0xFF; b = (b - 2) & 0xFF;
      if (a < b) return;
      b = (d + 0x0A) & 0xFF; a = (M[hl + 1] + 5) & 0xFF;
      if (a >= b) return;
      const c = (a + 7) & 0xFF;
      if (((b - 4) & 0xFF) >= c) return;
      if (M[0x81BD] === 0x1F) return;
      M[0x81BD] = 0x1F;
      M[0xAE77] = M[hl + 1]; M[0xAE76] = M[hl];
      M[0xA130] = 0;
      P.morale_down(0x0A);
    };

    // $AEB8: a light's shape, 16 rows of 16 bits at $AF3E, drawn in attributes from address de:
    // yellow ($06) where a bit is set, the night's blue ($41) elsewhere. Rows below the window
    // stop it, rows above it are skipped, and only columns 7 to 29 are drawn (7 to 21 for a light
    // clipped at the left, whose row addresses wrap round).
    P.searchlight_plot = function (de) {
      let shape = 0xAF3E;
      for (let c = 16; c; c--) {
        const clip = M[0xAE75], col0 = de & 0x1F;
        let hl = 0x5A40, cy = 0;
        if (clip) { if (col0 < 0x16) cy = 1; else hl = 0x5A20; }
        if (hl - de - cy < 0) return;
        // the second test reads the clipped flag from A, which now holds the column: a clipped
        // row that starts in column 0 is tested as if it were not clipped, and its top row is lost
        hl = 0x5840; cy = 0;
        if (clip && col0) { if (col0 < 0x07) cy = 1; else hl = 0x5820; }
        if (hl - de - cy >= 0) { shape += 2; de = (de + 0x20) & 0xFFFF; continue; }
        let p = de;
        row: for (let b = 2; b; b--) {
          let bits = M[shape];
          for (let k = 8; k; k--) {
            const col = p & 0x1F;
            let plot;
            if (!M[0xAE75]) {
              if (col >= 0x1E) { shape += b; break row; }
              plot = col >= 0x07;
            } else plot = col < 0x16 && col >= 0x07;
            const bit = bits & 0x80;
            bits = (bits << 1) & 0xFF;
            if (plot) M[p] = bit ? 0x06 : 0x41;
            p = (p + 1) & 0xFFFF;
          }
          shape++;
        }
        de = (de + 0x20) & 0xFFFF;
      }
    };
  });
})(typeof window !== 'undefined' ? window : globalThis);
// end of port/src/night.js
