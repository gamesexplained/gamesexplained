// A game's own code shown running on a page: a machine from lib/c64-machine.js (kit/c64/machine.js)
// run in real time on the listing's bytes, each frame drawn into a canvas by C64.renderFrame
// (site/lib/c64.js) as the video chip draws it, and the SID's writes played through the site's live
// sound (C64Sid.host with live: true, site/lib/sid.js) while the widget's sound switch is on
// (site/lib/sound.js). For what a game draws for itself that a page would otherwise rebuild by hand,
// such as its ending. A page loads lib/cpu6502.js, lib/sid.js, lib/sound.js, lib/c64.js,
// lib/c64-machine.js and this file, in that order. Exposes C64Screen.
//
//   const v = C64Screen.attach(canvas, { crop: [x, y, w, h], sound: button, filter: '6581', mute: [0, 1] })
//     canvas  drawn w x h, a pixel to a C64 pixel (the page sizes it with CSS); crop is the part of
//             VICE's visible area to show, by default all of it (384 x 272, C64.renderFrame)
//     sound   the widget's switch, <button type="button" data-sound aria-pressed="false">🔊 Sound</button>,
//             which starts off (Sound.attach's widget, site/lib/sound.js); filter the SID's filter
//             as C64Sid.host takes it; mute the voices, 0 to 2, left out of the sound, such as the
//             two a game's tunes play on where a widget is about its sound effects
//   v.show(machine, { onFrame })  shows the machine from its next frame on, in place of any shown
//             before. onFrame(machine, n) runs after each frame, n counting from 0, and returning true
//             stops the run there, with that frame drawn. Its first frame is drawn on a later
//             animation frame, never at once, so a browser check waits for the canvas to change
//   v.skip(n, until)  runs up to n frames at once, without sound, drawing the last: a page's button
//             past a long wait. until(machine), when given, stops it at the first frame it is true
//   v.stop()  stops; v.machine and v.frames are the machine and the frames it has run
// The machine runs only while the canvas is on the screen, at the PAL machine's 50.12 frames a
// second, at most five frames behind: a tab in the background or a page scrolled away holds it.
(function (root) {
  'use strict';
  const RATE = 985248 / (63 * 312);

  function attach(canvas, o = {}) {
    const [cx, cy, cw, ch] = o.crop || [0, 0, 384, 272];
    canvas.width = cw; canvas.height = ch; canvas.style.imageRendering = 'pixelated';
    const ctx = canvas.getContext('2d'), img = ctx.createImageData(cw, ch);
    const rgb = root.C64.PAL.map((h) => [1, 3, 5].map((i) => parseInt(h.substr(i, 2), 16)));
    const v = { machine: null, frames: 0, show, skip, stop };
    let rec = null, onFrame = null, raf = 0, last = null, owe = 0, seen = true, done = false;
    let host = null, on = false;

    // the sound: the registers as they stand, then each frame's writes as it runs, less those to
    // a muted voice's seven registers
    const muted = (r) => r < 21 && (o.mute || []).includes(Math.floor(r / 7));
    const regs = () => Array.from(v.machine.sidw.subarray(0, 25)).reduce((a, x, i) => (muted(i) || a.push(i, x), a), []);
    async function set(want) {
      on = want;
      if (on && !host) {
        try {
          host = await root.C64Sid.host({ live: true, gain: 0.5, filter: o.filter || '6581' });
          if (v.machine) host.push([regs()]);
        } catch (e) { on = false; host = null; }
      }
      if (host) { if (on && raf) host.ctx.resume(); else host.ctx.suspend(); }
      return on;
    }
    if (o.sound && root.Sound) root.Sound.attach(o.sound, set, { widget: true });

    // the drawing carries the chip's state from the frame it drew last (F.keep): after frames run
    // and not drawn, that state is stale, and a sprite in the top border goes missing, so the
    // frame is drawn from a fresh state instead
    let undrawn = 0;
    function draw(F) {
      if (undrawn > 1 && F.keep) delete F.keep.S;
      undrawn = 0;
      const r = root.C64.renderFrame(F), d = img.data;
      for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
        const c = rgb[r.px[(y + cy) * r.w + x + cx]], q = (y * cw + x) * 4;
        d[q] = c[0]; d[q + 1] = c[1]; d[q + 2] = c[2]; d[q + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
    }
    // one frame of the machine: its picture, and its writes to the SID for the sound
    function frame(sound) {
      const m = v.machine;
      m.sidLog = [];
      const F = rec.frame();
      const w = [];
      for (const e of m.sidLog) if (!muted(e[1])) w.push(e[1], e[2]);
      m.sidLog = null;
      if (sound && on && host) host.push([w]);
      if (F) { v.frames++; undrawn++; }
      return F;
    }
    function tick(t) {
      raf = 0;
      if (done || !seen) { last = null; return; }
      if (last === null) last = t;
      owe = Math.min(owe + (t - last) * RATE / 1000, 5); last = t;
      let F = null;
      while (owe >= 1 && !done) {
        owe--;
        F = frame(true);
        if (!F || (onFrame && onFrame(v.machine, v.frames - 1) === true)) done = true;
      }
      if (F) draw(F);
      if (!done) raf = root.requestAnimationFrame(tick);
      else if (host) host.ctx.suspend();
    }
    function go() { if (!raf && !done && seen && v.machine) { last = null; raf = root.requestAnimationFrame(tick); if (host && on) host.ctx.resume(); } }
    function stop() { done = true; if (raf) root.cancelAnimationFrame(raf); raf = 0; if (host) host.ctx.suspend(); }
    function show(machine, opts = {}) {
      stop();
      v.machine = machine; v.frames = 0; onFrame = opts.onFrame || null; owe = 0; done = false;
      rec = machine.screen();
      if (host) host.push([regs()]);
      go();
      return v;
    }
    function skip(n, until) {
      let F = null;
      for (let i = 0; i < n && !done; i++) {
        F = frame(false);
        if (!F || (onFrame && onFrame(v.machine, v.frames - 1) === true)) done = true;
        if (until && until(v.machine)) break;
      }
      if (F) draw(F);
      if (host) host.push([regs()]);
      return v;
    }
    if (root.IntersectionObserver) {
      new root.IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; if (seen) go(); }).observe(canvas);
    }
    return v;
  }
  root.C64Screen = { attach };
})(typeof window !== 'undefined' ? window : globalThis);
