// Graphics, Levels and Controls: their races (page/view.js mounts each on the element with its name in
// data-scene) and the strip that shows a leg from above. ../../test_stages.js plays them in node.
(function (root) {
'use strict';
const S = root.BuggyScenes = root.BuggyScenes || {}, N = root.BuggyNames, T = root.BuggyThings;
const signed = v => (v > 127 ? v - 256 : v), hot = '#ffe14d';

// ---- everything the buggy does, one after another until the reader picks one
const bare = { course: 0, leg: 0, at: 30, bare: true, speed: 170 };
const MOVES = [
  { name: 'Drive', set: bare, say: 'Two pairs of pictures take turns, faster the faster it goes, and the buggy shakes.', frames: 150 },
  { name: 'Steer', set: bare, weave: true, say: 'It leans in three steps either way, each with a pair to shake between.', frames: 330 },
  { name: 'Jump', set: bare, put: 0x0B, say: 'Off a log: up, down and two smaller bounces, on two held pictures.', frames: 180 },
  { name: 'Two wheels', set: bare, put: 0x0F, say: 'Small stones tip it. Its tyres turn by swapping bytes inside the picture.', frames: 330 },
  { name: 'Crash', set: bare, put: 0x0C, say: 'Four pairs of pictures, twice round, with its two halves one above the other.', frames: 160 },
  { name: 'Ramp', set: { course: 2, leg: 0, at: 1488, bare: false, speed: 110 }, heading: 0x60, say: 'Up the bank on the left, and off it again.', frames: 420 },
  { name: 'Water', set: { course: 1, leg: 0, at: 430, bare: false, speed: 110 }, heading: 0x80, say: 'A fountain of a splash, and it is towed back to the road.', frames: 460 },
  { name: 'Wall', set: { course: 0, leg: 0, at: 2300, bare: false, speed: 130 }, heading: 0xC0, say: 'Into the wall on the right: a burst of flame.', frames: 420 },
];
S.moves = {
  title: 'The buggy close up: driving, steering, jumping, on two wheels, crashing, on a ramp, in water and at a wall', crop: [68, 104, 184, 96], steer: false, which: 0, again: false,
  course: 0, leg: 0, at: 30, bare: true, speed: 170, hi: true,
  controls(v) { this.picked = false; this.tabs = v.choice(MOVES.map(m => m.name), 0, i => { this.picked = true; this.go(v, i); }); },
  go(v, i) { this.which = i; if (this.tabs) this.tabs.forEach((b, k) => v.press(b, k === i)); v.restart(MOVES[i].set); },
  begin(st) {
    const m = MOVES[this.which];
    st.wrap('count_down_clock', () => {}); if (m.set.bare) st.wrap('read_bend_stream', () => {});
    st.auto = { speed: m.set.speed, heading: m.heading };
    // a road without its trees and boulders, for the moves that need what a course paints
    if (!m.set.bare) st.wrap('test_hit_buggy', () => false);
    this.t = 0;
  },
  tick(st) {
    const m = MOVES[this.which], { M } = st;
    this.t++;
    if (m.weave) st.stick([1, 5, 1, 9][Math.floor(this.t / 55) % 4]);
    if (m.put && this.t === 2) { st.put(m.put, 4, 2); M[N.slot_progress + 2] = 0x40; M[N.race_sprite_shape + 2] += m.put === 0x0C ? 3 : 2; }
  },
  after(st, v) { v.say(MOVES[this.which].say); if (this.t >= MOVES[this.which].frames) { this.t = 0; this.go(v, this.picked ? this.which : (this.which + 1) % MOVES.length); } },
};
root.BuggyMoves = MOVES;

// ---- the other buggy, followed
S.other = {
  title: 'The other buggy, with the player\'s keeping its distance behind it', course: 0, at: 30, speed: 104, bare: true, crop: [40, 104, 240, 96],
  controls(v) { v.toggle('Fast forward', false, on => { this.fast = on; }); },
  begin(st) {
    const { M } = st;
    st.wrap('read_bend_stream', () => {}); st.wrap('count_down_clock', () => {});
    st.put(0x1B, 4, 2); M[N.slot_progress + 2] = 0x4A;
    st.auto = { speed: 104 }; this.gone = false; this.touched = false;
  },
  side: st => signed(st.M[N.type1B_state + 3]),
  tick(st) {
    const p = st.M[N.slot_progress + 2];
    st.auto.speed = p > 0x5A ? 94 : p < 0x56 ? 112 : 100;
    if (this.fast) for (let i = 0; i < 5; i++) st.frame(true);
  },
  after(st, v) {
    if (st.M[N.slot_object_type + 2] !== 0x1B) this.gone = true;
    if (st.crashed) this.touched = true;
    const x = this.side(st);
    v.say(this.touched ? 'A touch from straight behind turns the player\'s buggy over.' : this.gone ? 'It is off the road and gone.' : 'Its place across the road, from where it began: <b>' + Math.abs(x) + '</b> pixels ' + (x < 0 ? 'left' : 'right') + '.');
  },
  over(st) { return this.gone || this.touched && !st.crashed; }, wait: 100,
};

// ---- a leg, driven from any place on it
S.drive = {
  title: 'The course at the place marked on the strip', course: 0, leg: 0, at: 20, speed: 160, hi: true, ghost: true, again: false,
  begin(st) { st.wrap('count_down_clock', () => {}); this.last = -1; },
  after(st, v) { if (this.follow) this.follow(st, v); if (st.leg !== this.leg && st.leg < 5) this.leg = st.leg; },
  over: st => st.M[N.goal_message_state] > 0, wait: 200,
};

// The leg from above, the way it is driven from left to right, s pixels to a step. The road bends as far
// as its bends turn the far end. A thing comes over the horizon AHEAD steps before the buggy is beside it,
// and it is drawn where the buggy meets it
const AHEAD = 51;
const LANE_Y = [17, -17, 62, -62, 0, -40, 40], H = 210;
const GROUND = { 0: 5, 1: 15, 2: 5, 3: 5, 4: 7 };
function middle(L) { let y = 0; const at = []; const end = L.end + 130; let k = 0, left = 0; for (let d = 0; d <= end; d++) { while (k < L.bends.length && L.bends[k].at <= d) left += L.bends[k++].size; if (left && d % 9 === 0) { y += Math.sign(left); left -= Math.sign(left); } at.push(y); } return at; }
function strip(ctx, ram, c, leg, s) {
  const L = root.BuggyStage.course(ram, c)[leg], PAL = C64.PAL, mid = middle(L), smooth = d => { let t = 0, n = 0; for (let i = d - 14; i <= d + 14; i += 2) { t += mid[Math.max(0, Math.min(mid.length - 1, i - 30))]; n++; } return H / 2 + 3 * t / n; };
  const w = Math.ceil((L.end + 110) * s), ground = ram[N.course_colours + 25 + c] & 15, k1 = ram[N.kerb_colour_1 + c] & 15, k2 = ram[N.kerb_colour_2 + c] & 15;
  ctx.fillStyle = PAL[ground]; ctx.fillRect(0, 0, w, H);
  const sea = c === 4 && leg === 0 ? [0, 1513 + AHEAD] : null, spans = [];
  for (const r of L.objects) {
    const ends = { 0x13: 0x14, 0x25: 0x14, 0x0E: 0x15, 0x28: 0x29, 0x16: 0x2A, 0x17: 0x2A, 0x24: 0x2A }[r.type];
    if (ends) { const e = L.objects.find(q => q.type === ends && q.at > r.at); spans.push({ type: r.type, from: r.at + AHEAD, to: (e ? e.at : r.at + 80) + AHEAD }); }
  }
  for (let x = 0; x < w; x++) {
    const d = Math.round(x / s), y = smooth(d), on = spans.find(q => d >= q.from && d < q.to), t = on && on.type, col = (from, to, i) => { ctx.fillStyle = PAL[i]; ctx.fillRect(x, y + from, 1, to - from); };
    if (sea && d < sea[1]) col(19, H, 3);
    if (t === 0x0E) { ctx.fillStyle = PAL[6]; ctx.fillRect(x, 0, 1, H); }
    if (t === 0x13 || t === 0x25) { ctx.fillStyle = PAL[t === 0x13 ? 0 : 11]; ctx.fillRect(x, 0, 1, H); }
    if (t === 0x16) col(-H, -17, 12);
    if (t === 0x24) col(-H, -17, 11);
    if (t === 0x17) col(17, H, 11);
    const stripe = Math.floor(d / 5) & 1 ? k1 : k2;
    if (t === 0x28) { ctx.fillStyle = PAL[6]; ctx.fillRect(x, 0, 1, H); col(-46, -20, 12); col(20, 46, 12); continue; }
    col(-17, 17, c === 1 ? 12 : 15);
    col(-19, -16, stripe); col(16, 19, stripe);
    if (t !== 0x0E && t !== 0x13 && t !== 0x25) { if (t !== 0x16 && t !== 0x24) col(-61, -60, stripe); if (t !== 0x17) col(60, 61, stripe); }
  }
  const g = {};
  for (const r of L.objects.slice().sort((a, b) => LANE_Y[a.lane] - LANE_Y[b.lane] || a.at - b.at)) {
    if (!T.TYPES[r.type] || T.TYPES[r.type].group !== 'road' || r.type === 0x1D) continue;
    const y = smooth(r.at + AHEAD) + LANE_Y[r.lane], x = (r.at + AHEAD) * s;
    if (r.type === 0x1B) { C64.drawSpriteMC(ctx, ram.subarray(0xA580, 0xA580 + 63), x - 12, y - 11, 1, PAL[2], PAL[0], PAL[1], 1, 1); continue; }
    const q = g[r.type] || (g[r.type] = T.grow(ram, c, r.type));
    const gate = r.type === 7 || r.type >= 0x18 && r.type <= 0x1A;
    T.paint(ctx, q, gate ? 55 : 57, x, y + 9, gate ? 0.45 : 0.62);
  }
  const x = (L.end + AHEAD) * s, y = smooth(L.end + AHEAD);
  for (let k = -17; k < 17; k += 4) { ctx.fillStyle = (k + 17) / 4 & 1 ? '#000' : '#fff'; ctx.fillRect(x, y + k, 4, 4); ctx.fillStyle = (k + 17) / 4 & 1 ? '#fff' : '#000'; ctx.fillRect(x + 4, y + k, 4, 4); }
  return { width: w, height: H, y: smooth, L };
}
root.BuggyStrip = { draw: strip, H, width: (ram, c, leg, s) => Math.ceil((root.BuggyStage.course(ram, c)[leg].end + 110) * s) };

// ---- the stick: held to one side, and what it turns
S.stick = {
  title: 'The buggy and the road while the stick is held to one side', course: 0, at: 30, speed: 150, bare: true, hi: true,
  controls(v) {
    v.slider('Speed', { min: 10, max: 226, step: 4, value: 150, text: n => n + ' km/h' }, n => { this.speed = n; if (v.st) { v.st.setSpeed(n); v.st.auto = { speed: n }; } });
    const b = [['Hold left', 5], ['Hold right', 9]].map(([t, bits]) => { const x = v.button(t, () => {}); const on = e => { if (e) e.preventDefault(); v.touched = true; if (v.st) v.st.stick(bits); }, off = () => { if (v.st) v.st.stick(0); };
      x.addEventListener('pointerdown', on); for (const k of ['pointerup', 'pointercancel', 'pointerleave', 'blur']) x.addEventListener(k, off);
      x.addEventListener('keydown', e => { if (e.code === 'Space' || e.code === 'Enter') on(e); }); x.addEventListener('keyup', off); return x; });
    void b;
  },
  begin(st) { st.wrap('read_bend_stream', () => {}); st.wrap('count_down_clock', () => {}); st.auto = { speed: this.speed }; },
  after(st, v) {
    const { M } = st, d = M[N.stick_direction], names = ['sharp', 'normal', 'gentle', 'straight on', 'gentle', 'normal', 'sharp'];
    v.say('Direction <b>' + d + '</b> (' + names[d >> 1] + (d === 6 ? '' : d < 6 ? ' left' : ' right') + '). It moves on one step every <b>' + M[N.buggy_anim_rate] + '</b> frames.' + (d === 6 ? '' : ' Each pass the road\'s lines turn by <b>' + M[N.turn_rate] + '</b>.') + (M[N.edge_touch] ? ' The kerb has stopped the turn.' : ''));
  },
  draw(ctx, st) {
    const d = st.M[N.stick_direction];
    for (let i = 0; i < 7; i++) { ctx.fillStyle = '#000'; ctx.fillRect(108 + i * 15, 104, 13, 9); ctx.fillStyle = i === d >> 1 ? hot : '#5b5b66'; ctx.fillRect(109 + i * 15, 105, 11, 7); }
  },
};
})(typeof window !== 'undefined' ? window : globalThis);
