// Scene selection, control examples, and diagram exports for The Goonies.
const GOONPAGES = (() => {
  'use strict';
  function sceneIndex() {
    const n = Number(new URL(location.href).searchParams.get('scene'));
    return Number.isInteger(n) && n >= 1 && n <= 8 ? n - 1 : 0;
  }
  function setScene(n) {
    const u = new URL(location.href); u.searchParams.set('scene', n);
    history.replaceState(null, '', u);
  }
  function mountGuide(root) {
    const rows = Array.from(document.querySelectorAll('#scene-reference tr')).slice(1);
    const pick = GOON.el('div'); root.append(pick);
    const heading = GOON.el('h3', { class: 'scene-heading', 'aria-live': 'polite' }); root.append(heading);
    const view = GOON.el('div', { class: 'scene-guide' }); root.append(view);
    const figure = GOON.el('figure', { class: 'scene-capture' });
    const image = GOON.el('img', { width: 384, height: 272 }); figure.append(image);
    figure.append(GOON.el('figcaption', { text: 'Original game capture. The solution describes the scene’s tasks; the picture shows a saved moment before they are completed.' }));
    const prose = GOON.el('div'); view.append(figure, prose);
    GOON.picker(pick, GOON.SCENES.map(sc => 'Scene ' + sc.n + ': ' + sc.name), i => {
      const sc = GOON.SCENES[i], cells = rows[i].querySelectorAll('td');
      heading.textContent = 'Scene ' + sc.n + ': ' + sc.name;
      image.src = sc.img; image.alt = heading.textContent;
      prose.replaceChildren();
      for (const [title, cell] of [['Opening the way', cells[1]], ['Hazards', cells[2]]]) {
        prose.append(GOON.el('h4', { text: title }));
        const p = GOON.el('p'); p.append(...Array.from(cell.childNodes).map(n => n.cloneNode(true))); prose.append(p);
      }
      if (sc.n === 8) prose.append(GOON.el('p', { class: 'note', text: 'Open question: the task routines accept either character, but whether the taller figure’s size restricts access has not been checked.' }));
      prose.append(GOON.el('a', { href: 'levels.html?scene=' + sc.n + '#map', text: 'Explore scene ' + sc.n + ' on the collision map →' }));
      setScene(sc.n);
    }, sceneIndex());
  }
  async function mountGraphics() {
    const selectShapes = await GOON.mountShapes(document.getElementById('shape-widget'), true);
    const selectWalk = await GOON.mountWalk(document.getElementById('walk-widget'));
    if (!selectShapes || !selectWalk) return;
    const root = document.getElementById('graphics-picker');
    root.append(GOON.el('p', { class: 'note', text: 'Selected scene controls both the walking demonstration and the shape gallery.' }));
    GOON.picker(root, GOON.SCENES.map(sc => 'Scene ' + sc.n + ': ' + sc.name), i => { selectWalk(i); selectShapes(i); setScene(i + 1); }, sceneIndex());
  }
  // Controls: the L key. A joystick drawn the way the player holds it, turned a quarter turn when L is
  // on, pushed the way the player chooses, and the scene's first Goonie doing what read_stick ($1742)
  // then reports: walk right or left, jump (up), or climb down (down).
  function mountRotation(root) {
    root.innerHTML = '<h3>Try the L-key direction change</h3><div class="row"><label>Push the stick <select aria-label="Physical stick direction"><option>Up</option><option>Right</option><option>Down</option><option>Left</option></select></label><button type="button" class="b" aria-pressed="false">L rotation off</button></div>'
      + '<div class="row" style="align-items:center;gap:18px;flex-wrap:wrap"><svg viewBox="-60 -60 120 120" width="150" height="150" role="img" aria-label="The joystick as the player holds it"></svg><canvas class="scr" width="192" height="144" style="max-width:192px" role="img" aria-label="The Goonie doing what the game reads"></canvas></div><p role="status"></p>';
    const select = root.querySelector('select'), button = root.querySelector('button'), out = root.querySelector('[role=status]');
    const svg = root.querySelector('svg'), cv = root.querySelector('canvas'), ctx = cv.getContext('2d');
    const DIRS = ['Up', 'Right', 'Down', 'Left'], VEC = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    let rotated = false, ram = null, table = null;
    const arrow = (x, y, dx, dy, col) => { const a = Math.atan2(dy, dx), L = 9; return '<line x1="' + x + '" y1="' + y + '" x2="' + (x + dx) + '" y2="' + (y + dy) + '" stroke="' + col + '" stroke-width="4"/><polygon fill="' + col + '" points="' + (x + dx) + ',' + (y + dy) + ' ' + (x + dx - L * Math.cos(a - .5)) + ',' + (y + dy - L * Math.sin(a - .5)) + ' ' + (x + dx - L * Math.cos(a + .5)) + ',' + (y + dy - L * Math.sin(a + .5)) + '"/>'; };
    function show() {
      const push = select.selectedIndex, read = rotated ? (push + 1) % 4 : push, [vx, vy] = VEC[push];
      // the base: a square with its fire button in one corner, so its quarter turn can be seen without colour
      svg.innerHTML = '<g transform="rotate(' + (rotated ? 90 : 0) + ')"><rect x="-38" y="-38" width="76" height="76" rx="8" fill="#2a2a2a" stroke="#b2b2b2" stroke-width="2"/><circle cx="-26" cy="-26" r="7" fill="#c46c71" stroke="#fff" stroke-width="1.5"/><text x="0" y="33" text-anchor="middle" font-size="10" fill="#fff" font-family="monospace">' + (rotated ? 'TURNED' : 'BASE') + '</text></g>'
        + '<circle cx="0" cy="0" r="6" fill="#555"/>' + arrow(0, 0, vx * 30, vy * 30, '#ffe14d') + '<circle cx="' + vx * 30 + '" cy="' + vy * 30 + '" r="9" fill="#fff" stroke="#000" stroke-width="2"/>';
      out.textContent = 'Push ' + DIRS[push].toLowerCase() + ' → the game reads ' + DIRS[read].toLowerCase() + (read === 0 ? ': the Goonie jumps, or climbs a ladder' : read === 2 ? ': the Goonie climbs down a ladder' : ': the Goonie walks ' + DIRS[read].toLowerCase()) + '. Fire stays unchanged.';
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, cv.width, cv.height);
      if (!ram) return;
      const s = 3, frame = [6, 0, 4, 1][read], a = table[frame][0], w = ram[a] * 8 * s, h = ram[a + 1] * s;
      const x = (cv.width - w) / 2, y = read === 0 ? 14 : 34;
      GOON.drawShape(ctx, ram, a, x, y, s);
      ctx.strokeStyle = '#b2b2b2'; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(0, 34 + h + 6.5); ctx.lineTo(cv.width, 34 + h + 6.5); ctx.stroke(); ctx.setLineDash([]);
      const [rx, ry] = VEC[read], cx = cv.width / 2, cy = 34 + h / 2;
      ctx.fillStyle = '#ffe14d'; ctx.beginPath();
      const tipx = cx + rx * (w / 2 + 34), tipy = read === 0 ? 8 : read === 2 ? cv.height - 6 : cy, bx = tipx - rx * 14, by = tipy - (read === 0 ? -14 : read === 2 ? 14 : 0);
      ctx.moveTo(tipx, tipy); ctx.lineTo(bx + (ry ? 8 : 0), by + (rx ? 8 : 0)); ctx.lineTo(bx - (ry ? 8 : 0), by - (rx ? 8 : 0)); ctx.closePath(); ctx.fill();
    }
    select.onchange = show;
    button.onclick = () => { rotated = !rotated; button.setAttribute('aria-pressed', rotated); button.textContent = 'L rotation ' + (rotated ? 'on' : 'off'); show(); };
    show();
    if (typeof GOON !== 'undefined') GOON.load().then((G) => { ram = G.ram; table = GOON.shapeTable(ram, 0); show(); }).catch(() => {});
  }
  // GIF encoder adapted from this repository’s Doctor Who page. The palette is
  // collected from the actual diagram pixels so the export keeps its colours.
  function lzw(px) {
    const out = [], clear = 256, eoi = 257;
    let cur = 0, nbits = 0, size = 9, next = 258, dict = new Map();
    const emit = c => { cur |= c << nbits; nbits += size; while (nbits >= 8) { out.push(cur & 255); cur >>>= 8; nbits -= 8; } };
    emit(clear); let prefix = px[0];
    for (let i = 1; i < px.length; i++) {
      const k = px[i], key = prefix * 4096 + k;
      if (dict.has(key)) { prefix = dict.get(key); continue; }
      emit(prefix);
      if (next < 4096) { dict.set(key, next++); if (next > (1 << size) && size < 12) size++; }
      else { emit(clear); dict = new Map(); size = 9; next = 258; }
      prefix = k;
    }
    emit(prefix); emit(eoi); if (nbits) out.push(cur & 255);
    return out;
  }
  function encodeGif(frames) {
    const palette = [], colours = new Map();
    const indexed = frames.map(f => {
      const px = new Uint8Array(f.width * f.height);
      for (let p = 0; p < px.length; p++) {
        const off = p * 4, colour = (f.data[off] << 16) | (f.data[off+1] << 8) | f.data[off+2];
        if (!colours.has(colour)) {
          if (palette.length === 256) throw new Error('The diagram exceeds the GIF palette');
          colours.set(colour, palette.length); palette.push(colour);
        }
        px[p] = colours.get(colour);
      }
      return px;
    });
    const b = [], s = t => { for (const c of t) b.push(c.charCodeAt(0)); }, word = v => b.push(v & 255, v >> 8);
    const W = frames[0].width, H = frames[0].height;
    s('GIF89a'); word(W); word(H); b.push(0xF7,0,0);
    for (let i=0;i<256;i++) { const c=palette[i]||0; b.push(c>>16,(c>>8)&255,c&255); }
    b.push(0x21,0xFF,11); s('NETSCAPE2.0'); b.push(3,1,0,0,0);
    for (const px of indexed) {
      b.push(0x21,0xF9,4,4,8,0,0,0,0x2C); word(0); word(0); word(W); word(H); b.push(0,8);
      const data=lzw(px);
      for(let i=0;i<data.length;i+=255) { const n=Math.min(255,data.length-i); b.push(n); for(let j=0;j<n;j++)b.push(data[i+j]); }
      b.push(0);
    }
    b.push(0x3B); return Uint8Array.from(b);
  }
  function saveGif(frames, scene) {
    const url = URL.createObjectURL(new Blob([encodeGif(frames)], {type:'image/gif'}));
    const a = document.createElement('a'); a.href=url; a.download='the-goonies-scene-'+scene+'-walk.gif'; document.body.append(a); a.click();
    setTimeout(()=>{ URL.revokeObjectURL(url);a.remove(); },1000);
  }
  return { sceneIndex, setScene, mountGuide, mountGraphics, mountRotation, saveGif, encodeGif };
})();
if (typeof module !== 'undefined') module.exports = GOONPAGES;
