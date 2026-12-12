// The god's-eye map beside the Play tab's screen: the whole Land of Midnight from above, with every
// lord, every one of Doomdark's armies and every stronghold where the game has them, read from the
// port's memory as each frame was shown (page/runtime.js keeps the bytes from $676E to $7F3F with
// each frame). The game never draws this; it only reads it.
//
//   const war = LOMWar.read(state, words)   the war in the bytes state ($676E up): { day, current,
//                                           lords, armies, strongholds, square(x, y) }
//   const words = LOMWar.words(M)           the game's dictionary, decoded from memory ($5CB0)
//   const map = LOMWar.map({ canvas, tip, stats, words, M })   M: the memory the domains map is read
//                                           from ($7F40), which the game never changes
//   map.draw(state)                         draws the war; a state already drawn is not drawn again
//   map.layers                              { things, targets, names }: what the switches show
//   map.zoom(on)                            the map at twice the size in its box, which scrolls,
//                                           opened on the lord being played
(function (root) {
'use strict';
const BASE = 0x676E;
const W = 64, H = 61;
// the dictionary: 251 words, each a length code (letters + 1) and its letters, five bits a code
const DICT = 0x5CB0;
function words(M) {
  const code = n => { const x = n * 5, a = DICT + (x >> 3); return ((M[a] | M[a + 1] << 8) >> (x & 7)) & 31; };
  const out = [];
  let hl = 0;
  for (let n = 0; n < 251; n++) {
    const len = code(hl) - 1;
    let s = '';
    for (let i = 1; i <= len; i++) s += String.fromCharCode(code(hl + i) + 0x60);
    out.push(s);
    hl += len + 1;
  }
  return out;
}
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
// what bits 4-7 of a square of the terrain map hold
const THINGS = ['', 'wolves', 'dragons', 'ice trolls', 'skulkrin', 'wild horses', 'shelter', 'guidance',
  'the Shadows of Death', 'the Waters of Life', 'the Hand of Dark', 'the Cup of Dreams', 'the sword Wolfslayer',
  'the sword Dragonslayer', 'the Ice Crown', 'the Moon Ring'];
const TERRAINS = ['mountains', 'a citadel', 'forest', 'a henge', 'a tower', 'a village', 'downs', 'a keep', 'a snowhall',
  'a lake', 'the frozen wastes', 'a ruin', 'a lith', 'a cavern', 'plains', 'plains'];
const SIDES = ['Doomdark', 'the Free', 'the Fey', 'the Targ'];
const ORDERS = ['marching on', 'wandering', 'hunting', 'patrolling the roads towards'];
// a lord's name and title, as say_name_title ($FBD2) puts them by the title kind
function title(name, kind) {
  const n = cap(name);
  switch (kind) {
    case 0: return n + ' the Moonprince';
    case 1: return n;
    case 2: return n + ' the Fey';
    case 3: return n + ' the Wise';
    case 4: return n + ' the Dragonlord';
    case 5: return n + ' the Skulkrin';
    case 10: return 'the ' + n + ' of ' + n;
    case 6: case 7: case 8: case 9: return 'the Lord of ' + n;
    default: return 'Lord ' + n;
  }
}

function read(S, dict) {
  const b = a => S[a - BASE];
  const lords = [], armies = [], strongholds = [], points = [];
  for (let i = 0; i < 112; i++) points.push({ x: b(0x6840 + 4 * i), y: b(0x6841 + 4 * i) });
  for (let i = 0; i < 102; i++) {
    const g = b(0x6774 + 2 * i);
    strongholds.push({ i, x: points[i].x, y: points[i].y, side: g & 3, riders: !!(g & 4), men: b(0x6775 + 2 * i) * 5 });
  }
  for (let i = 0; i < 32; i++) {
    const r = 0x6C00 + 32 * i;
    lords.push({
      i, x: b(r), y: b(r + 1), dir: b(r + 2) & 7, hours: b(r + 3), name: dict ? title(dict[b(r + 4)] || '?', b(r + 5)) : '',
      short: dict ? cap(dict[b(r + 4)] || '?') : '', allegiance: b(r + 6), riders: b(r + 8) * 5, warriors: b(r + 10) * 5,
      life: b(r + 0x13), energy: b(r + 0x14), hidden: !!b(r + 0x1B), type: b(r + 0x1C), horse: !!b(r + 0x1D), object: b(r + 0x1E),
    });
  }
  for (let i = 0; i < 128; i++) {
    const r = 0x6A00 + 4 * i, x0 = b(r), y0 = b(r + 1);
    armies.push({ i, x: x0 & 63, y: y0 & 63, orders: x0 >> 6, riders: !!(y0 & 0x80), men: b(r + 2) * 5, target: b(r + 3) });
  }
  // where an army is heading: a point (marching, patrolling) or a lord (hunting)
  for (const a of armies) {
    if (a.orders === 1) a.to = null;
    else if (a.orders === 2) a.to = lords[a.target & 31] || null;
    else a.to = points[a.target] || null;
  }
  const square = (x, y) => {
    if (y < 1 || y > H || x < 0 || x >= W) return { terrain: 10, thing: 0, domain: 0, of: false };
    const t = b(0x6FC0 + (y << 6) + x);
    return { terrain: t & 15, thing: t >> 4 };
  };
  return { day: b(0x676E) | b(0x676F) << 8, current: b(0x6770), lords, armies, strongholds, points, square };
}

// ---- the map
// terrain colours, by bits 0-3 of the terrain map
const GROUND = {
  0: '#bdb5a8', 2: '#86ad7c', 6: '#d2deaa', 9: '#93b8e0', 10: '#f5f8fa',
};
const PLAIN = '#e9e3c2';
const SIDE_FILL = ['#1d1726', '#2f6fd6', '#2a9a72', '#cf7a26'];
const LORD_FILL = { 1: '#ffd84a', 3: '#f3e6a8', 0: '#ffffff' };

function map(o) {
  const cv = o.canvas, ctx = cv.getContext('2d'), tip = o.tip, stats = o.stats;
  const layers = Object.assign({ things: false, targets: false, names: true }, o.layers || {});
  const S = o.cell || 8;               // a square, in the canvas's own pixels at scale 1
  const scale = o.scale || 3;
  cv.width = W * S * scale; cv.height = H * S * scale;
  let dict = o.words || null, last = null, war = null, terrainKey = null;
  const ground = document.createElement('canvas');
  ground.width = cv.width; ground.height = cv.height;
  const g = ground.getContext('2d');

  function drawGround(state) {
    g.setTransform(scale, 0, 0, scale, 0, 0);
    for (let y = 1; y <= H; y++) for (let x = 0; x < W; x++) {
      const t = state[0x6FC0 + (y << 6) + x - BASE] & 15;
      const px = x * S, py = (y - 1) * S;
      g.fillStyle = GROUND[t] || PLAIN;
      g.fillRect(px, py, S, S);
      g.fillStyle = 'rgba(60,52,44,.55)';
      g.strokeStyle = 'rgba(60,52,44,.55)'; g.lineWidth = 0.7;
      const cx = px + S / 2, cy = py + S / 2;
      switch (t) {
        case 0: g.fillStyle = 'rgba(90,80,70,.28)'; g.beginPath(); g.moveTo(px + 1.5, py + S - 1.5); g.lineTo(cx, py + 2); g.lineTo(px + S - 1.5, py + S - 1.5); g.fill(); break;
        case 2: g.fillStyle = 'rgba(40,90,45,.35)'; g.beginPath(); g.arc(cx - 1.4, cy + 0.6, 1.5, 0, 7); g.arc(cx + 1.5, cy - 0.7, 1.5, 0, 7); g.fill(); break;
        case 3: g.beginPath(); g.arc(cx, cy, 2.2, 0, 7); g.stroke(); break;                                       // henge
        case 4: g.fillRect(cx - 0.9, py + 1.2, 1.8, S - 2.4); break;                                              // tower
        case 5: g.fillRect(cx - 2, cy - 0.5, 4, 2.5); g.beginPath(); g.moveTo(cx - 2.6, cy - 0.4); g.lineTo(cx, cy - 2.6); g.lineTo(cx + 2.6, cy - 0.4); g.fill(); break;  // village
        case 8: g.fillStyle = '#fff'; g.beginPath(); g.arc(cx, cy + 1, 2.4, Math.PI, 0); g.fill(); g.stroke(); break;  // snowhall
        case 11: g.fillRect(cx - 2.2, cy - 2, 1.3, 4); g.fillRect(cx - 2.2, cy + 1, 4, 1.2); break;               // ruin
        case 12: g.fillRect(cx - 0.7, cy - 2.4, 1.4, 4.8); break;                                                 // lith
        case 13: g.fillStyle = 'rgba(30,26,22,.85)'; g.beginPath(); g.arc(cx, cy + 1.5, 2.2, Math.PI, 0); g.fill(); break;  // cavern
        default: break;
      }
    }
  }
  function sameTerrain(state) {
    if (!terrainKey) return false;
    const off = 0x7000 - BASE;
    for (let i = 0; i < W * H; i++) if ((state[off + i] & 15) !== terrainKey[i]) return false;
    return true;
  }
  function keepTerrain(state) {
    const off = 0x7000 - BASE;
    terrainKey = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) terrainKey[i] = state[off + i] & 15;
  }

  function draw(state, force) {
    if (!state || (state === last && !force)) return war;
    last = state;
    war = read(state, dict);
    if (!sameTerrain(state)) { drawGround(state); keepTerrain(state); }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.drawImage(ground, 0, 0);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    const at = (x, y) => [x * S + S / 2, (y - 1) * S + S / 2];
    // what lies on each square: the creatures and things a lord can find there
    if (layers.things) {
      for (let y = 1; y <= H; y++) for (let x = 0; x < W; x++) {
        const k = state[0x6FC0 + (y << 6) + x - BASE] >> 4;
        if (!k || k >= 14) continue;
        const [cx, cy] = at(x, y);
        ctx.fillStyle = k <= 4 ? '#b3261e' : k <= 7 ? '#2b5fb4' : '#7a3fb0';
        ctx.beginPath(); ctx.arc(cx + 2.4, cy - 2.4, 1.2, 0, 7); ctx.fill();
      }
    }
    // the strongholds, by the side that holds each
    for (const s of war.strongholds) {
      const [cx, cy] = at(s.x, s.y);
      const t = war.square(s.x, s.y).terrain, r = t === 1 ? 3.7 : 2.9;
      ctx.fillStyle = SIDE_FILL[s.side];
      ctx.strokeStyle = s.side === 0 ? '#e4d9ff' : '#fff';
      ctx.lineWidth = 0.9;
      ctx.fillRect(cx - r, cy - r, 2 * r, 2 * r);
      ctx.strokeRect(cx - r, cy - r, 2 * r, 2 * r);
    }
    // where each of Doomdark's armies is heading
    if (layers.targets) {
      ctx.strokeStyle = 'rgba(190,20,20,.35)'; ctx.lineWidth = 0.6;
      ctx.beginPath();
      for (const a of war.armies) {
        if (!a.men || !a.to) continue;
        const [x0, y0] = at(a.x, a.y), [x1, y1] = at(a.to.x, a.to.y);
        if (x0 === x1 && y0 === y1) continue;
        ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
      }
      ctx.stroke();
    }
    // Doomdark's armies, one mark a square, its size by the men there
    const bySquare = new Map();
    for (const a of war.armies) {
      if (!a.men) continue;
      const k = a.y * 64 + a.x;
      bySquare.set(k, (bySquare.get(k) || 0) + a.men);
    }
    for (const [k, men] of bySquare) {
      const [cx, cy] = at(k & 63, k >> 6);
      const r = Math.min(5.6, 2.4 + Math.sqrt(men) / 18);
      ctx.fillStyle = 'rgba(200,24,24,.85)'; ctx.strokeStyle = '#3a0505'; ctx.lineWidth = 0.7;
      ctx.beginPath(); ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r, cy); ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r, cy); ctx.closePath();
      ctx.fill(); ctx.stroke();
    }
    // the Ice Crown where it lies (and the Moon Ring, when Luxor has fallen and dropped it)
    for (let y = 1; y <= H; y++) for (let x = 0; x < W; x++) {
      const k = state[0x6FC0 + (y << 6) + x - BASE] >> 4;
      if (k < 14) continue;
      const [cx, cy] = at(x, y);
      ctx.fillStyle = k === 14 ? '#7fe0ff' : '#e8e8f0'; ctx.strokeStyle = '#10303a'; ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.arc(cx, cy, 2.6, 0, 7); ctx.fill(); ctx.stroke();
    }
    // the lords: the player's own in gold, those not yet recruited in white, a cross for the dead
    const seen = new Map();
    const order = war.lords.slice().sort((p, q) => (p.i === war.current) - (q.i === war.current));
    for (const l of order) {
      const k = l.y * 64 + l.x, n = seen.get(k) || 0;
      seen.set(k, n + 1);
      const [cx0, cy0] = at(l.x, l.y);
      const cx = cx0 + (n % 3) * 1.6 - 1.6 * (n > 0), cy = cy0 - Math.floor(n / 3) * 1.6;
      if (!l.life) {
        ctx.strokeStyle = '#222'; ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.moveTo(cx - 2, cy - 2); ctx.lineTo(cx + 2, cy + 2); ctx.moveTo(cx + 2, cy - 2); ctx.lineTo(cx - 2, cy + 2); ctx.stroke();
        continue;
      }
      ctx.fillStyle = LORD_FILL[l.allegiance] || '#fff';
      ctx.strokeStyle = l.i === war.current ? '#d11' : '#222';
      ctx.lineWidth = l.i === war.current ? 1.3 : 0.8;
      ctx.setLineDash(l.hidden ? [1, 1] : []);
      ctx.beginPath(); ctx.arc(cx, cy, 3, 0, 7); ctx.fill(); ctx.stroke();
      ctx.setLineDash([]);
      if (l.i === war.current) {
        const DX = [0, 1, 1, 1, 0, -1, -1, -1], DY = [-1, -1, 0, 1, 1, 1, 0, -1];
        ctx.beginPath(); ctx.moveTo(cx + DX[l.dir] * 3, cy + DY[l.dir] * 3); ctx.lineTo(cx + DX[l.dir] * 7, cy + DY[l.dir] * 7); ctx.stroke();
      }
    }
    if (layers.names) {
      // the names at 11 pixels of the page, whatever the map's size
      const shown = cv.getBoundingClientRect ? cv.getBoundingClientRect().width : 0;
      const fs = shown ? Math.max(4, 11 * W * S / shown) : 5;
      ctx.font = '600 ' + fs.toFixed(1) + 'px Lato, system-ui, sans-serif';
      ctx.textBaseline = 'middle';
      const named = new Set();
      for (const l of war.lords) {
        if (!l.life || l.allegiance === 0 && l.i !== war.current) continue;
        const k = l.y * 64 + l.x;
        if (named.has(k)) continue;
        named.add(k);
        const [cx, cy] = at(l.x, l.y);
        const here = war.lords.filter(m => m.life && m.x === l.x && m.y === l.y && (m.allegiance || m.i === war.current));
        const cur = here.find(m => m.i === war.current) || here[0];
        const label = cur.short + (here.length > 1 ? ' +' + (here.length - 1) : '');
        ctx.lineWidth = fs / 3.5; ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.fillStyle = l.i === war.current || cur.i === war.current ? '#a00' : '#111';
        ctx.strokeText(label, cx + 4, cy); ctx.fillText(label, cx + 4, cy);
      }
    }
    if (stats) stats.innerHTML = summary(war);
    return war;
  }

  function summary(w) {
    let men = 0, armies = 0, riders = 0;
    for (const a of w.armies) if (a.men) { armies++; men += a.men; if (a.riders) riders += a.men; }
    const held = [0, 0, 0, 0];
    for (const s of w.strongholds) held[s.side]++;
    const alive = w.lords.filter(l => l.life);
    const ours = alive.filter(l => l.allegiance === 1 || l.allegiance === 3).length;
    const f = n => n.toLocaleString('en-GB');
    return '<b>Day ' + (w.day + 1) + '</b> · Doomdark: ' + f(armies) + ' armies, ' + f(men - riders) + ' warriors and ' + f(riders) + ' riders, ' +
      held[0] + ' strongholds · The Free: ' + ours + ' lords, ' + held[1] + ' strongholds' +
      (held[2] || held[3] ? ' · the Fey ' + held[2] + ', the Targ ' + held[3] : '');
  }

  // a point's place: the stronghold's terrain and domain, or its square
  function place(p) {
    if (!p) return 'a place';
    const dom = o.M && dict ? o.M[0x7F40 - 0x40 + (p.y << 6) + p.x] & 63 : 0;
    const t = war.square(p.x, p.y).terrain;
    if (dom && (t === 1 || t === 7)) return 'the ' + (t === 1 ? 'Citadel' : 'Keep') + ' of ' + ([7, 32, 57].includes(dom) ? 'the ' : '') + cap(dict[dom]);
    return 'x ' + p.x + ', y ' + p.y;
  }
  // what is on a square, for the tip under the pointer
  function describe(x, y) {
    if (!war || y < 1 || y > H || x < 0 || x >= W) return '';
    const sq = war.square(x, y);
    const lines = [];
    const terr = sq.terrain === 14 ? 15 : sq.terrain;
    // the domain, from the domains map, which never changes ($7F40, bits 0-5: word 1 to 63)
    const dom = o.M && dict ? o.M[0x7F40 - 0x40 + (y << 6) + x] & 63 : 0;
    const domain = dom ? ([7, 32, 57].includes(dom) ? 'the ' : '') + cap(dict[dom]) : '';
    lines.push('<b>' + cap(TERRAINS[terr]) + '</b>' + (domain && terr !== 10 ? ' in the domain of ' + domain : '') + ' · x ' + x + ', y ' + y);
    const s = war.strongholds.find(t => t.x === x && t.y === y);
    if (s) lines.push('Held by ' + SIDES[s.side] + ': ' + s.men.toLocaleString('en-GB') + ' ' + (s.riders ? 'riders' : 'warriors'));
    for (const l of war.lords.filter(m => m.x === x && m.y === y)) {
      const side = l.allegiance === 1 ? 'yours' : l.allegiance === 3 ? 'on your side, out of command' : 'not yet recruited';
      const men = [l.warriors ? l.warriors.toLocaleString('en-GB') + ' warriors' : '', l.riders ? l.riders.toLocaleString('en-GB') + ' riders' : ''].filter(Boolean).join(' and ');
      lines.push(cap(l.name) + (l.life ? ' (' + side + (l.hidden ? ', hidden' : '') + ')' + (men ? ': ' + men : '') +
        (l.object ? (men ? ', ' : ': ') + 'carrying ' + THINGS[l.object] : '') : ' (dead)'));
    }
    const here = war.armies.filter(a => a.men && a.x === x && a.y === y);
    if (here.length) {
      let w = 0, r = 0;
      for (const a of here) if (a.riders) r += a.men; else w += a.men;
      // their orders: what one army does, or how many do each
      const n = [0, 0, 0, 0];
      for (const a of here) n[a.orders]++;
      const one = a => (a.orders === 1 ? 'wandering' : a.orders === 2 ? 'hunting ' + war.lords[a.target & 31].name : (a.orders === 0 ? 'marching on ' : 'patrolling towards ') + place(a.to));
      const orders = here.length === 1 ? one(here[0]) : ['marching', 'wandering', 'hunting', 'patrolling'].map((k, i) => n[i] ? n[i] + ' ' + k : '').filter(Boolean).join(', ');
      lines.push("Doomdark's " + (here.length === 1 ? 'army' : here.length + ' armies') + ': ' + (w ? w.toLocaleString('en-GB') + ' warriors' : '') + (w && r ? ' and ' : '') + (r ? r.toLocaleString('en-GB') + ' riders' : '') + ', ' + orders);
    }
    if (sq.thing) lines.push(cap(THINGS[sq.thing]) + ' here');
    return lines.join('<br>');
  }
  if (tip) {
    // the tip sits in the map's box, which scrolls when the map is zoomed: placed by the pointer
    // inside what the box shows
    const box = cv.parentElement;
    const show = e => {
      const r = cv.getBoundingClientRect(), br = box.getBoundingClientRect();
      const x = Math.floor((e.clientX - r.left) / r.width * W), y = Math.floor((e.clientY - r.top) / r.height * H) + 1;
      const html = describe(x, y);
      if (!html) { tip.hidden = true; return; }
      tip.innerHTML = html; tip.hidden = false;
      const tw = tip.offsetWidth, th = tip.offsetHeight;
      const px = e.clientX - br.left, py = e.clientY - br.top;
      tip.style.left = box.scrollLeft + Math.max(0, Math.min(br.width - tw, px + 12)) + 'px';
      tip.style.top = box.scrollTop + (py + 16 + th > br.height ? Math.max(0, py - th - 8) : py + 16) + 'px';
    };
    cv.addEventListener('pointermove', show);
    cv.addEventListener('pointerdown', show);
    cv.addEventListener('pointerleave', () => { tip.hidden = true; });
  }
  // the map at twice the size, in its box, which scrolls; it opens on the lord being played
  function zoom(on) {
    const box = cv.parentElement;
    cv.style.width = on ? '200%' : '';
    if (last) draw(last, true);
    if (on && war) {
      const l = war.lords[war.current & 31];
      box.scrollLeft = Math.max(0, (l.x + 0.5) / W * cv.offsetWidth - box.clientWidth / 2);
      box.scrollTop = Math.max(0, (l.y - 0.5) / H * cv.offsetHeight - box.clientHeight / 2);
    }
  }
  return {
    draw, layers, describe, zoom,
    set words(v) { dict = v; },
    set M(v) { o.M = v; },
    get war() { return war; },
    redraw() { if (last) draw(last, true); },
  };
}
root.LOMWar = { read, words, map, title, THINGS, TERRAINS, SIDES, ORDERS };
})(typeof window !== 'undefined' ? window : globalThis);
