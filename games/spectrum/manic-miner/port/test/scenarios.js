'use strict';
// The scenarios: sessions that force what random play seldom reaches, each in the lockstep from
// the game's entry like the others (sessions.js). Willy is moved by writing his height and cell
// ($8068, $806C) into the game's memory and the port's alike at the start of a pass, where the
// game's own code then finds him: on each item in turn (draw_items takes it, 100 points), then, once
// the portal flashes, on the portal (NXSHEET: the cavern's flash, the air counted into the score,
// the next cavern), through all twenty caverns to the ending; on the Kong Beast's switches first,
// and into the solar beam. Nothing else is written.
const { randomPlayer, KEYS } = require('./plans.js');

const ITEMS = 0x8075, PORTAL_CELL = 0x80B0, WILLY_Y = 0x8068, WILLY_CELL = 0x806C;
// Willy's top-left cell at the attribute-buffer address a ($5C00-$5DFF): his height in half pixels
// is the cell's row x 16
function place(put, a) {
  const row = (a - 0x5C00) >> 5;
  put(WILLY_Y, row * 16);
  put(WILLY_CELL, a & 255); put(WILLY_CELL + 1, a >> 8);
  put(0x806B, 0); put(0x8069, 0);              // on the ground, the first frame of his walk
}
// The tour: every few passes Willy is put on the next item left; with none left, after a wait (the
// portal flashing, Eugene coming down), on the portal. In the Kong Beast's caverns the switches come
// first, Willy at row 0 beside each (the game looks for his top-left cell in the top row); in Solar Power Generator he stands in the beam for a while.
function tour({ seed = 1, every = 3, wait = 60, cheat = false } = {}) {
  const play = randomPlayer(seed);
  let lastPass = -1, step = 0, sheet = -1, since = 0, cleared = -1, home = 0, tries = 0, lastNomen = -1, deaths = 0;
  const plan = ctx => {
    // keys: ENTER at the title (randomPlayer's), nothing in play
    if (ctx.pass === 0 || ctx.M[0x845A]) return play(ctx);
    return { keys: play(ctx).keys.filter(k => k === KEYS.enter) };
  };
  const poke = ({ pass, M, put }) => {
    if (pass === lastPass) return;
    lastPass = pass;
    if (M[0x845A]) return;                     // the demo
    if (cheat && M[0x845D] !== 7) put(0x845D, 7);
    // a life lost restarts the cavern with its items: the next try takes them in another order
    const lost = lastNomen >= 0 && M[0x8457] < lastNomen;
    if (lost) tries++;
    if (M[0x8407] !== sheet) deaths = 0;
    if (lost) deaths++;
    if (M[0x8457] < 2) put(0x8457, 2);         // lives kept at two, so the tour goes on
    lastNomen = M[0x8457];
    if (M[0x8407] !== sheet || since === 0) { sheet = M[0x8407]; step = 0; cleared = -1; home = M[0x806D] << 8 | M[0x806C]; }
    // after four lives lost in one cavern, the items left are taken off the table (as the game
    // takes one, less the 100 points), so the tour reaches every cavern
    if (deaths >= 4) for (let a = ITEMS; M[a] !== 0xFF; a += 5) if (M[a]) put(a, 0);
    since++;
    if (since % every) return;
    const s = sheet;
    const extra = s === 7 || s === 11 ? [0x5C05, 0x5C11] : s === 18 ? [0x5C56, 0x5C56, 0x5C56] : [];
    if (step < extra.length) { place(put, extra[step++]); return; }
    const left = [];
    for (let a = ITEMS; M[a] !== 0xFF; a += 5) if (M[a]) left.push(M[a + 2] << 8 | M[a + 1]);
    if (left.length) { place(put, left[tries % left.length]); return; }
    if (cleared < 0) cleared = since;
    if (since - cleared < wait) { place(put, home); return; }
    place(put, M[PORTAL_CELL + 1] << 8 | M[PORTAL_CELL]);
  };
  // a new cavern (NEWSHT) starts the count again: the pass where the cavern number changes, or
  // where the lives drop
  const plan2 = plan;
  return { plan: plan2, poke: ctx => { if (ctx.M[0x8407] !== sheet) since = 0; return poke(ctx); } };
}

module.exports = { tour, place };
