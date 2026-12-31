// How it works: its races (page/view.js mounts each on the element with its name in data-scene).
// ../../test_stages.js plays them in node and holds them to what the page says.
(function (root) {
'use strict';
const S = root.BuggyScenes = root.BuggyScenes || {}, N = root.BuggyNames, T = root.BuggyThings;
const signed = v => (v > 127 ? v - 256 : v), hot = '#ffe14d';
const TOP = 128;                                   // the bitmap's first row on the screen
const LINES = [['road_left_kerb_x', 192, hot], ['road_right_kerb_x', 184, hot], ['verge_left_line_x', 160, '#ff8bd0'], ['verge_right_line_x', 160, '#ff8bd0']];

// ---- bends and steering
S.road = {
  title: 'The road of the Offroad course from behind the buggy, with its four lines marked', course: 0, at: 30, speed: 150, bare: true, hi: true, marked: true,
  bend(st) { return signed(st.M[0x0490]); },
  controls(v) {
    const by = n => { const st = v.st, now = signed(st.M[N.bend_now]), left = signed(st.M[N.bend_pending]); const to = Math.max(-12, Math.min(12, -now + left + n)); st.M[N.bend_pending] = to + now; };
    v.button('Bend left', () => by(-4)); v.button('Bend right', () => by(4));
    v.toggle('Mark the four lines', true, on => { this.marked = on; });
  },
  begin(st) { st.wrap('read_bend_stream', () => {}); st.wrap('count_down_clock', () => {}); st.M[N.bend_pending] = 6; },
  after(st, v) {
    const { M } = st, off = r => Math.abs(signed(M[0x0490 + r])) * 2, bent = this.bend(st);
    const way = x => (x < 0 ? ' left' : ' right');
    v.say('The bend has moved the far end <b>' + off(0) + '</b> pixels' + (bent ? way(bent) : '') + ', the row halfway down <b>' + off(36) + '</b>, and the road under the buggy <b>' + off(71) + '</b>.' + (st.held & 12 ? ' Steering: the near end is swinging.' : ''));
  },
  draw(ctx, st) {
    if (!this.marked) return;
    for (const [name, mid, colour] of LINES) {
      ctx.fillStyle = colour;
      for (let r = 0; r < 72; r++) { const x = 2 * signed(st.M[N[name] + r]) + mid; if (x >= 8 && x < 312) ctx.fillRect(x, TOP + r, 2, 1); }
    }
  },
};

// ---- the stripes: the frame's writes to the background colour below the road's first line
const STRIPE = w => w[2] === 0xD021 && w[0] > 178;
S.stripes = {
  title: 'The road at 150 kilometres an hour, with the thirteen lines on which its kerbs change colour', course: 0, leg: 1, at: 130, speed: 150, hi: true, ghost: true, held: null, frozen: false,
  controls(v) {
    v.toggle('Stop the colours', false, on => { this.frozen = on; this.kept = null; });
    v.toggle('Slow motion', false, on => { v.slow = on ? 10 : 1; });
  },
  begin(st) { this.kept = null; st.wrap('count_down_clock', () => {}); },
  alter(F) {
    if (!this.frozen) return;
    if (!this.kept) this.kept = F.writes.filter(STRIPE);
    F.writes = F.writes.filter(w => !STRIPE(w)).concat(this.kept).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  },
  lines(st) { return Array.from(st.M.subarray(N.band_lines, N.band_lines + 13)); },
  after(st, v) { v.say(this.frozen ? 'The buggy is still doing <b>' + st.speed + ' km/h</b>, and everything on the road still comes. The road itself has stopped.' : 'At <b>' + st.speed + ' km/h</b> the stripes start on a lower set of lines ' + (st.speed ? '<b>' + Math.round(st.M[N.road_speed] / 32 * 50) + '</b> times a second' : 'as soon as it moves') + '.'); },
  draw(ctx, st) {
    const lines = this.kept ? this.kept.map(w => w[0]) : this.lines(st);
    for (const [i, l] of lines.entries()) { ctx.fillStyle = i & 1 ? '#ffffff' : hot; ctx.fillRect(309, l - 51, 11, 1); }
  },
  over: st => st.distance > 1300, wait: 1,
};

// ---- one thing coming down the road
const KINDS = [0x0A, 0x0D, 0x04, 0x0C, 0x0B, 0x12, 0x18, 0x1A, 0x11, 0x08];
S.thing = {
  title: 'One thing coming down the road towards the buggy, with its sprite enlarged', course: 0, at: 30, speed: 120, bare: true, ghost: true, kind: 0,
  controls(v) {
    v.select('Thing', KINDS.map(k => T.TYPES[k].name), 0, i => { this.kind = i; v.restart(); });
    v.toggle('Slow motion', false, on => { v.slow = on ? 6 : 1; });
  },
  begin(st) { st.wrap('read_bend_stream', () => {}); st.wrap('count_down_clock', () => {}); this.seen = []; },
  tick(st) {
    if (st.M[N.slot_object_type + 2]) return;
    this.seen = [];
    st.put(KINDS[this.kind], this.kind === 6 || this.kind === 7 ? 1 : 6, 2);
  },
  after(st, v) {
    const { M } = st, shape = M[N.race_sprite_shape + 2], step = M[N.slot_progress + 2], big = M[N.lower_expand_y] & 4 || M[N.lower_expand_x] & 4;
    const flat = shape >= 0x37 && shape < 0x3F ? shape - 8 : shape, key = flat + (big ? 0.5 : 0);
    if (M[N.slot_object_type + 2] && !this.seen.includes(key)) this.seen.push(key);
    v.say('Place <b>' + step + '</b> of 118, on line <b>' + (M[N.perspective_lines + step]) + '</b> of the screen: its picture number <b>' + this.seen.length + '</b>' + (big ? ', stretched by the video chip' : '') + '.');
  },
  draw(ctx, st) {
    const { M } = st;
    if (!M[N.slot_object_type + 2]) return;
    const bit = 4, ex = M[N.lower_expand_x] & bit ? 2 : 1, ey = M[N.lower_expand_y] & bit ? 2 : 1, two = M[N.race_sprite_shape + 2] >= 0x6B && M[N.slot_object_type + 2] >= 0x18 || M[N.slot_object_type + 2] === 7;
    ctx.fillStyle = '#7b7b7b'; ctx.fillRect(14, 48, 124, 74);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.strokeRect(14.5, 48.5, 123, 73);
    const s = two ? 1.25 : 1.6, w = 24 * ex * s;
    for (let k = 0; k < (two ? 2 : 1); k++) root.BuggyView.sprite(ctx, M, 0x4000 + 64 * M[N.race_sprite_shape + 2 + k], 76 - w * (two ? 1 : 0.5) + k * w, 118 - 21 * ey * s, s, M[N.race_sprite_colour + 2 + k] & 15, ex, ey);
  },
};

// ---- what the game paints into the screen
const PAINTED = [
  { name: 'Tunnel', course: 0, leg: 0, at: 715, to: 905, say: 'The wall is colour alone, laid over the sky and the grass. When it covers everything, the sky goes black.' },
  { name: 'Lit tunnel', course: 1, leg: 2, at: 935, to: 1140, say: 'The same wall with a gap left at the far end, and a sky that keeps its colour.' },
  { name: 'Water', course: 0, leg: 0, at: 1840, to: 2020, say: 'Water takes the ground a row at a time from the horizon down, and the road stays as a bridge.' },
  { name: 'Double bridge', course: 1, leg: 0, at: 415, to: 590, say: 'This time the road is the water, and the way over is on either side of it.' },
  { name: 'Ramp', course: 2, leg: 0, at: 1488, to: 1720, say: 'The left bank rises. A buggy steered onto it climbs, and drops when it ends.' },
  { name: 'Wall', course: 0, leg: 0, at: 2300, to: 2640, say: 'A wall over the right side of the road. The hills stop turning while it is up.' },
];
S.painted = {
  title: 'A tunnel, water, a ramp or a wall as the game paints it into the screen, a stage at a time', ghost: true, speed: 110, hi: true, which: 0, marks: true, course: 0, leg: 0, at: 715,
  controls(v) {
    v.choice(PAINTED.map(p => p.name), 0, i => { this.which = i; const p = PAINTED[i]; v.restart({ course: p.course, leg: p.leg, at: p.at }); });
    v.toggle('Mark each cell as it changes', true, on => { this.marks = on; });
    v.toggle('Slow motion', false, on => { v.slow = on ? 5 : 1; });
  },
  begin(st) { this.age = new Uint8Array(1000); this.was = null; this.changed = 0; st.wrap('count_down_clock', () => {}); st.wrap('turn_hills', f => f()); },
  // a cell's colours: its byte of colour RAM and, where the bitmap is, its byte of the screen too
  cells(st) { const a = new Uint16Array(1000); for (let i = 360; i < 1000; i++) a[i] = st.rt.colour[i] & 15 | (i >= 640 || st.M[N.tunnel_in_stage] || st.M[N.tunnel_out_stage] || st.M[N.horizon_still] ? st.M[0x4400 + i] << 4 : 0); return a; },
  after(st, v) {
    const now = this.cells(st), painting = st.M[N.tunnel_in_stage] || st.M[N.tunnel_out_stage] || st.M[N.horizon_still] || signed(st.M[N.ramp_stage]) >= 0;
    for (let i = 0; i < 1000; i++) { if (this.age[i]) this.age[i]--; if (this.was && painting && (now[i] & 15) !== (this.was[i] & 15)) { this.age[i] = 9; this.changed++; } }
    this.was = now;
    v.say(PAINTED[this.which].say + (this.changed ? ' Cells recoloured so far: <b>' + this.changed.toLocaleString('en') + '</b>.' : ''));
  },
  draw(ctx, st) {
    if (!this.marks) return;
    ctx.strokeStyle = hot; ctx.lineWidth = 0.6;
    for (let i = 0; i < 1000; i++) if (this.age[i]) { ctx.globalAlpha = this.age[i] / 9; ctx.strokeRect(i % 40 * 8 + 0.5, Math.floor(i / 40) * 8 - 0.5 + 1, 7, 7); }
    ctx.globalAlpha = 1;
  },
  over(st) { return st.distance > PAINTED[this.which].to; }, wait: 30,
};

// ---- the last stretch of a course, and what follows it
S.finish = {
  title: 'The last checkpoint of the Offroad course, the word GOAL and the bonus screen', course: 0, leg: 4, at: 2720, speed: 200, hi: true, ghost: true, time: 14, steer: false,
  begin(st) { const { M } = st; [0x33, 0x31, 0x34, 0x37].forEach((c, i) => { M[0x44DE + i] = c; }); M[N.time_flag_column] = 4; },
  after(st, v) { const { M } = st; v.say(st.done ? 'The race is over, and the score goes to the course\'s table.' : M[0xFFFF] === 0x0C ? 'Every step of the count is worth a little more than it says, which is on <a href="discoveries.html#bonus">Discoveries</a>.' : M[N.goal_message_state] ? 'TIME goes to 0 at the line. The buggy rolls until it stops, and GOAL! flashes every 16 frames.' : 'The beam over the road is the fifth and last checkpoint.'); },
  over: st => st.done, wait: 60,
};

// ---- a drag race: the game's engine, four times over. st.engines: one for each way of changing gear
const RACERS = [['LO all the way', () => false], ['HI all the way', () => true], ['LO, then HI at 90', v => v >= 90], ['You', null]];
function drag(ram) {
  const cars = RACERS.map(([name, rule]) => {
    const M = ram.slice(), stick = { joy: 0x1E };
    const P = root.BuggyPort.makePort(M, Object.assign({}, T.quiet, { read: () => stick.joy }));
    P.reset_game_variables();
    M[N.lights_left] = M[N.buggy_stopped] = 0; M[0x44E4] = 0x68;
    return { name, rule, M, P, stick, way: 0, trail: [0] };
  });
  let you = false;
  return {
    cars, frames: 0,
    shift() { you = !you; },
    get gear() { return you; },
    frame() {
      this.frames++;
      for (const c of cars) {
        const v = c.M[N.shown_speed], want = c.rule ? c.rule(v) : you;
        // fire held for as long as the gear is not the one wanted, as change_gear reads it
        c.stick.joy = 0x1F & ~(1 | (!!c.M[N.gear_high] !== want && !c.M[N.fire_held_gear] ? 16 : 0));
        c.P.speed_and_gears(); c.P.update_speedometer();
        c.way += c.M[N.road_speed] / 32;
        if (this.frames % 5 === 0) c.trail.push(c.M[N.shown_speed]);
      }
    },
  };
}
root.BuggyDrag = { create: drag, RACERS };
})(typeof window !== 'undefined' ? window : globalThis);
