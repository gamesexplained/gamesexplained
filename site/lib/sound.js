// The sound switch every Play tab has: one "🔊 Sound" button in the page's bar, on unless the
// viewer switched it off on a Play tab before (localStorage 'gamesexplained.sound'). A browser lets
// a page start sound only inside a click or a key press, so with the switch on, the page's sound
// starts at the viewer's first one anywhere on the page, and the button switches it off and on
// again. A demonstration on any other tab has a switch of its own that starts off (widget, below), but a tape load's starts on. Its sound
// stops while its picture is off the screen, and comes back with it.
// No dependencies. Exposes Sound (window.Sound on a page; globalThis.Sound in node, for tests).
//
//   const sw = Sound.attach(button, set, { widget, on })
//     button  the page's switch, <button type="button" data-sound aria-pressed="true">🔊 Sound</button>,
//             whose aria-pressed this keeps
//     set     the page's own sound: set(true) starts it (the first time inside the viewer's click
//             or key press, where C64Sid.host can make its AudioContext) and set(false) stops it.
//             It returns, or resolves to, whether the sound is on: false where the browser has
//             none, and the switch then shows off. It is never called again before the last call
//             has resolved.
//     widget  true for a demonstration's switch on a tab other than Play, written in the page with
//             aria-pressed="false". It starts off whatever the viewer chose before, only its own
//             button switches it on, and its choice is kept for no other switch: a demonstration
//             that runs as it scrolls into view would otherwise start its sound unasked. While it
//             is on, set(false) is called as the demonstration's picture leaves the screen (watch,
//             below) and set(true) as it comes back, with the switch still showing on.
//     on      true, with widget, for one that starts on, written aria-pressed="true": only for a
//             demonstration that never runs until its own button is pressed, and that is there to be
//             heard, as a tape loading is (lib/spectrum-tape.js). set is not called for it: the page
//             reads sw.on when it starts.
//   sw.on, sw.set(on)
//   const unwatch = Sound.watch(el, f)
//     for a demonstration with a sound button of its own in place of this switch: f(seen) as the
//     picture of the demonstration el is in comes onto the screen or leaves it, first with how it
//     stands. Its picture is every canvas in its .plate, seen while any of them is, or the whole
//     plate where it has none: most demonstrations stand still while their canvas is off the
//     screen, which would leave the sound chip holding its last note.
// The page starts no sound of its own, neither when its game starts nor in its key handlers.
(function (root) {
  'use strict';
  const KEY = 'gamesexplained.sound';
  // The events a browser can let a page start sound in. It does when the event counts as the
  // viewer's activation of the page: a key but Escape, a mouse button going down, a finger or a
  // pen coming up. A page that cancels a pointerdown gets no mousedown, so all of them are heard.
  const GESTURES = ['keydown', 'pointerdown', 'pointerup', 'mousedown', 'touchend', 'click'];
  function activation(e) {
    const ua = root.navigator && root.navigator.userActivation;
    if (ua) return ua.isActive;
    if (e.type === 'keydown') return e.key !== 'Escape';
    if (e.type === 'pointerdown') return e.pointerType === 'mouse';
    if (e.type === 'pointerup') return e.pointerType !== 'mouse';
    return true;
  }

  function stored() { try { return root.localStorage.getItem(KEY) !== '0'; } catch (e) { return true; } }
  function store(on) { try { root.localStorage.setItem(KEY, on ? '1' : '0'); } catch (e) { /* no storage: the choice lasts for this visit */ } }

  function watch(el, f) {
    if (!el || !el.closest || !root.IntersectionObserver) return () => {};
    const box = el.closest('.plate') || el.closest('figure') || el.closest('section') || el, pictures = [...box.querySelectorAll('canvas')];
    const on = new Set();
    let seen = null;
    const io = new root.IntersectionObserver(es => {
      for (const e of es) { if (e.isIntersecting) on.add(e.target); else on.delete(e.target); }
      if (seen !== on.size > 0) f(seen = on.size > 0);
    });
    for (const t of pictures.length ? pictures : [box]) io.observe(t);
    return () => io.disconnect();
  }

  function attach(button, set, o = {}) {
    const widget = !!o.widget;
    let unwatch = null, away = false;       // away: a demonstration's sound is stopped, its picture off the screen
    let busy = null, waiting = !widget;
    const api = { on: widget ? !!o.on : stored(), set: change };

    function show() { if (button) button.setAttribute('aria-pressed', String(api.on)); }
    // The page's set, one call at a time, called at once when none is running, so that the first
    // is made inside the click or key press
    function run(on) {
      const call = () => { try { return Promise.resolve(set(on)).catch(() => false); } catch (e) { return Promise.resolve(false); } };
      const p = (busy ? busy.then(call) : call()).then(v => {
        if (busy === p) busy = null;
        if (on && !v && api.on) { api.on = false; show(); }   // no sound to be had, which is not the viewer's choice
        return !!v;
      });
      busy = p;
      return p;
    }
    function done() {
      waiting = false;
      if (root.removeEventListener) for (const t of GESTURES) root.removeEventListener(t, first, true);
    }
    // the viewer's first click or key press anywhere on the page but the button, whose own click
    // switches it
    function first(e) {
      if (!waiting || !e.isTrusted || !activation(e)) return;
      if (button && e.target && button.contains && button.contains(e.target)) return;
      done();
      if (api.on) run(true);
    }
    function change(on) {
      api.on = !!on; show();
      if (!widget) store(api.on);
      if (waiting) done();
      const p = run(api.on);
      follow();
      return p;
    }
    // while a demonstration's switch is on, its sound stops and starts as its picture leaves the
    // screen and comes back. Its pictures are looked for at each switching on, since a page may
    // make them after its switch
    function follow() {
      if (unwatch) { unwatch(); unwatch = null; }
      away = false;
      if (widget && api.on) unwatch = watch(button, seen => {
        if (!api.on || away === !seen) return;
        away = !seen; run(seen);
      });
    }

    show(); follow();
    if (button) button.addEventListener('click', () => change(!api.on));
    if (waiting && root.addEventListener) for (const t of GESTURES) root.addEventListener(t, first, true);
    return api;
  }

  root.Sound = { attach, watch, KEY };
})(typeof window !== 'undefined' ? window : globalThis);
