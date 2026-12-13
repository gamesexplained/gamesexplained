// The helpers the How it works, Discoveries, Map and Graphics tabs share (port/scripts/build-pages.js
// puts this in each). The game's memory comes from the listing, as the Source tab shows it
// (Spectrum.load, site/lib/spectrum.js), with the ROM's bytes the game reads laid in below $4000
// from the page's sw-rom (../rom-excerpt.json, which names the ROM): the font, and bit 7 of
// $0000-$21FF with the low seven bits made up, as port/scripts/pack-data.js makes them for the Play
// tab. The pictures are drawn by the Play tab's port (port/src) on a copy of that memory, and the
// screen it leaves there by Spectrum.paintScreen.
//
//   SWP.ready              a promise of SWP once the listing is in; rejected, with the reason,
//                          when the site's shared scripts are missing (a page opened from disk)
//   SWP.fresh()            a copy of the game's memory at the loader's hand-over, with the system
//                          variables the game reads (CHARS, FRAMES) as the loader leaves them
//   SWP.machine()          the Play tab's machine (page/runtime.js) from the same hand-over
//   SWP.port(M, io)        the port on M; io as src/core.js describes it, quiet and keyless by default
//   SWP.screen(cv, M, o)   M's screen into the canvas cv (Spectrum.paintScreen; o.border, o.borderColour)
//   SWP.play(cv, M)        the play area only (rows 16 to 191), 256 x 176
//   SWP.room(M, kind)      M's screen cleared and the graphics of a kind of room drawn, as the game draws
//                          them ($BBF7)
//   SWP.sprite(M, type, attr, s)  a canvas of the sprite of an object type ($BF84), in the ink of attr
//                          (an attribute byte) on a clear background, s screen pixels to a pixel
//   SWP.size(M, type)      { w, h } in pixels
//   SWP.RGB, SWP.ink(attr) the ULA's colours, and an attribute's ink as a CSS colour
//   SWP.edges(fn)          runs fn(P) on a quiet port and gives the beeper's edges it wrote,
//                          [[T-state, level], ...], and the T-states it took
//   SWP.beep(edges)        plays edges on the site's model of the beeper (site/lib/ay.js);
//                          SWP.stop() silences it
//   SWP.hex(n, w)          $XXXX
(function (root) {
'use strict';
const $ = id => document.getElementById(id);
const SWP = root.SWP = {};
const W = (M, a) => M[a] | M[(a + 1) & 0xFFFF] << 8;
let M0 = null;
const PALETTE = ['#000000', '#0000d7', '#d70000', '#d700d7', '#00d700', '#00d7d7', '#d7d700', '#d7d7d7',
  '#000000', '#0000ff', '#ff0000', '#ff00ff', '#00ff00', '#00ffff', '#ffff00', '#ffffff'];
SWP.RGB = PALETTE;
SWP.ink = a => PALETTE[(a & 7) | ((a >> 3) & 8)];
SWP.hex = (n, w = 4) => '$' + n.toString(16).toUpperCase().padStart(w, '0');

function romBytes() {
  const ex = JSON.parse($('sw-rom').textContent), out = [];
  const noise = a => (Math.imul(a + 1, 0x9E3779B1) >>> 25) & 0x7F;
  for (const p of ex.parts) {
    const raw = new Uint8Array(p.hex.length / 2);
    for (let i = 0; i < raw.length; i++) raw[i] = parseInt(p.hex.substr(2 * i, 2), 16);
    if (!p.bits) { out.push([p.from, raw]); continue; }
    const b = new Uint8Array(p.length);
    for (let a = 0; a < p.length; a++) b[a] = ((raw[a >> 3] << (a & 7)) & 0x80) | noise(p.from + a);
    out.push([p.from, b]);
  }
  return out;
}

SWP.ready = (typeof Spectrum === 'undefined' || typeof SWPort === 'undefined')
  ? Promise.reject(new Error('The pictures and sounds here are drawn by the site\'s shared scripts and the Play tab\'s port, which the built site serves.'))
  : Spectrum.load('listing.json').then(img => {
    M0 = new Uint8Array(65536);
    M0.set(img.ram);
    for (const [from, b] of romBytes()) M0.set(b, from);
    // the system variables the game and the ROM's interrupt read, as the loader leaves them
    // (test/lib.js): CHARS, the font at $3D00, and FRAMES, its middle byte $7D, which $995A checks
    M0[0x5C36] = 0x00; M0[0x5C37] = 0x3C;
    M0[0x5C78] = 0x34; M0[0x5C79] = 0x7D; M0[0x5C7A] = 0x00;
    return SWP;
  });
SWP.ready.catch(() => {});

SWP.fresh = () => Uint8Array.from(M0);
// The Play tab's machine (page/runtime.js) on the same memory: the program from the hand-over, at
// the game's pace
const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
SWP.machine = () => SWPage.create({ cost: window.SW_COST, data: { ram: b64(M0.subarray(0x4000)), from: 0x4000, border: 0, tstates: 0,
  rom: romBytes().map(([from, b]) => ({ from, bytes: b64(b) })) } });
SWP.port = (M, io = {}) => SWPort.makePort(M, Object.assign({
  in: () => 0xFF, out: () => {}, irqByte: a => M[a], readR: () => 0 }, io), {});

SWP.screen = (cv, M, o = {}) => Spectrum.paintScreen(cv, M, { border: o.border || 0, borderColour: o.borderColour || 0, phase: o.phase || 0 });
SWP.play = (cv, M) => {
  const img = Spectrum.screenPixels(M, { border: 0 });
  cv.width = 256; cv.height = 176;
  const ctx = cv.getContext('2d'), id = ctx.createImageData(256, 176);
  id.data.set(img.data.subarray(256 * 16 * 4, 256 * 192 * 4));
  ctx.putImageData(id, 0, 0);
  return cv;
};
SWP.room = (M, kind) => {
  M.fill(0, 0x4000, 0x5B00);
  const P = SWP.port(M);
  P.draw_graphics({ hl: W(M, 0x6166 + 2 * kind) });
  return M;
};

// A sprite: its width in bytes and its height, then its lines from the bottom up, as the game draws
// them ($B969, $B9DA)
SWP.size = (M, type) => { const a = W(M, 0xBF84 + 2 * type); return { w: M[a] * 8, h: M[a + 1] }; };
SWP.sprite = (M, type, attr, s = 2) => {
  const a = W(M, 0xBF84 + 2 * type), wd = M[a], ht = M[a + 1];
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, wd * 8 * s); cv.height = Math.max(1, ht * s);
  const ctx = cv.getContext('2d');
  ctx.fillStyle = SWP.ink(attr);
  for (let y = 0; y < ht; y++) for (let x = 0; x < wd; x++) {
    const b = M[a + 2 + y * wd + x];
    for (let i = 0; i < 8; i++) if (b & (0x80 >> i)) ctx.fillRect((x * 8 + i) * s, (ht - 1 - y) * s, s, s);
  }
  cv.style.imageRendering = 'pixelated';
  return cv;
};

SWP.edges = fn => {
  const M = SWP.fresh(), edges = [];
  const P = SWP.port(M, { out: (port, v, t) => { if ((port & 1) === 0) edges.push([t, (v >> 4) & 1]); } });
  const t0 = P.T;
  fn(P);
  return { edges, T: P.T - t0 };
};

let host = null;
const FRAME = 69888;
SWP.beep = async edges => {
  if (!edges.length) return false;
  if (typeof SpectrumAY === 'undefined') throw new Error('the site\'s sound script (lib/ay.js) is missing');
  if (!host) host = await SpectrumAY.host({ gain: 0.5, most: 4000 });
  await host.ctx.resume();
  const SCALE = 70908 / FRAME, frames = [], t0 = edges[0][0];
  for (const [t, v] of edges) {
    const k = Math.floor((t - t0) / FRAME);
    while (frames.length <= k) frames.push([]);
    frames[k].push(Math.round((t - t0 - k * FRAME) * SCALE), 16, v);
  }
  frames.push([0, 16, 0]);
  host.push(frames);
  return true;
};
SWP.stop = () => { if (host) { const h = host; host = null; h.ctx.close().catch(() => {}); } };
})(window);
