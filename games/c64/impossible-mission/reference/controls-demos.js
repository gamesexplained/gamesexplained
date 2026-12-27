/* controls-demos */
// The Controls tab's live places and its RESTORE key, on mission-scene.js. Exposes missionControls
// for the page's browser check.
(function () {
  'use strict';
  const S = globalThis.MissionScene, $ = (id) => document.getElementById(id), { UP, DOWN, LEFT, RIGHT, FIRE } = S, out = globalThis.missionControls = {};
  const STILL = 16;                                                   // the behaviour that only watches him
  const PLACES = {
    room: { name: 'In a room', room: 0x1C, x: 215, y: 214, keys: [[LEFT | RIGHT, '← →', 'He walks'], [FIRE, 'Fire', 'He somersaults'], [UP, '↑', 'He searches, if he stands in front of something'], [DOWN, '↓', 'Nothing']], say: 'He stands on open floor. Two pieces of furniture and two terminals are close by.' },
    search: { name: 'Searching', room: 0x1C, x: 112, y: 174, keys: [[UP, '↑', 'He searches for as long as you hold it'], [LEFT | RIGHT | DOWN, '← → ↓', 'Nothing, while up is held'], [FIRE, 'Fire', 'Nothing, while up is held']], say: 'He stands at a bookcase. Let go before the bar runs out, and push up again.' },
    platform: { name: 'On a lifting platform', room: 0x1C, x: 62, y: 74, keys: [[UP, '↑', 'The platform goes up one stop'], [DOWN, '↓', 'The platform goes down one stop'], [LEFT | RIGHT, '← →', 'He walks off it'], [FIRE, 'Fire', 'He somersaults']], say: 'He stands on the striped platform. It has a stop at each floor.' },
    terminal: { name: 'At a terminal', room: 0x1C, x: 50, y: 214, auto: UP, keys: [[UP | DOWN, '↑ ↓', 'The pointer moves, once for each push'], [FIRE, 'Fire', 'Carries out the choice'], [LEFT | RIGHT, '← →', 'Nothing']], say: 'He has three passwords of each kind to spend.' },
    lift: { name: 'In the lift', place: 'lift', keys: [[UP | DOWN, '↑ ↓', 'The lift runs to the next corridor'], [LEFT | RIGHT, '← →', 'He walks out into the corridor'], [FIRE, 'Fire', 'The pocket computer opens; from a run, he somersaults']], say: 'Up and down work only while he stands in the car.' },
    computer: { name: 'The pocket computer', place: 'lift', auto: FIRE, keys: [[UP | DOWN | LEFT | RIGHT, '← → ↑ ↓', 'The hand moves'], [FIRE, 'Fire', 'Presses the key under the hand']], say: 'The key at the left of the middle row switches the computer off.' },
    code: { name: 'A code room', room: 0x11, x: 172, y: 214, auto: UP, keys: [[UP | DOWN | LEFT | RIGHT, '← → ↑ ↓', 'The hand moves'], [FIRE, 'Fire', 'Presses the square under the hand']], say: 'Squares light up with a note each. Press them from the lowest note to the highest.' },
  };

  function places(kit) {
    const o = { scale: 3, drag: false, ready(t) { const p = PLACES[out.now]; if (p.x) t.stand(p.x, p.y); t.auto = p.auto ? 8 : 0; }, scripts: null,
      setup(t) { t.M[0x3439] = t.M[0x3446] = 0x83; },
      before(t) {
        const p = PLACES[out.now];
        if (t.auto > 0) { t.auto--; if (t.auto) t.held |= p.auto; else t.held &= ~p.auto; }
      },
      tick(t) { const j = t.auto > 0 ? 0 : t.held | t.pad; if (j !== t.lit) { t.lit = j; for (const r of rows) r.el.classList.toggle('on', !!(j & r.bits)); } } };
    let rows = [];
    const buttons = {};
    let s = null;
    function go(id) {
      const p = PLACES[id];
      out.now = id;
      o.place = p.place || 'room'; o.room = p.room; o.side = 0; o.scripts = p.room === 0x1C ? [STILL, STILL, STILL, STILL].map((n) => kit.D.ram[0x2212 + n]) : null;
      for (const [k, b] of Object.entries(buttons)) b.setAttribute('aria-pressed', String(k === id));
      $('cp-name').textContent = p.name; $('cp-say').textContent = p.say;
      const T = $('cp-keys'); T.textContent = '';
      rows = p.keys.map(([bits, key, what]) => { const tr = T.insertRow(); tr.insertCell().textContent = key; tr.insertCell().textContent = what; return { bits, el: tr }; });
      if (s) { s.held = s.pad = 0; s.lit = 0; s.start(); }
    }
    for (const [k, p] of Object.entries(PLACES)) { const b = document.createElement('button'); b.type = 'button'; b.textContent = p.name; b.onclick = () => go(k); $('cp-pick').append(b); buttons[k] = b; }
    go('room');
    s = kit.scene($('cp-cv'), o);
    S.stick($('cp-stick'), s); S.sound($('cp-sound'), s);
    out.places = { s, go };
  }

  function restore(kit) {
    let long = 1;
    const s = kit.scene($('rs-cv'), { place: 'lift', crop: [0, 0, 384, 272], scale: 2, keys: false,
      tick(t) {
        const left = t.line ? Math.max(0, 1 - (t.play.clock - t.line.at) / 101 / t.line.levels.length) : 0;
        t.talking = left > 0;
        $('rs-left').style.width = (100 * left).toFixed(1) + '%';
        if (t.note > 0) { t.note--; return; }
        const text = t.talking ? 'Elvin is speaking. The bar shows how much of the line is left.' : 'Elvin is silent, and RESTORE will start a new game.';
        if ($('rs-say').textContent !== text) $('rs-say').textContent = text;
      } });
    $('rs-key').onclick = () => {
      if (s.talking) { s.note = 60; $('rs-say').textContent = 'He is still speaking, so nothing happens.'; out.refused = (out.refused || 0) + 1; return; }
      s.play.restore(); s.note = 60; out.restored = (out.restored || 0) + 1;
      $('rs-say').textContent = 'The mission is over. The game carves a new map, and Elvin greets the next visitor.';
    };
    $('rs-speak').onclick = () => { if (!s.talking) s.play.P.speak(long = long === 1 ? 3 : 1); };
    s.play.start(s.play.P.play());
    S.sound($('rs-sound'), s);
    out.restore = s;
  }

  S.page().then((kit) => { S.each([places, restore], kit); out.ready = true; }).catch(S.fail);
})();
