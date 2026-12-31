// The demonstrations of Controls, Map, Graphics and Sound, each a scene for page/view.js.
// ../../test_stages.js plays them in node and holds each to what the page says of it.
(function (root) {
'use strict';
const S = root.PFScenes = root.PFScenes || {};
const LEFT = 4, RIGHT = 8, UP = 1, DOWN = 2, FIRE = 16;

// ---- Controls: what each direction does where Harry is
S.PLACES = [
  { name: 'On a floor', at: { col: 0, row: 3, x: 0x50 }, script: n => (n > 30 && n < 90 ? RIGHT : n > 110 && n < 114 ? FIRE : n > 170 && n < 230 ? LEFT : n > 236 && n < 240 ? LEFT | FIRE : 0) },
  { name: 'At a ladder', at: { col: 3, row: 8, x: 0x56, state: 28, h: 0 }, script: n => (n < 130 ? DOWN : n < 270 ? UP : 0) },
  { name: 'In the river', at: { col: 3, row: 28, x: 0x40, h: 0x20, state: 8 }, script: n => (n > 20 && n < 100 ? RIGHT : n > 100 && n < 160 ? DOWN : n > 200 && n < 280 ? LEFT : 0) },
  { name: 'On a balloon', at: { col: 4, row: 22, x: 0x50, h: 0x10, state: 18 }, script: n => (n < 60 ? 0 : n < 120 ? UP : n < 180 ? DOWN : n < 230 ? RIGHT : n < 290 ? LEFT : 0) },
];
const DOES = {
  floor: { 4: 'walk left', 8: 'walk right', 16: 'jump', 1: 'only at a ladder', 2: 'only at a ladder' },
  ladder: { 1: 'climb', 2: 'climb down', 4: 'at its top or foot, step off', 8: 'at its top or foot, step off', 16: 'nothing' },
  water: { 4: 'swim left', 8: 'swim right', 2: 'sink', 1: 'under a ladder, climb out', 16: 'nothing' },
  balloon: { 1: 'rise at full speed', 2: 'rise at a quarter of it', 4: 'drift left', 8: 'drift right', 16: 'nothing' },
};
for (const [k, t] of [['air', 'nothing until he lands'], ['hit', 'nothing until he is home']]) DOES[k] = { 1: t, 2: t, 4: t, 8: t, 16: t };
S.does = s => DOES[s < 2 || s === 4 || s === 5 ? 'floor' : s === 8 || s === 9 ? 'water' : s === 18 || s === 19 ? 'balloon' : s === 25 || s >= 28 ? 'ladder' : s === 24 ? 'hit' : 'air'];
S.controls = {
  title: 'Harry doing what the joystick beside him says', size: [320, 144], calm: true, world: false, pick: 0, col: 0, row: 3, x: 0x50, again: false,
  controls(v) { v.choice(S.PLACES.map(p => p.name), 0, i => { this.pick = i; v.restart(Object.assign({ h: 0, state: 0 }, S.PLACES[i].at)); }); },
  script(st) { return S.PLACES[this.pick].script(st.frames % 320); },
  after(st, v) { if (this.onstick) this.onstick(st.held, S.does(st.harry().state)); },
  back(st) { const s = st.harry().state, p = this.pick; return (p === 3 && s !== 18 && s !== 19) || (p === 2 && s < 2) ? true : false; },
};
S.keys = {
  title: 'The game\'s screen, with the three keys it knows', screen: true, col: 0, row: 5, x: 0x30, again: false, cross: [0, 0],
  controls(v) {
    const tap = key => () => { v.st.tap = key; v.st.tapped = 6; };
    v.button('F1', tap('F1')); v.button('RUN/STOP', tap('STOP')); v.button('RESTORE', () => { v.st.cold(); v.st.pressed = true; });
  },
  tick(st) { st.keys = st.tapped ? [st.tap] : []; if (st.tapped) st.tapped--; },
  script(st) { return 0; },
  after(st, v) { const M = st.M; v.say(M[2] !== 0x80 ? 'No game is under way. F1 starts one.' : M[0x4B] & 0x80 ? 'Paused. RUN/STOP again, or any push of the stick, goes on.' : 'A game under way.'); },
};

// ---- Map: a place the reader picked
S.visit = {
  title: 'Harry in the part of the cavern picked on the map', size: [480, 176], col: 0, row: 0, x: 0x40, cross: [0, 0], again: false,
  begin(st, v) { this.where = ''; },
  after(st, v) {
    const a = st.harry(), t = 'Screen ' + (a.col + 1) + ', band ' + a.row + '. Score <b>' + S.num(st.score()) + '</b>.';
    if (t !== this.where) { this.where = t; v.say(t); }
  },
};

// ---- Graphics: the credits as they are written
S.credits = {
  title: 'The bottom of the attract screen, where the credits are written over one another', screen: true, crop: [48, 203, 112, 28], steer: false, sound: false, again: false, scale: 8,
  begin(st) { st.cold(); for (let i = 0; i < 60; i++) st.rt.runFrame(); },
};

// ---- Sound: the event behind each effect
S.EVENTS = [
  { say: 'He jumps.', at: { col: 0, row: 3, x: 0x40 }, script: n => (n < 5 ? FIRE : 0) },
  { say: 'He picks up a gold bar.', at: { col: 0, row: 5, x: 0x18 }, script: n => (n < 90 ? RIGHT : 0) },
  { say: 'The balloon reaches the top of the shaft and bursts.', at: { col: 4, row: 6, x: 0x50, h: 0, state: 18 }, script: () => UP },
  { say: 'He falls onto a floor and loses 100 points.', at: { col: 0, row: 3, x: 0x40, h: 0x18, state: 14 }, script: () => 0 },
  { say: 'He touches a cross he was not using.', at: { col: 3, row: 7, x: 0x18, cross: [0, 0] }, script: n => (n < 90 ? RIGHT : 0) },
];
S.event = {
  title: 'What happens in the game when the effect plays', size: [320, 112], steer: false, sound: false, again: false, calm: true, world: false, pick: 0, col: 0, row: 3, x: 0x40, cross: [0, 0],
  play(v, i) { this.pick = i; v.moved = true; v.restart(Object.assign({ h: 0, state: 0, cross: [0, 0] }, S.EVENTS[i].at)); v.say(S.EVENTS[i].say); },
  begin(st) { st.heard = []; const play = st.P.play_sfx; st.P.play_sfx = a => { st.heard.push([a, st.frames]); play(a); }; },
  script(st) { return S.EVENTS[this.pick].script(st.frames); },
};
// and what plays each tune
S.MOMENTS = [
  { say: 'A treasure starts the opening tune.', at: { col: 1, row: 14, x: 0x40, cross: [0, 13] }, script: n => (n < 50 ? RIGHT : 0), again: 260 },
  { say: 'The tune of ordinary play.', at: { col: 0, row: 3, x: 0x40 }, script: n => { const k = n % 300; return k < 110 ? RIGHT | (k > 40 && k < 44 ? FIRE : 0) : k > 150 && k < 260 ? LEFT | (k > 200 && k < 204 ? FIRE : 0) : 0; } },
  { say: 'Harry floating home.', at: { col: 2, row: 20, x: 0x50, state: 24, cross: [3, 7] }, script: () => 0, again: 760 },
  { say: 'Harry on the balloon.', at: { col: 4, row: 25, x: 0x50, h: 0x10, state: 18, cross: [3, 7] }, script: n => (n % 200 < 70 ? RIGHT : n % 200 < 140 ? LEFT : 0), again: 900 },
];
S.moment = {
  title: 'What is happening in the game when the tune plays', size: [320, 112], steer: false, sound: false, again: false, calm: true, world: false, pick: 1, col: 0, row: 3, x: 0x40, cross: [0, 0],
  play(v, i) { this.pick = i; v.moved = true; v.restart(Object.assign({ h: 0, state: 0, cross: [0, 0] }, S.MOMENTS[i].at)); v.say(S.MOMENTS[i].say); },
  script(st) { return S.MOMENTS[this.pick].script(st.frames); },
  after(st, v) { const m = S.MOMENTS[this.pick]; if (m.again && st.frames > m.again) this.play(v, this.pick); },
};
})(typeof window !== 'undefined' ? window : globalThis);
