// The Graphics tab: every type's picture ($BF84), grouped by its part in play and animated; the amulet's screen
// ($A207) and the cave's ($9F6A) drawn by the Play tab's port; the loading picture (block 135 of
// the tape, in data.json with the screen as it stood before) played by Spectrum.loadingPlayer.
(function () {
'use strict';
const $ = id => document.getElementById(id);
const hex = SWP.hex;
const W = (M, a) => M[a] | M[(a + 1) & 0xFFFF] << 8;

loading();
SWP.ready.then(() => {
  for (const f of [things, amulet, cave]) { try { f(); } catch (e) { console.error(e); } }
}).catch(e => { for (const el of document.querySelectorAll('.sw-need')) el.textContent = e.message; });

// The cast, grouped by its part in play. Each entry: a label, its colour, and its animations,
// each a list of types played in turn (as $BF84 gives their pictures) with an optional caption.
// Facings follow the handlers: bit 1 of a creature's type is set while it moves right ($A4C3),
// bit 2 of a native's or the wolf's ($AB74, $A858), bit 3 of Sabre Man's fighting type ($AE4B),
// bits 2-3 of his walking type; bit 3 of the wolf's is set while it rears ($A8F5).
const R = (a, b) => { const r = []; for (let t = a; t <= b; t++) r.push(t); return r; };
const PAIR = k => [[R(k, k + 1), 'left'], [R(k + 2, k + 3), 'right']];
// creatures take one of four colours as they arrive ($9AB8 by the pass counter)
const SPAWN = [0x42, 0x43, 0x45, 0x46];
const creature = (k, i, when) => [(k === 0x68 || k === 0x74 || k === 0x78 ? 'Chases Sabre Man' : 'Wanders and rests') + when, SPAWN[i & 3], PAIR(k)];
const CAST = [
  ['Sabre Man', 'An orchid he eats gives him its colour for a while (<a href="how-it-works.html#orchids">How it works</a>).', [
    ['Walking', 0x47, [[R(0x10, 0x13), 'left'], [R(0x14, 0x17), 'right'], [R(0x18, 0x1B), 'up'], [R(0x1C, 0x1F), 'down']]],
    ['Fighting: every fourth frame he swings the sabre a new way, chosen at random', 0x47, [[R(0x20, 0x27), 'left'], [R(0x28, 0x2F), 'right']]],
    ['Knocked over, tumbling one way or the other', 0x47, [[R(0x40, 0x43)], [R(0x44, 0x47)]]],
  ]],
  ['Arriving and dying', 'Each small creature appears in a sparkle and dies in a puff.', [
    ['A creature appears', 0x45, [[R(0x01, 0x06)]]],
    ['A creature dies', 0x47, [[R(0x08, 0x0D)]]],
  ]],
  ['The creatures from the start', 'Each creature takes one of four colours as it appears: red, magenta, cyan, or yellow.',
    [0x60, 0x64, 0x68, 0x6C, 0x70, 0x74, 0x78].map((k, i) => creature(k, i, ''))],
  ['The creatures each piece of the amulet adds', 'The fourth piece adds one new kind (<a href="how-it-works.html#creatures">How it works</a>).',
    [[0x98, 1], [0x9C, 1], [0xB0, 2], [0xB4, 2], [0xB8, 3], [0xBC, 3], [0xC0, 4]].map(([k, n], i) =>
      creature(k, i, ', from the ' + ['first', 'second', 'third', 'fourth'][n - 1] + ' piece'))],
  ['The creatures that never die', 'The sabre only drives them off. Each one starts in the same room in every game (<a href="levels.html">Map</a>).', [
    ['Rhino', 0x43, PAIR(0x30)],
    ['Native', 0x42, [[R(0x38, 0x3B), 'left'], [R(0x3C, 0x3F), 'right']]],
    ['The Sabre Wulf, running', 0x45, [[R(0x50, 0x53), 'left'], [R(0x54, 0x57), 'right']]],
    ['The Sabre Wulf, rearing up', 0x45, [[[0x58, 0x59], 'left'], [[0x5C, 0x5D], 'right']]],
    ['Hippo, awake', 0x46, [...PAIR(0xA0), ...PAIR(0xA8)]],
    ['Hippo, asleep', 0x46, [[[0xA4]], [[0xAC]]]],
    ['The guardian of the cave', 0x45, [[[0x94, 0x95]]]],
  ]],
  ['In the rooms', '', [
    ['The bush fire', 0x46, [[R(0x34, 0x37)]]],
    ['An orchid opening', 0x43, [[R(0x48, 0x4F)]]],
    ['Treasure', 0x47, [0x80, 0x81, 0x82, 0x83, 0x84, 0x86, 0x87].map(t => [[t]])],
    ['An extra life', 0x47, [[[0x85]]]],
    ['The four pieces of the amulet', 0x46, [[[0x93]], [[0x92]], [[0x91]], [[0x90]]]],
  ]],
];
// a picture from its address: width in bytes, height, rows from the bottom up
function pic(M, a, attr, s) {
  const wd = M[a], ht = M[a + 1], cv = document.createElement('canvas');
  cv.width = Math.max(1, wd * 8 * s); cv.height = Math.max(1, ht * s);
  const ctx = cv.getContext('2d');
  ctx.fillStyle = SWP.ink(attr);
  for (let y = 0; y < ht; y++) for (let x = 0; x < wd; x++) {
    const b = M[a + 2 + y * wd + x];
    for (let i = 0; i < 8; i++) if (b & (0x80 >> i)) ctx.fillRect((x * 8 + i) * s, (ht - 1 - y) * s, s, s);
  }
  return cv;
}

function things() {
  const M = SWP.fresh(), box = $('g-cast'), anims = [];
  // one canvas for an animation, sized to its largest frame; the game draws a picture from its
  // bottom-left corner, so the frames line up there
  const animation = (addrs, attr) => {
    const pics = addrs.map(a => pic(M, a, attr, 2));
    const cv = document.createElement('canvas');
    cv.width = Math.max(...pics.map(p => p.width)); cv.height = Math.max(...pics.map(p => p.height));
    const a = { cv, pics, ctx: cv.getContext('2d') };
    anims.push(a);
    return cv;
  };
  const group = (title, note, tiles) => {
    const g = document.createElement('div'); g.className = 'sw-cast';
    const h = document.createElement('h3'); h.textContent = title; g.appendChild(h);
    if (note) { const p = document.createElement('p'); p.innerHTML = note; g.appendChild(p); }
    const row = document.createElement('div'); row.className = 'sw-tiles'; g.appendChild(row);
    for (const [label, attr, list] of tiles) {
      const fig = document.createElement('figure'); fig.className = 'sw-tile';
      const fr = document.createElement('div'); fr.className = 'sw-fr';
      for (const item of list) {
        const addrs = Array.isArray(item[0]) ? item[0].map(t => W(M, 0xBF84 + 2 * t)) : item;
        const sp = document.createElement('span');
        sp.appendChild(animation(addrs, attr));
        if (item[1]) sp.appendChild(document.createTextNode(item[1]));
        fr.appendChild(sp);
      }
      fig.appendChild(fr);
      const cap = document.createElement('figcaption'); cap.textContent = label; fig.appendChild(cap);
      row.appendChild(fig);
    }
    box.appendChild(g);
  };
  for (const [title, note, tiles] of CAST) group(title, note, tiles);
  // the three pictures no type points at, after the treasure's at $DAA9
  const spare = []; for (let a = 0xDAA9, i = 0; i < 3; i++) { spare.push([[a]]); a += 2 + M[a] * M[a + 1]; }
  group('Never drawn', 'Three pictures sit after the treasure, and no type points at them (<a href="discoveries.html#sprites">Discoveries</a>).',
    spare.map(([[a]], i) => ['The picture at ' + hex(a), 0x47, [[a]]]));
  let k = 0;
  const tick = () => {
    for (const a of anims) {
      if (a.pics.length < 2 && k) continue;
      const p = a.pics[k % a.pics.length];
      a.ctx.clearRect(0, 0, a.cv.width, a.cv.height);
      a.ctx.drawImage(p, 0, a.cv.height - p.height);
    }
    k++;
  };
  tick();
  let timer = 0;
  new IntersectionObserver(es => {
    const on = es[es.length - 1].isIntersecting;
    if (on && !timer) timer = setInterval(tick, 125);
    if (!on && timer) { clearInterval(timer); timer = 0; }
  }).observe(box);
}

function amulet() {
  const box = $('g-pieces'), cv = $('g-amulet'), out = $('g-amulet-out');
  let have = 0x01;
  const draw = () => {
    const M = SWP.fresh(), P = SWP.port(M);
    M.fill(0, 0x4000, 0x5B00);
    M[0x970D] = 0x80 | have;
    const ix = 0x9702;
    // $A207's drawing, without its tune and wait
    P.clear_play_colours({}); P.clear_play_pixels({});
    let c = have;
    for (let hl = 0xC374; W(M, hl); hl += 4) {
      if (c & 1) M[0x96B2] = 1;
      c >>= 1;
      P.draw_graphic({ de: W(M, hl), l: M[hl + 2], h: M[hl + 3] });
    }
    P.amulet_message({ ix });
    SWP.play(cv, M);
    let n = 0; for (let i = 0; i < 4; i++) if (have & (1 << i)) n++;
    out.textContent = n + (n === 1 ? ' piece' : ' pieces') + ' found.';
  };
  for (let i = 0; i < 4; i++) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = 'Piece ' + (i + 1);
    b.setAttribute('aria-pressed', have & (1 << i) ? 'true' : 'false');
    b.onclick = () => {
      const next = have ^ (1 << i);
      if (!next) return;              // the screen shows only after a piece is picked up
      have = next;
      b.setAttribute('aria-pressed', have & (1 << i) ? 'true' : 'false');
      draw();
    };
    box.appendChild(b);
  }
  draw();
}

function cave() {
  const M = SWP.fresh(), P = SWP.port(M);
  M.fill(0, 0x4000, 0x5B00);
  P.clear_play_colours({}); P.clear_play_pixels({});
  P.draw_graphics({ hl: 0xC386 });
  P.print_list({ de: 0x9F91, b: 6 });
  SWP.play($('g-cave'), M);
}

function loading() {
  const stat = $('g-load-stat');
  if (typeof Spectrum === 'undefined' || !Spectrum.loadingPlayer) { stat.textContent = 'The picture is drawn by the site\'s shared scripts, which the built site serves.'; return; }
  const D = JSON.parse($('sw-page-data').textContent);
  // the shared player clears its status line at the end; this one says the picture has loaded
  const status = { set textContent(v) { stat.textContent = v || 'Loaded: 6,912 bytes.'; } };
  Spectrum.loadingPlayer({ canvas: $('g-load'), again: $('g-load-go'), skip: $('g-load-skip'), status,
    before: Spectrum.unbase64(D.before), picture: Spectrum.unbase64(D.picture), tape: Spectrum.unbase64(D.tape),
    bit0: 565, bit1: 1130, stripes: [1, 6], borderColour: 0 });
}
})();
