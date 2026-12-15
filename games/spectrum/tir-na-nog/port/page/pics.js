'use strict';
// The widgets: the game's routines from the port (the scripts above, the same files as the Play
// tab's) run on the 64 KB the listing gives (Spectrum.load), one memory for each picture.
const TNPics = (() => {
  const $ = (id) => document.getElementById(id);
  const ok = typeof Spectrum !== 'undefined' && typeof TNPort !== 'undefined';
  const V = ok ? TNV : null;
  const PAL = ok ? Spectrum.PAL.map(h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16))) : [];
  const w = (M, a) => M[a] | M[(a + 1) & 0xFFFF] << 8;
  const text = (M, a, n = 200) => { let s = ''; while (M[a] !== 0x5E && s.length < n) s += String.fromCharCode(M[a++]); return s; };
  // a fresh machine on the listing's bytes; the panel's printing is left out, since the pictures
  // show only the two thirds of the screen above it
  function machine(ram) {
    const M = new Uint8Array(ram);
    const P = TNPort.makePort(M, { in: () => 0xFF, out: () => {} });
    P.print_char = () => ({});
    return { M, P };
  }
  // the hero at x, y in land n, the camera on side cam, side on to it; the scene drawn as the game
  // draws it on arrival (show_name clears the creatures, draw_scene draws the rest)
  function place(S, n, x, y, cam, opts = {}) {
    const { M, P } = S;
    P.select_area({ a: n });
    if (opts.alone) P.setw(V.SIDHE, 0);       // no Sidhe comes to watch
    P.setw(V.X, x); P.setw(V.Y, y);
    M[V.CAMERA] = cam & 3; M[V.HEADING] = (cam + 1) & 3;
    M[V.DOOR] = 0; M[V.REFORM] = 0;
    if (opts.torc) { M[0xDFCB] = 0x6E; M[0xDFCE] = 0; }
    if (opts.crystal) M[0xDFCE] |= 0x80;     // as if the crystal were carried: the hidden doors show
    P.show_name({});
    P.draw_scene({});
  }
  // the top two thirds of the screen, the sky and the scene, at the machine's own pixels
  function paint(canvas, M, rows = 128) {
    canvas.width = 256; canvas.height = rows;
    const ctx = canvas.getContext('2d'), img = ctx.createImageData(256, rows), d = img.data;
    for (let y = 0; y < rows; y++) for (let xb = 0; xb < 32; xb++) {
      const a = 0x4000 + (((y & 0xC0) << 5) | ((y & 7) << 8) | ((y & 0x38) << 2)) + xb;
      const at = M[0x5800 + (y >> 3) * 32 + xb], br = (at & 0x40) ? 8 : 0;
      const ink = PAL[(at & 7) + br], paper = PAL[((at >> 3) & 7) + br];
      for (let b = 0; b < 8; b++) {
        const c = (M[a] & (0x80 >> b)) ? ink : paper, o = (y * 256 + xb * 8 + b) * 4;
        d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }
  // a shape from the table at $9034, as it lies in memory, ink on paper, s screen pixels a pixel
  function shape(M, s, { ink = '#000', paper = '#d7d700', scale = 2, canvas } = {}) {
    const e = 0x9034 + 4 * s, off = w(M, e), h = (M[e + 2] & 0x7F) * 8, wb = M[e + 3] & 0x7F;
    const cv = canvas || document.createElement('canvas');
    cv.width = Math.max(1, wb * 8 * scale); cv.height = Math.max(1, h * scale);
    const ctx = cv.getContext('2d');
    ctx.fillStyle = paper; ctx.fillRect(0, 0, cv.width, cv.height); ctx.fillStyle = ink;
    for (let y = 0; y < h; y++) for (let x = 0; x < wb; x++) {
      const v = M[(0x9436 + off + y * wb + x) & 0xFFFF];
      for (let b = 0; b < 8; b++) if (v & (0x80 >> b)) ctx.fillRect((x * 8 + b) * scale, y * scale, scale, scale);
    }
    return cv;
  }
  // a character of the game's font (CHARS = $FC00)
  function glyph(M, c, { ink = '#000', paper = '#d7d7d7', scale = 3 } = {}) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 8 * scale;
    const ctx = cv.getContext('2d'); ctx.fillStyle = paper; ctx.fillRect(0, 0, cv.width, cv.height); ctx.fillStyle = ink;
    for (let y = 0; y < 8; y++) { const v = M[0xFC00 + 8 * c + y]; for (let b = 0; b < 8; b++) if (v & (0x80 >> b)) ctx.fillRect(b * scale, y * scale, scale, scale); }
    return cv;
  }
  const areaRec = (M, n) => (w(M, 0xE001) + (n - 1) * 26) & 0xFFFF;
  // the game's names are lower case, with no apostrophes: shown with capitals. Area 20's record
  // has no name, and the panel shows none there: it is called the nameless land here.
  const NAMES = { 'ruads retreat': "Ruad's Retreat", 'badrigs shrine': "Badrig's Shrine", 'an lin the net': 'An Lin, the Net',
    'tir falamh the empty land': 'Tir Falamh, the Empty Land', 'altar of the seal': 'Altar of the Seal' };
  const title = t => NAMES[t] || t.replace(/\b(?!of\b|the\b)[a-z]/g, c => c.toUpperCase()).replace(/^the /, 'the ');
  const areaName = (M, n) => { const a = w(M, areaRec(M, n) + 20); return a ? title(text(M, a).replace('+', ' ')) : 'the nameless land'; };
  // every object record: the lists of the 62 cells at $EF15, the two gifts, the four treasures
  function objects(M) {
    const out = [], seen = new Set();
    const add = (rec) => {
      if (!rec || seen.has(rec)) return; seen.add(rec);
      out.push({ rec, shape: M[rec + 2], flags: M[rec + 3], name: text(M, rec + 6).split('+')[0] });
    };
    for (let c = 0xEF15; c < 0xEF91; c += 2) for (let o = w(M, c), n = 0; o && n < 100; o = w(M, o + 4), n++) add(o);
    add(0x6A42); add(0x6A4E);
    for (let a = 0xF34B, k = 0; k < 4; k++) { add(a + 1); a += 7 + text(M, a + 7).length + 1; }
    return out;
  }
  function pic(M, s, label, o) {
    const d = document.createElement('div'); d.className = 'tn-pic';
    d.appendChild(shape(M, s, o)); const t = document.createElement('span'); t.textContent = label; d.appendChild(t);
    return d;
  }
  return { ok, V, w, text, machine, place, paint, shape, glyph, areaRec, areaName, objects, pic };
})();
