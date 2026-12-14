// The Map tab: every room drawn from its plan ($6066, $6166) by the Play tab's port of $BBF7, the
// amulet's sets ($A29D) and the immortals' starting rooms ($AC77) marked, and the 48 plans.
(function () {
'use strict';
const $ = id => document.getElementById(id);
const hex = SWP.hex;
const W = (M, a) => M[a] | M[(a + 1) & 0xFFFF] << 8;
const START = 0xA8, CAVE = 0x88;

SWP.ready.then(() => { try { map(); } catch (e) { console.error(e); } })
  .catch(e => { for (const el of document.querySelectorAll('.sw-need')) el.textContent = e.message; });

// What each kind of immortal is, by its type ($9B3E's handlers)
const WHO = t => (t >= 0x30 && t < 0x34 ? 'a rhino' : t >= 0x38 && t < 0x40 ? 'a native' : t >= 0x50 && t < 0x58 ? 'the Sabre Wulf'
  : t >= 0xA0 && t < 0xB0 ? 'the hippo' : t === 0x94 || t === 0x95 ? 'the guardian' : 'Sabre Man');

function map() {
  const M0 = SWP.fresh(), cv = $('m-map'), ctx = cv.getContext('2d'), show = $('m-show');
  const RW = cv.width / 16, RH = cv.height / 16;
  // each plan drawn once, as the play area
  const pics = [];
  for (let k = 0; k < 48; k++) {
    const c = document.createElement('canvas'), M = SWP.fresh();
    SWP.room(M, k);
    pics[k] = SWP.play(c, M);
  }
  const starts = [];
  for (let a = 0xAC77; a < 0xAC77 + 144; a += 12) if (M0[a]) starts.push({ type: M0[a], room: M0[a + 1], x: M0[a + 3], y: M0[a + 4], attr: M0[a + 5] });
  const opts = [['', 'Nothing more'], ['starts', 'Where the creatures that never die start']];
  for (let s = 0; s < 8; s++) opts.push(['set' + s, 'The amulet, set ' + (s + 1) + ' of 8']);
  for (const [v, t] of opts) { const o = document.createElement('option'); o.value = v; o.textContent = t; show.appendChild(o); }
  let picked = START, lit = -1;
  const draw = () => {
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, cv.width, cv.height);
    for (let r = 0; r < 256; r++) {
      const k = M0[0x6066 + r];
      ctx.globalAlpha = lit < 0 || lit === k ? 1 : 0.25;
      ctx.drawImage(pics[k], (r & 15) * RW, (r >> 4) * RH, RW, RH);
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = 1;
    for (let i = 1; i < 16; i++) { ctx.beginPath(); ctx.moveTo(i * RW, 0); ctx.lineTo(i * RW, cv.height); ctx.moveTo(0, i * RH); ctx.lineTo(cv.width, i * RH); ctx.stroke(); }
    const sx = RW / 256, sy = RH / 176;
    const mark = (M, type, attr, r, x, y) => {
      const pic = SWP.sprite(M, type, attr, 4);
      const px = (r & 15) * RW + x * sx, py = (r >> 4) * RH + (y - 16) * sy - pic.height;
      ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(px - 3, py - 3, pic.width + 6, pic.height + 6);
      ctx.drawImage(pic, px, py);
    };
    const v = show.value;
    if (v === 'starts') for (const s of starts) mark(M0, s.type, s.attr === 0x47 ? 0x47 : s.attr | 0x40, s.room, s.x, s.y);
    if (v.startsWith('set')) {
      const s = +v.slice(3);
      for (let i = 0; i < 4; i++) {
        const r = M0[0xA29D + 4 * s + i], spot = 0xDC6C + M0[0x6066 + r] * 8;
        ctx.strokeStyle = '#ffff00'; ctx.lineWidth = 6; ctx.strokeRect((r & 15) * RW + 3, (r >> 4) * RH + 3, RW - 6, RH - 6);
        mark(M0, 0x93 - i, 0x46, r, M0[spot], M0[spot + 1]);
      }
    }
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#ffd700'; ctx.strokeRect((START & 15) * RW + 3, (START >> 4) * RH + 3, RW - 6, RH - 6);
    ctx.strokeStyle = '#ffffff'; ctx.strokeRect((CAVE & 15) * RW + 3, (CAVE >> 4) * RH + 3, RW - 6, RH - 6);
    ctx.lineWidth = 4; ctx.strokeStyle = '#00ffff';
    ctx.strokeRect((picked & 15) * RW + 10, (picked >> 4) * RH + 10, RW - 20, RH - 20);
  };
  const room = r => {
    picked = r;
    const k = M0[0x6066 + r], M = SWP.fresh();
    SWP.room(M, k);
    SWP.play($('m-room'), M);
    let n = 0; for (let hl = W(M0, 0x6166 + 2 * k); W(M0, hl); hl += 4) n++;
    let same = 0; for (let q = 0; q < 256; q++) if (M0[0x6066 + q] === k) same++;
    const here = starts.filter(s => s.room === r).map(s => WHO(s.type));
    const sets = []; for (let s = 0; s < 8; s++) for (let i = 0; i < 4; i++) if (M0[0xA29D + 4 * s + i] === r) sets.push(s + 1);
    $('m-room-out').innerHTML = 'Room <code>' + hex(r, 2) + '</code>, row ' + (r >> 4) + ', column ' + (r & 15) + (r === START ? ', where Sabre Man starts' : r === CAVE ? ', the cave' : '') +
      '. Plan ' + k + ', ' + n + ' jungle graphics; ' + (same > 1 ? same + ' rooms are built from it.' : 'no other room is built from it.') +
      (here.length ? ' At the start of a game: ' + here.join(', ') + '.' : '') +
      (sets.length ? ' A piece of the amulet lies here in set' + (sets.length > 1 ? 's ' : ' ') + sets.join(' and ') + '.' : '');
    draw();
  };
  cv.onclick = e => { const b = cv.getBoundingClientRect(); room(Math.floor((e.clientY - b.top) / b.height * 16) * 16 + Math.floor((e.clientX - b.left) / b.width * 16)); };
  show.onchange = draw;
  // the plans, each with the rooms that use it
  const box = $('m-plans');
  for (let k = 0; k < 48; k++) {
    let n = 0; for (let q = 0; q < 256; q++) if (M0[0x6066 + q] === k) n++;
    const b = document.createElement('button');
    b.type = 'button';
    const c = document.createElement('canvas'); c.width = 256; c.height = 176;
    c.getContext('2d').drawImage(pics[k], 0, 0);
    b.appendChild(c);
    b.appendChild(document.createTextNode('Plan ' + k + ': ' + (n ? n + (n > 1 ? ' rooms' : ' room') : 'no room')));
    b.onclick = () => { lit = lit === k ? -1 : k; for (const x of box.children) x.setAttribute('aria-pressed', 'false'); b.setAttribute('aria-pressed', lit === k ? 'true' : 'false'); draw(); cv.scrollIntoView({ behavior: 'smooth', block: 'center' }); };
    b.setAttribute('aria-pressed', 'false');
    box.appendChild(b);
  }
  room(START);
}
})();
