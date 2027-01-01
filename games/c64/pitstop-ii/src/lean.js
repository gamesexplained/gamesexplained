// Your car and the Robodriver (driver 2) side by side on a straight, a frame at a time: its stick from
// computer_driver, the steering both obey, the kerbs, test_car_crash on every second frame, and the wear
// each touch costs until check_tyres finds a burst tyre. Needs Pit2 and Robo.
// Tyres are in the game's order: front left, rear left, front right, rear right, 256 to a stage of wear.
globalThis.Lean = class {
  constructor(m, level = 2) { this.m = m; this.level = level; this.fresh(); }
  fresh(yours = 0, its = 0) {                                // the stage each car's tyre on the other's side starts at
    const car = (side) => ({ side, s: 0, turned: 0, away: 0, wear: side > 0 ? [0, yours * 256, 0, 0] : [0, 0, 0, its * 256], burst: -1, out: 0, stopped: false, touch: '', seen: 0 });
    this.you = car(85); this.robo = car(-20); this.want = 85; this.stick = 0x1F; this.frame = 0; this.speed = 0x1E00;
  }
  steer(q, left, right) {                                    // one frame of the steering, and the kerb
    q.s = Robo.steer(q.s, left || q.away < 0, right || q.away > 0); q.away = 0; q.side += q.s / 256;
    const at = q.side >= 128 ? 1 : q.side < -128 ? -1 : 0;
    if (at) { q.side = 119 * at; q.away = -at; q.wear[at > 0 ? 2 : 0] += this.m[0x505C + this.level]; q.touch = at > 0 ? 'right kerb' : 'left kerb'; q.seen = 20; }
    q.s = Robo.centre(q.s); q.turned = q.s >= 512 ? 1 : q.s < -768 ? 2 : 0;
  }
  step() {
    const { m, you, robo } = this, P = Pit2; this.frame++;
    for (const q of [you, robo]) if (q.seen && !--q.seen) q.touch = '';
    const gone = you.burst >= 0 || robo.burst >= 0;
    if (!gone) this.speed = P.speedStep(this.speed, { accelerate: 1 });
    if (you.burst < 0) { const v = you.s / 256, e = this.want - you.side - v * Math.abs(v) / 1.5; this.steer(you, e < -3, e > 3); }
    if (robo.burst < 0) {
      const far = { row: 0x50, side: 0 }, near = gone ? far : { row: P.s8(m[0x53E2 + 0x15]), side: Math.floor(you.side) };
      this.stick = Robo.stick({ used: true, bend: 0, worst: 0, fuel: 72, side: Math.floor(robo.side), push: 0, speed: this.speed >> 8, other: near, traffic: far });
      this.steer(robo, !(this.stick >> 2 & 1), !(this.stick >> 3 & 1));
    }
    if (!gone && !(this.frame & 1)) {
      const dots = (q) => Math.floor(q.side * 72 / 128), t = Robo.touch(m, { gap: dots(you) - dots(robo), front: you.turned, behind: robo.turned });
      if (t) {                                               // level cars: a rear tyre each, on the sides that meet
        const way = t.side === 'left' ? 1 : -1, rub = m[0x5059 + this.level];
        you.wear[way > 0 ? 1 : 3] += rub; robo.wear[way > 0 ? 3 : 1] += rub; you.touch = robo.touch = 'car'; you.seen = robo.seen = 20;
        if (t.push) { you.side += way * t.push; robo.side -= way * t.push; you.away = way; robo.away = -way; }
      }
    }
    let bang = false;
    for (const q of [you, robo]) {
      if (q.burst < 0) { q.burst = q.wear.findIndex((w) => w >= 7 * 256); if (q.burst >= 0) bang = true; }
      else if (!q.stopped) {                                 // step_crash_steering, hard left; step_crash_stop, a width off the road
        q.out++; q.s = Robo.centre(Robo.steer(q.s, true, false)); q.side += q.s / 256; q.turned = 2;
        if (q.side < -256) { q.stopped = true; q.side = -255; q.turned = 0; }
      } else q.out++;
    }
    return bang;
  }
  stages(q) { return q.wear.map((w) => Math.min(7, w >> 8)); }
};
