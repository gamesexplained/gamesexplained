// The text screen uses the same bank as the road. Its letters are made
// from four characters, except the I and the space which use two.
function paperPages(m, video, io) {
  const { vic: v, colourMem: colour } = video;
  function swap() {
    v[0x21] = 0;
    m.fill(0, 0xe000, 0xe3e8);
    // The exchange goes one byte past the last character.
    for (let i = 0; i <= 2048; i++) {
      const c = m[0x98e0+i];
      m[0x98e0+i] = m[0xe800+i];
      m[0xe800+i] = c;
    }
  }
  function newspaper() {
    v[0x23] = 8; v[0x22] = 1; v[0x15] = 0; v[0x21] = 15; v[0x20] = 11;
    m.copyWithin(0xe000, 0xa0e0, 0xa4c8);
    colour.fill(0);
    for (let y = 575; y <= 855; y += 40) colour.fill(8, y, y + 9);
  }
  function message(id, background = 0) {
    v[0x21] = background;
    if (id & 128) m.fill(0, 0xe000, 0xe3e8);
    id &= 127;
    let p = m[0x1010 + id] | m[0x1024 + id] << 8;
    for (;;) {
      let a = m[p++] | m[p++] << 8;
      const ink = m[p++];
      while (m[p] < 254) {
        const ch = m[p++], width = ch && ch !== 0xa4 ? 2 : 1;
        for (let row = 0; row < 2; row++) for (let i = 0; i < width; i++) {
          const at = a + row * 40 + i;
          m[at] = ch ? ch + row * width + i : 0;
          colour[at - 0xe000] = ink;
        }
        a += width;
      }
      if (m[p++] === 254) return;
    }
  }
  function digits() {
    v[0x25] = 6; v[0x26] = 3; v[0x15] = v[0x1d] = 63; v[0x10] = 32;
    for (let i = 0; i < 6; i++) {
      v[i*2] = m[0x105b+i]; v[i*2+1] = 50; v[0x27+i] = 14;
      m[0xe3f8+i] = m[0x2a9d-i] === 10 ? 0 : m[0x2a9d-i];
    }
    m[0x1076] = 0;
  }
  function slide() {
    const t = m[0x1076];
    if (t === 100) { m[0x358c] = 0; return; }
    for (let i = 0; i < 6; i++) {
      if (t === 25) m[0xe3f8+i] = m[0x3202+i] === 10 ? 0 : m[0x3202+i];
      const right = (i < 3) === (t < 50);
      const x = v[i*2] + (right ? 1 : -1) * m[0x1062+i];
      v[i*2] = x;
      if (x > 255) v[16] |= 1 << i;
      if (x < 0) v[16] &= ~(1 << i);
      if (t < 49) v[i*2+1] += 3;
    }
    m[0x1076]++;
  }
  function* attract() {
    swap();
    io.tune(0xb4e6);
    while (true) {
      if (m[0x3208]) {
        newspaper();
        if (yield* io.wait(50, 3)) break;
        v[32] = 0; message(129);
        if (yield* io.wait(70, 3)) break;
      }
      message(142 + m[0x3208]); m[0x3208] = 1;
      digits();
      if (yield* io.wait(20, 3)) break;
      message(138);
      if (yield* io.wait(2, 3)) break;
      digits(); m[0x358c] = 1;
      if (yield* io.wait(20, 3)) break;
      message(12);
      if (yield* io.wait(12, 3)) break;
    }
    v[32] = v[21] = 0; io.sid(0xd418, 0);
    message(131 + m[0x107c]);
    yield* io.wait(30);
    swap();
  }
  function* name() {
    io.tune(0xbd4c); digits(); v[32] = 0; message(139);
    m[0x107a] = m[0x107b] = 0;
    const narrow = i => [0, 164].includes(m[0xf7e+i]);
    for (;;) {
      yield* io.wait(1, 2);
      for (let i = 0; i < 5; i++) m[0xf7e+i] = m[0x1038+m[0x1056+i]];
      colour.fill(15, 535, 546); message(12);
      m.fill(0, 0xe217, 0xe222);
      const i = m[0x107b], a = 0xe217 + m[0x107a];
      m[a] = 122; if (!narrow(i)) m[a+1] = 122;
      while (!(io.input & 31)) { io.music(2); yield; }
      switch (io.input & 31) {
        case 16: m[0x3208] = 1; return;
        case 1: m[0x1056+i] = (m[0x1056+i]+1)%27; break;
        case 2: m[0x1056+i] = (m[0x1056+i]+26)%27; break;
        case 4: if (i) { m[0x107a] -= narrow(i-1) ? 1 : 2; m[0x107b]--; } break;
        case 8: if (i < 4) { m[0x107a] += narrow(i) ? 1 : 2; m[0x107b]++; } break;
      }
    }
  }
  function reward() {
    for (let i = 0; i < 40; i++) {
      const h = m[0x3759+i];
      if (h < 6 || h >= 11) continue;
      if (++m[0x94f] === 11) m[0x94f] = 6;
      m[0x3759+i] = m[0x94f]; break;
    }
    m[0x2f22] = 1;
  }
  function* report() {
    m[0x358c] = v[21] = 0;
    swap(); colour.fill(15); message(130, 5); io.call(0x1134);
    m[0x1125] = 17; m[0x8b9] = 2;
    for (;;) {
      v[34] = 12; v[35] = 11;
      let a = 0xe398;
      for (let x = 0; x < 42; x += 2) {
        const h = m[0x3759+x];
        if (h >= 11) continue;
        if (h < 6) m[0x94e]++;
        m[0x112f] = h < 6 ? 80 : 40;
        io.call(0x110c);
        m[a] = h < 6 ? 4 : 19; m[a+1] = m[a]+1;
        yield* io.wait(2); a -= 38;
      }
      if (!m[0x94e]) { swap(); return 17; }
      if (m[0x2f22]) break;
      message(16, 5); reward(); m[0x8b9] = 1;
    }
    yield* io.wait(20);
    if (m[0x107c] === 7) { swap(); yield* io.wait(20); return 19; }
    message(131 + m[0x107c]); yield* io.wait(30);
    swap(); m[0x950] = 3;
    return 0;
  }
  function* ending(id) {
    swap(); newspaper(); m.fill(0, 0xe168, 0xe208);
    message(id, 15); yield* io.wait(id === 19 ? 100 : 40);
    if (id === 19) m[0x950] = m[0x107c] = 0;
    if (io.call(0x29fe)) yield* name();
    else m[0x3208] = v[32] = 0;
    m[0x950] = 0; swap();
  }
  return { swap, newspaper, message, slide, digits, attract, name, reward, report, ending };
}
