// The Apple II's speaker for game pages: a model of the speaker, a player for a recording of every
// click a game made, and a drawing of what it played. No dependencies. Exposes Apple2Speaker
// (window.Apple2Speaker on a page; globalThis.Apple2Speaker in node, for tests).
//
// A recording is the log the kit's Apple2TS server makes (`sound`, kit/skills/apple2/tool-apple2ts,
// format kit-apple2-sound): { clock, start, end, speaker: [cycle, ...] }, the cycle of each access
// to the speaker, at the machine's 1,020,484 cycles a second. A page that runs a game's own sound
// code on the kit's 6502 makes the same log from the accesses it sees. pack() and unpack() turn a
// log into { clock, start, end, d: [cycles since the click before, ...] } (the first since start)
// and back, the form a page embeds.
//
// The model is the speaker's rule in kit/skills/apple2/apple2-reference, "The speaker": every access
// moves the cone to its other side, so two make one cycle of a square wave, and a tone of f Hz is an
// access every clock / (2f) cycles. render() holds the cone at one side or the other between clicks
// and averages it over each output sample exactly, so a click between two samples is neither lost
// nor moved. Then a high-pass of one pole at 20 Hz takes out the steady level a cone left at one
// side puts in the output, which nobody hears. Not modelled: the speaker's own response and the
// circuit that drives it.
// kit/apple2/test_speaker.js holds the model to that rule.
//
//   clicks(log)          the clicks' times in seconds from the log's start
//   notes(log, voices)   what the clicks play: [{ t, dur, hz, clicks }], a note being a run of clicks
//                        whose spacing stays within a quarter of the run's first; hz is the square
//                        wave's, clock / (2 x the mean spacing). voices 2 is for a player that clicks
//                        two voices at one pitch, each once a period, so that the spacings alternate
//                        as the voices drift apart: a note is then a run in which every two
//                        neighbouring spacings add up to within 1/32 of the run's first two (a
//                        semitone is about 1/17), and hz is clock / that sum, the same formula
//   hz(cycles)           the pitch of clicks that many cycles apart
//   render(log, rate)    Float32Array: the output at `rate` samples a second, to 50 ms after the end
//   track(log, voices)   what the clicks play in each hundredth of a second, for the bouncing ball:
//                        { rate, voices: [{ hz, level, start }] }, one voice whatever `voices` is, as
//                        the speaker is one: hz the pitch of the note of notes(log, voices) that
//                        sounds for most of the hundredth (NaN where none does), level 1 while one
//                        sounds (the speaker has no volume) and start true where that note is a new
//                        one, so that a note played twice at one pitch is two
//   mount(el, opts)      a player: a button for each of opts.tunes ({ name, log, voices }), a stop button,
//                        a bouncing ball (../../lib/bounce.js, loaded from beside this script) and a
//                        switch to a drawing of the notes (rows by pitch) with each click as a tick
//                        along the foot, its playhead moving as the sound plays; opts.bounce false for
//                        the drawing alone, which also shows until the ball has loaded and where it
//                        cannot. opts.onTime(t, tune) is called each animation frame while a sound
//                        plays, and with t = null when it stops. opts.buttons false leaves the buttons
//                        out, for a page that starts them itself. opts.message is the text the player
//                        shows before a tune is chosen ('Choose a tune to start.' unless given;
//                        'Choose an effect to start.' on a player of sound effects).
//                        Returns { play(i), stop(), draw(i),
//                        set(i, log) }.
(function (root) {
  'use strict';
  const CLOCK = 1020484;          // cycles a second (apple2-reference, "The speaker")
  const LEVEL = 0.25;             // the cone's two sides in the output, -LEVEL and +LEVEL
  const HIGHPASS = 20;            // Hz: the steady level's filter
  const TAIL = 0.05;              // seconds rendered after the log's end

  function pack(log) {
    const d = [];
    let at = log.start;
    for (const c of log.speaker) { d.push(c - at); at = c; }
    return { clock: log.clock || CLOCK, start: log.start, end: log.end, d };
  }
  function unpack(p) {
    if (p.speaker) return p;
    const speaker = [];
    let at = p.start;
    for (const d of p.d) { at += d; speaker.push(at); }
    return { format: 'kit-apple2-sound', clock: p.clock || CLOCK, start: p.start, end: p.end, speaker };
  }

  const hz = (cycles, clock = CLOCK) => clock / (2 * cycles);
  function clicks(log) {
    log = unpack(log);
    return log.speaker.map(c => (c - log.start) / log.clock);
  }

  function notes(log, voices) {
    log = unpack(log);
    const s = log.speaker, out = [];
    let i = 0;
    if (voices === 2) {
      while (i + 2 < s.length) {
        const first = s[i + 2] - s[i];
        let j = i + 2;
        while (first > 0 && j + 1 < s.length && Math.abs((s[j + 1] - s[j - 1]) - first) <= first / 32) j++;
        // fewer than four spacings is the join between two notes, or a stray click
        if (first <= 0 || j - i < 4) { i++; continue; }
        out.push({ t: (s[i] - log.start) / log.clock, dur: (s[j] - s[i]) / log.clock,
          hz: hz((s[j] - s[i]) / (j - i), log.clock), clicks: j - i + 1 });
        i = j;
      }
      return out;
    }
    while (i + 1 < s.length) {
      const first = s[i + 1] - s[i];
      if (first <= 0) { i++; continue; }
      let j = i + 1;
      while (j + 1 < s.length) {
        const gap = s[j + 1] - s[j];
        if (Math.abs(gap - first) > first / 4) break;
        j++;
      }
      // a run of one spacing is a lone pair of clicks: a note only if it is short enough to hear
      if (j - i >= 2 || hz(first, log.clock) >= 40) {
        out.push({ t: (s[i] - log.start) / log.clock, dur: (s[j] - s[i]) / log.clock,
          hz: hz((s[j] - s[i]) / (j - i), log.clock), clicks: j - i + 1 });
      }
      i = j;
    }
    return out;
  }

  const TRACK = 100;              // track()'s ticks a second
  function track(log, voices) {
    log = unpack(log);
    const ns = notes(log, voices), n = Math.max(1, Math.ceil((log.end - log.start) / log.clock * TRACK));
    const hz = new Float32Array(n).fill(NaN), level = new Float32Array(n), start = new Uint8Array(n);
    const which = new Int32Array(n).fill(-1), most = new Float64Array(n);
    ns.forEach((e, j) => {
      const a = e.t * TRACK, b = (e.t + e.dur) * TRACK;
      for (let k = Math.floor(a); k < b && k < n; k++) {
        const cover = Math.min(b, k + 1) - Math.max(a, k);
        if (cover > most[k]) { most[k] = cover; which[k] = j; }
      }
    });
    for (let k = 0; k < n; k++) {
      const j = which[k];
      if (j < 0) continue;
      hz[k] = ns[j].hz; level[k] = 1; start[k] = k === 0 || which[k - 1] !== j ? 1 : 0;
    }
    return { rate: TRACK, voices: [{ hz, level, start }] };
  }

  // where this script was loaded from, to load the bouncing ball (bounce.js) from beside it
  const HERE = typeof document !== 'undefined' && document.currentScript ? document.currentScript.src : '';
  let bounceLoad = null;
  function noteBounce() {
    if (root.NoteBounce) return Promise.resolve(root.NoteBounce);
    if (!bounceLoad) bounceLoad = new Promise((ok, fail) => {
      if (!HERE) { fail(new Error('no bounce.js')); return; }
      const sc = document.createElement('script');
      sc.src = new URL('bounce.js', HERE).href;
      sc.onload = () => root.NoteBounce ? ok(root.NoteBounce) : fail(new Error('no NoteBounce'));
      sc.onerror = fail;
      document.head.appendChild(sc);
    });
    return bounceLoad;
  }

  function render(log, rate) {
    log = unpack(log);
    const len = (log.end - log.start) / log.clock;
    const n = Math.ceil((len + TAIL) * rate), out = new Float32Array(n);
    const per = log.clock / rate;               // cycles a sample
    let level = -LEVEL, k = 0;
    const s = log.speaker;
    for (let i = 0; i < n; i++) {
      const a = log.start + i * per, b = a + per;
      let at = a, sum = 0;
      while (k < s.length && s[k] < b) {
        if (s[k] > at) { sum += level * (s[k] - at); at = s[k]; }
        level = -level; k++;
      }
      sum += level * (b - at);
      out[i] = sum / per;
    }
    // the high-pass: y[i] = r (y[i-1] + x[i] - x[i-1])
    const r = 1 / (1 + 2 * Math.PI * HIGHPASS / rate);
    let px = out[0], py = 0;
    out[0] = 0;
    for (let i = 1; i < n; i++) {
      const x = out[i];
      py = r * (py + x - px); px = x;
      out[i] = py;
    }
    return out;
  }

  function mount(el, opts) {
    const tunes = opts.tunes.map(t => ({ name: t.name, log: unpack(t.log), voices: t.voices || opts.voices }));
    if (!document.querySelector('style.a2spk-style')) {
      const st = document.createElement('style');
      st.className = 'a2spk-style';
      st.textContent = `.a2spk-bar{display:flex;flex-wrap:wrap;gap:.4rem;align-items:center;margin:.4rem 0}
.a2spk-bar button{font-family:var(--btn-font,inherit);font-size:var(--btn-fs,inherit);font-weight:var(--btn-fw,400);line-height:1.3;padding:6px 12px;border:1px solid var(--btn-line,#555);background:var(--btn-bg,#1c1c1c);color:var(--btn-ink,#eee);border-radius:var(--btn-r,3px);cursor:pointer}
.a2spk-bar button:hover{border-color:var(--btn-line-hover,#888)}
.a2spk-bar button.on{background:var(--btn-on-bg,#2e7d32);border-color:var(--btn-on-line,#4caf50);color:var(--btn-on-ink,#eee)}
.a2spk-bar button:focus-visible{outline:2px solid var(--btn-focus,#4caf50);outline-offset:2px}
.a2spk-view{display:inline-flex;align-items:center;gap:.4rem;margin-left:.4rem;color:#aaa}
.a2spk-view[hidden]{display:none}
.a2spk-clock{margin-left:auto;font-variant-numeric:tabular-nums;opacity:.8}
.a2spk-roll[hidden]{display:none}
.a2spk-roll{display:block;width:100%;height:200px;border-radius:3px}`;
      document.head.appendChild(st);
    }
    el.classList.add('a2spk');
    const bar = document.createElement('div');
    bar.className = 'a2spk-bar';
    const buttons = tunes.map((t, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = '▶ ' + t.name;
      b.onclick = () => play(i);
      if (opts.buttons !== false) bar.appendChild(b);
      return b;
    });
    const stopB = document.createElement('button');
    stopB.type = 'button';
    stopB.textContent = '■ Stop';
    stopB.onclick = () => stop();
    bar.appendChild(stopB);
    // the bouncing ball, in place of the drawing once it has loaded, and the switch between them
    const BOUNCE = opts.bounce !== false;
    const views = document.createElement('span');
    views.className = 'a2spk-view'; views.hidden = true;
    views.innerHTML = 'View <button type="button" data-view="ball" class="on">Ball</button><button type="button" data-view="roll">Piano roll</button>';
    bar.appendChild(views);
    const box = document.createElement('div');
    box.hidden = true;
    const clock = document.createElement('span');
    clock.className = 'a2spk-clock';
    bar.appendChild(clock);
    const canvas = document.createElement('canvas');
    canvas.className = 'a2spk-roll';
    el.append(bar, box, canvas);

    let ctx = null, src = null, started = 0, playing = -1, shown = 0, raf = 0;
    let ball = null, view = 'roll';
    const cache = new Map(), scores = new Map();
    const length = i => (tunes[i].log.end - tunes[i].log.start) / tunes[i].log.clock;
    function time(i, t) {
      clock.textContent = (t != null ? t.toFixed(2) + ' / ' : '') + length(i).toFixed(2) + ' s';
    }
    // the ball's score for a sound: its notes and their pitches, a hundredth of a second at a time
    function scoreOf(i) {
      if (!scores.has(i)) {
        const tr = track(tunes[i].log, tunes[i].voices);
        scores.set(i, { rate: tr.rate, voices: tr.voices.map(root.NoteBounce.voice) });
      }
      return scores.get(i);
    }
    function draw(i, t) {
      shown = i;
      if (view === 'ball') { time(i, t); return; }
      const tune = tunes[i], ns = notes(tune.log, tune.voices), cs = clicks(tune.log);
      const len = (tune.log.end - tune.log.start) / tune.log.clock;
      const W = canvas.clientWidth || 640, H = 200, dpr = root.devicePixelRatio || 1;
      canvas.width = W * dpr; canvas.height = H * dpr;
      const g = canvas.getContext('2d');
      g.scale(dpr, dpr);
      g.fillStyle = '#111'; g.fillRect(0, 0, W, H);
      const FOOT = 18, hs = ns.map(n => n.hz);
      const lo = Math.log2((hs.length ? Math.min(...hs) : 100) / 1.2), hi = Math.log2((hs.length ? Math.max(...hs) : 1000) * 1.2);
      const X = s => s / (len || 1) * W, Y = f => (H - FOOT - 6) - (Math.log2(f) - lo) / (hi - lo || 1) * (H - FOOT - 16);
      g.strokeStyle = '#222'; g.lineWidth = 1;
      const step = len > 4 ? 1 : len > 0.4 ? 0.1 : 0.01;
      for (let s = 0; s < len; s += step) { g.beginPath(); g.moveTo(X(s), 0); g.lineTo(X(s), H); g.stroke(); }
      g.fillStyle = '#e8a33d';
      for (const n of ns) g.fillRect(X(n.t), Y(n.hz) - 2, Math.max(1.5, X(n.dur)), 4);
      // every click, along the foot
      g.fillStyle = '#777';
      for (const c of cs) g.fillRect(X(c), H - FOOT + 4, 1, FOOT - 8);
      if (t != null) { g.fillStyle = '#fff'; g.fillRect(X(t), 0, 2, H); }
      time(i, t);
    }
    function stop() {
      if (src) { try { src.stop(); } catch (e) { /* already stopped */ } src = null; }
      cancelAnimationFrame(raf);
      if (playing >= 0) { buttons[playing].classList.remove('on'); if (opts.onTime) opts.onTime(null, playing); }
      playing = -1;
      draw(shown, null);
    }
    function play(i) {
      stop();
      ctx = ctx || new (root.AudioContext || root.webkitAudioContext)();
      if (ctx.state === 'suspended') ctx.resume();
      if (!cache.has(i)) cache.set(i, render(tunes[i].log, ctx.sampleRate));
      const data = cache.get(i), buf = ctx.createBuffer(1, data.length, ctx.sampleRate);
      buf.getChannelData(0).set(data);
      src = ctx.createBufferSource(); src.buffer = buf;
      src.connect(ctx.destination);
      started = ctx.currentTime + 0.05; src.start(started);
      playing = i; buttons[i].classList.add('on');
      src.onended = () => { if (playing === i) stop(); };
      if (ball) ball.score(scoreOf(i));
      const tick = () => {
        if (playing !== i) return;
        const t = Math.min(Math.max(0, ctx.currentTime - started), length(i));
        draw(i, t);
        if (ball && view === 'ball') ball.draw((ctx.currentTime - (ctx.outputLatency || 0) - started) * TRACK);
        if (opts.onTime) opts.onTime(t, i);
        raf = requestAnimationFrame(tick);
      };
      tick();
    }
    draw(0, null);
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => { if (playing < 0) draw(shown, null); }).observe(canvas);
    views.addEventListener('click', (e) => {
      const b = e.target.closest('[data-view]');
      if (!b) return;
      view = b.dataset.view;
      views.querySelectorAll('[data-view]').forEach(v => v.classList.toggle('on', v === b));
      box.hidden = view !== 'ball'; canvas.hidden = view !== 'roll';
      if (view === 'roll' && playing < 0) draw(shown, null);
    });
    if (BOUNCE) noteBounce().then((NB) => {                  // where it cannot load, the drawing stays
      ball = NB.stage(box, { message: opts.message, colors: ['#e8a33d'], names: [''], font: getComputedStyle(el).getPropertyValue('--fb').trim() || undefined });
      if (playing >= 0) ball.score(scoreOf(playing));
      view = 'ball';
      box.hidden = false; canvas.hidden = true; views.hidden = false;
    }, () => {});
    return {
      play, stop, draw: i => draw(i, null),
      set(i, log) {
        tunes[i].log = unpack(log); cache.delete(i); scores.delete(i);
        if (playing < 0 && shown === i) draw(i, null);
      },
    };
  }

  root.Apple2Speaker = { CLOCK, LEVEL, HIGHPASS, TRACK, pack, unpack, clicks, notes, hz, render, track, mount };
}(typeof window !== 'undefined' ? window : globalThis));
