/* mf-ui */
// What the pages draw with, over the story's reader (mf-story): the engine and the four parts from
// their listings, the 128K's extra pictures from the page (mf-banks), the picture a place shows on
// each machine, a place's screen, and a screen or a picture painted into a canvas in the
// Spectrum's colours. Every page carries the same block (port/page/ui.js, put in by
// port/scripts/build-pages.js).
//   MFUI.load()                   { M: [part 1 to 4's memory], B: [the 128K's bank 1 for each,
//                                 its .B file at $C000, or null] }
//   MFUI.described(M)             the places whose text is more than its end ($9605 places)
//   MFUI.shown(M, B, n, model)    the picture place n shows: { num, asked, entry, mem, where }, where
//                                 'part' (the part's own list), 'bank' (the 128K's), 'stand-in' (not
//                                 there, so picture 1, as PIC_PLACE $8647 falls back), or null for
//                                 a place that asks for none
//   MFUI.placeRows(M, n, brief)   the place's text laid out in rows, BRIEF stopping at its first $0D
//   MFUI.placeScreen(M, B, n, o)  the screen on arrival, o { model, brief }
//   MFUI.paint(canvas, scr)       a { bm, attrs } screen into a canvas, 256 x 192
//   MFUI.paintPicture(canvas, buf, M, o)  a decoded picture alone, 224 x 64, in the picture's colours
(function (root) {
'use strict';
const S = root.MFStory;
const PAL = ['#000000', '#0000d7', '#d70000', '#d700d7', '#00d700', '#00d7d7', '#d7d700', '#d7d7d7',
  '#000000', '#0000ff', '#ff0000', '#ff00ff', '#00ff00', '#00ffff', '#ffff00', '#ffffff'];
const RGB = PAL.map(c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)));
const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

async function load() {
  const engine = await Spectrum.load('parts/engine/listing.json');
  const parts = await Promise.all([1, 2, 3, 4].map(n => Spectrum.load('parts/part-' + n + '/listing.json')));
  const M = parts.map(p => S.memory(engine, p));
  const tag = document.getElementById('mf-banks');
  const files = tag ? JSON.parse(tag.textContent) : {};
  const B = M.map((m, i) => {
    const f = files['MINDF00' + i + '.B'];
    if (!f) return null;
    const b = m.slice();
    b.set(b64(f).subarray(0, 0x4000), 0xC000);
    return b;
  });
  return { M, B };
}
const described = M => {
  const out = [];
  for (let n = 0; n < M[0x9605]; n++) if (S.text(M, S.place(M, n), true).raw.length > 1) out.push(n);
  return out;
};
function find(mem, from, num) {
  for (const e of S.pictures(mem, from)) if (e.num === num) return e;
  return null;
}
function shown(M, B, n, model) {
  const asked = S.placePicture(M, n);
  if (!asked) return null;
  for (const num of asked === 1 ? [1] : [asked, 1]) {
    let e = find(M, S.w(M, 0x961F), num);
    if (e) return { num, asked, entry: e, mem: M, where: num === asked ? 'part' : 'stand-in' };
    if (model === 128 && B) { e = find(B, 0xC000, num); if (e) return { num, asked, entry: e, mem: B, where: num === asked ? 'bank' : 'stand-in' }; }
  }
  return null;
}
function placeRows(M, n, brief) {
  let items = S.text(M, S.place(M, n), true);
  if (brief) { const i = items.findIndex(x => x.brief); if (i >= 0) items = items.slice(0, i); }
  return S.rows(items, 40);
}
function placeScreen(M, B, n, { model = 48, brief = false } = {}) {
  const p = shown(M, B, n, model);
  return S.screen(M, p ? S.picture(p.mem, p.entry) : null, placeRows(M, n, brief));
}
function put(canvas, w, h, px) {
  canvas.width = w; canvas.height = h;
  canvas.style.imageRendering = 'pixelated';
  const ctx = canvas.getContext('2d'), id = ctx.createImageData(w, h);
  id.data.set(px); ctx.putImageData(id, 0, 0);
}
function paint(canvas, scr) {
  const px = new Uint8ClampedArray(256 * 192 * 4);
  for (let y = 0; y < 192; y++) for (let x = 0; x < 256; x++) {
    const a = scr.attrs[(y >> 3) * 32 + (x >> 3)], br = (a >> 6) & 1;
    const c = scr.bm[y * 256 + x] ? (a & 7) | br << 3 : ((a >> 3) & 7) | br << 3, o = (y * 256 + x) * 4;
    px[o] = RGB[c][0]; px[o + 1] = RGB[c][1]; px[o + 2] = RGB[c][2]; px[o + 3] = 255;
  }
  put(canvas, 256, 192, px);
}
function paintPicture(canvas, buf, M) {
  const a = M[0x8BDE] | M[0x8BDF] << 3 | M[0x8BE1] << 6, br = (a >> 6) & 1;
  const ink = RGB[(a & 7) | br << 3], paper = RGB[((a >> 3) & 7) | br << 3];
  const px = new Uint8ClampedArray(224 * 64 * 4);
  for (let y = 0; y < 64; y++) for (let x = 0; x < 224; x++) {
    const c = buf && (buf[y * 28 + (x >> 3)] >> (7 - (x & 7))) & 1 ? ink : paper, o = (y * 224 + x) * 4;
    px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2]; px[o + 3] = 255;
  }
  put(canvas, 224, 64, px);
}
root.MFUI = { load, described, shown, placeRows, placeScreen, paint, paintPicture, PAL, RGB };
})(typeof window !== 'undefined' ? window : globalThis);
