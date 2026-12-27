/* sound-demos */
// The Sound tab's effects, phone and code room, on mission-scene.js. Exposes missionSound for the
// page's browser check.
(function () {
  'use strict';
  const S = globalThis.MissionScene, $ = (id) => document.getElementById(id), { UP, DOWN, LEFT, RIGHT, FIRE } = S, out = globalThis.missionSound = {};
  const hz = (v) => v * S.CLOCK / 16777216;
  const tell = (id, text) => { if ($(id).textContent !== text) $(id).textContent = text; };

  // ---- the effects, each in its scene
  function effects(kit) {
    const B = (n) => kit.D.ram[0x2212 + n], all = (n) => [n, n, n, n].map(B);
    const run = (t) => { const x = t.at().x; if (x > 290) t.way = LEFT; else if (x < 40) t.way = RIGHT; t.held = t.way || RIGHT; };
    const FX = {
      steps: { name: 'Footsteps', room: 0x11, stand: [40, 214], before: run, say: 'He runs to and fro. The step to the right sounds higher than the step to the left.' },
      hum: { name: 'The robots\' hum', room: 0x1C, scripts: all(16), say: 'Four robots that do nothing but watch him. Every room with a robot sounds like this.' },
      turn: { name: 'A robot turns', room: 0x1C, scripts: all(21), say: 'The robots patrol at top speed. Each turn at the end of a floor is a whirr of its own.' },
      zap: { name: 'The zap', room: 0x1C, scripts: all(3), say: 'All four robots fire where they stand.' },
      shock: { name: 'The electrocution', room: 0x11, stand: [172, 214], before(t) { t.n = (t.n || 0) + 1; if (t.n % 90 === 45 && t.can()) t.M[0x43] = 1; }, say: 'He is electrocuted, again and again.' },
      lift: { name: 'The lift', place: 'lift', before(t) { t.n = (t.n || 0) + 1; const k = t.n % 400; t.held = k < 6 ? DOWN : k > 200 && k < 206 ? UP : 0; }, say: 'The lift runs down to the next corridor, and up again.' },
      keys: { name: 'The computer\'s keys', place: 'lift', before(t) {
        t.n = (t.n || 0) + 1;
        const k = t.n % 40, vic = t.play.vic;
        if (t.n > 30 && t.M[0x9F] === 1) { const [x, y] = [[0x86, 0xB8], [0x92, 0xB8], [0x86, 0xE4], [0x92, 0xE4]][Math.floor(t.n / 80) % 4]; vic[8] = x << 1; vic[0x10] |= 0x10; vic[9] = y; }
        t.held = (t.n < 5 || k === 20 || k === 21) ? FIRE : 0; }, say: 'The hand presses keys. The computer answers a wrong one with a lower note, and here every key is wrong, because he has no pieces.' },
    };
    const o = { scale: 3, keys: false, setup(t) { t.n = 0; t.way = 0; t.held = 0; }, ready(t) { const f = FX[out.fx]; if (f.stand) t.stand(...f.stand); }, before(t) { const f = FX[out.fx]; if (f.before) f.before(t); }, tick(t) { scope(t); } };
    const past = [], buttons = {}, cv = $('fx-scope'), c = cv.getContext('2d'), COLOUR = ['#75cec8', '#edf171', '#c46c71'];
    function scope(t) {
      const r = t.play.sid;
      past.push([0, 7, 14].map((v) => (r[v + 4] & 1 && r[v + 4] & 0xF0 ? hz(r[v] | r[v + 1] << 8) : 0)));
      if (past.length > 150) past.shift();
      if (!cv.isConnected || !t.seen) return;
      c.fillStyle = '#000'; c.fillRect(0, 0, cv.width, cv.height);
      c.fillStyle = '#7b7b7b'; c.font = '13px monospace';
      for (const f of [100, 1000]) { const y = at(f); c.fillRect(0, y, cv.width, 1); c.fillText(f + ' Hz', 4, y - 4); }
      past.forEach((p, i) => p.forEach((f, v) => { if (f) { c.fillStyle = COLOUR[v]; c.fillRect(i * cv.width / 150, at(f) - 2, 4, 4); } }));
    }
    const at = (f) => cv.height - 8 - (Math.log2(Math.max(30, f)) - Math.log2(30)) / (Math.log2(4200) - Math.log2(30)) * (cv.height - 20);
    let s = null;
    function pick(id) {
      const f = FX[id]; out.fx = id;
      o.place = f.place || 'room'; o.room = f.room; o.side = 0; o.scripts = f.scripts || null;
      for (const [k, b] of Object.entries(buttons)) b.setAttribute('aria-pressed', String(k === id));
      tell('fx-say', f.say); past.length = 0;
      if (s) s.start();
    }
    for (const [k, f] of Object.entries(FX)) { const b = document.createElement('button'); b.type = 'button'; b.textContent = f.name; b.onclick = () => pick(k); $('fx-pick').append(b); buttons[k] = b; }
    pick('steps');
    s = kit.scene($('fx-cv'), o);
    S.sound($('fx-sound'), s);
    out.effects = { s, pick, past, FX };
  }

  // ---- the phone
  function phone(kit) {
    const M0 = kit.D.ram, KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'], el = [];
    const pair = (n) => [M0[0x7E6E + n] | M0[0x7E7A + n] << 8, M0[0x7E86 + n] | M0[0x7E92 + n] << 8];
    let on = -1, dialled = '', sw = null;
    const s = S.computer(kit, $('ph-cv'), { scale: 3, also() { dialled = ''; },
      tick(t) {
        const r = t.play.sid, a = r[7] | r[8] << 8, b = r[14] | r[15] << 8;
        const n = r[11] & 1 && r[18] & 1 ? KEYS.findIndex((k, i) => pair(i)[0] === a && pair(i)[1] === b) : -1;
        if (n !== on) { if (on >= 0) el[on].classList.remove('on'); if (n >= 0) { el[n].classList.add('on'); if (t.calling) { dialled += KEYS[n]; tell('kcap', `Dialling ${dialled}`); } } on = n; }
      } });
    const heard = () => (sw.on ? '' : ' The sound is off: switch it on to hear it.');
    KEYS.forEach((k, n) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = k; b.onclick = () => {
      s.calling = false; s.play.P.phone_sound_setup(); s.play.P.dial_tone(n + 1); s.M[0xA4] = 14;
      const [x, y] = pair(n).map(hz);
      tell('kcap', `Key ${k}: ${x.toFixed(0)} Hz for its row and ${y.toFixed(0)} Hz for its column, on a European C64.${heard()}`);
    }; $('keys').append(b); el.push(b); });
    const call = (which) => { s.start(); s.calling = true; dialled = ''; s.press('phone', which); tell('kcap', 'The hand goes to the phone key.' + heard()); };
    $('dial1').onclick = () => call('orient'); $('dial2').onclick = () => call('enough');
    sw = S.sound($('ph-sound'), s);
    out.phone = { s, get dialled() { return dialled; } };
  }

  // ---- the code room's lock, played by pressing the squares
  function code(kit) {
    const NAMES = ['C', 'D', 'E', 'F', 'G', 'A', 'B', 'C'], SQ = 0xA8BE, level = $('cr-level');
    for (let n = 3; n <= 15; n++) { const o = document.createElement('option'); o.value = n; o.textContent = n; level.append(o); }
    let taps = [], down = 0, wait = 0, show = false, wins = 0;
    const s = kit.scene($('cr-cv'), { room: 0x11, scale: 3,
      setup(t) { t.M[0x75] = +level.value - 1; taps = []; down = wait = 0; show = false; t.up = 8; t.held = 0; t.open = 0;
        const P = t.play.P, puzzle = P.code_room_puzzle, hand = P.move_hand; t.reads = 0;
        P.move_hand = function () { t.reads++; return hand.call(this); };
        P.code_room_puzzle = function* () { const had = t.M[0x3439] + t.M[0x3446]; t.open = 1; t.first = t.reads; try { yield* puzzle.call(P); } finally { t.open = 0; if (t.M[0x3439] + t.M[0x3446] > had) { wins++; t.won = 200; } else t.won = 0; } }; },
      ready(t) { t.stand(172, 214); },
      before(t) {
        const M = t.M, vic = t.play.vic;
        if (t.up > 0) { t.up--; t.held = UP; if (!t.up) t.held = 0; return; }
        if (!t.open) return;
        if (down) { if (!--down) t.held &= ~FIRE; return; }
        if (wait) { wait--; return; }
        if (vic[0x15] & 1 || !(vic[0x15] & 0x10)) return;             // a note is still sounding
        if (show && !taps.length) { const next = [...Array(32).keys()].filter((q) => !(M[SQ + q] & 0x80) && (M[0x77] === 0xFF || M[SQ + q] > M[0x78])).sort((a, b) => M[SQ + a] - M[SQ + b])[0]; if (next !== undefined) taps = [next]; }
        if (!taps.length) return;
        const q = taps[0], x = q === 32 ? 0x5D : 0x25 + 16 * (q & 7), y = q === 32 ? 0xB4 : 0x5B + 24 * (q >> 3), hx = vic[8] >> 1 | (vic[0x10] & 0x10) << 3, hy = vic[9];
        const go = (a, b, n) => a + Math.max(-n, Math.min(n, b - a)), nx = go(hx, x, 3), ny = go(hy, y, 4);
        vic[8] = nx << 1; vic[0x10] = nx & 0x80 ? vic[0x10] | 0x10 : vic[0x10] & 0xEF; vic[9] = ny;
        if (nx === x && ny === y) { taps.shift(); t.held |= FIRE; down = 2; wait = 6; }
      },
      tick(t) {
        const M = t.M, n = M[0x74] + 1, right = M[0x77] === 0xFF ? 0 : M[0x77] + 1, last = M[0x78];
        if (t.won > 0) { t.won--; tell('cr-say', 'All in order. The computer gives him a password, and the next puzzle has one note more.'); if (!t.won) { level.value = Math.min(15, +level.value + 1); t.start(); } return; }
        if (!t.open) { tell('cr-say', t.up || !t.entered ? 'He switches the computer on.' : 'The puzzle is over. Press A new puzzle for another.'); return; }
        tell('cr-say', !(t.play.vic[0x15] & 0x10) ? 'The computer plays the notes in the squares where they hide.' : right ? `${right} of ${n} in order. The last was ${NAMES[last & 7]}${last & 8 ? ' in the high octave' : last === 7 ? ' in the middle' : ' in the low octave'}.` : `${n} squares hide a note. Press the lowest one first.`);
      } });
    $('cr-cv').style.cursor = 'pointer';
    $('cr-cv').addEventListener('pointerdown', (e) => { const p = s.point(e), col = Math.floor((p.x - 56) / 32), row = Math.floor((p.y - 82) / 24); show = false; if (s.open && col >= 0 && col < 8 && row >= 0 && row < 4) taps = [8 * row + col]; });
    $('cr-again').onclick = () => s.start(); $('cr-show').onclick = () => { if (!s.open) s.start(); show = true; };
    level.onchange = () => s.start();
    const M0 = kit.D.ram;
    for (let k = 0; k < 15; k++) { const b = document.createElement('button'), tone = k < 8 ? k : k + 1, f = (M0[0xA9F8 + (tone & 7)] | M0[0xAA00 + (tone & 7)] << 8) >> (tone & 8 ? 0 : 1);
      b.type = 'button'; b.textContent = NAMES[tone & 7]; b.title = hz(f).toFixed(0) + ' Hz';
      b.onclick = () => { const io = s.play.P.io; let v = f; for (const r of [14, 7, 0]) { io.sidWrite(r, v & 255); io.sidWrite(r + 1, v >> 8); io.sidWrite(r + 5, 0x5A); io.sidWrite(r + 6, 0); io.sidWrite(r + 3, 8); io.sidWrite(r + 4, 0); io.sidWrite(r + 4, 0x41); v >>= 1; } io.sidWrite(24, 5); if (!sw.on) tell('cr-say', 'The sound is off: switch it on to hear the scale.'); };
      $('ndiv').append(b); }
    const sw = S.sound($('cr-sound'), s);
    out.code = { s, get wins() { return wins; }, tap: (q) => { taps = [q]; } };
  }

  S.page().then((kit) => { S.each([effects, phone, code], kit); out.ready = true; }).catch(S.fail);
})();
