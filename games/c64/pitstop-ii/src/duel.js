// The Robodriver (driver 2) going round a track among the traffic, with your car held at a distance from
// it: computer_driver, the steering, the speed, the bends, the kerbs and the traffic, a frame at a time.
// As in the game, the cars are placed in the view and tested against each other on every second frame, and
// the test uses the places of the time before. Needs Pit2, Ride and Robo.
// you: d, in 256ths of a segment ahead of it (less than 0 behind), and side.
globalThis.Duel = class {
  constructor(m, track, own) {
    this.m = m; this.R = new Ride(m, track, { own }); this.you = { d: -600, side: 40 }; this.s = 0; this.push = 0; this.stick = 0x1F; this.forced = 0xFF;
    this.knocked = this.waits = 0; this.shifts = {}; this.bumps = 0; this.last = -99; this.near = null; this.seen = null; this.R.speed = 0x1E00;
    const plain = Ride.prototype.lane; this.R.lane = (slot) => { const [side, turned] = plain.call(this.R, slot); return [side + (this.shifts[slot] || 0), turned]; };
  }
  // the row a car is drawn on, for one d ahead: out of the table's reach, in front or behind, reads as far away
  row(d) { const i = Math.floor(d) + 0x15; return i < 0 || i >= 0xAB ? 0x50 : Pit2.s8(this.m[0x53E2 + i]); }
  look() {                                                   // what the driver goes by until the next look
    const R = this.R, t = R.ahead(), [side, its] = R.lane(t.slot), q = R.place(t.d, side), you = this.you;
    this.seen = { slot: t.slot, its, traffic: { row: this.row(t.d), side }, you: { row: this.row(you.d), side: Math.floor(you.side) }, gap: q ? Math.floor(R.side * 72 / 128) - q.across : null };
    this.near = this.seen.you.row - this.seen.traffic.row < 0 ? 'you' : 'traffic';
  }
  step() {
    const R = this.R, m = this.m; if (!this.seen) this.look();
    this.stick = Robo.stick({ used: true, bend: R.bendAt(R.pos), worst: 0, fuel: 72, side: Math.floor(R.side), push: this.push, speed: R.speed >> 8, other: this.seen.you, traffic: this.seen.traffic });
    const held = this.stick & this.forced, on = (b) => !(held >> b & 1); this.forced = 0xFF;
    this.s = Robo.steer(this.s, on(2), on(3)); R.speed = Pit2.speedStep(R.speed, { accelerate: on(0), brake: on(1), turbo: on(4) });
    R.turned = this.s >> 8 >= 2 ? 1 : this.s >> 8 < -3 ? 2 : 0;
    const h = R.heading(R.pos), stuck = this.knocked > 0, cars = R.cars, shift = R.shift; if (stuck) this.knocked--; else R.side += this.s / 256;
    R.other = R.speed; R.step(stuck ? 0 : undefined); if (this.waits) { this.waits--; R.cars = cars; R.shift = shift; }
    let turn = h - R.heading(R.pos); if (Math.abs(turn) > 84) turn -= Math.round(turn / 168) * 168; this.push = Math.round(turn * 192); R.side += this.push / 8;
    this.s = Robo.centre(this.s);
    if (Math.abs(R.side) >= 128) { this.forced &= R.side < 0 ? 0xF7 : 0xFB; R.side = Math.sign(R.side) * 119; R.speed = Math.max(0, R.speed - 64); }
    if (R.lap > 9) R.lap = 1; if (R.frame & 1) return null;
    const q = this.seen, hit = q.gap === null ? null : Robo.traffic(m, { gap: q.gap, row: q.traffic.row, turned: R.turned, its: q.its, side: Math.floor(R.side), speed: R.speed, flow: (R.speed >> 1) + 0x800, knocked: this.knocked });
    if (hit) {
      R.speed = hit.speed; this.knocked = hit.knocked; if (hit.waits) this.waits = 3; R.side += hit.push; this.shifts[q.slot] = (this.shifts[q.slot] || 0) + hit.shift; if (hit.shift) this.forced &= hit.shift > 0 ? 0xFB : 0xF7;
      if (R.frame - this.last > 30) this.bumps++; this.last = R.frame;
    }
    this.look(); return hit;
  }
};
