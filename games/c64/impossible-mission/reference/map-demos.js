/* map-demos */
// The Map tab's live rooms, its new game and its room record, on mission-scene.js and the page's own
// renderers. Exposes missionMap for the page's browser check.
(function () {
  'use strict';
  const S = globalThis.MissionScene, $ = (id) => document.getElementById(id), out = globalThis.missionMap = {};

  // ---- the record, part by part: [{ at, n, what }], from the start of the room's record in M
  function parts(M, room) {
    const p0 = M[0x0E70 + 2 * room] | M[0x0E71 + 2 * room] << 8, all = [], b = (i) => M[p0 + i];
    let y = 0;
    const take = (n, kind, what) => { all.push({ at: y, n, kind, what }); y += n; };
    take(4, 'colours', 'Four colours: the background, two shared ones, and the floor');
    for (let k = 1; b(y) !== 0xFF; k++) take(3, 'floor', `Floor ${k}: where it starts, and its length of ${b(y + 2) + 1} squares`);
    take(1, 'end', 'The end of the floors. The two side walls need no bytes.');
    for (let k = 1; b(y) !== 0xFF; k++) take(3, 'gap', `Opening ${k}: a place where a wall is cleared, five squares high`);
    take(1, 'end', 'The end of the openings');
    take(6, 'doors', 'The two places where the agent can come in');
    for (let k = 1; b(y) !== 0xFF; k++) take(3, 'robot', `Robot ${k}: its behaviour, and where it stands`);
    take(1, 'end', 'The end of the robots');
    if (b(y) === 0xFF) take(1, 'end', 'There is no ball in this room'); else take(3, 'ball', 'The ball: its script, and where it starts');
    take(5, 'sprites', 'The colours of the robots, and which sprites are on');
    let k = 1;
    while (b(y) < 0x80) { let n = 2; do n++; while (b(y + n) < 0x80); take(n + 1, 'platform', `Lifting platforms, column ${k++}`); }
    take(1, 'end', 'The end of the lifting platforms');
    for (k = 1; b(y) < 0x80; k++) take(4, 'furniture', `Furniture ${k}: its place, its kind, and what it hides`);
    take(1, 'end', 'The end of the record');
    return { p0, all, length: y };
  }
  // The record cut off after its first k parts, with every list still closed, at $0400 of a copy of M
  function cut(M, room, k) {
    const { p0, all } = parts(M, room), C = M.slice(), bytes = [];
    all.forEach((p, i) => {
      const src = M.subarray(p0 + p.at, p0 + p.at + p.n);
      if (i < k || ['colours', 'doors', 'end'].includes(p.kind)) bytes.push(...src);
      else if (p.kind === 'ball') bytes.push(0xFF);
      else if (p.kind === 'sprites') bytes.push(...src);
    });
    C.set(bytes, 0x0400); C[0x0E70 + 2 * room] = 0; C[0x0E71 + 2 * room] = 4;
    return C;
  }
  out.parts = parts; out.cut = cut;

  function record(kit, D) {
    const cv = $('rr-cv'), c = cv.getContext('2d'), sel = $('rr-room'), at = $('rr-at'), box = $('rr-bytes'), small = document.createElement('canvas');
    small.width = 320; small.height = 200; const x = small.getContext('2d');
    for (let i = 0; i < 32; i++) { const o = document.createElement('option'); o.value = i; o.textContent = 'Room ' + hex(i); sel.append(o); }
    sel.value = 0x1C;
    let P = null, timer = 0;
    function show() {
      const k = +at.value, room = +sel.value, C = cut(D.M, room, k), part = P.all[k - 1];
      const keep = M.slice(0x0400, 0x0500), ptr = M.slice(0x0E70 + 2 * room, 0x0E72 + 2 * room);
      M.set(C.subarray(0x0400, 0x0500), 0x0400); M[0x0E70 + 2 * room] = 0; M[0x0E71 + 2 * room] = 4;
      const { r } = objectsOf(room);
      x.fillStyle = PAL[k ? r.bg & 15 : 0]; x.fillRect(0, 0, 320, 200);
      const passed = (kind) => P.all.findIndex((p) => p.kind === kind) < k;
      if (k) {
        const walls = P.all.findIndex((p) => p.what.startsWith('The end of the floors')) < k;
        if (!walls) for (let n = 0; n < 25; n++) { r.scr[40 * n] = 0x53; r.scr[40 * n + 39] = 0x53; }
        const save = M.slice(0x5000, 0x5090); if (room === 0x11 || room === 0x1B) { M.copyWithin(0x5000, 0x3063, 0x30F3); if (k < P.all.length) r.scr.forEach((g, i) => { if (g < 0x12) r.scr[i] = 0x53; }); }
        drawTextMC(x, 0x5000, r.scr, r.col, r.bg & 15, r.mc1 & 15, r.mc2 & 15); M.set(save, 0x5000);
        if (passed('doors')) { const [a0, a1, y0, y1, h0, h1] = r.entry; for (const [ax, ay, hi] of [[a0, y0, h0], [a1, y1, h1]]) for (const [pt, cl, dy, bit] of [[0x9E, 1, 12, 2], [0x9C, 11, 0, 4], [0x9D, 11, 21, 8]]) sprite(x, pt * 64 + 0x4000, ax + (hi & bit ? 256 : 0), ay + dy, cl, false); }
        for (const b of r.robots) sprite(x, 0x7000, b.x, b.y, r.spr.robot & 15, true, r.spr.mc1 & 15, r.spr.mc2 & 15);
        if (r.ball) sprite(x, 0x47C0, r.ball.x, r.ball.y, 0, true, r.spr.mc1 & 15, r.spr.mc2 & 15);
      }
      M.set(keep, 0x0400); M.set(ptr, 0x0E70 + 2 * room);
      c.imageSmoothingEnabled = false; c.drawImage(small, 0, 0, 960, 600);
      $('rr-say').textContent = part ? part.what + '.' : 'Nothing has been read yet.';
      [...box.children].forEach((e, i) => { e.className = i === k - 1 ? 'now' : i < k ? 'in' : ''; });
      const now = box.children[k - 1];
      if (now && (now.offsetTop < box.scrollTop || now.offsetTop + 24 > box.scrollTop + box.clientHeight)) box.scrollTop = now.offsetTop - 60;
    }
    function open() {
      stop(); P = parts(D.M, +sel.value); at.max = P.all.length; at.value = P.all.length; box.textContent = '';
      for (const p of P.all) { const e = document.createElement('span'); e.textContent = Array.from(D.M.subarray(P.p0 + p.at, P.p0 + p.at + p.n)).map((v) => v.toString(16).toUpperCase().padStart(2, '0')).join(' '); box.append(e, ); box.append(' '); }
      show();
    }
    const stop = () => { clearInterval(timer); timer = 0; $('rr-play').textContent = 'Build it'; };
    $('rr-play').onclick = () => {
      if (timer) { stop(); return; }
      at.value = 0; show(); $('rr-play').textContent = 'Stop';
      timer = setInterval(() => { at.value = +at.value + 1; show(); if (+at.value >= +at.max) stop(); }, 260);
    };
    at.oninput = () => { stop(); show(); };
    sel.onchange = open; open();
    let total = 0; for (let i = 0; i < 32; i++) total += parts(D.M, i).length;
    $('rr-total').textContent = total.toLocaleString('en'); out.total = total;
    out.record = { open, get parts() { return P; } };
    return open;
  }

  function rooms(kit, D) {
    const sheet = $('rm-sheet'), thumbs = [];
    function paintSheet() {
      thumbs.forEach((b, i) => { const c = document.createElement('canvas'); c.width = 320; c.height = 200; paintRoom(c.getContext('2d'), i, false); const t = b.firstChild; t.width = 160; t.height = 100; t.getContext('2d').drawImage(c, 0, 0, 160, 100); });
    }
    for (let i = 0; i < 32; i++) { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', 'Room ' + hex(i)); b.title = 'Room ' + hex(i); b.append(document.createElement('canvas')); b.onclick = () => { rsel.value = i; drawRoomCanvas(); }; sheet.append(b); thumbs.push(b); }
    paintSheet();
    const o = { room: +rsel.value, side: 0, drag: true, wipe: false,
      setup(t) { t.M.set(D.M.subarray(0x0E70, 0x2052), 0x0E70); },
      draw(ctx, t) {
        if (!$('rcontents').checked || !t.entered) return;
        ctx.font = '7px monospace'; ctx.textBaseline = 'top';
        for (const f of furniture) { const text = CONT(f.v); if (!text || text === 'computer') continue;
          const x = f.col * 8 + 24, y = f.row * 8 + 51; ctx.fillStyle = 'rgba(255,240,194,.92)'; ctx.fillRect(x, y - 8, text.length * 4.3 + 4, 8);
          ctx.strokeStyle = '#ffd54a'; ctx.lineWidth = 1; ctx.strokeRect(x + .5, y + .5, f.w * 8 - 1, Math.max(1, f.h) * 8 - 1); ctx.fillStyle = '#000'; ctx.fillText(text, x + 2, y - 7); }
      },
      tick(t) { if (t.M[0x7E] === o.room && t.M[0xD6] !== t.found) { t.found = t.M[0xD6]; } } };
    let furniture = objectsOf(o.room).objs;
    const s = kit.scene(rcv, o);
    openRoom = (room) => {
      o.room = room; o.side = room >= 0x18 ? 1 : 0; furniture = objectsOf(room).objs;
      s.start();
      thumbs.forEach((b, i) => b.setAttribute('aria-pressed', String(i === room)));
      const { r, objs } = objectsOf(room), n = r.robots.length, fur = objs.filter((f) => f.type !== 0x18 && f.type !== 0x19).length;
      const names = S.robots(D.M, room).map((v) => { const k = Array.from(D.M.subarray(0x2212, 0x2232)).indexOf(v); return k < 0 ? '' : RobotScript.NAMES[k]; });
      const e = $('rcap'); e.textContent = '';
      const b = document.createElement('b'); b.textContent = `Room ${hex(room)}`;
      e.append(b, room === 0x11 || room === 0x1B ? ', a code room. Up in front of the computer starts its puzzle.' : `: ${n ? (n === 1 ? 'one robot' : n + ' robots') : 'no robots'}${r.ball ? ' and the ball' : ''}, ${fur} things to search${room === 5 ? ", and the way to Elvin's control room" : ''}.` + (names.length ? ' From the first robot on: ' + names.map((x) => x[0].toLowerCase() + x.slice(1)).join('; ') + '.' : ''));
    };
    openRoom(o.room);
    S.stick($('rm-stick'), s); S.sound($('rm-sound'), s);
    out.rooms = { s, open: (n) => { rsel.value = n; drawRoomCanvas(); } };
    return () => { paintSheet(); openRoom(o.room); };
  }

  function deal(kit, D, changed) {
    const C = ['#56ac4d', '#edf171', '#75cec8'];
    const piece = (img, colour) => { const c = document.createElement('canvas'); c.width = 48; c.height = 21; const x = c.getContext('2d'); x.fillStyle = colour;
      for (let i = 0; i < 144; i++) { const g = i >> 3, y = Math.floor(g / 6) * 8 + (i & 7); if (y > 20) continue; for (let b = 0; b < 8; b++) if (img[i] & 0x80 >> b) x.fillRect(g % 6 * 8 + b, y, 1, 1); } return c; };
    function word() {
      const cv = $('dl-word'), c = cv.getContext('2d'), show = $('dl-secret').checked;
      c.fillStyle = '#000'; c.fillRect(0, 0, 80, 8);
      for (let i = 0; i < 9; i++) { const g = show ? D.M[0x4FB5 + i] : 0x95, set = show ? 0x5800 : 0x4800; C64.drawGlyph(c, D.M.subarray(set, set + 0x800), g, 4 + 8 * i, 0, 1, '#a9ff9f'); }
    }
    function show() {
      const M2 = D.M;
      word();
      const pz = $('dl-puzzles'); pz.textContent = '';
      for (let k = 8; k >= 0; k--) { const d = document.createElement('div'); d.append(piece(M2.subarray(0xC9F0 + 144 * k, 0xC9F0 + 144 * k + 144), '#e9e7e1')); for (let n = 0; n < 4; n++) d.append(piece(D.piece(n + 4 * (8 - k)), C[(8 - k) % 3])); pz.append(d); }
      const rb = $('dl-robots'); rb.textContent = '';
      for (let i = 0; i < 32; i++) S.robots(M2, i).forEach((v) => { const k = Array.from(M2.subarray(0x2212, 0x2232)).indexOf(v), p = document.createElement('p'), b = document.createElement('b'); b.textContent = hex(i); p.append(b, RobotScript.NAMES[k] || ''); rb.append(p); });
      const h = $('dl-hide').getContext('2d'); let n = 0; const count = { p: 0, s: 0, l: 0, none: 0 };
      const places = new Set(); for (let a = 0x30F3; a < 0x31F3; a += 2) places.add(M2[a] | M2[a + 1] << 8);   // two are in the table twice
      for (const a of places) { const v = M2[a], kind = v < 0x24 ? 'p' : v === 0xFC ? 's' : v === 0xFD ? 'l' : 'none'; count[kind]++; h.fillStyle = { p: C[0], s: C[1], l: C[2], none: '#4a4a4a' }[kind]; h.fillRect(n % 18, Math.floor(n / 18), 1, 1); n++; }
      out.count = count;
    }
    const fresh = () => { D.M = kit.deal(); const T = D.M.slice(), play = MissionPlay.create({ M: T, Port: MissionPort, say: () => [], keep: {} }); D.piece = (n) => { play.P.build_piece(n); return T.slice(0x5000, 0x5090); }; M.set(D.M.subarray(0x0E70, 0x2052), 0x0E70); };
    out.deal = () => { fresh(); show(); changed.forEach((f) => f()); };
    $('dl-deal').onclick = out.deal; $('dl-secret').onchange = word;
    return { fresh, show };
  }

  S.page().then((kit) => {
    const D = {}, changed = [], d = deal(kit, D, changed);
    d.fresh(); d.show();
    for (const f of [rooms, record]) try { changed.push(f(kit, D)); } catch (e) { console.error(e); }
    out.D = D; out.ready = true;
  }).catch(S.fail);
})();
