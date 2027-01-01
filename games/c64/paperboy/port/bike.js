// The rider and both papers use speeds in 256ths of a pixel. The negative
// speeds have their bits inverted before subtraction, including the fraction.
function bikePort(m, io) {
  const word = a => m[a] | m[a + 1] << 8;
  function put(a, v) { m[a] = v; m[a + 1] = v >> 8; }
  const speed = 0x35c1, side = 0x3708, lean = 0x35fd, straight = 0x35bf;
  const air = 0x359d, fall = 0x359e, x = 0x36fb, y = 0x36ff;

  function slowAfterCrash() {
    if (m[0x3591]) {
      m[0x358b] = m[0x35ac] = m[0x3596] = 0;
      put(speed, 0);
      m[0x35a8] = m[0x3594] = m[0x3593] = 1;
      return;
    }
    m[0x35aa] = m[0x35ab] = 0;
    if (!m[0x35a7]) {
      if (word(0x35c5) === word(0x35f4)) m[0x35a7] = 1;
    } else if (m[speed + 1]) put(speed, word(speed) - 90);
    else m[0x35ac] = m[0x35a7] = m[0x359b] = 0;
  }

  function moveRiderAndPapers() {
    if (m[0x371c] && word(0x371d) === word(0x35c5)) m[0x371c] = m[0x371f] = 0;
    animateBike();
    if (m[0x35aa] !== 4) io.call(0x28b2);
    movePapers();
  }

  // Keep the whole pixel and fractional steps in the game's operand slots.
  function step(v, fraction, negative, positive, part) {
    if (v & 0x8000) {
      const distance = v ^ 0xffff;
      m[part] = distance;
      m[negative] = (distance >> 8) + (m[fraction] < m[part]);
      m[fraction] -= m[part];
      return -m[negative];
    }
    const total = m[fraction] + v;
    m[fraction] = total;
    m[positive] = total >> 8;
    return m[positive];
  }
  function movePapers() {
    // Even an unused slot keeps moving. A throw inherits its fractional height.
    for (let i = 0; i < 2; i++) {
      m[0x36fd + i] += step(word(0x3712 + 2 * i), 0x3718 + i, 0x1aff, 0x1b20, 0x1af1);
      const px = 0x36f7 + 2 * i;
      if (m[px] < 4) m[px + 1] ^= 1;
      m[px] -= 4;
      if (word(px) < 33) m[0x36f4 + i] = 0;
    }
    m[0x371a] = 2;
    moveSideways();
  }
  function moveSideways() {
    const v = word(side), dx = step(v, 0x3710, 0x1ba1, 0x1bd8, 0x1b6c);
    if (v & 0x8000) {
      if (m[0x35ec]) {
        put(side, 0);
        m[x + 1] = 0;
        m[lean] = 2;
      } else if (word(x) >= 30) {
        if (m[x] + dx < 0) m[x + 1] = 0;
        m[x] += dx;
      }
    } else if (!m[x + 1] || m[x] < 45) {
      if (m[x] + dx > 255) m[x + 1] = 1;
      m[x] += dx;
    }
    readJoystick();
  }

  function readJoystick() {
    if (io.input & 3) {
      m[straight] = 1;
      if (io.input & 2) brake();
      else pedal();
    } else handleBars(false);
  }
  // At either speed limit the game takes the same route through the
  // steering code as if neither up nor down had been pressed.
  function handleBars(changed) {
    if (io.input & 12) {
      if (!changed) m[straight] = 0;
      steer(io.input & 4 ? -1 : 1);
    } else {
      if (io.input & 16) throwPaper();
      else {
        if (!changed) m[straight] = 0;
        m[0x3711] = 0;
      }
      straightenUp();
    }
  }
  function straightenUp() {
    if (m[air] || m[fall]) return;
    const v = word(side);
    put(side, v & 0x8000 ? v + 20 : Math.max(0, v - 20));
    if (v < 20 || !m[straight]) {
      straightenDelay();
      if (m[0x35b9] && m[lean] !== 5) m[lean] += Math.sign(2 - m[lean]);
    }
    coast();
  }
  function coast() {
    if (m[straight] || (io.input & 3)) return;
    if (word(speed) < 20) {
      m[speed] = 20;
      m[0x35ef] = 1;
      return;
    }
    put(speed, word(speed) - 1);
    m[0x35fb] = 0;
    if (!m[0x35ee] || m[0x35ee] >= 128) {
      m[0x35ee] = 21;
      if (m[0x35ef]) m[0x35ef]--;
    }
    m[0x35ee]--;
  }
  function changeSpeed(delta, paperDelta) {
    put(speed, word(speed) + delta);
    for (const a of [0x3712, 0x3714]) put(a, word(a) + paperDelta);
    handleBars(true);
  }
  function brake() {
    m[0x35fb] = 0;
    if (word(speed) <= 20) {
      if (word(speed) === 20) m[0x35ef] = 1;
      else m[speed] = m[0x35c0] = 20;
      return handleBars(false);
    }
    if (!m[0x35fa]) m[0x35fa] = 1;
    m[0x35ef] = 0;
    changeSpeed(-8, -6);
  }
  function pedal() {
    m[0x35fa] = 0;
    if (!m[0x35fb]) {
      m[0x35ef] = m[speed + 1] + 2;
      m[0x35fb] = 1;
    }
    if (m[speed + 1] === 2) return handleBars(false);
    if (m[0x35ee] >= 20) {
      m[0x35ee] = 255;
      m[0x35ef]++;
    }
    m[0x35ee] += 3;
    if (m[speed] + 9 > 255) m[0x35c0]++;
    changeSpeed(9, 4);
  }
  function throwPaper() {
    m[straight] = io.input & 12 ? 0 : 1;
    if (m[0x3711]) return;
    m[0x3711] = 1;
    const i = m[0x36f4] ? 1 : 0;
    if (m[0x36f4 + i] || m[0x35ab] >= 8) return;
    put(0x36f7 + 2 * i, word(x));
    m[0x36fd + i] = m[y];
    m[0x36f4 + i] = 1;
    put(0x3712 + 2 * i, 0);
    io.call(0x286b);
  }
  function steer(dir) {
    if ((m[air] && m[fall]) || (dir < 0 && m[0x35ec])) return;
    leanDelay();
    if (m[0x35ed] && m[lean] !== (dir < 0 ? 0 : 4)) m[lean] += dir;
    // The first step through zero is free of the forward speed limit.
    const mask = dir < 0 ? 0xffff : 0, start = word(side) ^ mask;
    const next = (start + 30) & 0xffff;
    put(side, mask ^ (start < 0x8000 ? Math.min(next, word(speed)) : next));
    throwWhileSteering();
  }
  function throwWhileSteering() {
    if (io.input & 16) throwPaper();
    else m[0x3711] = 0;
    coast();
  }
  function delay(count, ready, limit) {
    m[ready] = +(m[count] >= limit);
    m[count] = m[ready] ? 0 : m[count] + 6;
  }
  function leanDelay() { delay(0x35f3, 0x35ed, 20); }
  function straightenDelay() { delay(0x35f6, 0x35b9, 50); }

  function animateBike() {
    m[0x26ae] = m[0x3882 + m[lean]];
    put(0xfb, 0x3852 + m[0x26ae]);
    const phase = m[0x387f + m[0x35fc]];
    for (let i = 0; i < 3; i++) m[0x36f1 + i] = m[word(0xfb) + ((phase + i) & 255)];
    if (m[0x35f0] < 20) m[0x35f0] += m[0x35ef];
    else {
      m[0x35f0] = 0;
      m[0x35fc] = m[0x35fc] === 2 ? 0 : m[0x35fc] + 1;
    }
    if (m[0x35f1] < 4) m[0x35f1]++;
    else {
      m[0x35f1] = 0;
      if (m[0x35f2] === 3) m[0x35f2] = 0;
      m[0x3701] = m[0x35f7 + m[0x35f2]++];
    }
  }
  function moveJump() {
    if (!m[air]) {
      if (m[fall]) fallBack();
      return;
    }
    m[0x359c] = m[y];
    put(0x359f, word(speed) >> 1);
    const height = (m[y] << 8) + m[0x35a1] - word(0x359f);
    m[0x35a1] = height;
    m[y] = height >> 8;
    if (m[y] !== m[0x359c]) m[air]--;
    if (!m[air]) m[fall] = 30;
  }
  function fallBack() {
    if (m[0x359a] === 6) {
      m[0x359a] = 0;
      m[0x2b1e]++;
    } else m[0x359a]++;
    if (m[y] < 160) {
      const f = m[0x35a1] + 70;
      m[0x35a1] = f;
      m[y] += m[0x2b1e] + (f >> 8);
      m[fall]--;
    } else {
      m[fall] = m[0x3590] = m[0x2b1e] = 0;
      m[y] = 160;
    }
  }
  return {
    0x1a3f: slowAfterCrash, 0x1aa5: moveRiderAndPapers, 0x1acf: movePapers,
    0x1b55: moveSideways, 0x1be3: readJoystick, 0x1c30: straightenUp,
    0x1cae: coast, 0x1d0b: brake, 0x1d8f: pedal, 0x1df5: throwPaper,
    0x1e57: () => steer(-1), 0x1eb9: () => put(side, word(side) - 30),
    0x1ec8: () => put(side, word(side) + 30), 0x1ed7: throwWhileSteering,
    0x1ef2: () => steer(1), 0x1f49: leanDelay, 0x1f5f: straightenDelay,
    0x26a1: animateBike, 0x2aad: moveJump, 0x2af5: fallBack
  };
}
