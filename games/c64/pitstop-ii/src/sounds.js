// Pitstop II's sounds as the site's player calls them, once a frame: createDriver() ported from
// set_engine_note, play_engine_note, step_finish_signal, check_tyres, the pit routines from
// play_pump_sound to play_tyre_sound, and the fanfare in show_standings. test_sounds.js holds every
// write to the game's own code. It names nothing outside itself, because the player runs its text alone.
function createDriver(data) {
  const sid = new Uint8Array(25), MOMENT = 44992;          // wait_a_moment, in cycles
  let q = [], t = -1, last = 0;                            // q: [frame, cycle, register, value]
  const at = (f, w, c) => { for (let i = 0; i < w.length; i += 2) q.push([f, c || 0, w[i], w[i + 1]]); };
  const engine = (s) => {                                  // set_engine_note
    let hi = s >> 8; if (hi >= 0x10) { hi -= 8; if (hi >= 0x14) hi -= 8; }
    hi += 4; return [5, 0, 6, 0x70, 1, hi >> 1, 0, (s & 255) >> 1 | (hi & 1) << 7, 4, 0x21];
  };
  const note = (f, pitch, decay) => at(f, [5, decay, 4, 0x28, 1, pitch, 0, 0, 6, 0, 4, 0x21]);
  const speed = (s, turbo) => {                            // step_controls_ready and apply_drag, foot down
    let hi = s >> 8, lo = (s & 255) + 0x12;
    if (lo > 255) { lo &= 255; if (++hi >= 0x2A) { hi = 0x29; lo = 255; } }
    if (turbo) { lo += 9; if (lo > 255) { lo &= 255; if (++hi >= 0x2A) { hi = 0x29; lo = 255; } } }
    const v = hi ^ 255; lo += (v >> 1 | 0x80) + (v & 1); if (lo > 255) lo &= 255; else hi--;
    return hi << 8 | lo;
  };
  const gun = (f0) => {                                    // play_wheel_gun: a note on one frame, noise on the next
    // The volume comes from what the gun before it left behind (attack 0, sustain 15). After the race's own
    // settings the chip drops the note to nothing two frames in, as it does on some stops in the game.
    let k = 15, f = f0; at(f0, [5, 0, 6, 0xF0, 4, 8]);
    while (k >= 0) { at(++f, [4, 0x81]); const v = k < 8 ? k : 15 - k; k--; at(++f, [1, v << 3, 0, 0, 5, 0, 6, 0xF0, 24, 15, 4, 0x21]); }
    at(f + 4, [4, 8]);
  };
  const pump = (f) => at(f, [4, 8, 5, 9, 6, 0, 1, 0xC8, 0, 0xF3, 3, 8, 24, 15, 4, 0x41]);
  const TUNES = {
    grid() { for (let i = 0; i < 3; i++) note(i * 32, 0x40, 9); note(128, 0x80, 10); at(144, [4, 0x28]); last = 170; },
    engine() { let s = 0; for (let f = 0; f < 1200; f++) { s = speed(s, f >= 900); at(f, engine(s)); } at(1200, [4, 0x28]); last = 1230; },
    gun() { gun(0); last = 50; },
    tyre() { at(0, [4, 8, 5, 0x44, 6, 0, 24, 15, 0, 0xC3, 1, 0x10, 4, 0x11]); last = 40; },
    pump() { for (let i = 0; i < 6; i++) pump(i * 32); last = 200; },
    overflow() { for (let i = 0; i < 3; i++) pump(i * 32); at(80, [4, 8, 5, 0x4A, 6, 0, 24, 15, 4, 0x81]); last = 190; },
    burst() { at(0, [18, 0x88, 14, 0x15, 15, 0x15, 19, 0x3D, 20, 0x59, 18, 0x81]); at(6, [18, 0x80]); last = 100; },
    finish() { for (let i = 0; i < 3; i++) at(i * 16, [18, 0x48, 19, 0x5A, 20, 0, 16, 0, 17, 8, 15, 0x1C, 14, 0x91, 18, 0x41]); last = 90; },
    fanfare() {
      const put = (c, w) => { for (let i = 0; i < w.length; i += 2) q.push([c / data.frame | 0, c % data.frame, w[i], w[i + 1]]); };
      put(0, [4, 8, 11, 8, 18, 8, 5, 0x28, 12, 0x28, 19, 0x28, 6, 0x84, 13, 0x84, 20, 0x84, 24, 15]);
      let c = 0;
      for (let x = 12; x >= 0; x--) {                      // the lengths are stored last note first (fanfare_lengths)
        const chord = x % 6 === 0;
        put(c, chord ? [1, 0x16, 0, 0x96, 8, 0x1C, 7, 0x31, 15, 0x21, 14, 0x87, 4, 0x21, 11, 0x21, 18, 0x21] : [15, 0x10, 14, 0xC3, 18, 0x21]);
        c += (data.lengths[x] + 1) * MOMENT;
        put(c, chord ? [4, 0x20, 11, 0x20, 18, 0x20] : [18, 0x20]);
        c += MOMENT;
      }
      last = (c / data.frame | 0) + 60;
    },
  };
  const d = {
    sid, writes: [], times: [],
    init(n) { q = []; t = 0; TUNES[data.order[n]](); q = q.map((w, i) => [w, i]).sort((a, b) => a[0][0] - b[0][0] || a[1] - b[1]).map(w => w[0]);
      q.unshift(...data.regs.map((v, r) => [0, 0, r, v])); },
    stop() { t = -1; q = []; for (const r of [4, 11, 18]) q.push([0, 0, r, 0]); },
    playing() { return t >= 0; },
    play() {
      d.writes = []; d.times = [];
      while (q.length && (t < 0 || q[0][0] <= t)) { const w = q.shift(); sid[w[2]] = w[3]; d.writes.push(w[2], w[3]); d.times.push(w[1]); }
      if (t >= 0 && ++t > last) { d.stop(); }
    },
  };
  return d;
}
