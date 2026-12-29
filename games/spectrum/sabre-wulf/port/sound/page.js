// The Sound tab's widgets: the tunes and the effects, the port's own (src/g-sound.js).
(function () {
'use strict';
const $ = id => document.getElementById(id);
const hex = (n, w = 4) => '$' + n.toString(16).toUpperCase().padStart(w, '0');
const TPS = 3500000;
const rnd = n => Math.floor(Math.random() * n);

SWP.ready.then(() => {
  for (const f of [tunes, effects]) {
    try { f(); } catch (e) { console.error(e); }
  }
}).catch(e => { for (const el of document.querySelectorAll('.sw-need')) el.textContent = e.message; });

// ---- 1. The tunes: play_note ($BD7B) over each tune's bytes, with the beeper's edges caught
const TUNES = [['The title tune', 0xBC67], ['A game starts', 0xBD45], ['A piece of the amulet', 0xBD33], ['Game over', 0xBD28]];
function tuneOf(at) {
  const M = SWP.fresh(), edges = [], notes = [];
  const P = SWP.port(M, { out: (port, v, t) => { if (!(port & 1)) edges.push([t, (v >> 4) & 1]); } });
  let de = at;
  while (M[de] !== 0xFF) {
    const t0 = P.T, e0 = edges.length, b = M[de], a = de;
    de = P.play_note({ de }).de;
    P.T += 17 + 12 + 21;                       // play_tune's own turn round its loop ($BD6E)
    const ed = edges.slice(e0);
    const hz = ed.length > 2 ? TPS / (ed[2][0] - ed[0][0]) : 0;
    notes.push({ t: t0, dur: P.T - t0, hz, b, a, entry: b & 0x3F, units: (b >> 6) + 1 });
  }
  return { notes, edges, T: P.T };
}
function tunes() {
  const cv = $('hw-roll'), ctx = cv.getContext('2d'), out = $('hw-tune-out'), box = $('hw-tunes');
  const all = TUNES.map(([name, at]) => Object.assign({ name, at }, tuneOf(at)));
  let lo = Infinity, hi = 0;
  for (const t of all) for (const n of t.notes) if (n.hz) { lo = Math.min(lo, n.hz); hi = Math.max(hi, n.hz); }
  const ly = hz => cv.height - 12 - (Math.log(hz / lo) / Math.log(hi / lo)) * (cv.height - 24);
  let cur = all[0], start = 0, raf = 0;
  const draw = now => {
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, cv.width, cv.height);
    const sx = cv.width / cur.T, t = now === null ? -1 : now;
    let on = null;
    for (const n of cur.notes) {
      if (!n.hz) continue;
      const playing = t >= n.t && t < n.t + n.dur;
      if (playing) on = n;
      ctx.fillStyle = playing ? '#ffff00' : '#00d7d7';
      ctx.fillRect(Math.floor(n.t * sx), Math.round(ly(n.hz)) - 3, Math.max(2, Math.floor(n.dur * sx) - 1), 6);
    }
    if (t >= 0) { ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.floor(t * sx), 0, 1, cv.height); }
    return on || (t >= 0 ? cur.notes.find(n => t >= n.t && t < n.t + n.dur) : null);
  };
  const describe = n => n ? 'Byte <code>' + hex(n.b, 2) + '</code> at <code>' + hex(n.a) + '</code>: ' +
    (n.hz ? 'note ' + n.entry + ' of the table, ' + Math.round(n.hz) + ' Hz' : 'a rest') + ', ' + n.units + (n.units > 1 ? ' units' : ' unit') + ', ' + Math.round(n.dur / TPS * 1000) + ' ms.' : '';
  const stop = () => { cancelAnimationFrame(raf); raf = 0; SWP.stop(); draw(null); };
  const play = async t => {
    stop(); cur = t; draw(null);
    for (const b of box.children) b.setAttribute('aria-pressed', b.dataset.at == t.at ? 'true' : 'false');
    try { await SWP.beep(t.edges); } catch (e) { out.textContent = 'No sound: ' + e.message; }
    start = performance.now();
    const tick = now => {
      const tt = (now - start) / 1000 * TPS;
      if (tt > cur.T) { stop(); out.innerHTML = cur.name + ': ' + cur.notes.length + ' notes, ' + (cur.T / TPS).toFixed(1) + ' seconds.'; return; }
      out.innerHTML = describe(draw(tt));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  };
  for (const t of all) {
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.at = t.at; b.setAttribute('aria-pressed', 'false');
    b.textContent = t.name + ' (' + (t.T / TPS).toFixed(1) + ' s)';
    b.onclick = () => play(t);
    box.appendChild(b);
  }
  const s = document.createElement('button');
  s.type = 'button'; s.textContent = 'Stop'; s.onclick = () => { stop(); for (const b of box.children) b.setAttribute('aria-pressed', 'false'); };
  box.appendChild(s);
  draw(null);
  out.innerHTML = all[0].name + ': ' + all[0].notes.length + ' notes, ' + (all[0].T / TPS).toFixed(1) + ' seconds. Each bar is one byte of the tune.';
}

// ---- 2. The effects, each as the game calls it
const FX = [
  ['A creature appears', 'sparkle_tone', 0xBF08, P => { for (let k = 1; k <= 5; k++) { P.T = (k - 1) * 2 * 69888; P.M[0x9792] = k; P.sparkle_tone({ ix: 0x9792 }); } }],
  ['A creature dies', 'death_noise', 0xBEEE, P => { P.M[0x9693] = rnd(256); P.M[0x9695] = rnd(256); P.death_noise({}); }],
  ['Sabre Man is knocked over', 'sweep_tumble', 0xBF2F, P => P.sweep_tumble({})],
  ['Walking', 'footsteps', 0xBF54, P => { for (let k = 0; k < 100; k++) { P.T = k * 69888; P.footsteps({}); } }],
  ['Walking, cyan and fast', 'footsteps_fast', 0xBF4B, P => { P.M[0x9707] = 0x45; for (let k = 0; k < 100; k++) { P.T = k * 69888; P.footsteps_fast({ ix: 0x9702 }); } }],
  ['An object picked up', 'tone_short', 0xBF25, P => P.tone_short({})],
  ['An orchid eaten', 'tone_high', 0xBF2A, P => P.tone_high({})],
  ['An orchid wears off', 'tone_warning', 0xBEC6, P => { for (let k = 0; k < 6; k++) { P.T = k * 8 * 69888; P.tone_warning({}); } }],
  ['The bush fire', 'fire_crackle', 0xBECC, P => { for (let k = 0; k < 25; k++) { P.T = k * 4 * 69888; P.M[0x9693] = rnd(256); P.fire_crackle({}); } }],
  ['A snort: driven off or pushed back', 'snort', 0xBF17, P => P.snort({})],
  ['A native\'s call', 'native_call', 0xBF3D, P => { P.M[0x9792] = 0x38; P.M[0x9795] = 0x60 + rnd(64); P.M[0x9796] = 0x60 + rnd(64); P.native_call({ ix: 0x9792, a: rnd(256) }); }],
];
function effects() {
  const box = $('hw-fx'), cv = $('hw-wave'), ctx = cv.getContext('2d'), out = $('hw-fx-out');
  const wave = (edges, T) => {
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, cv.width, cv.height);
    if (!edges.length) return;
    ctx.fillStyle = '#00d7d7';
    const sx = cv.width / T;
    let lvl = 0, x0 = 0;
    for (const [t, v] of edges) {
      const x = t * sx;
      if (lvl) ctx.fillRect(x0, 10, Math.max(1, x - x0), cv.height - 20);
      lvl = v; x0 = x;
    }
  };
  for (const [name, routine, at, fn] of FX) {
    const b = document.createElement('button');
    b.type = 'button';
    b.innerHTML = name + '<span>' + routine + ' ' + hex(at) + '</span>';
    b.onclick = async () => {
      const r = SWP.edges(fn);
      const end = r.edges.length ? r.edges[r.edges.length - 1][0] : 0;
      const one = SWP.edges(P => { const t0 = P.T; P.M[0x9792] = 1; P.M[0x9795] = 0x80; P.M[0x9796] = 0x80; P.M[0x9707] = 0x45; P[routine]({ ix: 0x9792, a: 0x40 }); return t0; });
      wave(r.edges, Math.max(end, 1));
      out.innerHTML = name + ': <code>' + hex(at) + '</code>. One call keeps the game waiting ' + (one.T / TPS * 1000).toFixed(1) + ' ms, ' + (one.T / 69888).toFixed(2) + ' frames.';
      SWP.stop();
      try { await SWP.beep(r.edges); } catch (e) { out.innerHTML += ' No sound: ' + e.message; }
    };
    box.appendChild(b);
  }
  wave([], 1);
}
})();
