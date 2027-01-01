// The puzzle solver's page half (How it works): the grid a player copies a piece into, the pieces
// they have saved, and what reference/puzzle-solver.js makes of them. Checked by puzzle-browser.js.
//   missionPuzzlePage(M)   M: memory holding the game's patterns and masks
window.missionPuzzlePage = function (M) {
  'use strict';
  const P = window.MissionPuzzle, solver = P.create(M), { W, H, SIZE, SQUARES, DOTS } = P;
  const $ = (id) => document.getElementById(id);
  const make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  const YELLOW = '#edf171', RED = '#ff5a4a', DIM = '#3b4a6b';
  const FLIP_KEYS = ['no flips', 'left to right', 'upside down', 'upside down and left to right'];
  const KEY = 'impossible-mission-puzzle';
  const frame = Uint8Array.from({ length: SIZE }, (_, d) => P.frameDot(d));
  const rows = (q) => (q >= 12 ? 5 : 8);

  // dots: 0 none, 1 a dot, 2 inside the outline; red is a list of dots to draw in red
  function paint(cv, dots, red = [], withFrame = true) {
    cv.width = W; cv.height = H;
    const c = cv.getContext('2d'), wrong = new Set(red);
    c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
    for (let d = 0; d < SIZE; d++) {
      const v = wrong.has(d) ? RED : withFrame && frame[d] || dots[d] === 1 ? YELLOW : dots[d] === 2 ? DIM : null;
      if (v) { c.fillStyle = v; c.fillRect(d % W, Math.floor(d / W), 1, 1); }
    }
  }
  const canvas = (label, dots, red, withFrame) => { const cv = make('canvas'); cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', label); paint(cv, dots, red, withFrame); return cv; };

  // ---- the piece being copied
  const blank = () => ({ known: Array(SQUARES).fill(false), dots: new Uint8Array(SIZE) });
  let piece = blank(), open = -1, draft = null, editing = -1, copying = false;
  let mine = [], practice = null, practiceSaved = [];
  const saved = () => (practice ? practiceSaved : mine);
  const hasDots = (q, dots = piece.dots) => DOTS[q].some((d) => dots[d]);
  // Copied whole, or settled: a few pieces look the same cut in two ways, and no more squares can tell.
  const settled = (p) => p.ways.length === 1 || p.ways.length > 1 && p.known.every(Boolean);
  const copiedSquares = () => piece.known.filter((k, q) => k && hasDots(q)).length;

  const squares = Array.from({ length: SQUARES }, (_, q) => {
    const b = make('button', { type: 'button', onclick: () => press(q) });
    $('pz-squares').append(b);
    return b;
  });
  const dotButtons = Array.from({ length: 64 }, (_, k) => {
    const b = make('button', { type: 'button' });
    b.dataset.k = k;
    $('pz-dots').append(b);
    return b;
  });
  const dotAt = (k) => (Math.floor(open / 6) * 8 + (k >> 3)) * W + open % 6 * 8 + (k & 7);

  function press(q) {
    if (!copying) {                                                  // empty, or not known after all
      if (piece.known[q] && hasDots(q)) { setCopying(true); openSquare(q); return; }
      piece.known[q] = !piece.known[q];
      show();
    } else openSquare(q);
  }
  function setCopying(on) {
    if (!on) closeSquare();
    copying = on;
    $('pz-empty').classList.toggle('on', !on); $('pz-empty').setAttribute('aria-pressed', !on);
    $('pz-copy').classList.toggle('on', on); $('pz-copy').setAttribute('aria-pressed', on);
    show();
  }
  function openSquare(q) {
    closeSquare();
    open = q; draft = new Uint8Array(SIZE);
    for (const d of DOTS[q]) draft[d] = piece.dots[d];
    show();
  }
  // Leaving a square keeps what was drawn in it.
  function closeSquare(keepEmpty = false) {
    if (open < 0) return;
    if (keepEmpty || hasDots(open, draft)) { for (const d of DOTS[open]) piece.dots[d] = draft[d]; piece.known[open] = true; }
    open = -1; draft = null;
  }
  $('pz-empty').onclick = () => setCopying(false);
  $('pz-copy').onclick = () => setCopying(true);
  $('pz-done').onclick = () => { closeSquare(true); show(); };
  $('pz-forget').onclick = () => { for (const d of DOTS[open]) piece.dots[d] = 0; piece.known[open] = false; open = -1; draft = null; show(); };
  // Drawing: the first dot pressed says whether the drag draws or rubs out.
  // A fast drag reports few places, so the dots between two of them are drawn too.
  let ink = -1, from = null;
  function inkTo(x, y) {
    const to = [x, y], a = from || to, steps = Math.max(1, Math.ceil(Math.hypot(x - a[0], y - a[1]) / 8));
    for (let n = 0; n <= steps; n++) {
      const el = document.elementFromPoint(a[0] + (x - a[0]) * n / steps, a[1] + (y - a[1]) * n / steps);
      if (el && el.dataset.k !== undefined && !el.disabled && el.parentNode === $('pz-dots')) draft[dotAt(+el.dataset.k)] = ink;
    }
    from = to; showDots();
  }
  $('pz-dots').addEventListener('pointerdown', (e) => {
    const k = e.target.dataset.k;
    if (k === undefined || e.target.disabled || e.button) return;
    e.preventDefault(); e.target.focus();
    if (e.target.hasPointerCapture(e.pointerId)) e.target.releasePointerCapture(e.pointerId);
    ink = draft[dotAt(+k)] ^ 1; from = null; inkTo(e.clientX, e.clientY);
  });
  $('pz-dots').addEventListener('pointermove', (e) => { if (ink >= 0 && open >= 0) inkTo(e.clientX, e.clientY); });
  for (const t of ['pointerup', 'pointercancel']) window.addEventListener(t, () => { ink = -1; });
  $('pz-dots').addEventListener('keydown', (e) => {
    const k = e.target.dataset.k;
    if (k === undefined) return;
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -8, ArrowDown: 8 }[e.key];
    if (step) { const b = dotButtons[+k + step]; if (b && !b.disabled) b.focus(); e.preventDefault(); }
    if (e.key === ' ' || e.key === 'Enter') { draft[dotAt(+k)] ^= 1; showDots(); e.preventDefault(); }
  });

  function showDots() {
    $('pz-editor').hidden = open < 0;
    if (open < 0) return;
    $('pz-square').textContent = `Square ${open % 6 + 1} of 6 in row ${Math.floor(open / 6) + 1}`;
    dotButtons.forEach((b, k) => {
      const y = k >> 3, d = dotAt(k), off = y >= rows(open);
      b.hidden = off;
      const edge = !off && frame[d];
      b.disabled = off || !!edge;
      b.className = edge ? 'edge' : !off && draft[d] ? 'dot' : '';
      b.setAttribute('aria-label', `dot ${(k & 7) + 1}, line ${y + 1}${edge ? ', the frame' : ''}`);
      b.setAttribute('aria-pressed', !off && !!draft[d]);
    });
  }
  function showBoard(red) {
    paint($('pz-board'), piece.dots, red);
    squares.forEach((b, q) => {
      const state = open === q ? 'open' : !piece.known[q] ? '' : hasDots(q) ? 'copied' : 'empty';
      b.className = state;
      b.setAttribute('aria-label', `square ${q % 6 + 1}, row ${Math.floor(q / 6) + 1}: ${{ open: 'being copied', copied: 'copied', empty: 'empty', '': 'not marked' }[state]}`);
    });
  }

  // ---- what the solver makes of it
  const lies = (f) => (f ? `It lies ${['', 'mirrored left to right', 'upside down', 'upside down and mirrored'][f]} on your screen.` : 'It lies the right way up on your screen.');
  function show() {
    const copied = copiedSquares(), ways = copied ? solver.identify(piece) : [];
    piece.ways = ways;
    const say = $('pz-say'), drawn = $('pz-drawn'), twins = $('pz-twins');
    drawn.replaceChildren(); twins.replaceChildren();
    let red = [], ready = false;
    if (!copied) say.textContent = piece.known.some(Boolean) ? 'Now copy the dots of one of the fullest squares.' : 'Mark the empty squares first, then copy the dots of two or three of the fullest.';
    else if (!ways.length) say.textContent = 'The game cannot have cut this piece. Check the empty squares and the dots against your screen.';
    else if (ways.length > 1 && settled(piece) && !ways[0].wrong) {
      ready = true;
      say.textContent = `Every square is copied, and this piece looks the same cut in ${ways.length === 2 ? 'two' : ways.length} ways. Add it to your pieces: the rest of its puzzle can show which way is right.`;
    } else if (ways.length > 1) say.textContent = `${ways[0].wrong ? 'Something is copied wrong, or the' : 'The'} game can have cut this piece in ${ways.length} ways. Copy one more square.`;
    else {
      const way = ways[0], d = solver.redraw(piece, way);
      red = d.wrong; ready = true;
      say.textContent = (way.wrong ? `Found, but ${way.wrong === 1 ? 'one dot does' : way.wrong + ' dots do'} not fit. Check the red ${way.wrong === 1 ? 'dot' : 'dots'} against your screen. ` : 'Found. ') + lies(way.flip);
      drawn.append(make('figure', {}, canvas('the piece as the solver has it', d.dots, red), make('figcaption', { textContent: 'The piece should look like this. Blue is where it can have more dots.' })));
      showTwins(twins, way);
    }
    $('pz-save').disabled = !ready;
    $('pz-save').textContent = editing >= 0 ? `Keep the changes to piece ${editing + 1}` : 'Add to my pieces';
    showBoard(red); showDots(); showSaved();
  }
  let twinFlip = 0;
  function showTwins(at, way) {
    const pick = make('select', { onchange: (e) => { twinFlip = +e.target.value; show(); } });
    ['the right way up', 'mirrored', 'upside down', 'upside down and mirrored'].forEach((t, f) => pick.append(make('option', { value: f, textContent: t, selected: f === twinFlip })));
    const row = make('div', { className: 'pz-row' });
    solver.twinPictures(piece, way).forEach(({ dots }, k) => row.append(make('figure', {}, canvas(`shape ${k + 1} its twin can have`, P.flip(dots, twinFlip)), make('figcaption', { textContent: k ? 'or this one' : 'This shape' }))));
    at.append(make('h4', { textContent: 'Its twin' }),
      make('p', { textContent: 'The twin has one of these two shapes. Yellow dots are certain and blue is unknown. Look through the pieces in your pocket computer for it.' }),
      make('div', { className: 'ctl' }, make('label', {}, 'Show it ', pick)), row);
  }

  // ---- the saved pieces
  const pack = (p) => ({ known: p.known.map((k) => +k).join(''), dots: Array.from({ length: SIZE / 8 }, (_, i) => p.dots.slice(8 * i, 8 * i + 8).reduce((n, v) => n * 2 + v, 0).toString(16).padStart(2, '0')).join('') });
  function unpack(o) {
    if (typeof o.known !== 'string' || o.known.length !== SQUARES || !/^[0-9a-f]+$/.test(o.dots) || o.dots.length !== SIZE / 4) return null;
    const p = { known: [...o.known].map((c) => c === '1'), dots: Uint8Array.from({ length: SIZE }, (_, d) => parseInt(o.dots.substr(2 * (d >> 3), 2), 16) >> (7 - (d & 7)) & 1) };
    p.ways = solver.identify(p);
    return p.ways.length ? p : null;
  }
  function store() { if (!practice) try { localStorage.setItem(KEY, JSON.stringify(mine.map(pack))); } catch (e) { /* no storage: the pieces last as long as the page */ } }
  try { mine = JSON.parse(localStorage.getItem(KEY) || '[]').map(unpack).filter(Boolean); } catch (e) { mine = []; }

  $('pz-save').onclick = () => {
    closeSquare();
    const list = saved(), copy = { known: piece.known.slice(), dots: piece.dots.slice(), ways: piece.ways, from: piece.from };
    if (editing >= 0) list[editing] = copy; else list.push(copy);
    store(); start();
  };
  function start() { piece = blank(); open = -1; draft = null; editing = -1; setCopying(false); }
  $('pz-new').onclick = start;
  function edit(m) { const p = saved()[m]; open = -1; draft = null; piece = { known: p.known.slice(), dots: p.dots.slice(), from: p.from }; editing = m; setCopying(true); $('pz-board').scrollIntoView({ block: 'center' }); }
  function remove(list) {
    const gone = new Set(list), keep = saved().filter((_, m) => !gone.has(m));
    if (practice) practiceSaved = keep; else mine = keep;
    if (editing >= 0) { editing = -1; piece = blank(); }
    store(); show();
  }
  const names = (list) => { const n = list.map((m) => m + 1).sort((a, b) => a - b); return n.length < 2 ? 'piece ' + n : `pieces ${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}`; };
  function showSaved() {
    const list = saved(), { twins, sets, halves } = solver.match(list), at = $('pz-saved'), found = $('pz-found');
    at.replaceChildren(); found.replaceChildren();
    $('pz-mine').hidden = !list.length;
    $('pz-clear').hidden = !!practice;
    list.forEach((p, m) => {
      const sure = settled(p), set = sets.find((s) => s.pieces.includes(m)), twin = twins.find((t) => t.pieces.includes(m));
      const text = set ? (set.sure ? 'its puzzle is complete' : 'may be part of a puzzle') : twin ? `${twin.sure ? 'twin of' : 'may be the twin of'} piece ${twin.pieces.find((x) => x !== m) + 1}` : 'no match yet';
      at.append(make('figure', { className: editing === m ? 'on' : '' }, canvas(`piece ${m + 1}`, solver.redraw(p, p.ways[0]).dots), make('figcaption', {}, make('b', { textContent: `Piece ${m + 1}` }), ` ${sure ? text : 'needs one more square'}`),
        make('div', { className: 'ctl' }, make('button', { type: 'button', textContent: 'Edit', onclick: () => edit(m) }), make('button', { type: 'button', textContent: 'Remove', onclick: () => remove([m]) }))));
    });
    const step = (m, ...flips) => make('li', { textContent: `Piece ${m + 1}: ${flips.map((f) => FLIP_KEYS[f]).join(', or if that does not fit, ')}` });
    for (const s of sets) {
      const { patterns } = solver.picture(s.pieces.map((m, i) => ({ piece: list[m], way: s.ways[i] })));
      const whole = solver.fill(patterns);
      s.pieces.forEach((m, i) => P.flip(solver.redraw(list[m], s.ways[i]).dots, s.ways[i].flip).forEach((v, d) => { if (v === 1) whole[d] = 1; }));
      found.append(make('div', { className: 'pz-set' }, make('div', {}, canvas('the finished puzzle', whole)),
        make('div', {}, make('h4', { textContent: s.sure ? `A puzzle: ${names(s.pieces)}` : `Maybe a puzzle: ${names(s.pieces)}` }),
          make('p', { textContent: s.sure ? 'Make the four pieces the same colour. Flip each one as listed, and drop all four into one slot.' : 'Another answer claims one of these pieces. Copy one more square of each.' }),
          make('ul', {}, ...s.pieces.map((m, i) => [m, ...s.flips[i]]).sort((a, b) => a[0] - b[0]).map((x) => step(...x))),
          make('div', { className: 'ctl' }, make('button', { type: 'button', textContent: 'Solved: remove these four', onclick: () => remove(s.pieces) })))));
    }
    for (const h of halves.filter((x) => x.sure && x.options.length === 1)) {
      const o = h.options[0];
      found.append(make('div', { className: 'pz-set' }, make('div', {}, canvas('the half of the puzzle that is missing', solver.otherHalf(o.side))),
        make('div', {}, make('h4', { textContent: `Half a puzzle: ${names(h.pieces)}` }),
          make('p', { textContent: `The other two pieces fill the blue part.${h.others.length ? ` ${names(h.others).replace(/^p/, 'P')} may be ${h.others.length > 1 ? 'among them' : 'one of them'}.` : ''}` }),
          make('ul', {}, ...h.pieces.map((m, i) => step(m, o.ways[i].flip))))));
    }
  }
  let sureClear = false;
  $('pz-clear').onclick = (e) => {
    if (!sureClear) { sureClear = true; e.target.textContent = 'Press again to remove them all'; setTimeout(() => { sureClear = false; e.target.textContent = 'Start a new game'; }, 4000); return; }
    sureClear = false; e.target.textContent = 'Start a new game';
    mine = []; store(); start();
  };

  // ---- a practice game
  $('pz-deal').onclick = () => {
    if (practice) { practice = null; $('pz-practice').hidden = true; $('pz-deal').textContent = 'Try a practice game'; start(); return; }
    practice = solver.deal(() => Math.random() * 256 & 255).map((p) => [Math.random(), p]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
    practiceSaved = [];
    const at = $('pz-tray');
    at.replaceChildren(...practice.map((p, n) => {
      const b = make('button', { type: 'button', onclick: () => copyIn(n) }, canvas(`practice piece ${n + 1}`, p.dots, [], false));
      b.setAttribute('aria-label', `Copy in practice piece ${n + 1}`);
      return b;
    }));
    $('pz-practice').hidden = false; $('pz-deal').textContent = 'Back to my own game';
    start();
  };
  function copyIn(n) {                                               // the empty squares and the three fullest, as a player would
    const p = practice[n], count = DOTS.map((cells) => cells.reduce((k, d) => k + p.dots[d], 0));
    const at = practiceSaved.findIndex((x) => x.from === n);
    if (at >= 0) { edit(at); return; }
    start();
    piece.from = n;
    const full = count.map((k, q) => [k, q]).filter((x) => x[0]).sort((a, b) => b[0] - a[0]).map((x) => x[1]);
    const take = (q) => { piece.known[q] = true; for (const d of DOTS[q]) piece.dots[d] = p.dots[d]; };
    count.forEach((k, q) => { if (!k) take(q); });
    full.some((q, k) => { take(q); return k >= 2 && solver.identify(piece).length === 1; });
    setCopying(true);
  }

  setCopying(false);
  window.imPuzzle = { solver, state: () => ({ piece, open, saved: saved().length, practice }) };
};
