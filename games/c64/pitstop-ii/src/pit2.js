// Pitstop II's road view, bend lists and cars, drawn from the bytes of the listing (C64.load).
// Every name in the comments is the listing's label for the table it reads.
globalThis.Pit2 = (function () {
  const T = {
    names: ['Brands Hatch', 'Hockenheim', 'Rouen les Essarts', 'Sebring', 'Vallelunga', 'Watkins Glen'],
    length: [114, 86, 98, 128, 84, 106],
    bends: [0x5531, 0x560D, 0x56D1, 0x57BF, 0x5894, 0x5950],
    path: [0x54F8, 0x55E2, 0x56A0, 0x577F, 0x586A, 0x591B],
  };
  const TOP = 60;                                          // view_lines: first raster line of a view
  const RGB = ['000000', 'ffffff', '813338', '75cec8', '8e3c97', '56ac4d', '2e2c9b', 'edf171',
               '8e5029', '553800', 'c46c71', '4a4a4a', '7b7b7b', 'a9ff9f', '706deb', 'b2b2b2']
    .map(h => 0xFF000000 | parseInt(h.slice(4), 16) << 16 | parseInt(h.slice(2, 4), 16) << 8 | parseInt(h.slice(0, 2), 16));
  const CSS = RGB.map(v => 'rgb(' + (v & 255) + ',' + (v >> 8 & 255) + ',' + (v >> 16 & 255) + ')');
  const s8 = v => v << 24 >> 24;

  // One lap as a list of eighths of a segment: the bend in each (next_curve_step).
  function lap(m, t) {
    const out = [], total = T.length[t] * 8;
    for (let a = T.bends[t]; out.length < total; a += 3) {
      let bend = m[a], n = m[a + 2];
      if (!n || out.length + n > total || m[a + 3] === undefined) n = total - out.length;
      if (a - T.bends[t] === m[0x5A25 + t] - 3) n = total - out.length;    // the last straight closes the lap
      for (let i = 0; i < n; i++) { out.push(bend); bend = bend + m[a + 1] & 255; }
    }
    return out;
  }
  // How far a bend turns the car in an eighth of a segment, in 256ths of a character of the hills.
  const angle = (m, b) => (b < 0x1F ? m[0x5FDC + b] : -m[0x5FBD + b]) * 8;
  // The heading at the start of each eighth, in characters of the 168 round the horizon.
  function headings(m, list) {
    const h = [0]; for (const b of list) h.push(h[h.length - 1] + angle(m, b) / 256); return h;
  }
  // The track map's dot for every segment (build_race_tables).
  function mapDots(m, t) {
    let x = m[0x59E3 + t], y = m[0x59E9 + t]; const out = [];
    for (let i = 0; i < T.length[t]; i++) {
      out.push([x, y]);
      const v = m[T.path[t] + (i >> 1)], d = i & 1 ? v & 15 : v >> 4;
      x += s8(m[0x548E + d]); y += s8(m[0x5497 + d]);
    }
    return out;
  }

  const mirror = v => (v & 3) << 6 | (v & 12) << 2 | (v & 48) >> 2 | v >> 6;
  // The 9 rows of 40 characters of the road for a bend, and its character set (draw_road_curve).
  function road(m, bend) {
    const scr = new Uint8Array(360), left = bend >= 0x1F;
    const at = b => m[0x60F7 + b] | m[0x6116 + b] << 8;   // a left-hand bend is a right-hand layout read backwards
    const base = at(left ? bend - 0x1F : bend);
    if (bend >= 0x14 && !left) {                         // the pit entrance: only the cells on the left change
      plain(at(0x13), false); let s = 0, a = base;
      for (let r = 0; r < 9; r++) {
        s += m[0x5A4F + r]; a += m[0x5A58 + r];
        for (let i = m[0x5A61 + r]; i >= 0; i--) scr[s + i] = m[a + i];
      }
    } else plain(base, left);
    function plain(a, back) {
      let s = 0;
      for (let r = 0; r < 9; r++) {
        s += m[(back ? 0x5A34 : 0x5A2B) + r]; a += m[0x5A3D + r];
        const w = m[0x5A46 + r];
        for (let i = 0; i <= w; i++) scr[s + (back ? w - i : i)] = m[a + i];
      }
    }
    const group = m[0x6152 + bend], page = m[0x6184 + group] << 8;
    return { scr, chars: page - 8, back: group >= 5, group };
  }

  function sprite(put, m, shape, x, y, colour, multi, wide) {
    const a = 0xC000 + (0x30 + shape & 255) * 64;
    for (let r = 0; r < 21; r++) for (let c = 0; c < 24; c++) {
      const b = m[a + r * 3 + (c >> 3)];
      let k;
      if (multi) { const v = b >> (6 - (c & 6)) & 3; k = v ? [0, 0, colour, 14][v] : -1; }
      else k = b >> (7 - (c & 7)) & 1 ? colour : -1;
      if (k >= 0) put(x + c, y + r, k);
    }
  }
  // A car as place_car builds it: row is its height above the driver's own line, across from the middle.
  // Two or three sprites, the ones with the lower numbers in front. wheels are the tyres' colours, left and
  // right: the front pair, and the rear pair if it differs, which the game gives the same two sprites
  // a few lines further down (set_tyre_colours).
  function car(put, m, { colour, row = 0, across = 0, turned = 0, phase = 0, own = false, traffic = false, wheels, line = 114 }) {
    const f = row < 0 || row > 0x7F ? 0 : row;
    const y = (m[0x53A0 + f] || (traffic ? 3 : 0)) + turned;   // the traffic is never drawn at the nearest size
    const used = m[0x5A76 + y], multi = m[0x5A97 + y], black = m[0x5AB5 + y];
    const at = line - row, x = across + 0x84;
    const col = [colour, colour, colour];
    if (y < 3) col[0] = col[1] = 14; else { if (black & 1) col[0] = 0; if (black & 2) col[1] = 0; }
    const A = [0x5AD3, 0x5AF1, 0x5B09], D = [0x5B0C, 0x5B2D, 0x5B4E], S = [phase ? 0x5B6F : 0x5B8D, phase ? 0x5BAB : 0x5BC3, 0x5BDB];
    for (let i = traffic ? 1 : 2; i >= 0; i--) {
      if (!(used >> i & 1)) continue;
      const tyre = wheels && y < 3 && i < 2, draw = tyre ? (px, py, k) => put(px, py, k < 0x40 ? k : wheels[(py - at > 6 && wheels.length > 2 ? 2 : 0) + i]) : put;
      sprite(draw, m, m[S[i] + y], x + m[A[i] + y], at + s8(m[D[i] + y]), tyre ? 0x40 : col[i], multi >> i & 1);
    }
  }

  // A view, 304 by 96 pixels, into an ImageData-like {data32, width}: the part of the screen
  // between the side borders. v: bend, heading (characters, may have a fraction), stripe (0 to 14),
  // swap (kerb colours swapped), track, lap, dots [[x, y]], cars, speed, time, fuel.
  const W = 304, H = 96, X0 = 7;
  const cache = new Map();
  function render(m, out, v, oy = 0, w = W) {
    const px = out.data32, cols = 40;
    const set = (x, y, c) => { x -= X0; if (x >= 0 && x < W && y >= 0 && y < H) px[(y + oy) * w + x] = RGB[c]; };
    // the hills: 40 of the panorama's 168 characters
    const head = ((v.heading % 168) + 168) % 168, h = head | 0, fine = 7 - ((head - h) * 8 | 0);
    for (let y = 0; y < 16; y++) for (let x = 0; x < W; x++) px[(y + oy) * w + x] = RGB[3];
    for (let r = 0; r < 2; r++) for (let c = 0; c < cols; c++) {
      const ch = m[(r ? 0x5222 : 0x5152) + h + c], mc = r && ch >= 0x28;
      for (let j = 0; j < 8; j++) {
        const b = m[0xC800 + ch * 8 + j];
        for (let i = 0; i < 8; i++) {
          let k;
          if (mc) { const q = b >> (6 - (i & 6)) & 3; k = q ? [0, 9, 11, 1][q] : -1; }
          else k = b >> (7 - i) & 1 ? 1 : -1;
          if (k >= 0) set(c * 8 + i + fine, r * 8 + j, k);
        }
      }
    }
    // the kerb colours of each line of road (top_kerb_interrupt, kerb_stripe_interrupt)
    const lo = m[0x60AC + v.stripe] | m[0x60BB + v.stripe] << 8, n = m[0x60CA + v.stripe];
    let a = v.swap ? 11 : 1, b = v.swap ? 1 : 2;
    const ca = new Uint8Array(H), cb = new Uint8Array(H);
    let i = n, next = m[lo + i];
    for (let y = 16; y < 88; y++) {
      while (y - 9 >= next + 2) { a ^= 10; b ^= 3; next = --i > 0 ? m[lo + i] : 999; }
      ca[y] = y === 16 ? 9 : a; cb[y] = y === 16 ? 11 : b;   // the first line still has the colours of the hills
    }
    const R = road(m, v.bend), map = v.track === undefined ? -1 : 0xA988 + 200 * v.track;
    for (let r = 0; r < 9; r++) for (let c = 0; c < cols; c++) {
      const code = R.scr[r * 40 + c], inMap = map >= 0 && c >= 33 && c < 38 && r >= 1 && r < 7;
      for (let j = 0; j < 8; j++) {
        const y = 16 + r * 8 + j;
        let bits;
        if (inMap) {
          const k = c - 33;
          bits = r === 6 ? m[0x54A0 + k * 8 + j] : m[map + (k * 5 + r - 1) * 8 + j];
          if (r === 6 && k === 4) bits = lapDigit(m, v.lap || 1, j);
        } else { bits = code ? m[R.chars + code * 8 + j] : 255; if (R.back && code) bits = mirror(bits); }
        for (let i = 0; i < 8; i++) {
          const k = inMap ? (bits >> (7 - i) & 1 ? 1 : 11) : [11, ca[y], cb[y], 5][bits >> (6 - (i & 6)) & 3];
          set(c * 8 + i + 3, y, k);
        }
      }
    }
    // a driver on the map is a gap of three pixels in the line (write_map_dot)
    if (map >= 0) for (const [x, y] of v.dots || []) {
      const gap = ~m[0x54F0 + (x & 7)];
      for (let j = 0; j < 3; j++) for (let i = 0; i < 8; i++)
        if (gap >> (7 - i) & 1) set(33 * 8 + 3 + (x & 0xF8) + i, 24 + y + j, 11);
    }
    // the cars, on the lines of the screen: line 51 is the view's first
    const put = (x, y, c) => { if (y - 50 < 88) set(x - 24, y - 50, c); };
    const order = (v.cars || []).slice().reverse();
    for (const q of order) car(put, m, q);
    status(m, set, v);
  }
  const lapDigit = (m, n, j) => n < 2 ? m[0x54C0 + j] : m[0x5C2B + n * 8 + j];
  // The status line (status_row, with the characters at status_letters).
  function status(m, set, v) {
    const row = m.slice(0x5F64, 0x5F64 + 40);
    const digit = (p, n) => { row[p] = 0x69 + n; };
    const sp = Math.min(999, v.speed | 0), t = Math.max(0, v.time || 0) | 0;
    digit(7, sp / 100 | 0); digit(8, (sp / 10 | 0) % 10); digit(9, sp % 10);
    digit(17, (t / 600 | 0) % 10); digit(18, (t / 60 | 0) % 10); digit(20, (t % 60) / 10 | 0); digit(21, t % 10);
    const f = v.fuel === undefined ? 72 : Math.max(0, v.fuel | 0);
    for (let i = 0; i < 9; i++) row[29 + i] = i < f >> 3 ? 0x68 : i === f >> 3 ? 0x60 + (f & 7) : 0x80;
    for (let c = 0; c < 40; c++) for (let j = 0; j < 8; j++) {
      const code = row[c], bits = code === 0x80 ? 0 : m[0x5BE2 + (code - 0x60) * 8 + j], col = m[0x5E24 + c] & 7;
      for (let i = 0; i < 8; i++) set(c * 8 + i + 3, 88 + j, bits >> (7 - i) & 1 ? col : 0);
    }
  }
  // The pits, 304 by 96 like a race view. s holds the seven sprites (across, down, shape, colour each),
  // the masks of those shown, double width, multicolour and behind the picture, the tyre man's step,
  // whether he faces the other way and whether he carries a tyre, the fuel, the crew member held, and then
  // the 440 characters and 440 colours of the picture.
  function pitState(m, player) {
    const s = new Array(37).fill(0);
    for (let i = 0; i < 440; i++) { s.push(m[0x9000 + i]); }
    for (let i = 0; i < 440; i++) { const c = m[0x9200 + i]; s.push(c >= 0x80 ? m[0x7AD1 + player] & 15 : c & 15); }
    s[35] = 72;
    return s;
  }
  function pitShape(m, n, s, own) {                       // the 63 bytes of a crew sprite
    const turned = n >= 0xB0 && n <= 0xBB, b = m.slice(0x8000 + ((turned ? n - 12 : n) - 0x80) * 64, 0x8000 + ((turned ? n - 12 : n) - 0x80) * 64 + 63);
    if (turned) for (let r = 0; r < 63; r += 3) { const a = b[r]; b[r] = mirror(b[r + 2]); b[r + 1] = mirror(b[r + 1]); b[r + 2] = mirror(a); }
    if (n === 0xA7 + (s[32] & 7) + (s[33] ? 12 : 0)) {    // the top six rows are his arms (show_pit_sprites)
      const a = 0x7DB9 + (s[32] & 7) * 18 + (s[33] ? 0x90 : 0) + (s[34] ? 0 : 0x120);
      for (let i = 0; i < 18; i++) b[i] = m[a + i];
    }
    return b;
  }
  function pit(m, out, s, v = {}, oy = 0, w = W) {
    const px = out.data32, solid = new Uint8Array(W * H);
    const set = (x, y, c) => { x -= X0; if (x >= 0 && x < W && y >= 0 && y < H) px[(y + oy) * w + x] = RGB[c]; };
    for (let i = 0; i < 440; i++) {
      const code = s[37 + i], col = s[477 + i], c = i % 40, r = i / 40 | 0, mc = col & 8;
      for (let j = 0; j < 8; j++) {
        const b = m[0x8000 + code * 8 + j];
        for (let k = 0; k < 8; k++) {
          const q = mc ? b >> (6 - (k & 6)) & 3 : b >> (7 - k) & 1 ? 3 : 0, x = c * 8 + k, y = r * 8 + j;
          set(x, y, mc ? [11, 0, 3, col & 7][q] : q ? col : 11);
          if (q > 1 && x >= X0 && x < X0 + W) solid[y * W + x - X0] = 1;
        }
      }
    }
    for (let n = 6; n >= 0; n--) {
      if (!(s[28] >> n & 1)) continue;
      const b = pitShape(m, s[n * 4 + 2], s), wide = s[29] >> n & 1 ? 2 : 1, multi = s[30] >> n & 1, behind = s[31] >> n & 1, col = s[n * 4 + 3];
      for (let y = 0; y < 21; y++) for (let x = 0; x < 24; x++) {
        const v = b[y * 3 + (x >> 3)], k = multi ? [-1, 0, col, 10][v >> (6 - (x & 6)) & 3] : v >> (7 - (x & 7)) & 1 ? col : -1;
        if (k < 0) continue;
        for (let e = 0; e < wide; e++) {
          const X = s[n * 4] - 24 + x * wide + e, Y = s[n * 4 + 1] - 50 + y;
          if (Y >= 88 || behind && solid[Y * W + X - X0]) continue;
          set(X, Y, k);
        }
      }
    }
    status(m, (x, y, c) => set(x, y, c), { fuel: s[35], ...v });
  }
  // One frame of driving (step_controls_ready to apply_drag): the speed, 256 to six miles an hour, after
  // the frame. c: accelerate, brake, turbo, empty (the tank).
  function speedStep(s, c) {
    let hi = s >> 8, lo = s & 255;
    const push = !c.empty && (c.accelerate || c.turbo || hi >= 0x22);
    if (push) { lo += 0x12; if (lo > 255) { lo &= 255; if (++hi >= 0x2A) { hi = 0x29; lo = 255; } } }
    if (c.brake && !c.empty) { lo -= 0x40; if (lo < 0) { lo &= 255; if (--hi < 0) hi = lo = 0; } }
    if (c.turbo && !c.empty) { lo += 9; if (lo > 255) { lo &= 255; if (++hi >= 0x2A) { hi = 0x29; lo = 255; } } }
    if (push || c.empty) { const v = hi ^ 255; lo += (v >> 1 | 0x80) + (v & 1); if (lo > 255) lo &= 255; else hi = hi - 1 & 255; }
    return hi << 8 | lo;
  }
  // The engine's note for a speed, as one frame's writes to voice 1 (set_engine_note): two gear changes.
  function engineNote(s) {
    if (s < 1) return [4, 0x20];
    let hi = s >> 8; if (hi >= 0x10) { hi -= 8; if (hi >= 0x14) hi -= 8; }
    hi += 4; return [5, 0, 6, 0x70, 1, hi >> 1, 0, (s & 255) >> 1 | (hi & 1) << 7, 24, 15, 4, 0x21];
  }
  // The fuel one frame takes, 32,768 to a unit of the gauge (burn_fuel). level: 0 Rookie, 1 Semi-Pro, 2 Pro.
  function fuelStep(s, turbo, level) {
    const n = (s >> 7) * 2 + (turbo ? 0x48 : 0) + 12, half = level < 2;
    return 256 - ((half ? n >> 1 : n) ^ 0xFE) - (half ? n & 1 : 1);
  }
  // A canvas of w by h game pixels, with render's target attached.
  function surface(cv, w = W, h = H) {
    cv.width = w; cv.height = h; cv.style.imageRendering = 'pixelated';
    const ctx = cv.getContext('2d'), img = ctx.createImageData(w, h);
    return { ctx, data32: new Uint32Array(img.data.buffer), width: w, height: h, flush() { ctx.putImageData(img, 0, 0); } };
  }
  return { T, RGB, CSS, W, H, X0, lap, headings, angle, mapDots, road, render, car, sprite, surface, s8, pit, pitState, speedStep, fuelStep, engineNote };
})();
