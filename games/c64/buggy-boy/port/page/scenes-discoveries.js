// Discoveries: its races (page/view.js mounts each on the element with its name in data-scene).
// ../../test_stages.js plays them in node and holds them to what the page says.
(function (root) {
'use strict';
const S = root.BuggyScenes = root.BuggyScenes || {}, N = root.BuggyNames;
const hot = '#ffe14d';
const label = (ctx, x, y, text, size = 9, colour = '#fff', align = 'left') => { ctx.font = '700 ' + size + 'px "IBM Plex Mono",monospace'; ctx.textAlign = align; ctx.lineWidth = 2.5; ctx.lineJoin = 'round'; ctx.strokeStyle = '#000'; ctx.strokeText(text, x, y); ctx.fillStyle = colour; ctx.fillText(text, x, y); };

// ---- a touch at walking pace
S.creep = {
  title: 'The buggy driven slowly into a brick wall', course: 0, at: 30, speed: 12, bare: true, steer: false,
  controls(v) { v.slider('Speed at the wall', { min: 8, max: 160, step: 4, value: 12, text: n => n + ' km/h' }, n => { this.speed = n; v.restart(); }); },
  begin(st) {
    const { M } = st;
    st.auto = { speed: this.speed };
    st.wrap('read_bend_stream', () => {}); st.wrap('count_down_clock', () => {});
    st.put(0x0C, 4, 2);
    // half way down already, so that a slow buggy need not take a minute over it
    M[N.slot_progress + 2] = this.speed < 60 ? 0x5E : 0x40; M[N.race_sprite_shape + 2] = this.speed < 60 ? 0x57 : 0x56;
    this.hit = null; this.was = st.speed;
  },
  after(st, v) {
    const { M } = st;
    if (!this.hit && M[N.shown_speed] === 0x32 && this.was !== 0x32 && this.was !== 0x31 && this.was !== 0x33 || !this.hit && st.crashed) this.hit = { from: this.was, to: M[N.shown_speed] };
    if (!this.hit) this.was = st.speed;
    v.say(this.hit ? 'It touched the wall at <b>' + this.hit.from + ' km/h</b>. The speedometer went to <b>50</b>, and the buggy turned over.' : 'Doing <b>' + st.speed + ' km/h</b>, with the wall ahead.');
  },
  draw(ctx) { if (this.hit) label(ctx, 160, 100, this.hit.from + ' → 50 km/h', 15, hot, 'center'); },
  over(st) { return this.hit && !st.crashed && st.speed === 0; }, wait: 60,
};

// ---- through the air over a wall
S.jump = {
  title: 'North\'s first leg: a log lies across the road just before a wall of bricks', course: 1, leg: 0, at: 1014, speed: 210, log: true, steer: false,
  controls(v) { v.choice(['With the log', 'Without the log'], 0, i => { this.log = !i; v.restart(); }); },
  begin(st) { if (!this.log) st.wrap('start_log', () => {}); st.wrap('count_down_clock', () => {}); st.auto = { speed: 210 }; this.crash = this.flew = false; },
  after(st, v) {
    if (st.crashed) this.crash = true;
    if (st.M[N.jump_stage]) this.flew = true;
    v.say(this.crash ? 'With the log taken away, the buggy meets the wall on the ground and turns over.' : this.flew ? st.M[N.jump_stage] ? 'The log threw it up, and the wall goes by underneath.' : 'It came down on the far side of the wall.' : 'A log, and right behind it a wall across the road.');
  },
  over(st) { return this.crash ? !st.crashed : st.distance > 1195; }, wait: 40,
};

// ---- a flag that wipes out what a gate still owes
S.owed = {
  title: 'A 500 gate with a flag behind it', course: 0, at: 30, speed: 200, hi: true, bare: true, steer: false, gap: 16,
  controls(v) { v.slider('Flag behind the gate', { min: 6, max: 60, step: 2, value: 16, text: n => n + ' steps' }, n => { this.gap = n; v.restart(); }); },
  begin(st) {
    const { M } = st;
    st.wrap('read_bend_stream', () => {}); st.wrap('count_down_clock', () => {});
    M[N.band_step] = 0; this.lost = null; this.gate = 0; this.flag = false; this.from = null; this.first = st.score;
    // the stripes' own tens are kept out of the sum
    st.wrap('advance_buggy', was => { const t = M[N.score_tens_to_add]; was(); M[N.score_tens_to_add] = t; });
    st.wrap('update_flag', (was, a) => { const t = M[N.score_tens_to_add], on = M[N.slot_object_type + a[0]]; was(...a); if (on && !M[N.slot_object_type + a[0]] && M[N.score_tens_to_add] === 3) this.lost = 10 * t; });
    st.put(7, 1, 2); this.from = st.distance;
  },
  tick(st) { if (!this.flag && st.distance >= this.from + this.gap) { this.flag = true; st.put(4, 4, 5); } },
  after(st, v) {
    const { M } = st;
    if (M[N.score_tens_to_add] > 3 && !this.gate) { this.gate = st.frames; this.first = st.score - 500 + 10 * M[N.score_tens_to_add]; }
    v.say(this.lost !== null ? 'The flag came with <b>' + this.lost + '</b> of the 500 still to add. ' + (this.lost ? 'They are gone: gate and flag together scored <b>' + (530 - this.lost) + '</b> and not 530.' : 'The gate had added all 500: <b>530</b> with the flag.')
      : this.gate ? 'The gate has <b>' + 10 * M[N.score_tens_to_add] + '</b> points still to add, ten a frame.' : 'A gate worth 500, and a flag worth 30.');
  },
  over(st) { return this.lost !== null && !st.M[N.score_tens_to_add]; }, wait: 130,
};

// ---- a sea for a course that has none
S.sea = {
  title: 'Offroad with the sea of object type $26', course: 0, leg: 0, at: 250, speed: 140, hi: true, ghost: true, crop: [0, 100, 320, 100],
  begin(st) { st.wrap('count_down_clock', () => {}); st.P.start_sea(8); st.M[N.water_top_row] = 0x48; },
  after(st, v) { v.say('<code>start_sea</code> has set one byte, and the ground right of the road is water.'.replace(/<\/?code>/g, '')); },
  over: st => st.distance > 700, wait: 1,
};

// ---- past the checkpoint on no time at all
S.coast = {
  title: 'The end of North\'s first leg with one unit of time left', course: 1, leg: 0, at: 2752, speed: 196, time: 1, ghost: true, hi: true, steer: false,
  controls(v) { v.slider('Speed when TIME runs out', { min: 100, max: 226, step: 6, value: 196, text: n => n + ' km/h' }, n => { this.speed = n; v.restart(); }); },
  begin(st) { st.auto = { speed: this.speed }; st.M[N.clock_frames] = 30; this.out = null; this.through = this.lost = false; this.from = 0; },
  after(st, v) {
    if (!st.time && this.out === null) { this.out = st.distance; this.from = st.speed; }
    if (this.out !== null && st.leg === 1 && !this.through) { this.through = true; this.left = st.speed; }
    if (st.M[0xFFFF] === 0x0C) this.lost = true;
    v.say(this.through ? 'Through, rolling at <b>' + this.left + ' km/h</b> on no time. The checkpoint gives <b>70</b> units and the engine pulls again.'
      : this.lost ? 'It stopped <b>short of the beam</b>, and the race is over.' : this.out !== null ? 'TIME is <b>0</b>. The engine is dead and the buggy rolls: <b>' + st.speed + ' km/h</b>.' : 'One unit of TIME left, and the checkpoint is still out of reach.');
  },
  over(st) { return this.lost || this.through && st.distance > 60; }, wait: 60,
};

// ---- the second leg and the fourth, side by side, driven by the same hand
const legs = leg => ({
  title: 'Leg ' + (leg + 1) + ' of the course', course: 0, leg, at: 5, speed: 170, hi: true, ghost: true, steer: false, again: false, sound: false,
  begin(st) { st.wrap('count_down_clock', () => {}); st.wrap('add_to_score', () => {}); },
  after(st, v) { v.say('Leg <b>' + (leg + 1) + '</b>, <b>' + st.distance + '</b> steps in.'); },
  over: st => st.distance > 2000, wait: 1,
});
S.leg2 = legs(1); S.leg4 = legs(3);
S.leg2.controls = v => { v.select('Course', root.BuggyStage.COURSES, 0, c => { for (const s of [S.leg2, S.leg4]) if (s.view) s.view.restart({ course: c }); }); };

// ---- the bonus screen: what it takes off itself, and what it puts on the score
S.bonus = {
  title: 'The bonus screen after a finished race on North', course: 1, leg: 4, at: 2672, speed: 180, hi: true, ghost: true, time: 14, steer: false, crop: [0, 0, 320, 200],
  begin(st) {
    const { M } = st;
    this.shown = this.paid = 0; this.slowed = false;
    M[N.time_flag_column] = 6;                     // three TIME gates taken on the way
    // each call puts one more ten on the score than it is asked for
    st.wrap('add_bonus_hundreds', (was, [a]) => { this.shown += 10 * a; this.paid += 10 * (a + 1); was(a); });
  },
  tick(st) { if (!this.slowed && st.M[N.goal_message_state]) { this.slowed = true; st.setSpeed(20); } },
  after(st, v) { v.say(this.paid ? 'Counted off the screen: <b>' + this.shown.toLocaleString('en') + '</b>. Put on the score: <b>' + this.paid.toLocaleString('en') + '</b>. That is <b>' + (this.paid - this.shown) + '</b> more than it says.' : 'The race is nearly over, and the bonuses come next.'); },
  over: st => st.done, wait: 150,
};

// ---- pausing, and giving up
S.keys = {
  title: 'A race with the keys that pause and end it', course: 3, leg: 0, at: 600, speed: 150, hi: true, ghost: true,
  controls(v) {
    const tap = k => () => this.tap(k);
    v.button('RUN/STOP', tap('STOP')); v.button('N', tap('N')); v.button('RETURN', tap('RETURN')); v.button('W', tap('W')); v.button('SPACE', tap('SPACE'));
  },
  begin() { this.let = 0; this.next = null; },
  // a key, down for six frames, once the last one is up and the game has seen it so
  tap(k) { this.next = k; },
  tick(st) {
    if (this.let > -2) { if (--this.let === 0) st.keys.clear(); } else if (this.next && !st.done) { st.keys.add(this.next); this.next = null; this.let = 6; }
  },
  after(st, v) {
    const p = st.M[N.pause_state];
    v.say(st.done || st.M[0xFFFF] === 0x0C || !st.time ? 'Given up. The race ends as if time had run out.' : p === 1 || p === 2 ? '<b>Paused.</b> The clock waits too. The same keys go on, at the speed it had.' : 'Racing. Any key on RUN/STOP\'s line pauses, any on RETURN\'s gives up.');
  },
  over: st => st.done || st.distance > 1600, wait: 30,
};

// ---- a unit of TIME against a second
S.units = {
  title: 'The panel\'s clock beside a clock that counts seconds', course: 2, leg: 3, at: 5, speed: 170, hi: true, ghost: true, time: 60, crop: [0, 0, 320, 128], steer: false,
  controls(v) {
    v.select('Course', root.BuggyStage.COURSES, 2, c => v.restart({ course: c }));
    v.select('Leg', ['1', '2', '3', '4', '5'], 3, l => v.restart({ leg: l }));
  },
  begin(st) { this.start = 0; this.from = null; this.last = st.time; },
  after(st, v) {
    if (this.from === null) { if (st.time !== this.last) { this.from = st.time; this.start = st.frames; } return; }
    this.secs = (st.frames - this.start) / 50; this.units = this.from - st.time;
    const rate = st.M[N.clock_rates + st.M[N.clock_rate_course_offsets + this.course] + this.leg];
    v.say('In <b>' + this.secs.toFixed(1) + '</b> seconds the panel took off <b>' + this.units + '</b>. A unit here lasts ' + rate + ' frames, or <b>' + (rate / 50).toFixed(2) + '</b> seconds.');
  },
  draw(ctx, st) {
    const s = this.from === null ? 0 : (st.frames - this.start) / 50, u = this.from === null ? 0 : this.from - st.time;
    label(ctx, 12, 88, 'SECONDS', 7); label(ctx, 12, 104, 'TIME', 7, hot);
    for (const [y, n, c] of [[82, s, '#fff'], [98, u, hot]]) { ctx.fillStyle = '#0008'; ctx.fillRect(52, y, 252, 7); ctx.fillStyle = c; ctx.fillRect(52, y, Math.min(252, n * 4.2), 7); }
  },
  over: st => st.time <= 4 || st.distance > 1900, wait: 1,
};

// ---- the flags, taken by the reader
const FLAGS = [['Blue', 2], ['Purple', 3], ['Red', 4], ['Cyan', 5], ['Yellow', 6]];
S.flags = {
  title: 'The five flags of the panel, and the one the reader puts on the road', course: 0, at: 30, speed: 160, hi: true, bare: true, steer: false,
  controls(v) { for (const [name, type] of FLAGS) v.button(name, () => { this.next = type; }); },
  begin(st) { st.wrap('read_bend_stream', () => {}); st.wrap('count_down_clock', () => {}); st.M[N.flag_order_off] = 0; this.next = 0; this.note = 'Choose a flag. The panel shows the order they count in.'; this.score = 0; },
  order: st => Array.from(st.M.subarray(N.flag_order, N.flag_order + 5)),
  tick(st) {
    const { M } = st;
    if (this.next && !M[N.slot_object_type + 2]) {
      st.put(this.next, 4, 2);
      // most of the way already: the reader need not wait for the drive
      M[N.slot_progress + 2] = 0x50; M[N.race_sprite_shape + 2] = 0x34;
      this.on = this.next; this.next = 0;
    }
    this.before = [M[N.flags_taken], M[N.slot_object_type + 2]];
  },
  after(st, v) {
    const { M } = st, name = t => FLAGS.find(f => f[1] === t)[0].toLowerCase();
    if (this.on && this.before[1] && !M[N.slot_object_type + 2]) {
      const taken = M[N.flags_taken], free = M[N.flag_order_off] > 0;
      this.note = taken > this.before[0] ? 'The ' + name(this.on) + ' flag was next, so it fills a box: <b>' + taken + '</b> of 5.'
        : M[N.score_hundreds_to_add] ? 'All five in order: <b>2,000</b> points, and the order turns round.'
          : free ? 'While the order turns, any flag counts.' : 'The ' + name(this.on) + ' flag was out of turn: <b>30</b> points and an empty box. Next is ' + name(this.order(st)[taken]) + '.';
      this.on = 0;
    }
    v.say(this.note);
  },
};
})(typeof window !== 'undefined' ? window : globalThis);
