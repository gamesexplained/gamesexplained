// A car going round one of Pitstop II's tracks among the traffic, a frame at a time, by the rules of
// advance_car, place_nearest_traffic and place_other_car, and the widgets' loop and sound. Needs Pit2.
globalThis.Ride = class {
  constructor(m, track, o = {}) {
    this.m = m; this.set(track); this.speed = 0; this.side = 0; this.turned = 0; this.traffic = o.traffic !== false; this.fuel = 72;
    this.own = o.own ?? 14; this.rival = null; this.frame = 0; this.wheels = [0, 0]; this.gap = 0; this.other = null;
  }
  set(track) {
    const P = Pit2, m = this.m; this.track = track; this.length = P.T.length[track] * 256;
    this.bends = P.lap(m, track); this.head = P.headings(m, this.bends); this.dots = P.mapDots(m, track);
    this.pos = 0; this.cars = 384; this.shift = 0; this.lap = 1; this.stripe = 0; this.swap = false; this.passed = 0;
  }
  bendAt(pos) { return this.bends[(pos >> 5) % this.bends.length]; }
  heading(pos) { const i = pos >> 5; return this.head[i] + (this.head[i + 1] - this.head[i]) * (pos % 32) / 32; }
  step(d = this.speed / 2048) {                              // d: how far, in 256ths of a segment
    this.frame++;
    const count = this.m[0x60CA + (this.stripe | 0)];
    this.stripe += d; if (this.stripe >= 15) { this.stripe -= 15; this.swap = !this.swap; }
    if (this.m[0x60CA + (this.stripe | 0)] !== count) this.swap = !this.swap;
    const was = this.ahead();
    this.pos += d; if (this.pos >= this.length) { this.pos -= this.length; this.lap++; }
    if (this.traffic) {                                      // half the drivers' average plus 48 mph, one car every two segments
      this.cars += ((this.speed + (this.other ?? this.speed)) / 4 + 0x800) / 2048;
      if (this.cars >= 512) { this.cars -= 512; this.shift = (this.shift + 1) % (this.length / 512); }
    }
  }
  // the traffic car nearest ahead or alongside: its distance from this car and its number
  ahead() {
    const near = Math.round((this.pos - this.cars) / 512) * 512 + this.cars, n = this.length / 512;
    let k = near; if (k - this.pos < -0x15) k += 512;
    return { d: k - this.pos, slot: ((Math.round((k - this.cars) / 512) - this.shift) % n + n) % n };
  }
  lane(slot) {                                               // where it is across the road, and how it is turned
    if (slot & 1) { const f = this.frame & 511, a = f & 128 ? 127 : f & 127, up = !(f & 256); return [(up ? a : 127 - a) - 63, f & 128 ? 0 : up ? 1 : 2]; }
    const y = (slot & 15) >> 1; return [Pit2.s8(this.m[0x5142 + y]), 0];
  }
  place(d, side) {
    const m = this.m, i = Math.floor(d + 0x15); if (i < 0 || i >= 0xAB) return null;
    const row = Pit2.s8(m[0x53E2 + i]), b = this.bendAt(this.pos), k = m[0x5320 + (72 - row & 255)];
    const pull = b >= 0x1F ? -(b - 0x1F) * k / 32 : b < 0x13 ? b * k / 32 : 0;
    return { row, across: Math.floor(side * (72 - row) / 128 + pull) };
  }
  view() {
    const P = Pit2, m = this.m, cars = [], line = 114;
    if (this.rival) { const q = this.place(this.rival.d, this.rival.side); if (q) cars.push({ colour: this.rival.colour ?? 10, ...q, turned: this.rival.turned, line, phase: this.pos & 16 }); }
    cars.push({ colour: this.own, row: 0, own: true, across: Math.floor(this.side * 72 / 128), turned: this.turned, wheels: this.wheels, line, phase: this.pos & 16 });
    if (this.traffic) {
      const a = this.ahead(), [side, turned] = this.lane(a.slot), q = this.place(a.d, side);
      if (q) cars.push({ colour: m[0x513A + (a.slot & 7)], ...q, turned, traffic: true, line, phase: this.cars & 16 });
    }
    return { bend: this.bendAt(this.pos), heading: this.heading(this.pos), stripe: this.stripe | 0, swap: this.swap, track: this.track,
      lap: Math.min(9, this.lap), dots: [this.dots[this.pos >> 8]], cars, speed: (this.speed >> 8) * 6, time: this.frame / 60, fuel: this.fuel };
  }
};
globalThis.Stage = {
  // tick(frames) while the element is on the screen, 60 frames a second however fast the screen is
  loop(el, tick) {
    let seen = false, last = 0, raf = 0, owe = 0;
    const go = (t) => { raf = 0; if (!seen) return; owe += last ? Math.min(6, (t - last) * 0.06) : 1; last = t; const n = Math.floor(owe); owe -= n; tick(n); raf = requestAnimationFrame(go); };
    new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; last = 0; if (seen && !raf) raf = requestAnimationFrame(go); }).observe(el);
  },
  // a sound switch for a widget; push(writes) hands the chip one frame's writes
  sound(button) {
    let host = null, on = false, q = [];
    if (typeof Sound === 'undefined' || typeof C64Sid === 'undefined') return { push() {} };
    Sound.attach(button, async (want) => {
      on = want;
      if (on && !host) { try { host = await C64Sid.host({ live: true, ntsc: true, gain: 0.45 }); host.push([Array.from({ length: 25 }, (v, r) => [r, r === 24 ? 15 : 0]).flat()]); } catch (e) { host = null; on = false; } }
      if (host) { if (on) await host.ctx.resume(); else { host.push([[4, 0, 11, 0, 18, 0]]); await host.ctx.suspend(); } }
      return on;
    }, { widget: true });
    return { push(...w) { if (on && host) host.push(w); } };
  },
  pick(box, change) {
    const s = box.querySelector('select'), [a, b] = box.querySelectorAll('.step'), n = () => s.options.length;
    const go = (d) => { s.selectedIndex = (s.selectedIndex + d + n()) % n(); change(s.selectedIndex); };
    a.addEventListener('click', () => go(-1)); b.addEventListener('click', () => go(1)); s.addEventListener('change', () => change(s.selectedIndex));
  },
  hold(button, down) { const set = (v) => (e) => { e.preventDefault(); down(v); }; button.addEventListener('pointerdown', set(true)); for (const e of ['pointerup', 'pointerleave', 'pointercancel']) button.addEventListener(e, set(false));
    button.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') down(true); }); button.addEventListener('keyup', () => down(false)); button.addEventListener('blur', () => down(false)); },
};
