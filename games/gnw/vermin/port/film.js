// Plays a film of Vermin's program running: the screens it lit and the sounds it made, each at its
// moment (FILMS on the page; test_films.js records them again and compares).
//   const p = verminFilm(plate, { film, label, loop, onframe })   plate: an element with [data-screen], and
//        any of [data-play], [data-scrub], [data-sound], [data-film-clock]; p.set(film) changes the film;
//        onframe(ms, film) is called for each moment drawn
//   verminSound.play(name)   'step', 'hit', 'escape' or 'unused', from the page's SOUNDS: the moments,
//                            in cycles of 1/16,384 s, at which the buzzer's pin changed
const verminSound = (() => {
  let ac = null; const bufs = {};
  function context() { if (!ac) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ac = new C(); } if (ac.state === 'suspended') ac.resume(); return ac; }
  function play(name) {
    const c = context(); if (!c) return false;
    if (!bufs[name]) {
      const edges = SOUNDS[name], rate = c.sampleRate, n = Math.ceil((edges[edges.length - 1] + 8) / 16384 * rate), b = c.createBuffer(1, n, rate), d = b.getChannelData(0);
      let k = 0, level = -1;
      for (let i = 0; i < n; i++) { while (k < edges.length && edges[k] <= i / rate * 16384) { level = -level; k++; } d[i] = k && k < edges.length ? level * 0.15 : 0; }
      bufs[name] = b;
    }
    const s = c.createBufferSource(); s.buffer = bufs[name]; s.connect(c.destination); s.start(); return true;
  }
  return { play, context };
})();
function verminFilm(plate, o) {
  const q = s => plate.querySelector(s), scr = verminScreen(q('[data-screen]'), { label: o.label });
  const play = q('[data-play]'), scrub = q('[data-scrub]'), clock = q('[data-film-clock]'), NAMES = [];
  for (let a = 0; a < 9; a++) for (let b = 0; b < 4; b++) for (let h = 0; h < 2; h++) NAMES.push(a + '.' + b + '.' + h);
  const names = hex => { const v = BigInt('0x' + hex); return NAMES.filter((n, i) => v >> BigInt(i) & 1n); };
  let film = null, lits = [], ms = 0, on = false, last = 0, drawn = -1, seen = false, heard = false;
  function at(track, t) { let i = -1; while (i + 1 < track.length && track[i + 1][0] <= t) i++; return i; }
  function draw() {
    const i = Math.max(0, at(film.f, ms));
    if (i !== drawn) { scr.show(lits[film.f[i][1]]); drawn = i; }
    if (scrub) scrub.value = Math.round(ms);
    if (clock) clock.textContent = (ms / 1000).toFixed(1) + ' s';
    if (o.onframe) o.onframe(ms, film);
  }
  function show() { if (play) { play.textContent = on ? '❚❚ Pause' : '▶ Play'; play.setAttribute('aria-pressed', String(on)); } }
  function tick(now) {
    if (!on || !seen) { last = 0; return; }
    if (last) {
      const was = ms; ms += Math.min(100, now - last) * (o.rate ? o.rate() : 1);
      if (heard) for (const [t, n] of film.s) if (t > was && t <= ms) verminSound.play(n);
      if (ms >= film.ms) { if (o.loop === false) { ms = film.ms; on = false; show(); draw(); last = 0; return; } ms = 0; }
      draw();
    }
    last = now; requestAnimationFrame(tick);
  }
  function go() { if (on && seen && !last) requestAnimationFrame(tick); }
  const api = {
    set(f) { film = f; lits = f.lits.map(names); ms = 0; drawn = -1; if (scrub) { scrub.max = f.ms; scrub.step = 10; } draw(); },
    start() { if (ms >= film.ms) ms = 0; on = true; show(); go(); }, stop() { on = false; show(); }, seek(t) { ms = t; draw(); }
  };
  if (play) play.onclick = () => on ? api.stop() : api.start();
  if (scrub) scrub.oninput = () => { api.stop(); api.seek(+scrub.value); };
  if (q('[data-sound]') && typeof Sound !== 'undefined') Sound.attach(q('[data-sound]'), x => { heard = x && !!verminSound.context(); return heard || !x; }, { widget: true });
  new IntersectionObserver(es => { seen = es[es.length - 1].isIntersecting; go(); }).observe(scr.svg);
  api.set(o.film); show();
  if (o.auto !== false && !matchMedia('(prefers-reduced-motion: reduce)').matches) api.start();
  return api;
}
