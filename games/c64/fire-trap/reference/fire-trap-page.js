// Widgets for Fire Trap's pages. They draw the game's own data (fire-trap-data.js, from the listing).
const FTP = (function () {
  const D = window.FT;
  const un = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const maps = D.maps.map(un), blocks = D.blocks.map(un), chars = D.chars.map(un), sprites = un(D.sprites), actors = un(D.actors);
  const PAL = ['#000000', '#ffffff', '#883932', '#67b6bd', '#8b3f96', '#55a049', '#40318d', '#bfce72', '#8b5429', '#574200', '#b86962', '#505050', '#787878', '#94e089', '#7869c4', '#9f9f9f'];
  const NAMES = ['black', 'white', 'red', 'cyan', 'purple', 'green', 'blue', 'yellow', 'orange', 'brown', 'light red', 'dark grey', 'grey', 'light green', 'light blue', 'light grey'];
  const hex = (v, n) => '$' + v.toString(16).toUpperCase().padStart(n, '0');
  const el = (tag, attrs, ...kids) => {
    const e = document.createElement(tag);
    for (const k in attrs || {}) { if (k === 'text') e.textContent = attrs[k]; else e.setAttribute(k, attrs[k]); }
    kids.forEach((x) => e.append(x));
    return e;
  };
  // stage 1 to 16: the map, the tile set and the building's colour, as load_stage_map and the code at $14FD pick them
  function stage(n) {
    const s = n - 1;
    return { map: s & 3, set: (s >> 1) & 1, colour: D.colours[(((s & 12) >> 2) + s) & 3] & 15 };
  }
  function rgb(c) { const h = PAL[c]; return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  // draw the whole building, 10 columns by 80 rows of 4 by 4 characters, into a 320 by 2592 canvas; draw_screen puts each column of cells DY[c] character rows lower, from the table at $CAA4
  const DY = [0, 1, 2, 3, 4, 4, 3, 2, 1, 0];
  function drawMap(cv, n) {
    const st = stage(n), m = maps[st.map], bl = blocks[st.set], ch = chars[st.set];
    const bg = [0, 12, st.colour];
    const ctx = cv.getContext('2d'), img = ctx.createImageData(320, 2592), px = img.data;
    for (let i = 3; i < px.length; i += 4) px[i] = 255;
    for (let r = 0; r < 80; r++) for (let c = 0; c < 10; c++) {
      const v = m[r * 10 + c] % 73;
      for (let k = 0; k < 16; k++) {
        const code = bl[v * 32 + k], col = bl[v * 32 + 16 + k] & 15;
        for (let y = 0; y < 8; y++) {
          const byte = ch[code * 8 + y];
          for (let x = 0; x < 8; x++) {
            let ci;
            if (col & 8) ci = [bg[0], bg[1], bg[2], col & 7][(byte >> (6 - (x & 6))) & 3];
            else ci = (byte >> (7 - x)) & 1 ? col & 7 : bg[0];
            const [R, G, B] = rgb(ci);
            const X = (c * 4 + (k & 3)) * 8 + x, Y = (r * 4 + DY[c] + (k >> 2)) * 8 + y, o = (Y * 320 + X) * 4;
            px[o] = R; px[o + 1] = G; px[o + 2] = B; px[o + 3] = 255;
          }
        }
      }
    }
    ctx.putImageData(img, 0, 0);
    return st;
  }
  function mountMaps(root) {
    const bar = el('div', { class: 'row' });
    const info = el('p', { class: 'kv' });
    const wrap = el('div', { style: 'max-height:640px;overflow:auto;background:#000;border-radius:4px;text-align:center' });
    const cv = el('canvas', { width: 320, height: 2592, class: 'scr', style: 'max-width:640px;width:640px;margin:0 auto' });
    wrap.append(cv);
    let cur = 1;
    const btns = [];
    for (let n = 1; n <= 16; n++) {
      const b = el('button', { type: 'button', class: 'b', text: String(n), 'aria-pressed': n === 1 ? 'true' : 'false', 'aria-label': 'Stage ' + n });
      b.onclick = () => show(n);
      btns.push(b); bar.append(b);
    }
    function show(n) {
      cur = n;
      btns.forEach((b, i) => b.setAttribute('aria-pressed', i + 1 === n ? 'true' : 'false'));
      const st = drawMap(cv, n);
      info.innerHTML = '<b>Stage ' + n + '</b> · map ' + (st.map + 1) + ' of 4 (' + hex(0x8E00 + st.map * 0x320, 4) + ') · tile set ' + (st.set + 1) + ' of 2 · building colour ' + NAMES[st.colour] + ' (' + hex(st.colour, 2) + ')';
      wrap.scrollTop = 2592 * (640 / 320) - 640;
    }
    root.append(bar, info, wrap);
    show(1);
  }
  // the 128 sprite blocks at $6000-$7FFF
  const SPAL = { colour: ['#000000', '#e8a0a0', '#ffffff', '#f0d000'], grey: ['#000000', '#555555', '#aaaaaa', '#ffffff'] };
  function mountSprites(root) {
    const grid = el('div', { class: 'gal' });
    const bar = el('div', { class: 'row' });
    const tg = el('button', { type: 'button', class: 'b', text: 'Show the four values as greys', 'aria-pressed': 'false' });
    bar.append(tg);
    let pal = SPAL.colour;
    const cvs = [];
    for (let b = 0; b < 128; b++) {
      const cv = el('canvas', { width: 48, height: 42, title: 'block ' + hex(0x80 + b, 2) + ' at ' + hex(0x6000 + b * 64, 4) });
      cv.style.width = '96px'; cv.style.height = '84px'; cv.style.background = '#000'; cv.style.borderRadius = '4px'; cv.style.imageRendering = 'pixelated';
      const fig = el('figure', { class: 'gal-cell', style: 'width:110px' }, cv, el('figcaption', { text: hex(0x80 + b, 2) }));
      grid.append(fig); cvs.push(cv);
    }
    function draw() {
      cvs.forEach((cv, b) => {
        const ctx = cv.getContext('2d'); ctx.clearRect(0, 0, 48, 42);
        for (let y = 0; y < 21; y++) for (let xb = 0; xb < 3; xb++) {
          const byte = sprites[b * 64 + y * 3 + xb];
          for (let k = 0; k < 4; k++) {
            const v = (byte >> (6 - 2 * k)) & 3;
            if (v) { ctx.fillStyle = pal[v]; ctx.fillRect((xb * 4 + k) * 4, y * 2, 4, 2); }
          }
        }
      });
    }
    tg.onclick = () => { const g = tg.getAttribute('aria-pressed') !== 'true'; tg.setAttribute('aria-pressed', String(g)); pal = g ? SPAL.grey : SPAL.colour; draw(); };
    root.append(bar, grid);
    draw();
  }
  // The firefighter's frame lists (from the listing, $C3FF-$C44C): pairs of shapes, top and bottom, each a block
  // number less $80, drawn 21 lines apart ($1996). climb_up_frame, sideways_frame and climb_down_frame step the
  // list once a game tick while he moves (next_frame_in_cycle), and pick the left or right list by his x ($58).
  // A game tick is four frames (the stage loop at $13AB), 80 ms.
  const FIGS = [
    ['Climbing up, left half', 0xC3FF, [[0, 1], [2, 3], [4, 5], [6, 7], [4, 5], [2, 3]]],
    ['Climbing up, right half', 0xC40B, [[8, 9], [10, 11], [12, 13], [14, 15], [12, 13], [10, 11]]],
    ['Moving sideways, left half', 0xC429, [[34, 35], [36, 37]]],
    ['Moving sideways, right half', 0xC42D, [[38, 39], [40, 41]]],
    ['Climbing down, left half', 0xC445, [[52, 53], [54, 55]]],
    ['Climbing down, right half', 0xC449, [[56, 57], [58, 59]]],
    // A flying object (move_bird, $391D): its state counts $80-$86 a tick and the shape is $DD plus its low three bits.
    ['A bird', 'move_bird', [0xDD, 0xDE, 0xDF, 0xE0, 0xE1, 0xE2, 0xE3]],
    // The big actor's kinds that change shape (records at $C9EE, frame lists at $CA3E): draw_actor ($3DBF) shows
    // frame $86 / 2 and counts $86 once a tick, so a frame lasts two ticks; the second half of each list is used
    // when the actor's x is $58 or more. Blocks $2B-$3A and $53-$5A are copied from $A0E0 and $A4E0 at each stage.
    ['Big actor kind 4', 0xCA4C, [0xF4, 0xF5, 0xF6], 2],
    ['Big actor kind 5', 0xCA52, [0xD9, 0xDA, 0xDB, 0xDC], 2],
    ['Big actor kind 8, left half', 0xCA5E, [0x37, 0x38, 0x39, 0x3A], 2],
    ['Big actor kind 8, right half', 0xCA62, [0x33, 0x34, 0x35, 0x36], 2],
    ['Big actor kind 9, left half', 0xCA66, [0x53, 0x54, 0x55, 0x56], 2],
    ['Big actor kind 9, right half', 0xCA6A, [0x57, 0x58, 0x59, 0x5A], 2]];
  // A shape block as the game sees it: $80-$FF at $6000, the big actor's blocks from where new_stage_setup copies them.
  function block(b) {
    if (b >= 0x80) return sprites.subarray((b - 0x80) * 64, (b - 0x80) * 64 + 64);
    if (b >= 0x53) return actors.subarray(0x400 + (b - 0x53) * 64, 0x440 + (b - 0x53) * 64);
    return actors.subarray((b - 0x2B) * 64, (b - 0x2B) * 64 + 64);
  }
  function mountFigures(root) {
    const grid = el('div', { class: 'gal' }), cells = [];
    for (const [name, at, list, ticks = 1] of FIGS) {
      const cv = el('canvas', { width: 48, height: 84, role: 'img', 'aria-label': name + (typeof at === 'number' ? ', frame list at ' + hex(at, 4) : ', shapes from ' + at) });
      cv.style.width = '96px'; cv.style.height = '168px'; cv.style.background = '#000'; cv.style.borderRadius = '4px'; cv.style.imageRendering = 'pixelated';
      const fr = el('span', { text: '' });
      const cap = el('figcaption', {}, el('b', { text: name }), el('br'), document.createTextNode((typeof at === 'number' ? 'list ' + hex(at, 4) : at) + ', ' + list.length + ' steps, ' + (12.5 / ticks) + ' a second · '), fr);
      grid.append(el('figure', { class: 'gal-cell', style: 'width:150px' }, cv, cap));
      cells.push({ cv, fr, list, ticks, i: -1, t: ticks - 1 });
    }
    function shape(ctx, b, top) {
      for (let y = 0; y < 21; y++) for (let xb = 0; xb < 3; xb++) {
        const byte = block(b)[y * 3 + xb];
        for (let k = 0; k < 4; k++) { const v = (byte >> (6 - 2 * k)) & 3; if (v) { ctx.fillStyle = SPAL.colour[v]; ctx.fillRect((xb * 4 + k) * 4, (top + y) * 2, 4, 2); } }
      }
    }
    function step() {
      for (const c of cells) {
        if (++c.t < c.ticks) continue;
        c.t = 0; c.i = (c.i + 1) % c.list.length;
        const f = c.list[c.i], ctx = c.cv.getContext('2d');
        ctx.clearRect(0, 0, 48, 84);
        if (Array.isArray(f)) { shape(ctx, 0x80 + f[0], 0); shape(ctx, 0x80 + f[1], 21); c.fr.textContent = 'blocks ' + hex(0x80 + f[0], 2) + ' and ' + hex(0x80 + f[1], 2); }
        else { shape(ctx, f, 10); c.fr.textContent = 'block ' + hex(f, 2); }
      }
    }
    root.append(grid); step(); setInterval(step, 80);
  }
  function mountMusic(root) {
    if (!window.C64Sid) { root.textContent = 'This player needs the site’s shared script, lib/sid.js.'; return; }
    C64Sid.mount(root, {
      driver: FTMUSIC.createDriver,
      data: { bytes: Array.from(un(D.music)), sounds: FTMUSIC.sounds },
      tunes: FTMUSIC.sounds.map((s) => s[0]),
      filter: '6581',
      rows: [
        { k: 'Sound', f: (v) => v.effect ? 'an effect on the second voice' : 'tune ' + v.tune },
      ],
    });
  }
  return { stage, drawMap, mountMaps, mountSprites, mountFigures, mountMusic, hex, el };
})();
if (typeof module !== 'undefined') module.exports = FTP;
