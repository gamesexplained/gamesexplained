// The How it works tab's widgets: the tunes and the effects (the port's own, src/g-sound.js), the
// frame drawn again from the game's state (page/rebuild.js on the Play tab's machine), the timing
// bars (measured, facts.md "Timing"), the map and its room plans, the treasure scattered from the
// ROM ($A2BD), the creatures each piece lets in ($A3E0), the amulet's sets ($A255) and the orchids
// ($A6FD).
(function () {
'use strict';
const $ = id => document.getElementById(id);
const hex = (n, w = 4) => '$' + n.toString(16).toUpperCase().padStart(w, '0');
const say = (id, html) => { const el = $(id); if (el) el.innerHTML = html; };
const W = (M, a) => M[a] | M[(a + 1) & 0xFFFF] << 8;
const TPS = 3500000;
const rnd = n => Math.floor(Math.random() * n);

SWP.ready.then(() => {
  for (const f of [tunes, effects, frame, timing, rooms, scatter, creatures, amulet, orchids]) {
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

// ---- 3. The frame: the Play tab's machine started as a player starts it, then drawn again
function frame() {
  const cv = $('hw-frame'), step = $('hw-step'), out = $('hw-step-out'), info = $('hw-frame-out');
  const STEPS = [() => 'A cleared screen.', () => 'The panel: the labels, the scores, and the lives.',
    n => 'The room\'s ' + n + ' jungle graphics.', n => (n === 1 ? 'The one object or creature' : 'The ' + n + ' objects and creatures') + ' in the room.',
    () => 'Sabre Man.', () => 'The screen as the game left it.'];
  let rt = null, diff = 0;
  const show = () => {
    const k = +step.value;
    const M = Uint8Array.from(rt.M);
    let n;
    if (k < 5) {
      const P = SWP.port(M), done = SWRebuild(P, k);
      for (const d of done) if (d.step === k) n = d.n;
    }
    SWP.screen(cv, M);
    if (k === 4 && cells.length) {
      // the cells where the drawing differs from the game's screen (the canvas has no border)
      const ctx = cv.getContext('2d'), sx = cv.width / 256, sy = cv.height / 192;
      ctx.strokeStyle = '#ff0000'; ctx.lineWidth = 1.5;
      for (const c of cells) ctx.strokeRect((c & 31) * 8 * sx + 0.5, (c >> 5) * 8 * sy + 0.5, 8 * sx - 1, 8 * sy - 1);
    }
    out.textContent = STEPS[k](n);
  };
  let cells = [];
  const measure = () => {
    const a = Uint8Array.from(rt.M), b = Uint8Array.from(rt.M);
    SWRebuild(SWP.port(b), 4);
    const pa = Spectrum.screenPixels(a, { border: 0 }).data, pb = Spectrum.screenPixels(b, { border: 0 }).data;
    diff = 0;
    const set = new Set();
    for (let i = 0; i < pa.length; i += 4) if (pa[i] !== pb[i] || pa[i + 1] !== pb[i + 1] || pa[i + 2] !== pb[i + 2]) {
      diff++;
      const px = (i / 4) % 256, py = Math.floor(i / 4 / 256);
      set.add((py >> 3) * 32 + (px >> 3));
    }
    cells = [...set];
    info.textContent = 'Room ' + hex(rt.M[0x9703], 2) + ', ' + rt.frame + ' frames since the hand-over. Drawn again, ' +
      (diff ? diff + ' of the 49,152 pixels differ from the game\'s screen, in ' + cells.length + (cells.length === 1 ? ' cell.' : ' cells.') : 'every pixel matches the game\'s screen.');
  };
  const run = (n, keys) => { for (let i = 0; i < n; i++) { rt.input.keys = keys(i); rt.runFrame(); } };
  const start = () => {
    rt = SWP.machine();
    const wait = rnd(150);
    run(60 + wait, i => new Set(i >= 20 && i < 50 ? ['1'] : []));
    run(10, () => new Set(['0']));
    run(500, () => new Set());
    measure(); show();
  };
  const walk = () => {
    const k = ['Q', 'W', 'E', 'R'][rnd(4)];
    run(150, i => new Set(i % 40 < 6 ? [k, 'T'] : [k]));
    if (rt.M[0x9702] < 0x10 || rt.M[0x9702] >= 0x30) run(300, () => new Set());
    measure(); show();
  };
  step.oninput = show;
  $('hw-walk').onclick = walk;
  $('hw-new').onclick = start;
  start();
}

// ---- 4. The timing: what facts.md measured
const TIMING = [['Sabre Man, always', 50, true], ['Creatures, empty room', 50 / 2.01], ['One creature', 50 / 2.21],
  ['Two creatures', 50 / 3.26], ['Three creatures', 50 / 3.71], ['Three and the fire', 50 / 5.52]];
function timing() {
  const box = $('hw-bars');
  for (const [name, n, sabre] of TIMING) {
    const d = document.createElement('div');
    d.innerHTML = '<span>' + name + '</span><i' + (sabre ? ' class="sw-sabre"' : '') + ' style="width:' + (n / 50 * 100).toFixed(1) + '%"></i><span>' + Math.round(n) + ' a second</span>';
    box.appendChild(d);
  }
}

// ---- 5. The map: the plan of each room ($6066) and its list of graphics ($6166)
const PLAN_COLOUR = k => 'hsl(' + ((k * 137) % 360) + ',55%,' + (35 + (k * 7) % 30) + '%)';
function mapGrid(cv, M, mark) {
  const ctx = cv.getContext('2d'), cw = cv.width / 16, ch = cv.height / 16;
  for (let r = 0; r < 256; r++) {
    const k = M[0x6066 + r];
    ctx.fillStyle = PLAN_COLOUR(k);
    ctx.fillRect((r & 15) * cw, (r >> 4) * ch, cw - 1, ch - 1);
  }
  if (mark) mark(ctx, cw, ch);
}
function rooms() {
  const M0 = SWP.fresh(), map = $('hw-map'), room = $('hw-room'), sel = $('hw-room-sel'), gfx = $('hw-gfx'), out = $('hw-room-out');
  const start = M0[0xAC78];
  for (let r = 0; r < 256; r++) {
    const o = document.createElement('option');
    o.value = r; o.textContent = 'Room ' + hex(r, 2) + ' (row ' + (r >> 4) + ', column ' + (r & 15) + '), plan ' + M0[0x6066 + r] + (r === start ? ', the start' : r === 0x88 ? ', the cave' : '');
    sel.appendChild(o);
  }
  const list = r => { const out = []; for (let hl = W(M0, 0x6166 + 2 * M0[0x6066 + r]); W(M0, hl); hl += 4) out.push({ g: W(M0, hl), x: M0[hl + 2], y: M0[hl + 3] }); return out; };
  const draw = () => {
    const r = +sel.value, L = list(r), n = Math.min(+gfx.value, L.length);
    mapGrid(map, M0, (ctx, cw, ch) => {
      ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(0, 0, map.width, map.height);
      const k = M0[0x6066 + r];
      for (let q = 0; q < 256; q++) if (M0[0x6066 + q] === k) { ctx.fillStyle = PLAN_COLOUR(k); ctx.fillRect((q & 15) * cw, (q >> 4) * ch, cw - 1, ch - 1); }
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.strokeRect((r & 15) * cw, (r >> 4) * ch, cw - 1, ch - 1);
    });
    const M = SWP.fresh();
    M.fill(0, 0x4000, 0x5B00);
    M.fill(0x40, 0x5840, 0x5B00);
    const P = SWP.port(M);
    for (let i = 0; i < n; i++) P.draw_graphic({ de: L[i].g, l: L[i].x, h: L[i].y });
    SWP.play(room, M);
    const last = n ? L[n - 1] : null;
    if (last) {
      const ctx = room.getContext('2d');
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1; ctx.setLineDash([3, 2]);
      ctx.strokeRect(last.x + 0.5, last.y - 16 + 0.5, M0[last.g + 1] * 8 - 1, M0[last.g] - 1);
      ctx.setLineDash([]);
    }
    out.innerHTML = 'Plan ' + M0[0x6066 + r] + ': ' + L.length + ' graphics. ' + (last ? 'The last one drawn, outlined, is ' + (M0[last.g + 1] * 8) + ' pixels wide and ' + M0[last.g] + ' high, at x ' + last.x + ', y ' + last.y + ' (<code>' + hex(last.g) + '</code>).' : '');
  };
  const pick = r => { sel.value = r; gfx.max = list(r).length; gfx.value = gfx.max; draw(); };
  sel.onchange = () => pick(+sel.value);
  $('hw-room-prev').onclick = () => pick((+sel.value + 255) & 255);
  $('hw-room-next').onclick = () => pick((+sel.value + 1) & 255);
  gfx.oninput = draw;
  map.onclick = e => { const b = map.getBoundingClientRect(); pick(Math.floor((e.clientY - b.top) / b.height * 16) * 16 + Math.floor((e.clientX - b.left) / b.width * 16)); };
  pick(start);
}

// ---- 6. The treasure: place_objects ($A2BD) on the ROM's top bits
function scatter() {
  const M = SWP.fresh(), cv = $('hw-scatter'), ctx = cv.getContext('2d'), pass = $('hw-pass'), fr = $('hw-frames'), out = $('hw-scatter-out');
  const draw = () => {
    const from = (+pass.value & 0x1F) << 8 | +fr.value;
    $('hw-pass-v').textContent = pass.value; $('hw-frames-v').textContent = fr.value;
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, cv.width, cv.height);
    const cw = cv.width / 16;
    let n = 0;
    for (let r = 0; r < 256; r++) {
      const x = (r & 15) * cw, y = (r >> 4) * cw;
      ctx.fillStyle = '#20242c'; ctx.fillRect(x, y, cw - 1, cw - 1);
      for (let k = 0; k < 2; k++) {
        const full = M[from + 2 * r + k] < 0x80;
        if (full) n++;
        ctx.fillStyle = full ? '#ffff00' : '#3a3f4a';
        ctx.beginPath(); ctx.arc(x + cw * (k ? 0.68 : 0.32), y + cw / 2, cw * 0.17, 0, 7); ctx.fill();
      }
    }
    out.innerHTML = 'The run starts at ROM address <code>' + hex(from) + '</code> and ends at <code>' + hex(from + 511) + '</code>: ' + n + ' objects in the 512 places.';
  };
  pass.oninput = draw; fr.oninput = draw;
  $('hw-roll-btn').onclick = () => { pass.value = rnd(32); fr.value = rnd(256); draw(); };
  pass.value = rnd(32); fr.value = rnd(256);
  draw();
}

// ---- 7. The creatures: sparkle_end ($A3E0) on the table at $A41A
function creatures() {
  const M = SWP.fresh(), box = $('hw-kinds'), sl = $('hw-pieces');
  const kinds = [];
  for (let i = 0; i < 16; i++) { const t = M[0xA41A + i]; if (!kinds.includes(t)) kinds.push(t); }
  // each kind's handler, from the table of handlers by kind at $9B3E: $A4D7 chases, $A54F wanders
  const how = t => (W(M, 0x9B3E + 2 * t) === 0xA4D7 ? 'chases' : 'wanders');
  const rows = kinds.map(t => {
    const d = document.createElement('div');
    const pic = document.createElement('span');
    pic.className = 'sw-kind';
    const cv = SWP.sprite(M, t, 0x47, 1);
    cv.title = 'Kind ' + hex(t, 2);
    pic.appendChild(cv);
    pic.appendChild(document.createTextNode(' ' + hex(t, 2) + ', ' + how(t)));
    const bar = document.createElement('i');
    const n = document.createElement('span');
    d.appendChild(pic); d.appendChild(bar); d.appendChild(n);
    box.appendChild(d);
    return { t, bar, n };
  });
  const draw = () => {
    const p = +sl.value, c = 8 + 2 * p, count = {};
    for (let a = 0; a < 16; a++) { const i = a >= c ? a & 7 : a; const t = M[0xA41A + i]; count[t] = (count[t] || 0) + 1; }
    for (const r of rows) {
      const k = count[r.t] || 0;
      r.bar.style.width = (k / 4 * 100) + '%';
      r.n.textContent = k ? k + ' in 16' : 'not yet';
    }
    $('hw-pieces-v').textContent = p + (p === 1 ? ' piece' : ' pieces');
  };
  sl.oninput = draw;
  draw();
}

// ---- 8. The amulet's eight sets ($A29D)
function amulet() {
  const M = SWP.fresh(), cv = $('hw-amulet'), sel = $('hw-set-sel'), out = $('hw-amulet-out'), start = M[0xAC78];
  for (let s = 0; s < 8; s++) { const o = document.createElement('option'); o.value = s; o.textContent = 'Set ' + (s + 1) + ' of 8'; sel.appendChild(o); }
  const draw = () => {
    const s = +sel.value, set = Array.from(M.subarray(0xA29D + 4 * s, 0xA29D + 4 * s + 4));
    mapGrid(cv, M, (ctx, cw, ch) => {
      ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(0, 0, cv.width, cv.height);
      for (const r of set) {
        ctx.fillStyle = '#000'; ctx.fillRect((r & 15) * cw, (r >> 4) * ch, cw - 1, ch - 1);
        const pic = SWP.sprite(M, 0x93 - set.indexOf(r), 0x46, 1);   // $A255 gives the set's first room kind $93
        ctx.drawImage(pic, (r & 15) * cw + (cw - pic.width) / 2, (r >> 4) * ch + (ch - pic.height) / 2);
      }
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#ffffff'; ctx.strokeRect(8 * cw, 8 * ch, cw - 1, ch - 1);
      ctx.strokeStyle = '#ffd700'; ctx.strokeRect((start & 15) * cw, (start >> 4) * ch, cw - 1, ch - 1);
    });
    out.innerHTML = 'Set ' + (s + 1) + ' (<code>' + hex(0xA29D + 4 * s) + '</code>): rooms ' + set.map(r => hex(r, 2)).join(', ') + '.';
  };
  const pick = s => { sel.value = s; draw(); };
  sel.onchange = draw;
  $('hw-set-prev').onclick = () => pick((+sel.value + 7) & 7);
  $('hw-set-next').onclick = () => pick((+sel.value + 1) & 7);
  draw();
}

// ---- 9. The orchids' colours ($A6FD)
const ORCHID = { 0x42: ['Red', 'Slows him: at most 2 pixels a move, against 3 (<code>$AFC1</code>).'],
  0x43: ['Magenta', 'Swaps left with right and up with down (<code>$AF11</code>).'],
  0x45: ['Cyan', 'Speeds him up: 4 pixels a move, with a footstep twice as often (<code>$AFC1</code>, <code>$BF4B</code>).'],
  0x46: ['Yellow', 'Makes him sick: he sits and cannot move for about 3.8 seconds (<code>$AE8F</code>).'],
  0x47: ['White', 'Cures him: any other colour\'s effect ends at once (<code>$A737</code>).'] };
function orchids() {
  const M = SWP.fresh(), body = $('hw-orchids').querySelector('tbody'), count = {};
  for (let i = 0; i < 16; i++) count[M[0xA6FD + i]] = (count[M[0xA6FD + i]] || 0) + 1;
  for (const c of [0x42, 0x43, 0x45, 0x46, 0x47]) {
    const tr = document.createElement('tr'), td = document.createElement('td');
    const pic = SWP.sprite(M, 0x4F, c, 2);
    pic.style.background = '#000'; pic.style.padding = '3px';
    td.appendChild(pic); tr.appendChild(td);
    tr.insertAdjacentHTML('beforeend', '<td>' + ORCHID[c][0] + '</td><td>' + count[c] + ' in 16</td><td>' + ORCHID[c][1] + '</td>');
    body.appendChild(tr);
  }
}
})();
