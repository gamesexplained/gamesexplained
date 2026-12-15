/* Readers' reactions closing each section of a game's tabs (kit/scripts/build.py add_reactions
   writes the rows and this script's tag, with the counter's address in data-api and the page's path in
   data-page). One request brings the page's counts and which of them this reader is on today. A count
   is a number of readers: a reader's first press on a button adds one and marks the button pressed,
   and the counter (site/reactions/worker.mjs) counts each reader once a day, so pressing again adds
   nothing. Holding a button only plays an animation: it grows and its emoji floats up from it.

   A row stays hidden until the counts have come, so with the counter unreachable a reader sees no
   buttons at all. A touch that turns into a scroll before the hold starts takes its press back: the
   buttons let the page scroll from them (touch-action: pan-y), and the browser cancels the press. */
(function () {
  var me = document.currentScript;
  var api = ((me && me.dataset.api) || '').replace(/\/+$/, ''), page = me && me.dataset.page;
  var rows = Array.prototype.slice.call(document.querySelectorAll('.react[data-key]'));
  if (!api || !page || !rows.length) return;
  var HOLD = 500, POP = 180, FLOAT = 110, BUBBLE = 900;
  var still = matchMedia('(prefers-reduced-motion: reduce)');
  var press = null;

  function key(b) { return b.closest('.react').dataset.key + ':' + b.dataset.r; }
  function show(b, n) {
    b._n = n;
    b.querySelector('.rx-n').textContent = n ? n.toLocaleString() : '';   // nobody yet: no number at all
  }
  function mark(b, mine) {   // this reader is on the count: the button shows pressed
    b._mine = mine;
    b.setAttribute('aria-pressed', mine ? 'true' : 'false');
  }
  function pop(b) { b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }
  function float(b) {   // one emoji rising from the button and fading
    if (still.matches) return;
    var e = b.querySelector('.rx-e'), f = document.createElement('span');
    f.className = 'rx-f';
    f.setAttribute('aria-hidden', 'true');
    f.textContent = e.textContent;
    f.style.left = (e.offsetLeft + e.offsetWidth / 2) + 'px';
    f.style.top = e.offsetTop + 'px';
    f.style.setProperty('--dx', Math.round(Math.random() * 64 - 32) + 'px');
    f.style.setProperty('--rot', Math.round(Math.random() * 60 - 30) + 'deg');
    f.addEventListener('animationend', function () { f.remove(); });
    setTimeout(function () { f.remove(); }, 2000);
    b.appendChild(f);
  }
  function bubble(b) {
    clearTimeout(b._bubble);
    b.querySelector('.rx-b').textContent = '+1';
    b.querySelector('.rx-b').classList.add('on');
  }
  function unbubble(b, now) {
    clearTimeout(b._bubble);
    b._bubble = setTimeout(function () { b.querySelector('.rx-b').classList.remove('on'); }, now ? 0 : BUBBLE);
  }

  function send(b) {
    fetch(api + '/react', {
      method: 'POST', credentials: 'omit', keepalive: true, cache: 'no-store',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body: JSON.stringify({ page: page, key: key(b) })
    }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }).then(function (d) {
      // the counter's total, which has everyone else's presses too; it says whether this reader is
      // on the count (already, from another tab; or not, for a section it does not know yet)
      if (d && typeof d.count === 'number') { show(b, Math.max(0, d.count)); mark(b, !!d.mine); }
      else { show(b, Math.max(0, b._n - 1)); mark(b, false); }   // the press did not reach it: take it back
    });
  }

  // a press: the first on a button adds this reader at once; holding plays the animation
  function start(b, id) {
    if (press || !b.closest('.react.ready')) return;
    press = { b: b, id: id, fresh: !b._mine, held: false, ticks: [] };
    if (press.fresh) { show(b, b._n + 1); mark(b, true); bubble(b); }
    pop(b);
    press.wait = setTimeout(function () {
      if (!press) return;
      press.held = true;
      b.classList.add('charging');
      float(b);
      press.ticks.push(setInterval(function () { pop(b); }, POP), setInterval(function () { float(b); }, FLOAT));
    }, HOLD);
  }
  function stop(keep) {
    if (!press) return;
    var p = press;
    press = null;
    clearTimeout(p.wait); p.ticks.forEach(clearInterval);
    p.b.classList.remove('charging');
    if (!p.fresh) return;
    if (!keep) {   // a touch the browser took for a scroll: the press never was
      show(p.b, p.b._n - 1); mark(p.b, false); unbubble(p.b, true);
      return;
    }
    unbubble(p.b);
    send(p.b);
  }

  rows.forEach(function (row) {
    row.querySelectorAll('button[data-r]').forEach(function (b) {
      b._n = 0; b._mine = false;
      b.addEventListener('pointerdown', function (e) {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        try { b.setPointerCapture(e.pointerId); } catch (x) {}
        start(b, e.pointerId);
      });
      b.addEventListener('pointerup', function (e) { if (press && press.id === e.pointerId) stop(true); });
      b.addEventListener('pointercancel', function (e) { if (press && press.id === e.pointerId) stop(press.held); });
      b.addEventListener('click', function (e) {   // Enter or Space; a pointer's press is handled above
        if (e.detail !== 0 || press || !row.classList.contains('ready')) return;
        pop(b); float(b);
        if (b._mine) return;
        show(b, b._n + 1); mark(b, true); bubble(b); unbubble(b);
        send(b);
      });
      b.addEventListener('contextmenu', function (e) { e.preventDefault(); });   // a long touch is a hold, not a menu
    });
  });
  addEventListener('blur', function () { stop(true); });

  fetch(api + '/counts?page=' + encodeURIComponent(page), { credentials: 'omit', cache: 'no-store' })
    .then(function (r) { return r.ok ? r.json() : Promise.reject(r.status); })
    .then(function (d) {
      var c = (d && d.counts) || {}, mine = {};
      ((d && d.mine) || []).forEach(function (k) { mine[k] = true; });
      rows.forEach(function (row) {
        row.querySelectorAll('button[data-r]').forEach(function (b) {
          show(b, Math.max(0, +c[key(b)] || 0));
          mark(b, !!mine[key(b)]);
        });
        row.classList.add('ready');
      });
    }, function () {});
})();
