// The computer's driver (computer_driver) and the steering every car obeys (step_controls_ready to
// step_steering_centres), as the game works them out. Needs nothing.
globalThis.Robo = {
  // The stick it holds, one bit each, 0 for pressed: accelerate, brake, left, right, turbo.
  // q: used (it has been in the pits this lap), bend, worst (the worst tyre's stage; the game joins the
  // four stages' bits), fuel, side (its place across the road), push (the bend's, 16 bits, signed),
  // speed (six miles an hour each), other and traffic {row, side}.
  stick(q) {
    if (!q.used && q.bend >= 0x19 && q.bend < 0x1F && (q.worst >= 4 || q.fuel < 0x24)) return 0x0A;
    const t = q.other.row - q.traffic.row < 0 ? q.other : q.traffic, low = q.side & 255, left = q.side < 0;
    let a;
    if (t.row >= 0x30) {
      if (q.bend >= 0x1F) a = !left || low >= 0xD0 ? 0x0A : low >= 0xB0 ? 0x0E : 0x06;
      else a = left || low < 0x30 ? 0x06 : low < 0x50 ? 0x0E : 0x0A;
    } else if (!left && low >= 0x58) a = 0x1A;
    else if (left && low < 0xA8) a = 0x16;
    else if (t.side >= 0) a = !left || low >= 0xB4 ? 0x1A : 0x1E;
    else a = left || low < 0x4C ? 0x16 : 0x1E;
    const hi = q.push >> 8, lo = q.push & 255;
    if (hi >= 0) { if (lo >= 0x10) { a |= 0x18; if (lo >= 0x40) a = (a | 0x11) & 0xFD; } }
    else if (lo < 0xF0) { a |= 0x14; if (lo < 0xC0) a = (a | 0x11) & 0xFD; }
    return q.speed >= 0x28 ? a | 0x10 : a;
  },
  // One frame of steering: s is the speed across the road, 256 to a unit, signed
  steer(s, left, right) {
    let hi = s >> 8, lo = s & 255;
    if (left) { if (hi <= 0 && hi >= -3) hi--; const v = (hi * 256 + lo) - 0xC0; hi = v >> 8; lo = v & 255; if (v < -17 * 256) { hi = -17; lo = 0; } }
    if (right) { if ((hi & 255) < 4) hi++; const v = (hi * 256 + lo) + 0xC0; hi = v >> 8; lo = v & 255; if (v >= 17 * 256) { hi = 17; lo = 0; } }
    return hi * 256 + lo;
  },
  // Two drivers' cars, test_car_crash: gap is how far the one in front is to the right of the other, in
  // dots of the front one's view, row how far down the screen the other is (19 when they are level), front
  // and behind how the two are turned (0, 1 right, 2 left). Null when they do not touch. Otherwise which
  // side of the front car was hit, and how far each is pushed away, nothing when they overlap too far.
  touch(m, { gap, row = 19, front = 0, behind = 0 }) {
    const flip = gap < 0; let a = Math.abs(gap); if (a > 127) return null;
    if (flip) { front = [0, 2, 1][front]; behind = [0, 2, 1][behind]; }
    if (behind) a = a + m[(behind === 1 ? 0x5116 : 0x50F2) + row] & 255;
    if (front) a = a + m[(front === 1 ? 0x50CE : 0x50AA) + row] & 255;
    if (a < 0xC0 && a >= m[0x5086 + row]) return null;
    const over = a < 0xC0 ? m[0x5086 + row] - a : 0;
    return { side: flip ? 'right' : 'left', over, push: over && over <= 16 ? over + 2 : 0 };
  },
  // A driver's car and the nearest car of the traffic, test_traffic_crash: gap is how far the driver is to
  // the right of it in dots of the driver's view, row how far up that view it is, turned and its how the two
  // are turned, side the driver's place across the road. Null when they do not touch. Otherwise the tyre that
  // wears (0 front left, 2 rear left, 4 front right, 6 rear right), the driver's speed and frames without
  // moving, whether the traffic has to wait, and how far the driver and the other car are pushed across.
  traffic(m, { gap, row, turned = 0, its = 0, side = 0, speed, flow, knocked = 0 }) {
    const y = row >= 0 ? row + 19 : row + 17; if (y < 0 || y >= 36) return null;
    const flip = gap < 0; let a = Math.abs(gap), q = -1; if (a > 127) return null;
    if (flip) { turned ^= 3; its ^= 3; }
    if (y < 26) a += 2;
    if (its === 1 || its === 2) a = a + m[(its === 1 ? 0x5116 : 0x50F2) + y] & 255;
    if (turned === 1 || turned === 2) a = a + m[(turned === 1 ? 0x50CE : 0x50AA) + y] & 255;
    if (a < 0xC0) { q = a - m[0x5086 + y]; if (q >= 0) return null; } else q = [-2, 0, 0, 1][turned];
    const out = { tyre: (y < 27 ? 2 : 0) + (flip ? 4 : 0), speed, knocked, waits: false, push: 0, shift: 0 };
    if (speed < flow) { if (y < 16) { out.speed = flow + 0x100; out.waits = knocked > 0; } } else if (y >= 27) { out.speed = flow; out.knocked = 2; }
    if (q < 0 && q >= -16) { out.push = flip ? q + 1 : 9 - q + (side < 0 && side + 10 >= 0 ? 1 : 0); out.shift = flip ? 3 : -3; }
    return out;
  },
  centre(s) { return s < 0 ? Math.min(0, s + 0x80) : Math.max(0, s - 0x80); },
};
