// The Discoveries tab's widgets: the bush fire's turns ($9D91, $9E0E) and a chaser's ($A4D7) run by
// the Play tab's port in the start room; the natives' lines ($9D41) for each of the amulet's sets;
// the rooms that share an orchid ($A7F8); the three room plans and the three pictures nothing uses.
(function () {
'use strict';
const $ = id => document.getElementById(id);
const hex = SWP.hex;
const W = (M, a) => M[a] | M[(a + 1) & 0xFFFF] << 8;
const START = 0xA8;

SWP.ready.then(() => {
  for (const f of [fire, natives, jumps, chasers, orchids, plans, sprites]) {
    try { f(); } catch (e) { console.error(e); }
  }
}).catch(e => { for (const el of document.querySelectorAll('.sw-need')) el.textContent = e.message; });

// The start room's jungle, as the play area (rows 16 to 191), into the canvas
function roomInto(cv, room) {
  const M = SWP.fresh();
  SWP.room(M, M[0x6066 + room]);
  return SWP.play(cv, M);
}
// A sprite of a type at an object's place: x, and y its bottom line ($B969), on the play area
function spriteAt(ctx, M, type, attr, x, y, alpha = 1) {
  const pic = SWP.sprite(M, type, attr, 1);
  ctx.globalAlpha = alpha;
  ctx.drawImage(pic, x, y - pic.height + 1 - 16);
  ctx.globalAlpha = 1;
}
// A port on a fresh memory with Sabre Man standing in the start room at (x, y)
function withSabre(x, y) {
  const M = SWP.fresh(), P = SWP.port(M);
  M[0x9702] = 0x10; M[0x9703] = START; M[0x9705] = x; M[0x9706] = y; M[0x9707] = 0x47;
  return { M, P };
}

// ---- 1. The fire
function fire() {
  const cv = $('d-fire'), out = $('d-fire-out');
  const FX = 0x78, FY = 0x70;
  const draw = (sx, sy) => {
    roomInto(cv, START);
    const ctx = cv.getContext('2d');
    const { M, P } = withSabre(sx, sy);
    const ix = 0x9762;
    M[ix] = 0x34; M[ix + 1] = START; M[ix + 2] = 1; M[ix + 3] = FX; M[ix + 4] = FY; M[ix + 5] = 0x46;
    M[ix + 6] = 0; M[ix + 7] = 0; M[ix + 8] = 0xFF;
    M[0x9693] = 1;                                       // odd: the first heading aims at him
    const path = [[FX, FY]];
    let first = null;
    // the fire's turns until it picks its next heading ($9E0E sets +2 to 64; a plant can cut it short)
    for (let k = 0; k < 64; k++) {
      P.fire_handler({ ix, d: M[ix + 4] });
      if (!first) first = { vx: M[ix + 6], vy: M[ix + 7] };
      else if (M[ix + 2] === 0x40) break;
      M[0x9693] = (M[0x9693] + 1) & 255;
      path.push([M[ix + 3], M[ix + 4]]);
    }
    // what the code meant: x and y speeds towards him
    const mx = sx < FX ? -1 : 1, my = sy < FY ? -1 : 1;
    const cx = FX + 8, cy = FY - 8 - 16;
    ctx.setLineDash([4, 3]); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + mx * 40, cy + my * 40); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffff00';
    for (const [x, y] of path) ctx.fillRect(x + 8, y - 8 - 16, 2, 2);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(cx, cy, 11, 0, 7); ctx.stroke();
    const [ex, ey] = path[path.length - 1];
    spriteAt(ctx, M, 0x34, 0x46, ex, ey);
    spriteAt(ctx, M, 0x10, 0x47, sx, sy);
    const where = (sy < FY ? 'above' : 'level with or below') + ' and to the ' + (sx < FX ? 'left' : 'right');
    const sp = v => (v & 0x80 ? -((256 - v) >> 4) : v >> 4);
    const dir = (vx, vy) => [vx ? (sp(vx) < 0 ? 'left' : 'right') : '', vy ? (sp(vy) < 0 ? 'up' : 'down') : ''].filter(Boolean).join(' and ') || 'nowhere';
    out.innerHTML = 'Sabre Man is ' + where + ' of the fire. ' +
      (sy < FY ? 'The game goes through <code>$9E4E</code>: x speed <code>' + hex(first.vx, 2) + '</code>, y speed left at <code>' + hex(first.vy, 2) + '</code>, so the fire heads ' + dir(first.vx, first.vy) + '.'
        : 'The fire aims at him: x speed <code>' + hex(first.vx, 2) + '</code>, y speed <code>' + hex(first.vy, 2) + '</code>, so it heads ' + dir(first.vx, first.vy) + '.') +
      ' The dashed line points the way the code meant, ' + (mx < 0 ? 'left' : 'right') + ' and ' + (my < 0 ? 'up' : 'down') + '.';
  };
  cv.onclick = e => {
    const b = cv.getBoundingClientRect();
    const x = Math.max(16, Math.min(224, Math.round((e.clientX - b.left) / b.width * 256)));
    const y = Math.max(0x40, Math.min(0xB0, Math.round((e.clientY - b.top) / b.height * 176) + 16 + 8));
    draw(x, y);
  };
  draw(0x48, 0x50);
}

// ---- 2. The natives' lines
function natives() {
  const M = SWP.fresh(), cv = $('d-nat'), ctx = cv.getContext('2d'), sel = $('d-nat-sel'), out = $('d-nat-out');
  const C = cv.width / 16;
  const nativesAt = [];
  for (let a = 0xAC77; a < 0xAC77 + 12 * 12; a += 12) if ((M[a] & 0xF8) === 0x38) nativesAt.push(M[a + 1]);
  for (let s = 0; s < 8; s++) { const o = document.createElement('option'); o.value = s; o.textContent = 'Set ' + (s + 1) + ' of 8'; sel.appendChild(o); }
  const draw = () => {
    const s = +sel.value, set = Array.from(M.subarray(0xA29D + 4 * s, 0xA29D + 4 * s + 4));
    ctx.fillStyle = '#16181d'; ctx.fillRect(0, 0, cv.width, cv.height);
    for (let r = 0; r < 256; r++) { ctx.fillStyle = '#2a2e37'; ctx.fillRect((r & 15) * C, (r >> 4) * C, C - 1, C - 1); }
    const lines = [];
    set.forEach((r, i) => {
      const spot = 0xDC6C + M[0x6066 + r] * 8, x = M[spot], y = M[spot + 1];
      lines.push({ r, x, y });
      ctx.fillStyle = 'rgba(255,255,0,.55)';
      // the column of rooms: x within 16 pixels; the row: y within 16
      for (let k = 0; k < 16; k++) {
        const cx = (r & 15) * C, cy = k * C;
        ctx.fillRect(cx + Math.max(0, x - 16) / 256 * C, cy, 32 / 256 * C, C - 1);
        const rx = k * C, ry = (r >> 4) * C;
        ctx.fillRect(rx, ry + Math.max(0, y - 16 - 16) / 176 * C, C - 1, 32 / 176 * C);
      }
    });
    set.forEach((r, i) => {
      ctx.fillStyle = '#000'; ctx.fillRect((r & 15) * C, (r >> 4) * C, C - 1, C - 1);
      const pic = SWP.sprite(M, 0x93 - i, 0x46, 1);
      ctx.drawImage(pic, (r & 15) * C + (C - pic.width) / 2, (r >> 4) * C + (C - pic.height) / 2);
    });
    ctx.lineWidth = 2; ctx.strokeStyle = '#ffffff';
    for (const r of nativesAt) ctx.strokeRect((r & 15) * C + 1, (r >> 4) * C + 1, C - 3, C - 3);
    out.innerHTML = 'Set ' + (s + 1) + ': ' + lines.map(l => 'room ' + hex(l.r, 2) + ' (x ' + l.x + ', y ' + l.y + ')').join(', ') +
      '. The natives start in rooms ' + nativesAt.map(r => hex(r, 2)).join(', ') + '.';
  };
  const pick = s => { sel.value = s; draw(); };
  sel.onchange = draw;
  $('d-nat-prev').onclick = () => pick((+sel.value + 7) & 7);
  $('d-nat-next').onclick = () => pick((+sel.value + 1) & 7);
  draw();
}

// ---- 3. A chaser level with Sabre Man
function chasers() {
  const cv = $('d-chase'), sl = $('d-chase-y'), out = $('d-chase-out');
  const SX = 0xA0, CX = 0x60;
  const draw = () => {
    const Y = +sl.value;
    $('d-chase-v').textContent = Y;
    roomInto(cv, START);
    const ctx = cv.getContext('2d');
    const { M, P } = withSabre(SX, Y);
    const ix = 0x9792;
    M[ix] = 0x68; M[ix + 1] = START; M[ix + 3] = CX; M[ix + 4] = Y; M[ix + 5] = 0x45; M[ix + 6] = 0x30; M[ix + 7] = 0;
    const trail = [[M[ix], M[ix + 3], M[ix + 4]]];
    let speed = null;
    for (let k = 0; k < 12; k++) {
      M[0x9693] = (M[0x9693] + 1) & 255;
      P.chaser_handler({ ix, d: M[ix + 4] });
      if (speed === null) speed = M[ix + 7];
      if (!M[ix]) break;
      trail.push([M[ix], M[ix + 3], M[ix + 4]]);
    }
    ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.moveTo(0, Y - 8 - 16 + 0.5); ctx.lineTo(256, Y - 8 - 16 + 0.5); ctx.stroke(); ctx.setLineDash([]);
    // the creature where it starts (faint) and where it ends, its path between as dots
    const { w, h } = SWP.size(M, trail[0][0]);
    ctx.fillStyle = '#00ffff';
    for (const [, x, y] of trail) ctx.fillRect(x + w / 2 - 1, y - h / 2 - 16, 2, 2);
    spriteAt(ctx, M, trail[0][0], 0x45, trail[0][1], trail[0][2], 0.4);
    const last = trail[trail.length - 1];
    spriteAt(ctx, M, last[0], 0x45, last[1], last[2]);
    spriteAt(ctx, M, 0x10, 0x47, SX, Y);
    const s = (speed << 24) >> 24, px = s >= 0 ? s >> 4 : -((-s) >> 4);
    const far = Math.max(...trail.map(t => Math.abs(t[2] - Y)));
    out.innerHTML = 'Level at y ' + Y + ', the creature takes <code>' + hex(speed, 2) + '</code> as its y speed: ' + Math.abs(px) + ' pixels ' + (px < 0 ? 'up' : 'down') +
      ' at its first move. Over the next moves it gets up to ' + far + ' pixels from his line before it comes back.';
  };
  sl.oninput = draw;
  draw();
}

// ---- 4. The rooms that share an orchid
function orchids() {
  const M = SWP.fresh(), cv = $('d-orch'), ctx = cv.getContext('2d'), out = $('d-orch-out'), C = cv.width / 16;
  const draw = r => {
    const k = M[0x6066 + r];
    // the room, with its orchid's place ($A7D4: the spot for its plan at $D6A6) ringed
    const cvr = roomInto($('d-orch-room'), r), cr = cvr.getContext('2d');
    const ox = M[0xD6A6 + 2 * k], oy = M[0xD6A7 + 2 * k];
    cr.strokeStyle = '#ff00ff'; cr.lineWidth = 1.5; cr.beginPath(); cr.arc(ox + 8, oy - 8 - 16, 13, 0, 7); cr.stroke();
    let n = 0;
    for (let q = 0; q < 256; q++) {
      const lit = M[0x6066 + q] === k;
      if (lit) n++;
      ctx.fillStyle = lit ? '#d700d7' : '#2a2e37';
      ctx.fillRect((q & 15) * C, (q >> 4) * C, C - 1, C - 1);
    }
    ctx.lineWidth = 2; ctx.strokeStyle = '#fff'; ctx.strokeRect((r & 15) * C + 1, (r >> 4) * C + 1, C - 3, C - 3);
    out.innerHTML = 'Room ' + hex(r, 2) + ' is built from plan ' + k + '. ' + (n > 1 ? n + ' rooms share its orchid, kept at <code>' + hex(0xA7F8 + 2 * k) + '</code>, and it grows at the ringed spot in each of them.' : 'It is the only room on that plan, so its orchid is its own.');
  };
  cv.onclick = e => { const b = cv.getBoundingClientRect(); draw(Math.floor((e.clientY - b.top) / b.height * 16) * 16 + Math.floor((e.clientX - b.left) / b.width * 16)); };
  let first17 = 0; while (M[0x6066 + first17] !== 17) first17++;
  draw(first17);
}

// ---- 5. The three plans no room uses
function plans() {
  const box = $('d-plans'), M0 = SWP.fresh();
  const used = new Set(M0.subarray(0x6066, 0x6166));
  for (let k = 0; k < 48; k++) {
    if (used.has(k)) continue;
    const fig = document.createElement('figure');
    const cv = document.createElement('canvas');
    cv.className = 'sw-cv'; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Room plan ' + k + ', drawn from its list of jungle graphics');
    const M = SWP.fresh();
    SWP.room(M, k);
    SWP.play(cv, M);
    const cap = document.createElement('figcaption');
    let n = 0; for (let hl = W(M0, 0x6166 + 2 * k); W(M0, hl); hl += 4) n++;
    cap.innerHTML = 'Plan ' + k + ': ' + n + ' graphics, listed at <code>' + hex(W(M0, 0x6166 + 2 * k)) + '</code>';
    const wrap = document.createElement('div'); wrap.className = 'sw-screen'; wrap.appendChild(cv);
    fig.appendChild(wrap); fig.appendChild(cap);
    box.appendChild(fig);
  }
}

// ---- 6. The three pictures at $DAA9
function sprites() {
  const M = SWP.fresh(), box = $('d-sprites');
  const add = (a, spare) => {
    const wd = M[a], ht = M[a + 1], s = 3;
    const cv = document.createElement('canvas');
    cv.width = wd * 8 * s; cv.height = ht * s;
    cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', (spare ? 'An unused picture, ' : 'A picture of treasure, ') + wd * 8 + ' by ' + ht + ' pixels');
    cv.style.background = '#000'; cv.style.padding = '6px'; cv.style.borderRadius = '6px'; cv.style.imageRendering = 'pixelated';
    if (spare) cv.style.outline = '2px solid #ffd700';
    const ctx = cv.getContext('2d');
    ctx.fillStyle = spare ? '#ffff00' : '#ffffff';
    for (let y = 0; y < ht; y++) for (let x = 0; x < wd; x++) {
      const b = M[a + 2 + y * wd + x];
      for (let k = 0; k < 8; k++) if (b & (0x80 >> k)) ctx.fillRect((x * 8 + k) * s, (ht - 1 - y) * s, s, s);
    }
    const fig = document.createElement('figure');
    const cap = document.createElement('figcaption');
    cap.innerHTML = '<code>' + hex(a) + '</code>' + (spare ? ', never drawn' : '');
    fig.appendChild(cv); fig.appendChild(cap);
    box.appendChild(fig);
    return a + 2 + wd * ht;
  };
  let a = 0xD999;
  for (let i = 0; i < 8; i++) a = add(a, false);
  for (let i = 0; i < 3; i++) a = add(a, true);
}

// ---- 3. Where a far native or the sleeping hippo lands ($A630)
function jumps() {
  const M = SWP.fresh(), cv = $('d-jump'), ctx = cv.getContext('2d'), out = $('d-jump-out'), C = cv.width / 16;
  const starts = [];
  for (let a = 0xAC77; a < 0xAC77 + 144; a += 12) {
    const t = M[a];
    if ((t & 0xF8) === 0x38 || (t >= 0xA0 && t < 0xB0)) starts.push({ room: M[a + 1], who: (t & 0xF8) === 0x38 ? 'native' : 'hippo' });
  }
  const draw = b => {
    ctx.fillStyle = '#16181d'; ctx.fillRect(0, 0, cv.width, cv.height);
    const land = new Set();
    for (const d of [-0x10, 0x10]) {
      const s = b + d, row = s < 0 || s > 255 ? b : s;
      for (let own = 0; own < 4; own++) { const a = (row & 0xFC) | own; if (a !== b) land.add(a); }
    }
    for (let r = 0; r < 256; r++) {
      const far = Math.abs((r >> 4) - (b >> 4)) >= 2;
      ctx.fillStyle = land.has(r) ? '#00d7d7' : far ? '#2a2e37' : '#3d4250';
      ctx.fillRect((r & 15) * C, (r >> 4) * C, C - 1, C - 1);
    }
    ctx.lineWidth = 2; ctx.strokeStyle = '#ffffff';
    for (const s of starts) ctx.strokeRect((s.room & 15) * C + 2, (s.room >> 4) * C + 2, C - 5, C - 5);
    const pic = SWP.sprite(M, 0x10, 0x47, 1);
    ctx.fillStyle = '#000'; ctx.fillRect((b & 15) * C, (b >> 4) * C, C - 1, C - 1);
    ctx.drawImage(pic, (b & 15) * C + (C - pic.width) / 2, (b >> 4) * C + (C - pic.height) / 2);
    // the hippo starts awake ($A0, $9E72) and only roams once it has fallen asleep
    const far = starts.filter(s => s.who === 'native' && Math.abs((s.room >> 4) - (b >> 4)) >= 2);
    out.innerHTML = 'Sabre Man in room <code>' + hex(b, 2) + '</code>. A far native or the sleeping hippo lands in one of ' + land.size + ' rooms: ' +
      [...land].sort((x, y) => x - y).map(r => hex(r, 2)).join(', ') + '. From where they start, ' +
      (far.length ? far.map(s => 'the native in ' + hex(s.room, 2)).join(' and ') + (far.length > 1 ? ' jump on their first turns.' : ' jumps on its first turn.') : 'no native is far enough away to jump.');
  };
  cv.onclick = e => { const r = cv.getBoundingClientRect(); draw(Math.floor((e.clientY - r.top) / r.height * 16) * 16 + Math.floor((e.clientX - r.left) / r.width * 16)); };
  draw(0xA8);
}
})();
