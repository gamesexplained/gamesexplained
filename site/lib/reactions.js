/* Readers' reactions closing each discovery on a Discoveries page (kit/scripts/build.py add_reactions
   writes the rows and this script's tag, with the counter's address in data-api and the page's path in
   data-page). One request brings the page's counts; a press shows at once; holding a button adds one
   every STEP ms after HOLD ms, up to MAX in one press; letting go sends the press's total in one
   request. The counter is site/reactions/worker.mjs.

   A row stays hidden until the counts have come, so with the counter unreachable a reader sees no
   buttons at all. A touch that turns into a scroll before the hold starts takes its press back: the
   buttons let the page scroll from them (touch-action: pan-y), and the browser cancels the press. */
(function () {
  var me = document.currentScript;
  var api = ((me && me.dataset.api) || '').replace(/\/+$/, ''), page = me && me.dataset.page;
  var rows = Array.prototype.slice.call(document.querySelectorAll('.react[data-key]'));
  if (!api || !page || !rows.length) return;
  var HOLD = 500, STEP = 35, MAX = 100, BUBBLE = 900;
  var press = null;

  function key(b) { return b.closest('.react').dataset.key + ':' + b.dataset.r; }
  function show(b, n) {
    b._n = n;
    b.querySelector('.rx-n').textContent = n ? n.toLocaleString() : '';   // nobody yet: no number at all
  }
  function pop(b) { b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }
  function bubble(b, n) {
    var el = b.querySelector('.rx-b');
    clearTimeout(b._bubble);
    el.textContent = '+' + n.toLocaleString();
    el.classList.add('on');
  }
  function unbubble(b) {
    clearTimeout(b._bubble);
    b._bubble = setTimeout(function () { b.querySelector('.rx-b').classList.remove('on'); }, BUBBLE);
  }

  function send(b, n) {
    b._out = (b._out || 0) + 1;
    fetch(api + '/react', {
      method: 'POST', credentials: 'omit', keepalive: true, cache: 'no-store',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body: JSON.stringify({ page: page, key: key(b), n: n })
    }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }).then(function (d) {
      b._out--;
      // the counter's total, once nothing of this button's is on its way: it may have capped the press,
      // and it has everyone else's presses too
      if (d && typeof d.count === 'number' && !b._out && !(press && press.b === b)) show(b, Math.max(0, d.count));
    });
  }

  function add(k) {
    press.n += k;
    show(press.b, press.b._n + k);
    bubble(press.b, press.n);
    pop(press.b);
  }
  function start(b, id) {
    if (press || !b.closest('.react.ready')) return;
    press = { b: b, id: id, n: 0, held: false, tick: 0 };
    press.wait = setTimeout(function () {
      if (!press) return;
      press.held = true;
      b.classList.add('charging');
      press.tick = setInterval(function () {
        if (press.n >= MAX) return stop(true);
        add(1);
      }, STEP);
    }, HOLD);
    add(1);
  }
  function stop(keep) {
    if (!press) return;
    var p = press;
    press = null;
    clearTimeout(p.wait); clearInterval(p.tick);
    p.b.classList.remove('charging');
    unbubble(p.b);
    if (!keep) {   // a touch the browser took for a scroll: the press never was
      show(p.b, p.b._n - p.n);
      p.b.querySelector('.rx-b').classList.remove('on');
      return;
    }
    send(p.b, p.n);
  }

  rows.forEach(function (row) {
    row.querySelectorAll('button[data-r]').forEach(function (b) {
      b._n = 0;
      b.addEventListener('pointerdown', function (e) {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        try { b.setPointerCapture(e.pointerId); } catch (x) {}
        start(b, e.pointerId);
      });
      b.addEventListener('pointerup', function (e) { if (press && press.id === e.pointerId) stop(true); });
      b.addEventListener('pointercancel', function (e) { if (press && press.id === e.pointerId) stop(press.held); });
      b.addEventListener('click', function (e) {   // Enter or Space: one press; a pointer's click is counted above
        if (e.detail !== 0 || press || !row.classList.contains('ready')) return;
        show(b, b._n + 1); pop(b); bubble(b, 1); unbubble(b);
        send(b, 1);
      });
      b.addEventListener('contextmenu', function (e) { e.preventDefault(); });   // a long touch is a hold, not a menu
    });
  });
  addEventListener('blur', function () { stop(true); });

  fetch(api + '/counts?page=' + encodeURIComponent(page), { credentials: 'omit', cache: 'no-store' })
    .then(function (r) { return r.ok ? r.json() : Promise.reject(r.status); })
    .then(function (d) {
      var c = (d && d.counts) || {};
      rows.forEach(function (row) {
        row.querySelectorAll('button[data-r]').forEach(function (b) { show(b, Math.max(0, +c[key(b)] || 0)); });
        row.classList.add('ready');
      });
    }, function () {});
})();
