// The Sound tab (../../sound.html): its effects are play_sound's writes to port $FE at the T-states
// its loops take, from the Play tab's port, checked against the game's own code (port/test), on the
// memory the page carries (scripts/pack-data.js, the code left out), started as the game starts a
// game (new_game), and played by the site's model of the beeper (site/lib/ay.js).
(function () {
'use strict';
const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const $ = id => document.getElementById(id);

// ---- the game's memory, and a port on it at the start of a game
const data = JSON.parse($('dr-data').textContent);
const M = new Uint8Array(65536);
M.set(b64(data.ram), data.from || 0);
if (data.rom) M.set(b64(data.rom.bytes), data.rom.from);
const io = { in: () => 0xFF, out() {}, irqByte: a => M[a] };
const P = DRPort.makePort(M, io);
P.T = 0;
const D = DRMaps.decode(M);
P.new_game({});
const M0 = M.slice();
const cap = s => s.toLowerCase().replace(/(^|[\s-])([a-z])/g, (m, p, c) => p + c.toUpperCase()).replace(/\bK(\d)/i, 'K$1');

// ---- 2. The sound effects: play_sound's writes to the beeper, each at its own T-state
(function () {
  const box = $('hw-fx'), cv = $('hw-wave'), g = cv.getContext('2d'), out = $('hw-fx-out');
  const FRAME = 69888;                       // a 48K's frame, in T-states
  const USE = {
    1: 'the laser, between the lines of each shot', 2: 'a sensor\'s shot landing, played by the interrupt',
    3: 'a fall', 4: 'a climb up a step', 5: 'the rig put down or taken up; also scripts',
    6: 'a key in the menus, the security question', 10: 'going to another area',
    17: 'a wrong answer to the security question', 19: 'SPACE, and shooting an object with no script',
    20: 'the game over, but for a win'
  };
  // what the areas' scripts play, read from the scripts themselves
  const scripted = new Map();
  const note = (n, where) => { if (!scripted.has(n)) scripted.set(n, new Set()); scripted.get(n).add(where); };
  for (const a of D.areas) {
    for (const s of a.scripts) for (const i of s) if (i.op === 0x0F || i.op === 0x1C) note(i.args[0], cap(a.name));
    for (const o of a.objects) if (o.script) for (const i of o.script) if (i.op === 0x0F || i.op === 0x1C) note(i.args[0], cap(a.name));
  }
  for (const s of D.shared) for (const i of s) if (i.op === 0x0F || i.op === 0x1C) note(i.args[0], 'every area');
  function record(n) {
    M.set(M0);
    const edges = [], keep = P.io.out;
    P.io.out = (port, v, t) => { if ((port & 255) === 0xFE) edges.push([t, (v >> 4) & 1, v & 7]); };
    P.T = 0;
    try { P.play_sound({ a: n }); } finally { P.io.out = keep; }
    return { edges, T: P.T };
  }
  const fx = [];
  for (let n = 1; n <= 21; n++) {
    const r = record(n);
    const where = [USE[n], scripted.has(n) ? 'scripts in ' + [...scripted.get(n)].slice(0, 4).join(', ') + (scripted.get(n).size > 4 ? ' and more' : '') : null].filter(Boolean);
    fx.push(Object.assign(r, { n, where: where.join('; ') || 'nothing calls it' }));
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.n = n;
    const short = USE[n] ? USE[n].split(',')[0].split(';')[0] : scripted.has(n) ? 'scripts in ' + [...scripted.get(n)][0] + (scripted.get(n).size > 1 ? ' and others' : '') : 'nothing';
    b.innerHTML = '<span>' + n + ' · ' + (r.edges.length ? (r.T / 3500).toFixed(0) + ' ms' : 'silent') + '</span>' + short.replace(/^./, c => c.toUpperCase());
    if (!r.edges.length) b.disabled = true;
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
  let host = null;
  box.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    const f = fx[+b.dataset.n - 1];
    for (const x of box.children) x.setAttribute('aria-pressed', x === b);
    draw(f);
    out.innerHTML = '<b>Effect ' + f.n + '</b>: ' + f.edges.length + ' writes to the beeper in ' + f.T.toLocaleString('en-GB') +
      ' T-states, ' + (f.T / 3500).toFixed(0) + ' ms with the interrupts off. Used by ' + f.where + '.';
    if (typeof SpectrumAY === 'undefined') { out.innerHTML += ' The site\'s sound script (lib/ay.js) is missing, so it cannot be heard here.'; return; }
    try { if (!host) host = await SpectrumAY.host({ gain: 0.5, most: 1000, frame: FRAME }); await host.ctx.resume(); }
    catch (err) { out.innerHTML += ' No sound: ' + err.message; return; }
    const frames = [];
    for (const [t, v] of f.edges) {
      const k = Math.floor(t / FRAME);
      while (frames.length <= k) frames.push([]);
      frames[k].push(t - k * FRAME, 16, v);
    }
    frames.push([0, 16, 0]);
    host.push(frames);
  });
  draw(null);
})();
})();
