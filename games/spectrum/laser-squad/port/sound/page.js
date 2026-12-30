// The Sound tab (../../sound.html): its effects are sound's writes to port $FE at the T-states its
// loops take, from the Play tab's port, checked against the game's own code (port/test), on the
// memory the page carries (page/pages.js), and played by the site's model of the beeper
// (site/lib/ay.js).
(function () {
'use strict';
const L = LSPages, M = L.M, P = L.P, $ = L.$, hex = L.hex;

// ---- 2. The sound effects: sound(A), its writes to the beeper caught with their T-states
(function () {
  const box = $('hw-fx'), cv = $('hw-wave'), g = cv.getContext('2d'), out = $('hw-fx-out');
  // what plays each effect, from the code (the listing's soundEffects, $B531)
  const USE = ['a key or fire answered, at the menus and the waits', 'the mark moved in a list, and an object sold',
    'a choice taken from a list, and an object bought', 'a step, a blow in close combat and a unit hit by a shot',
    'an action finished', 'a menu line chosen', 'a unit placed', 'an enemy coming into sight',
    'the sparks where a shot lands', 'a blow, a hit, and an explosion', 'a death: the body spinning and falling',
    'a refusal: a message in the panel, and the shop saying no', 'a death: the first sound'];
  function record(n) {
    L.load(L.loaded || L.ORDER[0]);
    const edges = [], keep = P.io.out;
    P.io.out = (port, v, t) => { if ((port & 255) === 0xFE) edges.push([t, (v >> 4) & 1]); };
    P.T = 0;
    try { P.sound({ a: n }); } finally { P.io.out = keep; }
    return { edges, T: P.T };
  }
  const fx = [];
  for (let n = 0; n < 13; n++) {
    const r = record(n);
    fx.push(Object.assign(r, { n }));
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.n = n;
    b.innerHTML = '<span>' + n + ' · ' + (r.T / 3500).toFixed(0) + ' ms</span>' + USE[n].split(',')[0].split(':')[0].replace(/^./, c => c.toUpperCase());
    box.appendChild(b);
  }
  function draw(f) {
    const W = cv.width, H = cv.height;
    g.fillStyle = '#f1efea'; g.fillRect(0, 0, W, H);
    if (!f || !f.edges.length) return;
    g.strokeStyle = '#2f3136'; g.lineWidth = 1.5; g.beginPath();
    const X = t => 8 + (W - 16) * t / f.T, Y = v => v ? 14 : H - 14;
    let lv = 0; g.moveTo(X(0), Y(0));
    for (const [t, v] of f.edges) { g.lineTo(X(t), Y(lv)); g.lineTo(X(t), Y(v)); lv = v; }
    g.lineTo(X(f.T), Y(lv)); g.stroke();
  }
  box.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    const f = fx[+b.dataset.n];
    for (const x of box.children) x.setAttribute('aria-pressed', x === b);
    draw(f);
    const t = M.slice(0xB531 + 10 * f.n, 0xB531 + 10 * f.n + 10);
    out.innerHTML = '<b>Effect ' + f.n + '</b> plays for ' + USE[f.n] + '. Its ten bytes at <code>' + hex(0xB531 + 10 * f.n, 4) + '</code>: ' +
      (t[0] || 256) + ' times, ' + (t[1] || 256) + ' pass' + (t[1] === 1 ? '' : 'es') + ' each, four tones of pitch ' +
      [3, 5, 7, 9].map(k => t[k] || 256).join(', ') + '. ' + f.edges.length.toLocaleString('en-GB') + ' clicks of the speaker in ' +
      f.T.toLocaleString('en-GB') + ' T-states, ' + (f.T / 3500).toFixed(0) + ' ms with the game waiting.';
    if (typeof SpectrumAY === 'undefined') { out.innerHTML += ' The site\'s sound script (lib/ay.js) is missing, so it cannot be heard here.'; return; }
    try { await L.beep(f.edges); } catch (err) { out.innerHTML += ' No sound: ' + err.message; }
  });
  draw(null);
})();
})();
