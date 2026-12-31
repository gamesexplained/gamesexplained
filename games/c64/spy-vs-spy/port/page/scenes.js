// The scenes the demonstrations play, each a function that gives SpyStage.create its options
// (port/page/stage.js): the rooms laid out, the spies put in them, and the sticks moved. test_stage.js
// plays each to its end and checks what the page says happens in it.
(function (root) {
'use strict';
const S = root.SpyStage, { UP, DOWN, LEFT, RIGHT, FIRE } = S;
const GREY = 0x8F, BLUE = 0x86, GREEN = 0x85, RED = 0x0A, VIOLET = 0x04, LIGHT = 0x8D, SKY = 0x0E, YELLOW = 7;
const NOTHING = 0xFF;
// furniture by type (furniture_rec_lo), with the wall it stands at
const DESK = 10, HATSTAND = 14, CABINET = 5, TELEVISION = 13, BOOKCASE = 1, SHELF = 2, FIRSTAID = 11, BOARD = 9, WIRES = 6;
const REMEDY = { bomb: 0, spring: 1, water: 2, gun: 3 }, TRAP = { bomb: 4, spring: 5, water: 6, gun: 8 };

// a spy walks up to a piece of furniture at the back wall, or to the door on the right, and opens it
function* toBack(st, x, across) {
  yield* st.walk(x, across, 6);
  st.stick[x] = UP; yield* st.until(() => st.M[st.V.near + x], 120); st.stick[x] = 0; yield* st.wait(14);
}
function* toRight(st, x, depth, far = 14) {
  yield* st.walk(x, far, depth, true);
  st.stick[x] = RIGHT; yield* st.until(() => st.M[st.V.near + x], 160); st.stick[x] = 0; yield* st.wait(14);
}
function* open(st, x) { st.stick[x] = FIRE; yield* st.until(() => st.M[st.V.fire + x] === 0 || st.M[st.V.action + x], 40); yield* st.wait(4); st.stick[x] = 0; yield* st.wait(10); }

// A trap somebody set, and the white spy who opens it, empty-handed or with its remedy
function trap(kind, safe) {
  const door = kind === 'water' || kind === 'gun';
  return {
    level: 1, seed: 5,
    setup(st) {
      const { M, V } = st;
      st.noItems();
      if (kind === 'guard') M[V.exit_room] = 0;
      st.room(0, { colour: GREY, furniture: [{ wall: 'left', type: BOOKCASE, at: 8 }, { wall: 'back', type: DESK, at: -7, contents: 0, trap: door || kind === 'guard' ? 0 : TRAP[kind] }],
        doors: kind === 'guard' ? [{ slot: 2, to: 0, at: 2 }, { slot: 0, to: 2, at: 2 }] : [{ slot: 1, to: 2, at: 1, trap: door ? TRAP[kind] : 0 }] });
      st.room(1, { colour: VIOLET, furniture: [{ wall: 'back', type: TELEVISION, at: 5 }, { wall: 'right', type: WIRES, at: 7 }], doors: [{ slot: 0, to: 3, at: 1 }] });
      st.spies({ room: 0, across: kind === 'guard' ? -6 : -14, depth: 16, facing: 0, held: safe ? REMEDY[kind] : NOTHING }, { room: 1, across: -4, depth: 15, facing: 1 });
      st.data.score = st.score(0); st.data.clock = st.seconds(0);
    },
    *script(st) {
      yield* st.wait(30);
      if (kind === 'guard') { yield* toBack(st, 0, 11); } else if (door) yield* toRight(st, 0, 11); else yield* toBack(st, 0, -2);
      st.data.opened = true;
      yield* open(st, 0);
      if (door && safe) { st.stick[0] = RIGHT; yield* st.until(() => st.M[st.V.room] !== 0, 160); st.stick[0] = 0; }
      yield* st.wait(60);
      yield* st.until(() => !st.M[st.V.action] && !st.M[st.V.stun] && !st.owes(0), 1500);
      yield* st.wait(40);
      st.data.done = true;
    },
  };
}
// The two spies in one room, the white one moved by the page or by script; foe: 0 a spy who stands still,
// 1-5 the computer at that IQ
function club(foe, way) {
  return {
    level: 1, seed: 7, players: foe ? 1 : 2, iq: foe || 1,
    setup(st) {
      st.noItems();
      st.room(0, { colour: GREEN, furniture: [{ wall: 'back', type: HATSTAND, at: -7 }], doors: [{ slot: 0, to: 2, at: 2 }] });
      st.spies({ room: 0, across: -6, depth: 14, facing: 0 }, { room: 0, across: foe ? 14 : 3, depth: 14, facing: 2 });
    },
    script: way ? function* (st) { yield* st.wait(20); yield* close(st, way); yield* swing(st, 0, way, () => st.M[st.V.action + 1] || st.M[st.V.stun + 1]); yield* st.wait(260); st.data.done = true; } : null,
  };
}
// fire held and the stick thrown from side to side, or up and down, until done
function* swing(st, x, way, done) {
  const [a, b] = way === 'jab' ? [LEFT, RIGHT] : [UP, DOWN];
  st.stick[x] = FIRE; yield* st.wait(9);
  for (let i = 0; !done() && i < 200; i++) { st.stick[x] = FIRE | (i & 1 ? b : a); yield* st.wait(11); }
  st.stick[x] = 0;
}
// the white spy walks up to within reach of the black one for that swing
function* close(st, way) {
  const { M, V, T } = st, sg = v => (v & 0x80 ? v - 256 : v);
  for (let i = 0; i < 400 && !(M[V.host] & 0x80); i++) {
    const gap = sg(M[V.across + 1]) - sg(M[V.across]), dz = M[V.depth + 1] - M[V.depth], reach = M[T.club_reach + (M[V.depth] >> 1 & 0xFE | (way === 'jab' ? 1 : 0))];
    if (Math.abs(dz) > 1) st.stick[0] = dz > 0 ? DOWN : UP; else if (Math.abs(gap) > reach) st.stick[0] = gap > 0 ? RIGHT : LEFT; else break;
    yield;
  }
  st.stick[0] = 0; yield* st.wait(6);
}
// The white spy walks up and down a furnished room, before and behind nothing but floor
function stroll() {
  return {
    level: 1, seed: 5,
    setup(st) {
      st.noItems();
      st.room(0, { colour: GREY, furniture: [{ wall: 'left', type: BOOKCASE, at: 8 }, { wall: 'back', type: HATSTAND, at: 7 }, { wall: 'right', type: CABINET, at: 7 }], doors: [{ slot: 2, to: 2, at: 0 }] });
      st.spies({ room: 0, across: -14, depth: 10, facing: 0 }, { room: 1, across: 0 });
    },
    *script(st) { for (;;) { yield* st.walk(0, 13, 8); yield* st.walk(0, 13, 20); yield* st.walk(0, -14, 20); yield* st.walk(0, -14, 9); } },
  };
}
// The white spy at the airport's door with all four items in his briefcase
function airport(score, seconds) {
  return {
    level: 1, seed: 5,
    setup(st) {
      const { M, V } = st;
      st.noItems(); M[V.exit_room] = 0;
      st.room(0, { colour: BLUE, furniture: [{ wall: 'left', type: SHELF, at: 7 }], doors: [{ slot: 2, to: 0, at: 1 }, { slot: 1, to: 2, at: 2 }] });
      st.room(1, { colour: VIOLET, furniture: [{ wall: 'back', type: TELEVISION, at: 5 }], doors: [{ slot: 0, to: 3, at: 1 }] });
      st.spies({ room: 0, across: -10, depth: 15, facing: 0, held: 0x0A }, { room: 1, across: -4, depth: 15 });
      for (let i = 0; i < 5; i++) M[V.item_place + i] = 0x80;
      for (let i = 1; i < 5; i++) M[V.in_case + i] = 1;
      M[V.items] = 15;
      st.setScore(0, score); st.setClock(0, seconds); st.setClock(1, seconds);
    },
    *script(st) {
      yield* st.wait(20); yield* toBack(st, 0, 5); yield* open(st, 0);
      st.stick[0] = UP; yield* st.until(() => st.M[st.V.airport], 200); st.stick[0] = 0;
      yield* st.until(() => st.ended || (st.M[st.V.by_computer] === 0 && st.M[st.V.airport]), 6000);
      st.data.done = true;
    },
  };
}
// A spy with the briefcase walks in on one who holds the key: both put down what they hold
function meet() {
  return {
    level: 1, seed: 11,
    setup(st) {
      const { M, V } = st;
      st.noItems();
      st.room(0, { colour: GREY, furniture: [{ wall: 'left', type: BOOKCASE, at: 8 }], doors: [{ slot: 1, to: 1, at: 1 }] });
      st.room(1, { colour: BLUE, furniture: [{ wall: 'back', type: DESK, at: -7, contents: 0 }, { wall: 'right', type: CABINET, at: 7, contents: 0 }], doors: [{ slot: 0, to: 0, at: 1 }] });
      st.spies({ room: 0, across: 2, depth: 14, facing: 0, held: 0x0A }, { room: 1, across: 6, depth: 16, facing: 1, held: 0x0B });
      M[V.item_place] = 0x80; M[V.item_place + 1] = 0x81; M[V.items + 1] = 1;
    },
    *script(st) {
      yield* st.wait(40); yield* toRight(st, 0, 11); yield* open(st, 0);
      st.stick[0] = RIGHT; yield* st.until(() => st.M[st.V.room] === 1, 200); yield* st.wait(50); st.stick[0] = 0;
      yield* st.wait(200); st.data.done = true;
    },
  };
}
// The white spy asks his trapulator for a bomb, with n traps set already
function limit(n) {
  return {
    level: 1, seed: 5,
    setup(st) { st.noItems(); plain(st); st.M[st.V.traps] = n; },
    *script(st) { yield* st.wait(20); yield* st.trapulator(0, 0); st.data.got = st.M[st.V.held]; yield* st.wait(120); st.data.done = true; },
  };
}
// two rooms with nothing in the way, a spy in each
function plain(st, a = {}, b = {}) {
  st.room(0, { colour: GREY, furniture: [{ wall: 'left', type: BOOKCASE, at: 8 }, { wall: 'back', type: TELEVISION, at: 5 }], doors: [{ slot: 1, to: 2, at: 2 }] });
  st.room(1, { colour: VIOLET, furniture: [{ wall: 'back', type: FIRSTAID, at: 5 }, { wall: 'right', type: WIRES, at: 7 }], doors: [{ slot: 0, to: 3, at: 1 }] });
  st.spies(Object.assign({ room: 0, across: -4, depth: 14 }, a), Object.assign({ room: 1, across: -4, depth: 15 }, b));
}
// A time bomb lit in the white spy's room, and the white spy who stays, or walks out and comes back
function timebomb(stay) {
  return {
    level: 1, seed: 5,
    setup(st) {
      st.noItems(); plain(st, { across: 6 });
      st.room(2, { colour: GREEN, furniture: [{ wall: 'back', type: HATSTAND, at: 5 }], doors: [{ slot: 0, to: 0, at: 2, open: true }] });
      st.data.score = st.score(0);
    },
    *script(st) {
      const { M, V } = st;
      yield* st.wait(20); yield* st.trapulator(0, 3); st.data.lit = true;
      if (stay) { yield* st.walk(0, -8, 15); yield* st.until(() => M[V.action] || !M[V.fuse], 1500); yield* st.wait(330); } else {
        st.stick[0] = 0; yield* st.walk(0, 14, 20, true);
        st.stick[0] = RIGHT; yield* st.until(() => M[V.room] === 2, 300); st.stick[0] = 0;
        yield* st.walk(0, -4, 15);
        yield* st.until(() => !M[V.fuse], 1500); yield* st.wait(30);
        yield* st.walk(0, -14, 17, true); st.stick[0] = LEFT; yield* st.until(() => M[V.room] === 0, 300); yield* st.wait(50); st.stick[0] = 0; yield* st.wait(60);
      }
      st.data.done = true;
    },
  };
}
// The computer's spy with nothing better to do than look at the map
function lookAtMap() {
  return { level: 1, seed: 5, players: 1, iq: 5, setup(st) { st.spies({ room: 4, across: -3 }, { room: 2, across: -3 }); },
    *script(st) { const { M, V } = st; yield* st.until(() => M[V.on_map + 1], 900); st.data.seen = true; yield* st.until(() => !M[V.on_map + 1], 900); yield* st.wait(150); st.data.done = true; } };
}
// Three items packed, and the white spy holding the fourth
function hide(iq) {
  return {
    level: 1, seed: 3, players: 1, iq,
    setup(st) {
      const { M, V } = st;
      st.noItems();
      st.room(0, { colour: GREY, furniture: [{ wall: 'back', type: DESK, at: 2, contents: 0 }], doors: [{ slot: 1, to: 1, at: 1 }, { slot: 0, to: 2, at: 1 }] });
      M[V.exit_room] = 2;
      st.room(2, { colour: GREEN, furniture: [{ wall: 'left', type: SHELF, at: 7 }], doors: [{ slot: 1, to: 0, at: 1 }, { slot: 2, to: 2, at: 1 }] });
      st.room(1, { colour: BLUE, furniture: [{ wall: 'back', type: TELEVISION, at: 2, contents: 0 }], doors: [{ slot: 0, to: 0, at: 1 }] });
      st.spies({ room: 0, across: -8, depth: 14, facing: 1, held: 0x0E }, { room: 1, across: 4, depth: 14, facing: 1, held: 0x0A });
      M[V.item_place + 4] = 0x80; M[V.items] = 8; M[V.items + 1] = 7;
      for (const i of [0, 1, 2, 3]) { M[V.item_place + i] = 0x81; if (i) M[V.in_case + i] = 1; }
    },
  };
}
// The computer's spy on his way to the items, a bucket of water over a door between. way: 'none', the
// trapped door is the only way; 'equal', another way through as many doors; 'longer', one with two more.
// near: whether the hat stand with the umbrella is in the room he starts in. The map is for the page
const PLANS = {
  none: { black: 0, goal: 1, trap: [0, 1], doors: [[0, 1, 1]], at: { 0: [0, 0], 1: [0, 1] } },
  equal: { black: 0, goal: 2, trap: [0, 3], doors: [[0, 1, 3], [3, 3, 2], [0, 3, 1], [1, 1, 2]], at: { 0: [0, 0], 3: [0, 1], 1: [1, 0], 2: [1, 1] } },
  longer: { black: 0, goal: 1, trap: [0, 1], doors: [[0, 1, 1], [0, 3, 3], [3, 1, 2], [2, 2, 1]], at: { 0: [0, 0], 1: [0, 1], 3: [1, 0], 2: [1, 1] } },
};
const COLOURS = [BLUE, GREEN, GREY, SKY, RED, YELLOW];
function dilemma(way, near) {
  const plan = PLANS[way];
  return {
    level: 1, seed: 2, players: 1, iq: 5, show: true,
    setup(st) {
      const { M, V } = st;
      for (let r = 0; r < 6; r++) {
        const f = r === plan.goal ? { wall: 'back', type: DESK, at: 6, contents: 0 } : r === plan.black && near ? { wall: 'back', type: HATSTAND, at: -14 } : { wall: 'back', type: BOARD, at: -7, contents: 0 };
        st.room(r, { colour: COLOURS[r], furniture: [f], doors: [] });
      }
      const at = [];
      for (const [a, slot, b] of plan.doors) { const q = { slot, to: b, at: 1, trap: a === plan.trap[0] && b === plan.trap[1] ? TRAP.water : 0 }; (at[a] = at[a] || []).push(q); (at[b] = at[b] || []).push({ slot: [1, 0, 3, 2][slot], to: a, at: 1, trap: q.trap }); }
      for (let r = 0; r < 6; r++) if (at[r]) st.room(r, { doors: at[r] });
      for (let i = 0; i < 5; i++) { M[V.item_room + i] = plan.goal; M[V.item_place + i] = 0; }
      M[V.exit_room] = 5;
      st.spies({ room: 5, across: -6, depth: 14 }, { room: plan.black, across: -6, depth: 15, facing: 0 });
      st.data.plan = plan;
    },
    *script(st) {
      const { M, V } = st;
      yield* st.until(() => M[V.room + 1] === plan.goal || M[V.action + 1], 2500);
      st.data.end = M[V.action + 1] ? 'through' : st.score(1) > 0 ? 'remedy' : 'round'; yield* st.until(() => !M[V.action + 1], 900); yield* st.wait(150); st.data.done = true;
    },
  };
}
// What the stick does, one thing at a time: st.data.say tells it as it goes
function lesson(what) {
  if (what === 'club') { const o = club(0, 'jab'); o.script = function* (st) { st.data.say = 'Both spies in one room. Hold fire to raise the club.'; st.stick[0] = FIRE; yield* st.wait(60); yield* close(st, 'over'); st.data.say = 'With fire held, throw the stick up and down for his head.'; for (let i = 0; i < 6; i++) { st.stick[0] = FIRE | (i & 1 ? DOWN : UP); yield* st.wait(18); } st.data.say = 'Or from side to side for a jab, from closer in.'; st.stick[0] = 0; yield* st.wait(16); yield* close(st, 'jab'); st.stick[0] = FIRE; yield* st.wait(10); for (let i = 0; i < 6; i++) { st.stick[0] = FIRE | (i & 1 ? RIGHT : LEFT); yield* st.wait(18); } st.stick[0] = 0; yield* st.wait(60); st.data.done = true; }; return o; }
  return {
    level: 1, seed: 5,
    setup(st) {
      st.noItems(); plain(st, { across: -8, depth: 15 });
      st.room(0, { colour: GREY, furniture: [{ wall: 'left', type: BOOKCASE, at: 8 }, { wall: 'back', type: DESK, at: -7, contents: 0 }], doors: [{ slot: 1, to: 2, at: 1 }] });
      st.room(2, { colour: GREEN, furniture: [{ wall: 'back', type: HATSTAND, at: 5 }] });
      if (what === 'search') { st.M[st.V.item_room + 3] = 0; st.M[st.V.item_place + 3] = 1; }
      st.spies({ room: 0, across: -8, depth: 15 }, { room: 1, across: -4, depth: 15 });
    },
    *script(st) {
      const { M, V } = st, say = t => { st.data.say = t; };
      yield* st.wait(20);
      if (what === 'walk') {
        for (const [b, t] of [[RIGHT, 'Right and left walk across the room.'], [UP, 'Up walks to the back wall.'], [LEFT, 'Right and left walk across the room.'], [DOWN, 'Down walks to the front.']]) { say(t); st.stick[0] = b; yield* st.wait(b === UP || b === DOWN ? 60 : 80); st.stick[0] = 0; yield* st.wait(10); }
      } else if (what === 'door') {
        say('Walk up to the door until the room flashes.'); yield* toRight(st, 0, 11); say('Fire opens it.'); yield* open(st, 0); yield* st.wait(20); say('Then walk through.'); st.stick[0] = RIGHT; yield* st.until(() => M[V.room] !== 0, 200); yield* st.wait(50); st.stick[0] = 0;
      } else if (what === 'search') {
        say('Walk up to the desk until the room flashes.'); yield* toBack(st, 0, -2); say('Fire searches it.'); yield* open(st, 0); say('He has the key. Its light is on under the buttons.'); yield* st.wait(110); say('Fire again puts it back.'); yield* open(st, 0); yield* st.wait(60);
      } else {
        say('Away from everything, with empty hands, press fire twice. The trapulator opens.'); yield* st.press(0, FIRE); yield* st.press(0, FIRE); yield* st.until(() => M[V.trapulator] === 0x82, 200); yield* st.wait(30);
        say(what === 'trap' ? 'The stick moves the arrow, and fire presses the button. The first one is the bomb.' : 'The stick moves the arrow: down and right to the time bomb.');
        yield* st.trapulator(0, what === 'trap' ? 0 : 3);
        if (what === 'trap') { say('He has a bomb in his hand. Walk up to the desk.'); yield* toBack(st, 0, -2); say('Fire hides it there, for 10 seconds and 30 points.'); yield* open(st, 0); yield* st.wait(120); } else { say('It is ticking. Now leave.'); yield* toRight(st, 0, 11); yield* open(st, 0); st.stick[0] = RIGHT; yield* st.until(() => M[V.room] !== 0, 200); yield* st.wait(40); st.stick[0] = 0; }
      }
      yield* st.wait(60); st.data.done = true;
    },
  };
}
// A moment of play for each sound effect, by its number; the page lights each effect as the game starts it.
// The fifth is never started, so it has none
function moment(n) {
  if (n === 8) return trap('bomb', false); if (n === 9) return trap('gun', false); if (n === 12) return trap('water', false); if (n === 13) return trap('spring', false); if (n === 11) return limit(11);
  if (n === 18 || n === 19) return timebomb(true);
  if (n === 14) { const o = club(0); o.setup = st => { club(0).setup(st); st.spies({ room: 0, across: -16, depth: 14, facing: 0 }, { room: 0, across: 12, depth: 14, facing: 2 }); }; o.script = function* (st) { yield* st.wait(20); let i = 0; yield* swing(st, 0, 'over', () => ++i > 14); st.data.done = true; }; return o; }
  if (n === 15 || n === 16) return club(0, 'over');
  const o = {
    level: 1, seed: 5,
    setup(st) {
      const { M, V } = st;
      st.noItems();
      st.room(0, { colour: GREY, furniture: [{ wall: 'left', type: BOOKCASE, at: 8 }, { wall: 'back', type: DESK, at: -7, contents: 0 }], doors: [{ slot: 1, to: 2, at: 1 }] });
      st.room(1, { colour: VIOLET, furniture: [{ wall: 'back', type: TELEVISION, at: 5 }], doors: [{ slot: 0, to: 3, at: 1 }] });
      st.room(2, { colour: GREEN, furniture: [{ wall: 'back', type: HATSTAND, at: 5 }] });
      if (n === 4) { M[V.item_room + 2] = 0; M[V.item_place + 2] = 1; }
      st.spies({ room: 0, across: -10, depth: 15, held: n === 10 ? 7 : NOTHING }, { room: 1, across: -4, depth: 15 });
      if (n === 7) st.setClock(0, 95);
    },
    *script(st) {
      yield* st.wait(20);
      if (n === 1) { yield* st.walk(0, 14, 18); yield* st.walk(0, -10, 18); }
      if (n === 2) { yield* toRight(st, 0, 11); yield* open(st, 0); yield* st.wait(30); yield* open(st, 0); }
      if (n === 3 || n === 4) { yield* toBack(st, 0, -2); yield* open(st, 0); yield* st.wait(30); }
      if (n === 6) for (let i = 0; i < 2; i++) { yield* toBack(st, 0, -2); yield* st.walk(0, -2, 14); }
      if (n === 7) yield* st.wait(420);
      if (n === 10) { yield* toBack(st, 0, -2); yield* open(st, 0); yield* st.walk(0, 10, 14); yield* st.walk(0, 2, 19); }
      if (n === 17) { yield* st.press(0, FIRE); yield* st.press(0, FIRE); yield* st.trapulator(0, 0); yield* toBack(st, 0, -2); yield* open(st, 0); yield* st.wait(120); }
      yield* st.wait(70); st.data.done = true;
    },
  };
  return o;
}
root.SpyScenes = { moment, lesson, dilemma, PLANS, trap, club, swing, close, stroll, airport, meet, limit, plain, timebomb, lookAtMap, hide, toBack, toRight, open, TRAP, REMEDY, GREY, BLUE, GREEN, RED, VIOLET, LIGHT, SKY, YELLOW, NOTHING, DESK, HATSTAND, CABINET, TELEVISION, BOOKCASE, SHELF, FIRSTAID, WIRES };
})(typeof window !== 'undefined' ? window : globalThis);
