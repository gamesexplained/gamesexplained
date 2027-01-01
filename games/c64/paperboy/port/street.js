// The street is drawn on two character screens. The riders and obstacles have
// world positions in parallel tables, and a shorter list gives screen positions.
function streetPort(m, io) {
  const get = (a, b = a + 1) => m[a] | m[b] << 8;
  const put = (a, n, b = a + 1) => { m[a] = n; m[b] = n >> 8; return n & 65535; };
  const pair = (a, b, i) => get(a + i, b + i);
  function addDayObstacles() {
    const list = put(0x1091, pair(0x109f, 0x10a6, m[0x107c]));
    for (let i = 0; i < 256 && m[list + i] !== 255; i++) m[0x3209 + m[list + i]] = 1;
  }

  // The comparisons are against the two *low* bytes first. A box crossing
  // x=256 can't hit an obstacle whose high byte differs from its right edge.
  function checkRiderHit() {
    let i = (m[0x35d3] - m[0x3e96]) & 255;
    if (!i) return;
    const x = m[0x3ef2 + i] + 8;
    m[0x11d0] = x;
    m[0x11dd] = x > 255 ? 1 : m[0x3f00 + i];
    m[0x11e1] = m[0x3f70 + i] + 20;
    while (--i >= 0) {
      if (m[0x3f38 + i] & 128) continue;
      if (((x - m[0x3ef2 + i]) & 255) < 20 && m[0x3f00 + i] === m[0x11dd] &&
          ((m[0x11e1] - m[0x3f70 + i]) & 255) < 15) {
        m[0x359b] = 1;
        break;
      }
    }
  }

  function drawFirstScreen() {
    let src = 0x4000;
    for (let y = 0; y < 24; y++) {
      for (const screen of [0xe000, 0xe400]) m.copyWithin(screen + y * 40, src, src + 40);
      if (y === 4) src = 0x80c5;
      else if (y === 22) src++;
      else src += 66;
    }
    put(0x1213, src);
    put(0x1216, 0xe3c0);
    put(0x1219, 0xe7c0);
  }

  function pickPieceShape(i, y) {
    m[0x14d4] = y;
    const shapes = put(0x175a, pair(0x14d7, 0x1532, i));
    m[0x3266 + i] = m[(shapes + m[0x3488 + i]) & 65535];
  }
  function stepPieceAnimation(i, y) {
    if (m[0x1733] & 7) return;
    m[0x14d4] = y;
    const phases = put(0x1e, pair(0x158d, 0x15e8, i)), phase = m[0x342d + i] * 2 & 255;
    m[0x3488 + i]++;
    if (m[0x3488 + i] === m[(phases + phase) & 65535])
      m[0x3488 + i] = m[(phases + phase + 1) & 65535];
  }
  function nextPiecePhase(i) {
    const phases = put(0x17a3, pair(0x158d, 0x15e8, i));
    m[0x342d + i]++;
    m[0x3488 + i] = m[(phases + (m[0x342d + i] * 2 & 255) + 1) & 65535];
    if (i === 50 && m[0x342d + i] === 5) put(0x32f3, get(0x32f1, 0x334c) + 48, 0x334e);
  }
  function resetPieceAnimation(i) {
    m[0x342d + i] = m[0x3488 + i] = 0;
    if (i === 50) put(0x32f3, get(0x32f1, 0x334c), 0x334e);
  }

  // The high bit is the direction, the low two the distance. Only the
  // horizontal path supplies the duration shared by all this actor's pieces.
  function moveActorPieces(i) {
    const a = m[0x14d3], step = m[0x34e3 + a];
    const x = m[(get(0x1871) + step) & 65535], y = m[(get(0x18c3) + step) & 65535];
    for (; i < m[0x35d9]; i++) {
      if (!m[0x3561 + a]) m[0x3561 + a] = x >> 2 & 31;
      m[x & 128 ? 0x18b2 : 0x189b] = x & 3;
      put(0x32c1 + i, pair(0x32c1, 0x331c, i) + (x & 128 ? -1 : 1) * (x & 3), 0x331c + i);
      m[y & 128 ? 0x18ef : 0x18d8] = y & 3;
      if (!(y & 128)) m[0x14d6] = i;
      put(0x3377 + i, pair(0x3377, 0x33d2, i) + (y & 128 ? -1 : 1) * (y & 3), 0x33d2 + i);
      pickPieceShape(i, y);
      stepPieceAnimation(i, y);
    }
    countActorStep(a);
  }
  function countActorStep(a) {
    if (m[0x34e3 + a] === m[0x1909]) return finishActorPath(a);
    m[0x3561 + a]--;
    if (m[0x3561 + a]) return;
    m[0x34e3 + a]++;
    m[0x350d + a]++;
    m[0x14d5] = a;
    for (let i = m[0x1735]; i < m[0x35d9]; i++) nextPiecePhase(i);
  }
  function finishActorPath(a) {
    if (m[0x3537 + a] & 128) m[0x3537 + a] = 0;
    else {
      m[0x34e3 + a] = m[0x350d + a] = 0;
      for (let i = m[0x1735]; i < m[0x35d9]; i++) resetPieceAnimation(i);
    }
  }
  function moveObstacles() {
    m[0x1733]++;
    m[0x35d8] = 255;
    for (m[0x35dc] = 0; m[0x35dc] < m[0x35d3]; m[0x35dc]++) {
      const i = m[0x3f54 + m[0x35dc]];
      if (i & 128) continue;
      const a = m[0x1268 + i];
      if (a & 128 || a === m[0x35d8]) continue;
      m[0x35d8] = a;
      m[0x1735] = m[0x12c3 + a];
      if (!m[0x3537 + a] || pair(0x1317, 0x1342, a) < get(0x35c8)) continue;
      m[0x14d3] = m[0x1734] = a;
      m[0x35d9] = m[0x12ed + a];
      put(0x1871, pair(0x1397, 0x13c1, a));
      put(0x18c3, pair(0x13eb, 0x1415, a));
      m[0x1909] = m[0x136d + a];
      moveActorPieces(m[0x1735]);
    }
  }

  function scrollStreet() {
    if (m[0x35c2] === 2) m[0x35c1] = 0;
    const speed = get(0x35c1);
    for (const a of [0x35ca, 0x35c7]) {
      const n = get(a) + (a === 0x35ca ? speed : -speed);
      put(a, n);
      m[a + 2] += n >> 16;
    }
    put(0x35c3, get(0x35c3) - speed);
    if (m[0x35c4] >= 8) {
      m[0x35ce]++;
      put(0x35c5, get(0x35c5) + 1);
      m[0x35cd] = 0;
      m[0x35c4] &= 7;
    }
    if (m[0x358f]) return drawNewEdges();
    if (m[0x35cd] < 4) copyQuarter(m[0x35cd], m[0x35ce] & 1);
  }
  function copyQuarter(q, odd) {
    const src = odd ? 0xe000 : 0xe400, dest = src ^ 0x400;
    // The next picture is one column left and one row down. Only three
    // rows remain for the last copy, leaving time to paint the new edges.
    for (let y = q * 7; y < Math.min(q * 7 + 7, 24); y++)
      m.copyWithin(dest + 40 * (y + 1), src + 40 * y + 1, src + 40 * y + 40);
    m[0x35cd]++;
    if (q === 3) {
      m[0x35cd] = 5;
      drawNewEdges();
    } else if (m[0x35c2] >= 3) copyQuarter(q + 1, odd);
  }
  function drawNewEdges() {
    m[0x3618] = m[0x3699];
    m[0x361a] = 0;
    const screen = put(0xfb, m[0x35ce] & 1 ? 0xe400 : 0xe000);
    // Walk back through a ring of strips to find the right edge of each
    // screen row. Each row starts one character farther along its strip.
    while (m[0x361a] < 24) {
      const i = m[0x3699], type = m[0x369a + i];
      if (type === 255) break;
      const row = m[0x3617] = m[0x36af + i];
      m[0x3616] = m[0x36c4 + i];
      m[0x361b] = m[0x36d9 + i];
      const src = put(0xfd, pair(0x3673, 0x3686, type) - pair(0x37b7, 0x37e1, row));
      if (!m[0x361a]) {
        m.copyWithin(screen, src, src + 40);
        put(0x2e44, screen + 39);
      }
      put(0xfd, src + 39);
      for (;;) {
        const dest = get(0x2e44);
        m[dest] = m[(get(0xfd) + m[0x361a]) & 65535];
        put(0x2e44, dest + 40);
        put(0xfd, get(0xfd) + 65);
        m[0x361a]++;
        if (m[0x361a] === 24) break;
        if (m[0x361b] === m[0x3616]) {
          m[0x3699] = (i + 20) % 21;
          break;
        }
        m[0x361b]++;
      }
    }
    advanceStrip();
  }
  function advanceStrip() {
    let i = m[0x3699] = m[0x3618];
    if (m[0x36af + i] !== m[0x36c4 + i]) {
      m[0x36af + i]++;
      m[0x36d9 + i]--;
      return;
    }
    i = m[0x3699] = (i + 1) % 21;
    m[0x361c]++;
    const slot = m[0x361c], type = m[0x369a + i] = m[0x3759 + slot];
    m[0x36af + i] = 0;
    m[0x36c4 + i] = m[0x36d9 + i] = m[0x361d + slot];
    if (type >= 1 && type <= 11) {
      m[0x2f1f] = type;
      m[0x3598] = m[0x35c5] + 4;
    }
  }

  function buildSpriteList() {
    m[0x35d7] = Math.min(91, m[0x35d6] + 16);
    m[0x35a5] = m[0x3c66] = m[0x35d3] = 0;
    for (m[0x35d2] = m[0x35d6]; m[0x35d2] < m[0x35d7]; m[0x35d2]++) {
      const i = m[0x35d2], j = m[0x35d3];
      if (i === m[0x35da]) m[0x35db] = j;
      if (m[0x3209 + i]) {
        m[0x35a5] = 0;
        put(0x3ef2 + j, pair(0x32c1, 0x331c, i) - get(0x35cb), 0x3f00 + j);
        const y = put(0x3f0e + j, pair(0x3377, 0x33d2, i) - get(0x35c8), 0x3f1c + j);
        m[0x3f70 + j] = y;
        if (y >= 35 && y < 230) {
          if (!m[0x3c66]) {
            m[0x3c66] = 1;
            m[0x35d6] = Math.max(0, i - 2);
          }
          m[0x3f38 + j] = m[0x3e97 + i];
          m[0x3f2a + j] = m[0x3266 + i];
          m[0x3f54 + j] = i;
          m[0x3f62 + j] = j;
          m[0x35d3]++;
          continue;
        }
      }
      if (++m[0x35a5] >= 16) break;
      if (m[0x3c66] === 1) {
        m[0x35d7] = Math.min(91, i + 6);
        m[0x3c66] = 2;
      }
    }
    addRider();
  }
  function append(x, y, colour, shape) {
    const i = m[0x35d3]++;
    put(0x3ef2 + i, x, 0x3f00 + i);
    m[0x3f0e + i] = m[0x3f70 + i] = y;
    m[0x3f38 + i] = colour;
    m[0x3f2a + i] = shape;
    m[0x3f62 + i] = i;
    m[0x3f54 + i] = 255;
  }
  function addRider() {
    const x = get(0x36fb), y = m[0x36ff];
    m[0x3f62] = 0;
    append(x, y, m[0x36ee], m[0x36f1]);
    append(x, y + 21, m[0x36ef], m[0x36f2]);
    append(x + 24, y + m[0x3dbe], m[0x36ef], m[0x36f3]);
    m[0x3e96] = 3;
    addPapers();
  }
  function addPapers() {
    for (let i = 0; i < 2; i++) if (m[0x36f4 + i]) {
      m[0x3e96]++;
      append(get(0x36f7 + 2 * i), m[0x36fd + i], m[0x3700], m[0x3701]);
    }
    sortSprites();
  }
  function sortSprites() {
    // Only Y and the index move. New entries go before an equal height.
    for (let i = 1; i < m[0x35d3]; i++) {
      const y = m[0x3e71] = m[0x3f0e + i], entry = m[0x3e8b] = m[0x3f62 + i];
      let j = i;
      while (j && m[0x3f0d + j] >= y) {
        m[0x3f0e + j] = m[0x3f0d + j];
        m[0x3f62 + j] = m[0x3f61 + j];
        j--;
      }
      m[0x3f0e + j] = y;
      m[0x3f62 + j] = entry;
    }
  }
  return {
    0x107d: addDayObstacles, 0x119b: checkRiderHit, 0x11f0: drawFirstScreen,
    0x1747: pickPieceShape, 0x1763: stepPieceAnimation, 0x178d: nextPiecePhase,
    0x17c5: resetPieceAnimation, 0x17de: moveObstacles,
    0x2b39: scrollStreet, 0x2dba: drawNewEdges, 0x2ebd: advanceStrip,
    0x3c67: buildSpriteList, 0x3d3d: addRider, 0x3de2: addPapers, 0x3e52: sortSprites
  };
}
