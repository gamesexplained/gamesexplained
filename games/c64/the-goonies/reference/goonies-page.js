// The widgets of The Goonies' tabs. Every one draws from the game's own bytes, rebuilt from
// listing.json by the site's C64.load() (../../lib/c64.js).
const GOON = (function () {
  'use strict';
  // The eight scenes in play order, with the scene index the game keeps in $12B9.
  const SCENES = [
    { n: 1, idx: 0, name: 'The Fratellis’ hideout', img: 'reference/scene1-hideout.png' },
    { n: 2, idx: 2, name: 'The cavern lake', img: 'reference/scene2-lake.png' },
    { n: 3, idx: 1, name: 'The pipes', img: 'reference/scene3-pipes.png' },
    { n: 4, idx: 3, name: 'The rolling rocks', img: 'reference/scene4-rocks.png' },
    { n: 5, idx: 4, name: 'The bird, the eggs and the lava', img: 'reference/scene5-skull.png' },
    { n: 6, idx: 5, name: 'The cage', img: 'reference/scene6-cage.png' },
    { n: 7, idx: 6, name: 'The octopus', img: 'reference/scene7-octopus.png' },
    { n: 8, idx: 7, name: 'The pirate ship', img: 'reference/scene8-ship.png' },
  ];
  // Every cell of every scene shows black and the same three colours (fill_screens $691E,
  // fill_colour_ram $6905): bit pair 01 is the screen's high nibble (2, red), 10 its low nibble
  // (6, blue), 11 the colour RAM (1, white).
  const COLS = () => [null, C64.PAL[2], C64.PAL[6], C64.PAL[1]];
  const KINDS = [
    { k: 0, name: 'wall on the left', col: '#ff5a4f' },
    { k: 1, name: 'wall on the right', col: '#ff9f1c' },
    { k: 2, name: 'ceiling', col: '#ffe14d' },
    { k: 3, name: 'floor', col: '#5cff6b' },
    { k: 4, name: 'floor over a ladder', col: '#3fe0ff' },
    { k: 5, name: 'ladder', col: '#5b8cff' },
    { k: 6, name: 'water', col: '#d36bff' },
    { k: 7, name: 'bar to hang from', col: '#ffffff' },
  ];

  let gameP = null;
  function load() { if (!gameP) gameP = C64.load('listing.json'); return gameP; }
  const w = (ram, a) => ram[a] | ram[a + 1] << 8;
  const hex = (v, n) => '$' + v.toString(16).toUpperCase().padStart(n || 4, '0');
  function el(tag, attrs, kids) {
    const e = document.createElement(tag);
    for (const k in attrs || {}) { if (k === 'text') e.textContent = attrs[k]; else if (k === 'html') e.innerHTML = attrs[k]; else e.setAttribute(k, attrs[k]); }
    for (const c of kids || []) e.append(c);
    return e;
  }
  function code(a) { const c = document.createElement('code'); c.textContent = hex(a); return c; }

  // A shape as draw_shape ($6D4E) reads it: width in bytes, height in lines, then the bytes, row
  // by row. Draws onto ctx at pixel (px, py), each C64 pixel s screen pixels.
  function drawShape(ctx, ram, a, px, py, s) {
    const wd = ram[a], ht = ram[a + 1], cols = COLS();
    for (let y = 0; y < ht; y++) for (let x = 0; x < wd; x++) {
      const b = ram[a + 2 + y * wd + x];
      for (let p = 0; p < 4; p++) {
        const v = (b >> (6 - 2 * p)) & 3;
        if (!v) continue;
        ctx.fillStyle = cols[v];
        ctx.fillRect(px + (x * 8 + p * 2) * s, py + y * s, 2 * s, s);
      }
    }
  }

  // The shape table at $70BE for one scene: shapes 0-15 come from the scene's two blocks of
  // pointers (scene_shape_blocks $7049), shapes 16-57 are shared ($713E). Each shape has four
  // pointers, one for each value of x AND 3.
  function shapeTable(ram, idx) {
    const t = [];
    for (let h = 0; h < 2; h++) {
      const blk = w(ram, 0x7049 + 4 * idx + 2 * h);
      for (let i = 0; i < 8; i++) t.push([0, 1, 2, 3].map(k => w(ram, blk + 8 * i + 2 * k)));
    }
    for (let i = 16; i < 58; i++) t.push([0, 1, 2, 3].map(k => w(ram, 0x70BE + 8 * i + 2 * k)));
    return t;
  }

  // The rectangles of a scene, as load_scene_tables ($1189) points the collision tests at them.
  function rects(ram, idx) {
    const n = ram[0x11F7 + idx], P = [0, 1, 2, 3, 4].map(k => w(ram, 0x1201 + 20 * k + 2 * idx));
    const r = [];
    for (let j = 0; j < n; j++) r.push({ j, kind: ram[P[0] + j], l: ram[P[1] + j], t: ram[P[2] + j], r: ram[P[3] + j], b: ram[P[4] + j], at: P[0] + j });
    return { n, ptrs: P, list: r };
  }

  // The step control the site uses for things of one kind: before, a list, after.
  function picker(root, items, onPick, start) {
    const box = el('div', { class: 'pick' });
    const prev = el('button', { class: 'step', type: 'button', 'aria-label': 'Previous', text: '‹' });
    const next = el('button', { class: 'step', type: 'button', 'aria-label': 'Next', text: '›' });
    const sel = el('select', { 'aria-label': 'Choose a scene' });
    items.forEach((t, i) => sel.append(el('option', { value: i, text: t })));
    box.append(prev, sel, next); root.append(box);
    const go = i => { i = (i + items.length) % items.length; sel.value = i; onPick(i); };
    prev.onclick = () => go(+sel.value - 1); next.onclick = () => go(+sel.value + 1);
    sel.onchange = () => go(+sel.value);
    go(start || 0);
    return go;
  }

  // Maps: each scene's screenshot with its collision rectangles over it. A rectangle's edges are
  // in the object's own coordinates: x in units of two pixels, lines from the top of the bitmap's
  // second character row (row_addr_lo $694E starts at $2140).
  async function mountMap(root) {
    let G; try { G = await load(); } catch (e) { root.textContent = 'The map needs listing.json: ' + e.message; return; }
    const ram = G.ram, S = 2, OX = 32, OY = 43;
    const show = new Set([0, 1, 2, 3, 4, 5, 6, 7]);
    const pickRow = el('div'); root.append(pickRow);
    const keys = el('div', { class: 'row' }); root.append(keys);
    const heading = el('h3', { class: 'scene-heading' }); root.append(heading);
    const cv = el('canvas', { class: 'scr', width: 384 * S, height: 272 * S, role: 'img', 'aria-label': 'Scene collision map' }); root.append(cv);
    root.append(keys);
    const guide = el('a', { text: 'Read this scene’s solution' }); root.append(el('p', {}, [guide]));
    const info = el('p', { class: 'kv' }); root.append(info);
    const detail = el('details', { class: 'reference-detail' });
    const summary = el('summary'); detail.append(summary);
    const tbl = el('div', { class: 'tablewrap', role: 'region', 'aria-label': 'Collision rectangle data', tabindex: '0' }); detail.append(tbl); root.append(detail);
    const ctx = cv.getContext('2d'); ctx.imageSmoothingEnabled = false;
    let cur = null, img = null, hover = -1;
    for (const K of KINDS) {
      const b = el('button', { class: 'b', type: 'button', 'aria-pressed': 'true' });
      b.append(el('span', { class: 'sw', style: 'background:' + K.col }), document.createTextNode(K.k + ' ' + K.name));
      b.onclick = () => { if (show.has(K.k)) show.delete(K.k); else show.add(K.k); b.setAttribute('aria-pressed', show.has(K.k)); draw(); };
      keys.append(b);
    }
    function draw() {
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, cv.width, cv.height);
      if (img && img.complete) ctx.drawImage(img, 0, 0, 384 * S, 272 * S);
      ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(0, 0, cv.width, cv.height);
      const tags = [];
      for (const q of cur.list) {
        const off = q.kind & 0x80, K = KINDS[q.kind & 7];
        if (!show.has(q.kind & 7)) continue;
        const x0 = (OX + 2 * q.l) * S, y0 = (OY + q.t) * S, x1 = (OX + 2 * q.r + 2) * S, y1 = (OY + q.b + 1) * S;
        ctx.strokeStyle = K.col; ctx.lineWidth = q.j === hover ? 4 : 2;
        ctx.setLineDash(off ? [6, 5] : []);
        ctx.strokeRect(x0 + 1, y0 + 1, Math.max(2, x1 - x0 - 2), Math.max(2, y1 - y0 - 2));
        tags.push([x0, y0, q.kind & 7, K.col]);
      }
      ctx.setLineDash([]);
      // the kind number in each rectangle's corner, so the kinds read without colour
      ctx.font = 'bold 11px "IBM Plex Mono", ui-monospace, monospace'; ctx.textBaseline = 'top';
      for (const [x, y, k, col] of tags) {
        ctx.fillStyle = '#000'; ctx.fillRect(x, y, 11, 13);
        ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.strokeRect(x + .5, y + .5, 10, 12);
        ctx.fillStyle = '#fff'; ctx.fillText(String(k), x + 2, y + 1);
      }
    }
    function table(sc) {
      const t = el('table', { class: 't' });
      t.append(el('tr', {}, ['#', 'Kind', 'Left', 'Top', 'Right', 'Bottom'].map(h => el('th', { text: h }))));
      for (const q of cur.list) {
        const tr = el('tr', {}, [
          el('td', { text: q.j }),
          el('td', {}, [el('span', { class: 'sw', style: 'background:' + KINDS[q.kind & 7].col }), document.createTextNode((q.kind & 7) + ' ' + KINDS[q.kind & 7].name + (q.kind & 0x80 ? ', out of use' : ''))]),
          el('td', { class: 'n', text: q.l }), el('td', { class: 'n', text: q.t }), el('td', { class: 'n', text: q.r }), el('td', { class: 'n', text: q.b })]);
        tr.tabIndex = 0;
        tr.onfocus = tr.onmouseenter = () => { hover = q.j; draw(); }; tr.onblur = tr.onmouseleave = () => { hover = -1; draw(); };
        t.append(tr);
      }
      tbl.replaceChildren(t);
    }
    picker(pickRow, SCENES.map(s => 'Scene ' + s.n + ': ' + s.name), i => {
      const sc = SCENES[i]; hover = -1;
      heading.textContent = 'Scene ' + sc.n + ': ' + sc.name;
      summary.textContent = 'Rectangle data for scene ' + sc.n;
      cv.setAttribute('aria-label', 'Saved collision map for scene ' + sc.n + ': ' + sc.name);
      guide.href = 'gameplay.html?scene=' + sc.n + '#scenes';
      if (typeof GOONPAGES !== 'undefined') GOONPAGES.setScene(sc.n);
      cur = rects(ram, sc.idx);
      const nextImage = new Image(); img = nextImage; nextImage.onload = () => { if (img === nextImage) draw(); }; nextImage.src = sc.img;
      info.replaceChildren(document.createTextNode('Scene index ' + sc.idx + ' · ' + cur.n + ' rectangles · kinds at '), code(cur.ptrs[0]),
        document.createTextNode(', edges at '), code(cur.ptrs[1]), document.createTextNode(', '), code(cur.ptrs[2]),
        document.createTextNode(', '), code(cur.ptrs[3]), document.createTextNode(', '), code(cur.ptrs[4]));
      table(sc); draw();
    }, typeof GOONPAGES !== 'undefined' ? GOONPAGES.sceneIndex() : 0);
  }

  // Graphics: the shape table of a chosen scene, every shape at its size, with its copies.
  // Who each shape belongs to, from the routines that set an object's shape ($54,x) or its base
  // shape ($8B,x): goonie_frame adds frames 0-7 to a base. Shapes with no known owner say so.
  const FRAME = ['walking right', 'walking left', 'walking right', 'walking left', 'climbing', 'climbing or hanging', 'standing', 'hanging'];
  const OWNERS = { 16: 'the flier (the bats of scene 4), frame 1', 17: 'the flier (the bats of scene 4), frame 2', 18: 'the flier (the bats of scene 4), frame 3', 19: 'the flier (the bats of scene 4), frame 4',
    20: 'Mama Fratelli, walking right', 21: 'Mama Fratelli, walking left', 22: 'Mama Fratelli, walking right', 23: 'Mama Fratelli, walking left',
    24: 'Mama Fratelli, surprised', 25: 'Mama Fratelli, surprised', 26: 'Mama Fratelli, standing', 27: 'Mama Fratelli, frame 7 (hanging)',
    28: 'a Goonie dying, first', 29: 'a Goonie dying, second', 30: 'a rolling rock (scene 4); also set on a new drip in scene 6 before its first pass', 31: 'an egg, as it drops',
    32: 'the bird', 33: 'the bird', 34: 'the bird', 35: 'the bird', 36: 'the bird', 37: 'the bird',
    38: 'an egg cracking, or lost in the lava', 40: 'a hatchling, frame 1', 41: 'a hatchling, frame 2', 42: 'a hatchling, frame 3',
    43: 'the drip, growing', 44: 'the drip, growing', 45: 'the drip, falling', 46: 'the drip, falling', 47: 'the drip, as it appears',
    48: "scene 7's crate", 56: "scene 8's second Goonie, hanging; also one of Mama Fratelli's standing frames there", 57: 'Mama Fratelli in scene 8, standing' };
  function owner(n) {
    if (n < 16) return (n < 8 ? 'First' : 'Second') + ' Goonie, ' + FRAME[n & 7];
    if (n >= 49 && n <= 55) return "Scene 8's second Goonie, " + FRAME[n - 49];
    const o = OWNERS[n]; return o ? o[0].toUpperCase() + o.slice(1) : 'Owner not traced';
  }
  async function mountShapes(root, shared) {
    let G; try { G = await load(); } catch (e) { root.textContent = 'The shapes need listing.json: ' + e.message; return; }
    const ram = G.ram;
    const pickRow = el('div'); if (!shared) root.append(pickRow);
    const heading = el('h3', { class: 'scene-heading' }); root.append(heading);
    const opts = el('div', { class: 'row' }); root.append(opts);
    const btn = el('button', { class: 'b', type: 'button', 'aria-pressed': 'false', text: 'Show all four copies' });
    opts.append(btn);
    const gal = el('div', { class: 'gal' }); root.append(gal);
    let idx = 0, all = false;
    btn.onclick = () => { all = !all; btn.setAttribute('aria-pressed', all); render(); };
    function render() {
      gal.replaceChildren();
      const t = shapeTable(ram, idx);
      t.forEach((ptrs, n) => {
        const uniq = [...new Set(ptrs)];
        const list = all ? ptrs : [ptrs[0]];
        const wmax = Math.max(...list.map(a => ram[a])), hmax = Math.max(...list.map(a => ram[a + 1]));
        const s = 3, gap = 6;
        const cv = el('canvas', { width: list.length * (wmax * 8 * s + gap), height: hmax * s, role: 'img', 'aria-label': 'Shape ' + n + (all ? ', four horizontal offsets' : '') });
        const ctx = cv.getContext('2d');
        ctx.fillStyle = '#000'; ctx.fillRect(0, 0, cv.width, cv.height);
        list.forEach((a, i) => drawShape(ctx, ram, a, i * (wmax * 8 * s + gap), 0, s));
        cv.style.background = '#000';
        const cap = el('figcaption');
        cap.append(el('b', { text: owner(n) }), el('br'));
        cap.append(document.createTextNode('Shape ' + n + ' · ' + ram[ptrs[0]] * 4 + '×' + ram[ptrs[0] + 1] + ' · '));
        cap.append(code(ptrs[0]));
        cap.append(document.createTextNode(uniq.length === 1 ? ' · one copy' : ' · ' + uniq.length + ' copies'));
        gal.append(el('figure', { class: 'gal-cell' }, [cv, cap]));
      });
    }
    function select(i) { idx = SCENES[i].idx; heading.textContent = 'Shapes for scene ' + SCENES[i].n + ': ' + SCENES[i].name; render(); }
    if (!shared) picker(pickRow, SCENES.map(s => 'Scene ' + s.n + ': ' + s.name), select);
    return select;
  }

  // Graphics: a walking Goonie, drawn the way draw_object ($0C8A) and goonie_frame ($0C36) draw it,
  // pass by pass: x moves two units a pass, the column is x / 4, and bit 1 of x picks the frame.
  async function mountWalk(root) {
    let G; try { G = await load(); } catch (e) { root.textContent = 'The walk needs listing.json: ' + e.message; return; }
    const ram = G.ram, s = 4; let t = shapeTable(ram, 0);
    const heading = el('h3', { class: 'scene-heading' }); root.append(heading);
    const cv = el('canvas', { class: 'scr', width: 112 * s, height: 30 * s, role: 'img', 'aria-label': 'Walking frame and bitmap columns' });
    const imageWrap = el('div', { class: 'gifw' }); root.append(imageWrap); imageWrap.append(cv);
    const download = el('button', { class: 'gifb', 'data-own-look': '', type: 'button', text: '↓', title: 'Download this walking diagram as a GIF (80 ms per frame)', 'aria-label': 'Download walking diagram GIF' }); imageWrap.append(download);
    const row = el('div', { class: 'row' }); root.append(row);
    const step = el('button', { class: 'b', type: 'button', text: 'Next pass' });
    const play = el('button', { class: 'b', type: 'button', 'aria-pressed': 'false', text: 'Walk' });
    row.append(step, play);
    const reset = el('button', { class: 'b', type: 'button', text: 'Reset walk' }); row.append(reset);
    const out = el('p', { class: 'kv' }); root.append(out);
    const ctx = cv.getContext('2d');
    let x = 8, timer = null;
    function draw() {
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.strokeStyle = 'rgba(255,255,255,.18)';
      for (let c = 0; c <= 56; c++) { ctx.beginPath(); ctx.moveTo(c * 8 * s + .5, 0); ctx.lineTo(c * 8 * s + .5, cv.height); ctx.stroke(); }
      const frame = (x & 2) ? 2 : 0, a = t[frame][x & 3];
      drawShape(ctx, ram, a, (x >> 2) * 8 * s, 6 * s, s);
      // a downward arrow marks the position, so it reads by shape as well as colour
      const px = 2 * x * s + 1;
      ctx.fillStyle = '#ffe14d'; ctx.beginPath(); ctx.moveTo(px - 2.5 * s, 0); ctx.lineTo(px + 2.5 * s, 0); ctx.lineTo(px, 5 * s); ctx.closePath(); ctx.fill();
      out.replaceChildren(document.createTextNode('x = ' + x + ' (' + 2 * x + ' pixels) · column ' + (x >> 2) + ' · frame ' + frame + ' · '), code(a));
    }
    function nextX(value) { const n = value + 2, frame = (n & 2) ? 2 : 0; return ((n >> 2) * 8 + ram[t[frame][n & 3]] * 8 > 112) ? 8 : n; }
    function adv() { x = nextX(x); draw(); }
    function stop() { clearInterval(timer); timer = null; play.setAttribute('aria-pressed', 'false'); play.textContent = 'Walk'; }
    reset.onclick = () => { stop(); x = 8; draw(); };
    document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
    step.onclick = adv;
    play.onclick = () => {
      if (timer) { stop(); return; }
      timer = setInterval(adv, 80); play.setAttribute('aria-pressed', 'true'); play.textContent = 'Pause walk';   // a pass is four frames, 80 ms
    };
    download.onclick = () => {
      const saved = x, frames = []; stop(); x = 8;
      do { draw(); frames.push(ctx.getImageData(0, 0, cv.width, cv.height)); x = nextX(x); } while (x !== 8);
      x = saved; draw(); GOONPAGES.saveGif(frames, download.dataset.scene || '1');
    };
    function select(i) { stop(); x = 8; t = shapeTable(ram, SCENES[i].idx); heading.textContent = 'Walk for scene ' + SCENES[i].n + ': ' + SCENES[i].name; download.dataset.scene = SCENES[i].n; draw(); }
    select(0); return select;
  }

  // Gameplay: the jump arc. A Goonie jumping up and to the right, pass by pass: the lines are the
  // table above it (move_object's jump from a floor at line 102), x moves two units a pass, and the
  // frame is the walking frame goonie_frame ($0C36) picks from bit 1 of x, as it does in the air.
  async function mountJump(root) {
    let G; try { G = await load(); } catch (e) { root.textContent = 'The jump needs listing.json: ' + e.message; return; }
    const ram = G.ram, s = 4, t = shapeTable(ram, 0), LINES = [102, 98, 95, 93, 92, 92, 93, 95, 98, 102], X0 = 8, TOP = 80;
    const cv = el('canvas', { class: 'scr', width: 96 * s, height: 52 * s, role: 'img', 'aria-label': 'A Goonie jumping up and to the right over ten passes, with a numbered dot at the top of its head for each pass' });
    root.append(cv);
    const row = el('div', { class: 'row' }); root.append(row);
    const step = el('button', { class: 'b', type: 'button', text: 'Next pass' });
    const play = el('button', { class: 'b', type: 'button', 'aria-pressed': 'false', text: 'Jump' });
    row.append(step, play);
    const out = el('p', { class: 'kv', 'aria-live': 'polite' }); root.append(out);
    const ctx = cv.getContext('2d');
    let n = 0, timer = null;
    const xAt = (i) => X0 + 2 * i;
    function draw() {
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, cv.width, cv.height);
      const a0 = t[0][xAt(0) & 3], floor = LINES[0] + ram[a0 + 1] - TOP;
      ctx.strokeStyle = '#b2b2b2'; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(0, floor * s + .5); ctx.lineTo(cv.width, floor * s + .5); ctx.stroke(); ctx.setLineDash([]);
      const x = xAt(n), frame = (x & 2) ? 2 : 0, a = t[frame][x & 3];
      drawShape(ctx, ram, a, (x >> 2) * 8 * s, (LINES[n] - TOP) * s, s);
      ctx.font = 'bold 11px monospace'; ctx.textAlign = 'center';
      for (let i = 0; i <= n; i++) {
        const px = (2 * xAt(i) + 12) * s, py = (LINES[i] - TOP) * s;
        ctx.fillStyle = '#ffe14d'; ctx.fillRect(px - 3, py - 3, 6, 6);
        ctx.fillStyle = '#ffffff'; ctx.fillText(String(i + 1), px, py - 8);
      }
      out.textContent = 'Pass ' + (n + 1) + ' · line ' + LINES[n] + ' · x ' + x + (n === 9 ? ' · back on the floor' : '');
    }
    function stop() { clearInterval(timer); timer = null; play.setAttribute('aria-pressed', 'false'); play.textContent = 'Jump'; }
    function adv() { n = (n + 1) % 10; draw(); if (n === 9 && timer) stop(); }
    step.onclick = () => { stop(); adv(); };
    play.onclick = () => { if (timer) { stop(); return; } n = 0; draw(); timer = setInterval(adv, 320); play.setAttribute('aria-pressed', 'true'); play.textContent = 'Stop'; };   // a pass is four frames, 80 ms; shown four times slower
    document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
    n = 9; draw();
  }

  // Music: the four tunes through the port of the Pearl Music Player.
  async function mountMusic(root) {
    if (!window.C64Sid) { root.textContent = 'This player needs the site’s shared script, lib/sid.js.'; return; }
    if (!window.GOONMUSIC) { root.textContent = 'This player needs reference/goonies-music.js.'; return; }
    let G; try { G = await load(); } catch (e) { root.textContent = e.message; return; }
    C64Sid.mount(root, {
      driver: GOONMUSIC.createDriver,
      data: Array.from(G.ram.slice(0xBA00, 0xD000)),
      tunes: ['Tune 0: the title and the ending', 'Tune 1: scenes 1, 5, 7, and 8', 'Tune 2: scenes 3 and 4', 'Tune 3: scene 2'],
      rows: [
        { k: 'Reading', f: (v) => v.on ? v.data : 'not used' },
        { k: 'Waveform', f: (v) => ({ 0x11: 'triangle', 0x21: 'sawtooth', 0x41: 'pulse', 0x81: 'noise', 0x51: 'triangle + pulse' })[v.waveform & 0xFB] || hex(v.waveform, 2) },
      ],
    });
  }

  // The 21 sound effects, each started the game's way with every voice free: start_sound looks from
  // voice 3 down ($92FD), so each plays on voice 3.
  const EFFECTS = [
    [0, 'Sound 0: never played; no call starts it'], [1, 'Sound 1: the water tank tips over (scene 1)'],
    [2, 'Sound 2: the money press (scene 1)'], [3, 'Sound 3: the gunman (scene 3)'],
    [4, 'Sound 4: the pipe bursts (scene 3)'], [5, 'Sound 5: the spring (scene 2)'],
    [6, 'Sound 6: fire swaps the Goonies'], [7, 'Sound 7: the bell (scene 4)'],
    [8, 'Sound 8: never played; no call starts it'], [9, 'Sound 9: the flipper lever (scene 7)'],
    [10, 'Sound 10: a splash (drips, and the sea in scene 8)'], [11, 'Sound 11: the cage’s first pad (scene 6)'],
    [12, 'Sound 12: the cage’s second pad (scene 6)'], [13, 'Sound 13: the cage’s third pad (scene 6)'],
    [14, 'Sound 14: a Goonie in water'], [15, 'Sound 15: a lift creaks (scenes 2 and 8)'],
    [19, 'Sound 19: never played; no call starts it'], [20, 'Sound 20: the acid drop (scene 3)'],
    [21, 'Sound 21: coins hit the sea (scene 8)'], [22, 'Sound 22: a rolling rock (scene 4)'],
    [23, 'Sound 23: a weight thuds down (scene 2)'],
  ];
  async function mountEffects(root) {
    if (!window.C64Sid || !window.GOONMUSIC) { root.textContent = 'This player needs lib/sid.js and reference/goonies-music.js.'; return; }
    let G; try { G = await load(); } catch (e) { root.textContent = e.message; return; }
    C64Sid.mount(root, {
      message: 'Choose an effect to start.',
      driver: GOONMUSIC.createEffects,
      data: { sounds: Array.from(G.ram.slice(0x9384, 0x93EC)), driver: Array.from(G.ram.slice(0xBA00, 0xD000)), list: EFFECTS.map(e => e[0]) },
      tunes: EFFECTS.map(e => e[1]),
      rows: [{ k: 'Effect', f: (v) => v.on ? String(v.effect) : 'none' }],
    });
  }

  return { SCENES, KINDS, load, drawShape, shapeTable, rects, picker, mountMap, mountShapes, mountWalk, mountJump, mountMusic, mountEffects, hex, el };
})();
if (typeof module !== 'undefined') module.exports = GOON;
