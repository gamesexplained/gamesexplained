// The Graphics tab: every type's picture ($BF84) by family, played in turn; the amulet's screen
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

// The families: the types each handler in the table at $9B3E serves, with the colour the game
// starts them in (attributes as $AC77, $9AB8 and $A6FD give them; white where it varies)
const FAMILIES = [
  ['Sabre Man walking', 0x10, 0x1F, 0x47, '$AECF'],
  ['Sabre Man fighting', 0x20, 0x2F, 0x47, '$ADD0'],
  ['Sabre Man knocked over, lying and sick', 0x40, 0x47, 0x47, '$A9BE, $AA0D, $A61B'],
  ['The sparkle a creature appears in', 0x01, 0x06, 0x45, '$A3C5'],
  ['The puff a creature vanishes in', 0x08, 0x0D, 0x47, '$A42A'],
  ['Creatures that wander', [[0x60, 0x67], [0x6C, 0x73], [0x98, 0x9F], [0xB0, 0xC3]], null, 0x47, '$A54F'],
  ['Creatures that chase', [[0x68, 0x6B], [0x74, 0x7B]], null, 0x47, '$A4D7'],
  ['Rhino', 0x30, 0x33, 0x43, '$AD07'],
  ['Native', 0x38, 0x3F, 0x42, '$AB74'],
  ['The Sabre Wulf', 0x50, 0x5D, 0x45, '$A858, $A8F5, $A964'],
  ['Hippo', 0xA0, 0xAF, 0x46, '$9E72, $9EB3'],
  ['The guardian', 0x94, 0x95, 0x45, '$9F16'],
  ['Bush fire', 0x34, 0x37, 0x46, '$9D91'],
  ['Orchid, opening', 0x48, 0x4F, 0x43, '$A680'],
  ['Treasure and the extra life', 0x80, 0x8F, 0x47, '$A312, $A305'],
  ['The amulet\'s four pieces', 0x90, 0x93, 0x46, '$A1AB'],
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
  const M = SWP.fresh(), sel = $('g-sel'), anim = $('g-anim'), ctx = anim.getContext('2d'), strip = $('g-strip'), out = $('g-out');
  const fams = FAMILIES.map(([name, a, b, attr, at]) => {
    const ranges = Array.isArray(a) ? a : [[a, b]], frames = [], seen = new Set();
    for (const [x, y] of ranges) for (let t = x; t <= y; t++) {
      const s = W(M, 0xBF84 + 2 * t);
      if (seen.has(s)) continue;
      seen.add(s); frames.push({ t, s });
    }
    return { name, attr, at, frames, ranges };
  });
  // the three pictures no type points at
  const spare = []; for (let a = 0xDAA9, i = 0; i < 3; i++) { spare.push({ t: null, s: a }); a += 2 + M[a] * M[a + 1]; }
  fams.push({ name: 'Three pictures nothing draws', attr: 0x47, at: null, frames: spare, ranges: [] });
  fams.forEach((f, i) => { const o = document.createElement('option'); o.value = i; o.textContent = f.name + ' (' + f.frames.length + ')'; sel.appendChild(o); });
  let k = 0, timer = 0;
  const show = () => {
    const f = fams[+sel.value];
    strip.textContent = '';
    for (const fr of f.frames) {
      const fig = document.createElement('figure');
      fig.appendChild(pic(M, fr.s, f.attr, 2));
      const cap = document.createElement('figcaption');
      cap.textContent = (fr.t === null ? '' : 'type ' + hex(fr.t, 2) + ', ') + hex(fr.s);
      fig.appendChild(cap); strip.appendChild(fig);
    }
    const types = f.ranges.map(([a, b]) => hex(a, 2) + (b > a ? ' to ' + hex(b, 2) : '')).join(', ');
    out.innerHTML = f.name + ': ' + f.frames.length + (f.frames.length > 1 ? ' pictures' : ' picture') +
      (types ? ' for the types ' + types + ', moved by <code>' + f.at.split(', ').join('</code>, <code>') + '</code>.' : ', at <code>$DAA9</code>.');
    k = 0;
  };
  const tick = () => {
    const f = fams[+sel.value];
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, anim.width, anim.height);
    const fr = f.frames[k % f.frames.length], p = pic(M, fr.s, f.attr, 2);
    ctx.drawImage(p, (anim.width - p.width) >> 1, (anim.height - p.height) >> 1);
    k++;
  };
  const pick = i => { sel.value = (i + fams.length) % fams.length; show(); };
  sel.onchange = show;
  $('g-prev').onclick = () => pick(+sel.value - 1);
  $('g-next').onclick = () => pick(+sel.value + 1);
  show();
  timer = setInterval(tick, 125);
  tick();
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
  Spectrum.loadingPlayer({ canvas: $('g-load'), again: $('g-load-go'), skip: $('g-load-skip'), status: stat,
    before: Spectrum.unbase64(D.before), picture: Spectrum.unbase64(D.picture), tape: Spectrum.unbase64(D.tape),
    bit0: 565, bit1: 1130, stripes: [1, 6], borderColour: 0 });
}
})();
