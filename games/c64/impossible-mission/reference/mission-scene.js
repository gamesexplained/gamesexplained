/* mission-scene */
// Live pieces of the game for the pages: a room, the lift, or the pocket computer, run by the Play
// tab's port (mission-port.js on mission-play.js's clock and chips) and drawn into a canvas of the
// page's own, cropped and enlarged, where the reader can drag the agent about and work the stick.
//
//   MissionScene.kit(ram)      the game started once from the listing's bytes, up to the lift, with
//                              the start-up's two spoken lines left out; every scene is a copy of it
//   kit.deal(rand)             the memory after the game's own set-up of a new game
//   kit.scene(canvas, o)       one scene. o:
//     place     'room' (the default) or 'lift', or program(P): a generator of the port's to run
//     room      the room's number, and side: the door he comes in by, 0 left or 1 right
//     scripts   a start in the robots' script table for each robot, in place of the game's own
//     crop      [x, y, w, h] of the 384 x 272 picture (the 320 x 200 screen begins at 32, 36)
//     scale     canvas pixels for each of the game's (3)
//     drag      the agent can be picked up and dropped
//     setup(s)  called on each start, before the first frame; ready(s): when he is in the room
//     before(s), tick(s)  called before and after each frame the scene runs
//     draw(ctx, s)  over the picture, in the sprites' own coordinates
//     mute      Elvin says nothing
//     entropy   random numbers of the page's own, so that no two runs are alike (true)
//   scene: M (the game's memory), play, joy(bits), start(), run(frames), stand(x, y), at(), paused
//
// Every scene runs only while its canvas is on the screen. In node (test_scene.js) kit() and
// scene.run() work with no canvas.
globalThis.MissionScene = (function () {
  'use strict';
  const CLOCK = 985248, FRAME = 19656, UP = 1, DOWN = 2, LEFT = 4, RIGHT = 8, FIRE = 16;
  const V = { inRoom: 0x1A, x: 0x2C, y: 0x2D, xbits: 0x32, frame: 0x3F, falling: 0x41, landed: 0x42, death: 0x43, wait: 0x47, facing: 0x50, room: 0x7E, hours: 0xD4 };
  const live = new Set();
  let last = 0, looping = false;

  function loop(t) {
    const dt = last ? Math.min(0.1, (t - last) / 1000) : 0;
    last = t;
    for (const s of live) {
      if (!s.seen || s.paused || s.broken) continue;
      try { s.advance(dt); } catch (e) { s.broken = true; console.error(e); }
    }
    requestAnimationFrame(loop);
  }

  function kit(ram, more = {}) {
    const say = more.say || globalThis.say || (() => []);
    const M0 = ram.slice();                                          // as the loader hands it over
    M0.copyWithin(0xC800, 0xD000, 0xD800); M0.copyWithin(0xC000, 0xF800, 0xFC00); M0.copyWithin(0xC400, 0xDC00, 0xE000);
    const boot = globalThis.MissionPlay.create({ M: M0, Port: globalThis.MissionPort, say: () => [], keep: {} });
    boot.P.speaking = () => false;
    for (let n = 0; boot.passes < 36; n++) { if (n > 900) throw new Error('the game did not reach the lift'); boot.run(boot.clock + FRAME); }
    const image = { M: M0.slice(), vic: boot.vic.slice(), colour: boot.colour.slice(), sid: boot.sid.slice() };
    // A new game dealt by the game's own set-up: the memory it leaves, with this game's map, robots,
    // password, puzzles, pieces and hiding places in it.
    const deal = (rand = () => Math.random() * 256 | 0) => {
      const M = image.M.slice(), play = globalThis.MissionPlay.create({ M, Port: globalThis.MissionPort, say: () => [], keep: {} });
      let done = false;
      play.vic.set(image.vic); play.chips({ pra: 0x7F, ddra: 0xFF, pra2: 0x3E, ddra2: 0x3F, clock: 0 });
      play.P.io.beam = rand;
      play.start((function* () { play.P.i = 0; yield* play.P.new_game_setup(); done = true; for (;;) yield* play.P.wait_tick(); })());
      for (let n = 0; !done; n++) { if (n > 600) throw new Error('the deal did not end'); play.run(play.clock + FRAME); }
      return M;
    };
    return { image, deal, scene: (cv, o) => scene(image, cv, o || {}, say) };
  }

  function scene(image, cv, o, say) {
    const k = o.scale || 3, crop = o.crop || [32, 36, 320, 200], place = () => o.place || 'room';
    const ctx = cv ? cv.getContext('2d') : null, off = cv ? document.createElement('canvas') : null;
    if (cv) { cv.width = crop[2] * k; cv.height = crop[3] * k; ctx.imageSmoothingEnabled = false; }
    const s = { o, crop, scale: k, paused: false, seen: !cv, held: 0, pad: 0, starts: 0, speed: 1 };
    let target = 0, grip = null, wasIn = false;

    function* room(P) {
      const M = P.M;
      P.leave_room = function* () { throw { to: 'again' }; };        // the scene is one room: a door leads back in
      // the black bands do nothing but wait for ticks and for the beam: both run past them at once
      if (!o.wipe) for (const name of ['room_wipe_out', 'room_wipe_in']) {
        const wipe = P[name], io = P.io;
        P[name] = function* (...a) {
          const read = io.vicRead;
          let line = 0;
          io.vicRead = (r) => (r === 0x12 ? line = line + 1 & 0xFF : read.call(io, r));
          try { for (const y of wipe.apply(P, a)) { void y; M[0xE0] = M[0xE0] + 1 & 0xFF; } } finally { io.vicRead = read; }
        };
      }
      for (;;) {
        M[V.inRoom] = 0; M[0xC1] = 0; M[V.hours] = 0x12;
        M[0xFF96] = s.room;
        try { yield* P.enter_room(o.side || 0, 0); } catch (e) { if (e.to !== 'room') throw e; }
        s.entered = true;
        try { yield* P.room_loop(); } catch (e) { if (e.to !== 'again') throw e; if (o.onLeave) o.onLeave(s); }
      }
    }
    s.start = function () {
      const M = s.M = image.M.slice();
      const play = s.play = globalThis.MissionPlay.create({ M, Port: globalThis.MissionPort, say: o.mute ? () => [] : say, keep: {} });
      play.vic.set(image.vic); play.colour.set(image.colour); play.sid.set(image.sid);
      play.chips({ pra: 0x7F, ddra: 0xFF, pra2: 0x3E, ddra2: 0x3F, clock: 0 });
      s.R = M; s.entered = false; s.starts++; grip = null;
      s.room = o.room === undefined ? 0x1C : o.room;
      if (o.entropy !== false) play.P.io.beam = () => Math.random() * 256 | 0;
      play.onSpeech = (levels) => { s.line = levels && { levels, at: play.clock }; if (s.voice) s.voice(); };
      if (o.scripts) o.scripts.forEach((v, i) => setScript(M, s.room, i, v));
      play.P.i = 0;
      if (o.setup) o.setup(s);
      play.start(o.program ? o.program(play.P) : place() === 'room' ? room(play.P) : lift(play.P));
      target = play.clock;
      if (place() === 'room' && !o.program && !o.wipe) for (let n = 0; !s.entered && n < 400; n++) { target += FRAME; play.run(target); }
      if (s.entered) { target += 3 * FRAME; play.run(target); }
      play.sound.length = 0;
      if (o.ready) { o.ready(s); if (s.entered) s.run(2); }
      if (cv) s.paint();
      return s;
    };
    function* lift(P) {
      for (;;) {
        try { yield* P.play(); } catch (e) { if (!e || e.to !== 'restart') throw e; yield* P.restart(); }
      }
    }
    s.joy = (bits) => { s.pad = bits; };
    s.at = () => ({ x: s.M[V.x] + (s.M[V.xbits] & 2 ? 256 : 0), y: s.M[V.y] });
    // the agent's three sprites put at a place, standing
    s.stand = (x, y) => {
      const M = s.M, vic = s.play.vic;
      for (let n = 0; n < 3; n++) {
        const h = (y + [0, -12, 9][n]) & 0xFF;
        M[V.x + 2 * n] = vic[2 + 2 * n] = x & 0xFF; M[V.y + 2 * n] = vic[3 + 2 * n] = h;
      }
      M[V.landed] = 1;                                                // so that he falls straight down
      M[V.xbits] = x > 0xFF ? 0x0E : 0; vic[0x10] = vic[0x10] & 0xF1 | (x > 0xFF ? 0x0E : 0);
    };
    s.can = () => s.entered && s.M[V.inRoom] && !s.M[V.death] && s.M[V.frame] === 0x0E;
    function frame() {
      s.play.joy = 0x1F & ~(s.held | s.pad);
      if (grip && s.M[V.death]) grip = null;
      if (grip) { s.M[V.frame] = 0x0E; s.M[V.falling] = 0; s.M[V.landed] = 1; s.M[0x39] = 0; s.stand(grip.x, grip.y); }
      if (s.M[V.hours] === 5 && !o.program) s.M[V.hours] = 0x12;                    // a scene never runs out of time
      if (o.before) o.before(s);
      s.play.run(target);
      if (o.tick) o.tick(s);
    }
    s.run = (n) => { for (; n > 0; n--) { target += FRAME; frame(); } };
    s.advance = (dt) => {
      target += dt * CLOCK * s.speed;
      if (target - s.play.clock < FRAME / 4) return;
      frame();
      const heard = s.play.sound.splice(0);
      if (s.hear && heard.length) s.hear(heard);
      s.paint();
    };
    s.paint = () => {
      if (s.play.shown) globalThis.C64.drawFrame(off, s.play.shown, 1);
      ctx.imageSmoothingEnabled = false;
      if (off.width > 1) ctx.drawImage(off, crop[0], crop[1], crop[2], crop[3], 0, 0, cv.width, cv.height);
      if (o.draw) { ctx.save(); ctx.scale(k, k); ctx.translate(8 - crop[0], -15 - crop[1]); o.draw(ctx, s); ctx.restore(); }   // in the sprites' own coordinates
    };

    if (cv) {
      const point = (e) => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * crop[2] / r.width + crop[0] - 8, y: (e.clientY - r.top) * crop[3] / r.height + crop[1] + 15 - 0.5 }; };
      s.point = point;
      if (o.drag) {
        cv.style.touchAction = 'pan-y'; cv.style.cursor = 'grab';
        const near = (p) => { const a = s.at(); return Math.abs(p.x - a.x - 12) < 20 && p.y > a.y - 22 && p.y < a.y + 40; };
        const clamp = (p) => ({ x: Math.max(26, Math.min(318, p.x - 12)) | 0, y: Math.max(62, Math.min(212, p.y - 9)) | 0 });
        // a finger on him drags him; anywhere else it scrolls the page
        cv.addEventListener('touchstart', (e) => { if (s.can() && near(point(e.touches[0]))) e.preventDefault(); }, { passive: false });
        cv.addEventListener('pointerdown', (e) => {
          const p = point(e);
          if (!s.can() || !near(p)) return;
          grip = clamp(p); s.dragged = true;
          cv.setPointerCapture(e.pointerId); cv.style.cursor = 'grabbing';
        });
        cv.addEventListener('pointermove', (e) => { if (grip) grip = clamp(point(e)); });
        const drop = () => { grip = null; cv.style.cursor = 'grab'; };
        cv.addEventListener('pointerup', drop); cv.addEventListener('pointercancel', drop);
      }
      if (o.keys !== false) {
        cv.tabIndex = 0;
        const KEYS = { ArrowUp: UP, ArrowDown: DOWN, ArrowLeft: LEFT, ArrowRight: RIGHT, Space: FIRE };
        cv.addEventListener('keydown', (e) => { if (KEYS[e.code] && !e.metaKey && !e.ctrlKey && !e.altKey) { s.held |= KEYS[e.code]; e.preventDefault(); } });
        cv.addEventListener('keyup', (e) => { if (KEYS[e.code]) { s.held &= ~KEYS[e.code]; e.preventDefault(); } });
        cv.addEventListener('blur', () => { s.held = 0; });
        cv.addEventListener('pointerdown', () => cv.focus({ preventScroll: true }));
      }
      new IntersectionObserver((es) => { s.seen = es[es.length - 1].isIntersecting; }, { rootMargin: '40px' }).observe(cv);
      live.add(s);
      if (!looping) { looping = true; requestAnimationFrame(loop); }
    }
    return s.start();
  }

  // The pocket computer, opened in the lift with pieces in its memory: a scene whose keys answer a
  // tap. The hand flies to a tap, where the game's walks a pixel a tick, and presses there.
  //   o.pieces  the numbers of the pieces found (0-35: four a puzzle), and o.colours, one for each
  //   s.tap(x, y)    put a tap in the queue, at a place in the sprites' coordinates; s.busy()
  const KEYS = { flipV: [0x86, 0xB8], flipH: [0x92, 0xB8], clear: [0x9E, 0xB8], off: [0x86, 0xD0], undo: [0x92, 0xD0], pause: [0x9E, 0xD0], green: [0x86, 0xE4], yellow: [0x92, 0xE4], cyan: [0x9E, 0xE4],
    next: [0x17, 0xB8], back: [0x17, 0xD0], phone: [0x17, 0xE3], hangup: [0x40, 0xEA], enough: [0x40, 0xD0], orient: [0x40, 0xBA] };
  const SLOTS = [[0x2C, 0xB4], [0x4C, 0xB4], [0x64, 0xB4], [0x2C, 0xCA], [0x4C, 0xCA], [0x64, 0xCA]];
  function computer(kit, cv, o = {}) {
    let taps = [], down = 0, rest = 0;
    const s = kit.scene(cv, Object.assign({ place: 'lift', crop: [32, 155, 320, 81] }, o, {
      setup(t) {
        const P = t.play.P, M = t.M;
        taps = []; down = 0; rest = 0; t.reads = 0; t.message = false;
        const hand = P.move_hand, say = P.show_message;
        P.move_hand = function () { t.reads++; return hand.apply(this, arguments); };
        P.show_message = function* (a) { t.message = true; try { yield* say.call(this, a); } finally { t.message = false; } };
        const pieces = o.pieces ? o.pieces(M) : [0, 1, 2, 3], colours = o.colours || pieces.map(() => 5);
        pieces.forEach((n, i) => { M[0x4EF5 + i] = n; M[0x4F25 + i] = colours[i]; });
        M[0x4EF5 + pieces.length] = 0xFF;
        for (let i = 0; i < 2 && i < pieces.length; i++) {             // as search_result leaves the first two
          P.build_piece(pieces[i]);
          M.copyWithin(i ? 0xC840 : 0xC690, 0x5000, 0x5090);
          M[0x98 + 3 * i] = colours[i]; M[0x92 + 3 * i] = 1;
        }
        if (o.also) o.also(t);
      },
      before(t) {
        if (rest > 0) { rest--; t.held &= ~FIRE; return; }
        if (down) { if (--down === 0) { t.held &= ~FIRE; rest = 3; } return; }
        if (!t.opened) { t.held |= FIRE; down = 3; t.opened = true; return; }
        if (!taps.length) return;
        if (t.message) { t.held |= FIRE; down = 2; taps.shift(); return; }
        if (t.reads === t.seenReads) return;                         // a key is still at work
        t.seenReads = t.reads;
        const M = t.M, vic = t.play.vic, to = taps[0], hx = vic[8] >> 1 | (vic[0x10] & 0x10) << 3, hy = vic[9];
        const x = Math.max(M[0xA2], Math.min(M[0xA3], to[0])), y = Math.max(M[0xA0], Math.min(M[0xA1], to[1]));
        const step = (a, b, n) => a + Math.max(-n, Math.min(n, b - a)), nx = step(hx, x, 2), ny = step(hy, y, 3);
        vic[8] = nx << 1; vic[0x10] = nx & 0x80 ? vic[0x10] | 0x10 : vic[0x10] & 0xEF; vic[9] = ny;
        if (nx === x && ny === y) { taps.shift(); t.held |= FIRE; down = 2; }
      },
    }));
    s.tap = (x, y) => {                                              // on the display, the slot under the tap
      const h = x >> 1, slot = s.M[0x9F] < 2 && h >= 0x28 && h < 0x7A && y >= 0xB0 && y < 0xDF ? (y < 0xC6 ? 0 : 3) + (h < 0x44 ? 0 : h < 0x5E ? 1 : 2) : -1;
      taps.push(slot < 0 ? [h, y] : SLOTS[slot]);
    };
    s.press = (...names) => { for (const n of names) taps.push(typeof n === 'number' ? SLOTS[n] : KEYS[n]); };
    s.busy = () => taps.length > 0 || down > 0 || rest > 0;
    s.drop = () => { taps = []; };
    const start = s.start;
    s.start = () => { s.opened = false; s.held = 0; return start(); };
    for (let n = 0; n < 40; n++) s.run(1);
    if (cv) {
      s.paint();
      cv.style.cursor = 'pointer';
      cv.addEventListener('pointerdown', (e) => { const p = s.point(e); if (s.onTap) s.onTap(); s.drop(); s.tap(Math.round(p.x), Math.round(p.y)); });
    }
    return s;
  }
  // The flips a piece's record asks for, which put it right again: { v, h }
  const flips = (M, n) => ({ v: !!(M[0xBFC3 + 4 * n] & 8), h: !!(M[0xBFC3 + 4 * n] & 4) });

  // The script a room's record gives its nth robot, and the way to change it.
  const list = (M, room) => { let y = M[0x0E70 + 2 * room] | M[0x0E71 + 2 * room] << 8; y += 4; while (M[y] !== 0xFF) y += 3; y++; while (M[y] !== 0xFF) y += 3; return y + 7; };
  function robots(M, room) { const a = list(M, room), all = []; for (let y = a; M[y] !== 0xFF; y += 3) all.push(M[y]); return all; }
  function setScript(M, room, n, v) { M[list(M, room) + 3 * n] = v; }

  // A stick for the thumb: a cross and a fire button, in el, that move the scene.
  function stick(el, s, o = {}) {
    el.classList.add('ms-stick'); el.setAttribute('data-own-look', '');
    const keys = o.keys || [['←', LEFT, 'Left'], ['→', RIGHT, 'Right'], ['↑', UP, 'Up'], ['↓', DOWN, 'Down'], ['Fire', FIRE, 'Fire']];
    for (const [text, bit, name] of keys) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.setAttribute('aria-label', name); b.setAttribute('aria-pressed', 'false');
      const set = (on) => { s.pad = on ? s.pad | bit : s.pad & ~bit; b.setAttribute('aria-pressed', String(on)); };
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); set(true); });
      for (const t of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) b.addEventListener(t, () => set(false));
      b.addEventListener('keydown', (e) => { if (e.code === 'Space' || e.code === 'Enter') { set(true); e.preventDefault(); } });
      b.addEventListener('keyup', (e) => { if (e.code === 'Space' || e.code === 'Enter') set(false); });
      b.addEventListener('contextmenu', (e) => e.preventDefault());
      el.append(b);
    }
  }

  // The site's sound switch for a scene: off until it is pressed, and one scene heard at a time.
  let host = null, owner = null;
  function sound(button, s) {
    let src = null;
    const quiet = () => { if (src) { try { src.stop(); } catch (e) { /* the line was over */ } src = null; } };
    s.voice = () => {
      quiet();
      if (!s.line || owner !== s || !globalThis.speechPlay) return;
      const past = Math.max(0, Math.floor((s.play.clock - s.line.at) / 101));
      if (past < s.line.levels.length - 200) src = globalThis.speechPlay(host.ctx, s.line.levels.slice(past), CLOCK / 101).src;
    };
    const sw = globalThis.Sound.attach(button, async (on) => {
      if (!on) { quiet(); s.hear = null; if (owner === s) { owner = null; if (host) host.ctx.suspend(); } return false; }
      if (owner && owner !== s) owner.mute();
      owner = s;
      if (!host) host = await globalThis.C64Sid.host({ live: true, gain: 0.5 });
      host.ctx.resume();
      const all = []; for (let r = 0; r < 25; r++) all.push(r, s.play.sid[r]);
      host.push([all]);
      s.hear = (frames) => host.push(frames);
      s.voice();
      return true;
    }, { widget: true });
    s.mute = () => { s.hear = null; quiet(); if (owner === s) owner = null; if (sw.on) sw.set(false); };
    return sw;
  }

  // The page's kit, once: MissionScene.page().then((kit) => ...). A page opened from disk has no
  // shared scripts, and each canvas's note says so.
  let paged = null;
  function page() {
    if (paged) return paged;
    const missing = typeof C64 === 'undefined' || typeof MissionPort === 'undefined' || typeof MissionPlay === 'undefined' || typeof C64Collide === 'undefined';
    return (paged = missing ? Promise.reject(new Error('the live pictures need the site\'s shared scripts, so they work in the built site only'))
      : globalThis.C64.load('listing.json').then((D) => Object.assign(kit(D.ram), { D })));
  }
  function fail(e) {
    console.error(e);
    for (const el of document.querySelectorAll('[data-scene]')) { el.textContent = 'This picture could not start: ' + e.message + '.'; }
  }
  // the page's demonstrations, one after another: one that fails leaves the others running
  function each(list, kit) { for (const f of list) try { f(kit); } catch (e) { console.error(e); } }
  return { each, computer, KEYS, flips, kit, page, fail, stick, sound, robots, setScript, V, UP, DOWN, LEFT, RIGHT, FIRE, CLOCK, FRAME };
})();
