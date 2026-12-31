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
  centre(s) { return s < 0 ? Math.min(0, s + 0x80) : Math.max(0, s - 0x80); },
};
