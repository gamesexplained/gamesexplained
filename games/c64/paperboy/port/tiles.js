// The two screen buffers must show every dent and picked-up bundle alike.
function tilesPort(m, io) {
  const word = a => m[a] | m[a + 1] << 8;
  function put(a, n) { m[a] = n; m[a + 1] = n >> 8; }
  const decimal = b => (b >> 4) * 10 + (b & 15);
  const bcd = n => (Math.floor(n / 10) % 10 << 4) | n % 10;
  function effect(n) { m[0xb108] = n; io.effect(n); }
  function points(n) { put(0x35b1, word(0x35b1) + n / 2); }

  function cancelMissed() {
    m[0x2f22] = 0;
    // Slot 20 escapes the check, as it also escapes the reward loop.
    for (let i = 0; i < 20; ++i) {
      const house = 0x3759 + i * 2;
      if (m[0x35ff + i] || m[house] >= 6) continue;
      if (++m[0x1174] === 11) m[0x1174] = 6;
      m[house] = m[0x1174];
      m[0x2f22] = 1;
    }
    m[0x1173] = 20;
  }
  function recordDelivery() {
    if (m[0x3598] === m[0x35c5]) {
      m[0x35fe]++;
      m[0x3598]--;
    }
    if (m[0x3599]) {
      m[0x3599] = 0;
      if (m[0x35fe] < 21) m[0x35ff + m[0x35fe]] = 1;
    }
  }
  function markHouseHit() {
    put(0x371d, word(0x35c5) + 10);
    m[0x371c] = 1;
  }

  // $1fa8. The scroll parity picks the buffer read first. Either buffer
  // can become the visible one before the next paper arrives.
  function findTile(i) {
    m[0x35d4] = 2 * i;
    const x = word(0x36f7 + 2 * i);
    m[0x1fca] = x < 32 ? 40 : x;
    m[0x35bb] = Math.max(0, (((x & 256) | m[0x1fca]) >> 3) - 4);
    const row = ((m[0x36fd + i] >> 3) - 5) & 255;
    const offset = m[0x35bb] + m[0x380b + row] + 256 * m[0x3825 + row];
    put(0x35bc, offset);
    const screen = m[0x35ce] & 1;
    put(0xfb, offset + m[0x37af + screen] + 256 * m[0x37b1 + screen]);
    put(0xfd, offset + m[0x37b3 + screen] + 256 * m[0x37b5 + screen]);
    return m[word(0xfb)];
  }
  function shift(n) {
    put(0xfb, word(0xfb) + n);
    put(0xfd, word(0xfd) + n);
  }
  function paint(offset, tile) {
    m[(word(0xfb) + offset) & 65535] = m[(word(0xfd) + offset) & 65535] = tile;
  }
  function changeBonus(delta) {
    const old = decimal(m[0x35b0]);
    // The original guard lets 3 minus 4 and 7 minus 8 wrap to 99.
    m[0x35b0] = old + delta < -1 ? 0 : bcd(100 + old + delta);
  }
  function breakWindow(y, big) {
    changeBonus(big ? -8 : -4);
    m[0x371f] = 1;
    markHouseHit();
    effect(1);
    paint(y, big ? 0xe8 : 0xe7);
    if (big) paint(y + 40, 0xe9);
  }
  function deliver(value) {
    points(value);
    m[0x3599] = 1;
    markHouseHit();
  }
  // $2035. A hit stops this paper and leaves the same slot selected
  // for the next frame. Only a miss advances to the other slot.
  function paperStreet(top) {
    const below = m[word(0xfb) + 40];
    if ((top >= 0xf8 && top < 0xfc) || (below >= 0xf8 && below < 0xfc)) return true;
    // $204a replaces X. Both doorstep tests see the lower row.
    if (below >= 0xf3 && below < 0xf7) {
      if (!m[0x371c]) { effect(6); deliver(100); }
      return true;
    }
    // Priority is by object, then by row, even with two different hits.
    for (const tile of [0x10, 0x51, 0x69, 0x9d, 0xdc, 0x3a, 0x3e, 0x92, 0xe5, 0x86, 0x8f]) {
      const y = top === tile ? 0 : 40;
      if (y && below !== tile) continue;
      switch (tile) {
        case 0x10: case 0x51:
          breakWindow(y, tile === 0x51);
          break;
        case 0x69: case 0x9d:
          changeBonus(1); effect(1); paint(y, tile === 0x69 ? 0xe7 : 0xe9);
          break;
        case 0xdc:
          changeBonus(2); effect(1); paint(y, 0xe8); paint(y + 40, 0xe9);
          break;
        case 0x3a: case 0x3e:
          if (!m[0x371f]) {
            effect(9); paint(y, tile === 0x3a ? 0x22 : 0x59); deliver(250);
          }
          break;
        case 0x92:
          changeBonus(3); paint(y, 0xe6);
          break;
        case 0xe5:
          changeBonus(1); paint(y, 0xea); paint(y + 1, 0xeb);
          break;
        case 0x86:
          effect(1); changeBonus(2); paint(y, m[word(0xfb) + y + 1]);
          break;
        case 0x8f:
          changeBonus(3); paint(y + 41, 0x8e); paint(y + 42, 0xda);
          shift(-44); paint(y + 42, 0x5b); paint(y + 43, 0); paint(y + 44, 0xed);
          break;
      }
      return true;
    }
    return false;
  }
  function paperCourse(tile) {
    if (tile === 0x20) {
      effect(8); points(250);
      paint(0, 0x6d); paint(1, 0x6e); paint(2, 0x6f);
    } else if (tile === 0x47) {
      effect(6); points(50);
      paint(0, 9); paint(1, 9); paint(40, 0x47); paint(41, 0x48);
    } else return false;
    return true;
  }
  function refill() { m[0x35aa] = m[0x35ab] = 0; }
  function pickup(tile) {
    if (tile < 0xba || tile > 0xbc) return;
    m[0x25a0] = tile - 0xba;
    m[0x2542] = m[0x254d] = 80 + m[0x25a0];
    shift(-m[0x2542]);
    for (const i of [0, 1, 40, 41, 42, 80, 81, 82]) paint(i, 0x10);
    refill(); effect(8); points(50);
  }
  function showFall() {
    m[0x3700] = 9;
    m.set([0x5d, 0x5b, 0x5c, 1], 0x36f1);
    m[0x3701] = 0x5e;
    m[0x3dbe] = 21;
    // The fourth piece borrows paper 0, always in the right-hand bank.
    m[0x36f7] = m[0x36fb] + 24;
    m[0x36f8] = 1;
    m[0x36fd] = m[0x36ff];
    io.call(0x3c67);
    m[0x112f] = 0x96;
    m[0x1125] = 0x81;
    io.call(0x110c);
  }
  function startAgain() {
    put(0x35cb, 190); put(0x35c8, 0xfe88); put(0x36fb, 0x122);
    m[0x35c2] = 8;
    put(0x358d, word(0x35c5) - 10);
    put(0x35f4, word(0x35c5) + 10);
    put(0x35c5, 0);
    m[0x358f] = 1;
  }
  function* loseLife() {
    m[0x35ac] = m[0x35a9] = 1;
    showFall();
    yield* io.call(0xc04, 20);
    m[0x3dbe] = 10;
    m[0x3700] = 1;
    m[0x3915] = 255;
    for (const a of [0x35ca, 0x35c7, 0x35c3, 0x35c4, 0x3708, 0x3709, 0x36f4,
      0x35d3, 0x35a7, 0x35c2, 0x35c1, 0x3618, 0x3615, 0x3616, 0x3617, 0x3619,
      0x369b, 0x36b1, 0x36d9, 0x36da]) m[a] = 0;
    m[0x35fe] = m[0x361c] = 255;
    m[0x3699] = 2;
    m[0x369a] = m[0x369c] = 11;
    m[0x36af] = m[0x36c4] = m[0x36c6] = m[0x36db] = 17;
    m[0x36b0] = m[0x36c5] = 4;
    io.call(0x11f0);
    if (m[0x2a91] & 128) return true;
    startAgain();
    return false;
  }
  function endCourseEarly() {
    if (!m[0x358b]) {
      if (m[0x359d] || m[0x359e]) return;
      showFall();
    }
    m[0x3591] = m[0x35ac] = 1;
    effect(1);
    for (const a of [0xd404, 0xd40b, 0xd412]) io.sid?.(a, 0);
  }
  function takeOff() {
    if (m[0x3590]) return;
    m[0x359d] = 15;
    m[0x3590] = 1;
    refill();
    if (m[0x35ad] > 1) effect(10);
  }
  function riderCourse(tile) {
    if (m[0x358b] || [0x45, 0x7e, 0x3d, 0x39, 0x9c].includes(tile)) endCourseEarly();
    else if (tile === 0x2c || tile === 0x2d || m[word(0xfb) + 1] === 0x2c) takeOff();
  }
  function* checkTiles() {
    if (m[0x35be] >= 2) m[0x35be] = 0;
    const i = m[0x35be], course = m[0x3abe] === 0x8c;
    if (m[0x36f4 + i] && (course ? paperCourse(findTile(i)) : paperStreet(findTile(i)))) {
      m[0x36f4 + i] = 0;
    } else m[0x35be]++;
    findTile(2);
    if (m[0x359b]) {
      if (course) return endCourseEarly();
      return yield* loseLife();
    }
    const lean = m[0x259b + m[0x35fd]];
    if (m[0xfd] + lean >= 256) m[0x2371] = m[0xfe] + 1;
    shift(lean);
    m[0x2370] = m[0xfd];
    const tile = m[word(0xfb)];
    if (tile === 0x5d) { m[0x35ec] = 1; return; }
    if (!course && tile === 0x70) return yield* loseLife();
    m[0x35ec] = 0;
    if (course) return riderCourse(tile);
    if (tile === 0xf2 || tile === 0x9c || (tile >= 0xfc && tile < 0xff)) return yield* loseLife();
    pickup(tile);
  }

  // The score rises two points a frame. Each byte of the six digits
  // carries to the byte on its left when it reaches a hundred.
  function addPending() {
    if (!word(0x35b1)) return;
    put(0x35b1, word(0x35b1) - 1);
    for (let a = 0x2a94; a >= 0x2a92; --a) {
      const next = decimal(m[a]) + (a === 0x2a94 ? 2 : 1);
      m[a] = bcd(next);
      if (next < 100) break;
    }
  }
  function panel(n) {
    m[0x35ad] = (n >> 4) || 10;
    m[0x35ae] = n & 15;
  }
  function showBonus() {
    panel(m[0x35b0]);
    if (!m[0x35a8]) addPending();
  }
  function courseTimer() {
    io.call(0x2aad);
    if (!m[0x35a3]) m[0x358b] = 1;
    panel(m[0x35a3]);
    if (!m[0x35a8]) {
      if (m[0x35a4] === 16) {
        m[0x35a3] = bcd(decimal(m[0x35a3]) + 99);
        m[0x35a4] = 255;
        if ((m[0x35ad] === 1 || m[0x35ad] === 10) && !m[0xb109]) effect(3);
      }
      m[0x35a4]++;
    }
    addPending();
  }
  function splitScore() {
    m[0x35af] = 0;
    let visible = false;
    for (let i = 0; i < 6; ++i) {
      const pair = m[0x2a92 + (i >> 1)];
      const digit = i % 2 ? pair & 15 : pair >> 4;
      if (digit || i === 5) visible = true;
      m[0x35b8 - i] = visible ? digit : 10;
    }
    if (m[0x35a8]) return;
    if (m[0x35a2] && !m[0x3593]) courseTimer();
    else showBonus();
  }
  function erasePaper() {
    const i = m[0x35ab]++, start = 0xc2c0 + m[0x3846 + i];
    for (const n of i & 1 ? [5, 8, 11, 13, 14, 16, 17, 19] : [1, 3, 4, 6, 7, 9, 12, 15]) m[start + n] = 0;
  }
  function drawPapers() {
    const i = m[0x35aa]++;
    m.set([0, 0xa0, 0, 2, 0xa0, 10, 10, 0x80, 42, 42, 0, 0xa8,
      0x58, 2, 0xa0, 0x50, 5, 0x80, 0, 5, 0], 0xc2c0 + m[0x384e + i]);
  }
  // The second head straddles two columns in the sprite.
  function life(clear = false) {
    const i = m[0x2a91], base = 0xdb40 + m[0x296a + i];
    const shape = m[0x2970 + i] ?
      [[25, 2], [26, 128], [28, 10], [29, 160], [31, 10], [32, 160], [34, 10], [35, 164], [37, 2], [38, 85], [41, 20]] :
      [[3, 40], [6, 170], [9, 170], [12, 170], [13, 64], [15, 37], [16, 80], [18, 1], [19, 64]];
    if (!clear && !m[0x2970 + i]) m[base] = 0;
    for (const [off, v] of shape) m[base + off] = clear ? 0 : v;
  }
  function spareLives() {
    m[0x2a91] = 0; life();
    m[0x2a91] = 1; life();
    m[0x35a9] = 0;
  }
  function eraseLife() {
    life(true);
    m[0x3956] = 0;
    m[0x2a91]--;
  }
  // The caller handles the name entry screen, then returns to the title.
  function bestScore() {
    m.copyWithin(0x2a98, 0x35b3, 0x35b9);
    const value = a => m[a] * 65536 + m[a + 1] * 256 + m[a + 2];
    if (value(0x2a92) <= value(0x2a9e)) {
      m[0x3208] = 0;
      return false;
    }
    m.copyWithin(0x2a9e, 0x2a92, 0x2a95);
    for (let i = 0; i < 6; ++i) m[0x3202 + i] = m[0x35b8 - i];
    m[0x950] = m[0x9c2] = 2;
    return true;
  }
  return {
    0x1134: cancelMissed, 0x1175: recordDelivery, 0x1f8b: checkTiles, 0x2086: markHouseHit,
    0x23e9: loseLife, 0x2481: showFall, 0x24ce: startAgain, 0x2521: pickup,
    0x262e: endCourseEarly, 0x266d: takeOff, 0x272c: splitScore, 0x27bc: showBonus,
    0x27d8: addPending, 0x2812: courseTimer, 0x286b: erasePaper, 0x28b2: drawPapers,
    0x2914: spareLives, 0x2932: life, 0x29a6: eraseLife, 0x29fe: bestScore
  };
}
