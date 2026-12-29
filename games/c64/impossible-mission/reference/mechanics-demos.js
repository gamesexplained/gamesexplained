/* mechanics-demos */
// The live demonstrations on How it works, built on mission-scene.js: the robots' laboratory, the
// puzzle that comes apart, the pocket computer, the security terminal, the two clocks and the tally.
// Exposes missionMechanics for the page's browser check.
(function () {
  'use strict';
  const S = globalThis.MissionScene, $ = (id) => document.getElementById(id);
  const out = globalThis.missionMechanics = {};
  const fmt = (g) => { g = Math.floor(g); const h = Math.floor(g / 3600) % 12 || 12, two = (v) => String(v).padStart(2, '0'); return `${h}:${two(Math.floor(g / 60) % 60)}:${two(g % 60)}`; };

  // ---- the robots
  function robots(kit) {
    const M0 = kit.D.ram, sel = $('rb-pick'), list = $('rb-lines'), say = $('rb-say');
    const starts = Array.from(M0.subarray(0x2212, 0x2232)), distinct = starts.map((v, n) => [v, n]).filter(([v, n]) => starts.indexOf(v) === n);
    for (const [v, n] of distinct) { const o = document.createElement('option'), odds = starts.filter((w) => w === v).length; o.value = n; o.textContent = RobotScript.NAMES[n] + (odds > 1 ? ` (${odds} in 32)` : ''); sel.append(o); }
    let watched = 1, lines = [], items = [], lit = null;
    const byAll = () => starts[+sel.value];
    const s = kit.scene($('rb-cv'), {
      room: 0x1C, drag: true, scale: 3, get scripts() { const v = byAll(); return [v, v, v, v]; },
      ready(t) { t.stand(214, 126); },
      draw(ctx, t) {
        const M = t.M, vic = t.play.vic, n = watched;
        if (t.M[0x43] || !t.entered) return;
        const x = vic[8 + 2 * n] + (vic[0x10] & 0x10 << n ? 256 : 0), y = vic[9 + 2 * n], left = M[0x43FC + n] >= 0xC3;
        const a = t.at().x, level = Math.abs(y - vic[7]) < 20, sees = level && (a >= x) !== left;
        t.sees = sees;
        ctx.fillStyle = sees ? '#ffd54a66' : '#ffffff2e';
        if (left) ctx.fillRect(24, y, x - 24, 21); else ctx.fillRect(x + 24, y, 344 - x - 24, 21);
        ctx.strokeStyle = '#ffd54a'; ctx.lineWidth = 1; ctx.strokeRect(x - 1.5, y - 3.5, 27, 26);
      },
      tick(t) {
        const pc = t.M[0x55 + 6 * watched] - 1 & 0xFF, asleep = t.M[0x47] !== 0xFF;
        let i = lines.findIndex((l) => l.pcs.includes(pc));
        if (i < 0) i = lit;
        if (i !== lit && i !== null) {
          if (items[lit]) items[lit].removeAttribute('aria-current');
          lit = i; items[i].setAttribute('aria-current', 'true');
          const top = items[i].offsetTop - list.offsetTop;
          if (top < list.scrollTop || top + items[i].offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = top - 40;
        }
        const left = ((0xFF - t.M[0x47]) * 4 / 50.125).toFixed(0);
        const text = t.M[0x43] ? 'The robot, or its zap, touched him. The room starts again with him at the door.'
          : asleep ? `The robots are snoozing. They wake in ${left} seconds, and until then he can walk through them.`
            : t.sees ? 'It sees him: he is in front of it, and on its level.' : 'It does not see him. The pale band is where it is looking.';
        if (say.textContent !== text) say.textContent = text;
      },
    });
    function program() {
      lines = RobotScript.lines(M0, byAll()); lit = null; list.textContent = '';
      items = lines.map((l) => { const li = document.createElement('li'); li.textContent = l.text; list.append(li); return li; });
      list.scrollTop = 0;
    }
    const again = () => { program(); s.start(); };
    sel.value = 6; again();
    sel.onchange = again;
    const step = (d) => { sel.selectedIndex = (sel.selectedIndex + d + sel.length) % sel.length; again(); };
    $('rb-prev').onclick = () => step(-1); $('rb-next').onclick = () => step(1);
    $('rb-snooze').onclick = () => { if (s.can() || s.M[0x43] === 0) s.M[0x47] = 0x40; };
    $('rb-cv').addEventListener('pointerdown', (e) => {                // a press on another robot looks at its script
      const p = s.point(e), vic = s.play.vic;
      for (let n = 0; n < 4; n++) if (Math.abs(p.x - 12 - vic[8 + 2 * n]) < 16 && Math.abs(p.y - 10 - vic[9 + 2 * n]) < 14) { watched = n; lit = null; for (const i of items) i.removeAttribute('aria-current'); }
    });
    S.stick($('rb-stick'), s); S.sound($('rb-sound'), s);
    out.robots = { s, get watched() { return watched; }, get lit() { return lit; } };
  }

  function ball(kit) {
    const s = kit.scene($('bl-cv'), { room: 0x14, side: 1, drag: true, crop: [32, 36, 320, 200], ready(t) { t.stand(230, 214); },
      tick(t) { const text = t.M[0x43] ? 'The ball touched him.' : t.M[0x47] !== 0xFF ? 'The ball is snoozing, but touching it still kills him.' : 'The ball heads for his middle, wherever he goes.'; if ($('bl-say').textContent !== text) $('bl-say').textContent = text; } });
    S.stick($('bl-stick'), s); S.sound($('bl-sound'), s);
    out.ball = { s };
  }

  // ---- a puzzle that comes apart: the picture and its four pieces, drawn by the page's own cutter
  // (o.cut() gives { sol, pieces: [{ img, v, h }] })
  globalThis.missionTakeApart = function (cv, o) {
    const W = 336, H = 148, K = 3, ctx = cv.getContext('2d');
    cv.width = W * K; cv.height = H * K;
    const HOME = [W / 2 - 48, H / 2 - 21], AWAY = [[14, 10], [W - 110, 10], [14, H - 52], [W - 110, H - 52]], COLOUR = ['#56ac4d', '#edf171', '#75cec8', '#c46c71'];
    let P = null, t0 = 0, phase = 'out', shown = false;
    const image = (img, colour) => { const c = document.createElement('canvas'); c.width = 48; c.height = 21; const x = c.getContext('2d'); x.fillStyle = colour;
      for (let i = 0; i < 144; i++) { const g = i >> 3, y = Math.floor(g / 6) * 8 + (i & 7); if (y > 20) continue; for (let b = 0; b < 8; b++) if (img[i] & 0x80 >> b) x.fillRect(g % 6 * 8 + b, y, 1, 1); } return c; };
    const roll = () => { const c = o.cut(); P = c.pieces.map((p, i) => ({ c: image(p.img, COLOUR[i]), v: p.v, h: p.h })); t0 = 0; phase = 'out'; };
    const ease = (t) => (t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t));
    function draw(now) {
      if (!t0) t0 = now;
      const T = (now - t0) / 1000;                                   // whole 1.2 s, apart, turned, back together, turned
      const at = T % 10, far = at < 1.4 ? 0 : at < 2.6 ? ease((at - 1.4) / 1.2) : at < 7 ? 1 : at < 8.2 ? 1 - ease((at - 7) / 1.2) : 0;
      const turnV = at < 3 ? 0 : at < 3.8 ? ease((at - 3) / 0.8) : at < 5 ? 1 : at < 5.8 ? 1 - ease((at - 5) / 0.8) : 0;
      const turnH = at < 3.8 ? 0 : at < 4.6 ? ease((at - 3.8) / 0.8) : at < 5.8 ? 1 : at < 6.6 ? 1 - ease((at - 5.8) / 0.8) : 0;
      phase = far === 0 ? 'whole' : far === 1 ? (turnV === 1 && turnH === 1 ? 'dealt' : 'apart') : 'moving';
      ctx.setTransform(K, 0, 0, K, 0, 0); ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
      P.forEach((p, i) => {
        const x = HOME[0] + (AWAY[i][0] - HOME[0]) * far, y = HOME[1] + (AWAY[i][1] - HOME[1]) * far;
        const sx = p.h ? Math.cos(Math.PI * turnH) : 1, sy = p.v ? Math.cos(Math.PI * turnV) : 1;
        ctx.save(); ctx.translate(x + 48, y + 21); ctx.scale(sx, sy); ctx.drawImage(p.c, -48, -21, 96, 42); ctx.restore();
      });
      if (o.say) o.say(phase);
    }
    new IntersectionObserver((e) => { shown = e[0].isIntersecting; }).observe(cv);
    roll();
    (function go(now) { if (shown || !t0) draw(now || performance.now()); requestAnimationFrame(go); })(0);
    return { roll, get phase() { return phase; } };
  };

  // ---- the pocket computer
  const LABELS = [[0x86, 0xB8, 'turns the piece upside down'], [0x92, 0xB8, 'turns the piece left to right'], [0x9E, 0xB8, 'empties the slot'], [0x86, 0xD0, 'switches the computer off'], [0x92, 0xD0, 'takes the last step back'], [0x9E, 0xD0, 'stops the clock: TIME IS SUSPENDED'],
    [0x86, 0xE4, 'colours the piece green'], [0x92, 0xE4, 'colours the piece yellow'], [0x9E, 0xE4, 'colours the piece blue'], [0x17, 0xB8, 'moves on through the pieces found'], [0x17, 0xD0, 'moves back through the pieces found'], [0x17, 0xE3, 'the phone: calls for help']];
  function computer(kit) {
    const say = $('pc-say');
    let demo = null, solved = 0;
    const s = S.computer(kit, $('pc-cv'), {
      scale: 3,
      tick(t) {
        if (demo && !t.busy()) { const n = demo.next(); if (n.done) demo = null; }
        const n = t.M[0xD8];
        if (n !== solved) { solved = n; if (n) say.textContent = `Solved. The puzzle's letter of the password is in the PSW line, and its four pieces have left the memory.`; }
        if (t.opened && !t.busy() && t.M[0x9F] === 0xFF) t.start();
      },
      onLeave() {},
    });
    const M = () => s.M, tell = (x) => { say.textContent = x; };
    s.onTap = () => { demo = null; };
    $('pc-cv').addEventListener('pointerdown', (e) => {
      const p = s.point(e), h = p.x / 2;
      if (M()[0x9F] === 2) { tell('The phone\'s menu: the first line turns the pieces the right way round, the second asks whether there are enough of them, and the last hangs up.'); return; }
      for (const [x, y, what] of LABELS) if (Math.abs(h - x - 1) < 6 && Math.abs(p.y - y - 2) < 10) { tell(`That key ${what.startsWith('the phone') ? 'is ' + what : what}.`); return; }
      if (h > 0x28 && h < 0x7A && p.y > 0xB0 && p.y < 0xDF) tell(M()[0x9F] === 0 ? 'He is carrying a piece. Press an empty slot, or one whose piece it should join.' : h < 0x46 ? 'The memory window: press a piece to pick it up.' : 'Press a slot once to choose it, and again to pick up what is in it.');
    });
    // the whole of one puzzle, as a player would do it
    function* solve() {
      const put = function* (mem, slot, n) { s.press(mem, slot); yield; const f = S.flips(M(), n); if (f.v) { tell('It lies upside down, so the first key turns it over.'); s.press('flipV'); yield; } if (f.h) { tell('It lies left to right, so the second key turns it round.'); s.press('flipH'); yield; } };
      tell('The first piece goes from the memory window to an empty slot.');
      yield* put(0, 1, 0);
      tell('The second goes to a slot of its own, so that it can be turned by itself.');
      yield* put(3, 2, 1);
      tell('Now the two halves can join.');
      s.press(2, 1); yield; s.press('next', 'next'); yield; s.press(2, 'clear'); yield;
      tell('The arrow key brings the next two pieces.');
      yield* put(0, 2, 2); s.press(2, 1); yield; s.press(2, 'clear'); yield;
      yield* put(3, 2, 3); tell('The last piece completes the picture.'); s.press(2, 1); yield;
      for (let n = 0; n < 60; n++) yield;
    }
    const fresh = () => { demo = null; solved = 0; s.start(); };
    $('pc-solve').onclick = () => { fresh(); demo = solve(); };
    $('pc-phone').onclick = () => {
      fresh();
      demo = (function* () {
        tell('The phone key opens a menu, and the first line of it asks for the pieces\' right way round.'); s.press('phone'); yield; for (let n = 0; n < 20; n++) yield;
        tell('The call costs two minutes on the clock.'); s.press('orient'); yield; for (let n = 0; n < 20; n++) yield;
        s.press('hangup'); yield; tell('Both pieces in the memory window now lie the right way round.');
      })();
    };
    $('pc-new').onclick = () => { fresh(); tell('Four pieces of one puzzle are in the memory, two of them in the window. Press one to pick it up.'); };
    S.sound($('pc-sound'), s);
    out.computer = { s, get demo() { return demo; } };
  }

  // ---- the security terminal
  function terminal(kit) {
    const s = kit.scene($('st-cv'), { room: 0x1C, scale: 3, scripts: [0xF3, 0xF3, 0xF3, 0xF3].map(() => kit.D.ram[0x2212 + 22]), setup(t) { t.M[0x3439] = 0x83; t.M[0x3446] = 0x83; },
      ready(t) { t.stand(50, 214); },
      before(t) { if (t.auto > 0) { t.auto--; t.held |= S.UP; if (!t.auto) t.held &= ~S.UP; } },
      tick(t) {
        const M = t.M, at = t.play.vic[0x18] === (t.play.vic[0x18] & 0xF0 | 2);
        const w = M[0x47] !== 0xFF && M[0x1A] && !M[0x43] && !at ? `The robots sleep for ${((0xFF - M[0x47]) * 4 / 50.125).toFixed(0)} more seconds. ` : '';
        const text = at ? 'Up and down move the pointer, and Fire chooses. The pointer starts on LOG OFF.' : `${w}Press Log on, or walk him to a terminal and push up.`;
        if ($('st-say').textContent !== text) $('st-say').textContent = text;
        t.atTerminal = at;
      } });
    $('st-on').onclick = () => { s.start(); s.auto = 6; };
    s.auto = 6;
    S.stick($('st-stick'), s, { keys: [['↑', S.UP, 'Up'], ['↓', S.DOWN, 'Down'], ['Fire', S.FIRE, 'Fire'], ['←', S.LEFT, 'Left'], ['→', S.RIGHT, 'Right']] });
    out.terminal = { s };
  }

  // ---- two machines, one second apart in six
  function clocks(kit) {
    const lanes = [['ntsc', 60], ['pal', 50]].map(([id, hz]) => {
      const lane = { id, hz, real: 0, lost: 0 };
      lane.s = kit.scene($(`ck-${id}`), { room: 0x11, scale: 3, crop: [32, 188, 320, 48], keys: false,
        ready(t) { t.stand(40, 214); t.way = S.RIGHT; },
        before(t) { const x = t.at().x; if (x > 296) t.way = S.LEFT; else if (x < 36) t.way = S.RIGHT; t.held = t.way; },
        tick() { if (lane.s) { lane.real += 1 / hz; show(lane); } } });
      lane.s.speed = hz / 50.125;
      return lane;
    });
    function show(l) {
      const g = Math.min(6 * 3600, l.real * l.hz / 60 + l.lost), over = g >= 6 * 3600;
      $(`ck-${l.id}-g`).textContent = fmt(g); $(`ck-${l.id}-r`).textContent = `${Math.floor(l.real / 3600)} h ${String(Math.floor(l.real / 60) % 60).padStart(2, '0')} min ${String(Math.floor(l.real) % 60).padStart(2, '0')} s of play`;
      $(`ck-${l.id}-bar`).style.width = (g / 216).toFixed(2) + '%';
      $(`ck-${l.id}-o`).textContent = over ? 'Time is up.' : '';
      l.s.paused = over;
    }
    const both = (f) => { for (const l of lanes) { f(l); show(l); } };
    $('ck-hour').onclick = () => both((l) => { l.real += 3600; });
    $('ck-die').onclick = () => both((l) => { if (!l.s.paused && !l.s.M[0x43]) { l.s.M[0x43] = 1; l.lost += 600; } });
    $('ck-phone').onclick = () => both((l) => { l.lost += 120; });
    $('ck-reset').onclick = () => both((l) => { l.real = l.lost = 0; l.s.paused = false; });
    out.clocks = { lanes };
  }

  // ---- the tally at the end of a game, printed by the game's own routine
  function tally(kit) {
    const get = (id) => +$(id).value;
    const s = kit.scene($('sc-cv'), { mute: true, keys: false, scale: 3, crop: [32, 36, 320, 128],
      program: function* (P) { P.hall_of_fame = function* () { for (;;) yield* P.wait_tick(); }; yield* P.end_of_game(); },
      setup(t) {
        const M = t.M, bcd = (v) => Math.floor(v / 10) << 4 | v % 10, left = get('sc-left'), won = $('sc-won').checked;
        M[0xD6] = get('sc-pieces'); M[0xD7] = get('sc-words'); M[0xD8] = Math.floor(get('sc-pieces') / 4);
        const g = 360 - left;                                          // minutes gone by
        M[0xD4] = won ? (g < 60 ? 0x12 : Math.floor(g / 60)) : 6; M[0xD3] = won ? bcd(g % 60) : 0; M[0xD2] = 0;
      },
      before(t) { if (!t.quick) { t.quick = true; t.run(20); } } });
    let due = 0;
    const update = () => {
      const p = get('sc-pieces'), w = get('sc-words'), left = get('sc-left'), won = $('sc-won').checked, k = Math.floor(p / 4);
      $('sc-pieces-n').textContent = `${p} (${k} puzzle${k === 1 ? '' : 's'})`; $('sc-words-n').textContent = w; $('sc-left-n').textContent = won ? `${Math.floor(left / 60)} h ${left % 60} min` : 'none: time ran out';
      $('sc-left').disabled = !won;
      const parts = [['sc-b-found', 100 * (p + w)], ['sc-b-solved', 500 * k], ['sc-b-time', won ? left * 60 : 0], ['sc-b-win', won ? 1000 : 0]], sum = parts.reduce((a, b) => a + b[1], 0);
      for (const [id, v] of parts) { $(id).style.width = (100 * v / 32500).toFixed(2) + '%'; $(id).title = v.toLocaleString('en') + ' points'; }
      $('sc-sum').textContent = sum.toLocaleString('en');
      out.tally = { s, sum };
      clearTimeout(due); due = setTimeout(() => { s.quick = false; s.start(); }, 60);
    };
    for (const id of ['sc-pieces', 'sc-words', 'sc-left', 'sc-won']) $(id).addEventListener('input', update);
    $('sc-won').addEventListener('input', () => { if ($('sc-won').checked && get('sc-pieces') < 36) { $('sc-pieces').value = 36; update(); } });
    $('sc-pieces').addEventListener('input', () => { if (get('sc-pieces') < 36 && $('sc-won').checked) { $('sc-won').checked = false; update(); } });
    update();
  }

  S.page().then((kit) => { S.each([robots, computer, terminal, ball, clocks, tally], kit); out.ready = true; }).catch(S.fail);
})();
