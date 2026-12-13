// What the How it works and Rooms tabs draw and play with the port's rooms and tunes
// (page/rooms.js): a Spectrum screen on a canvas, and a player for the game's four tunes.
//   KLWidgets.screen(canvas, bytes, { top, rows })  draws the 6,912 bytes of a screen, rows from
//                        top (default the whole 192), at one pixel a pixel
//   KLWidgets.tunes(el, data, list)   a button for each tune of list ([{ name, at }]), a stop
//                        button and a bar of the notes with the playhead, the beeper played by the
//                        site's model of it (site/lib/ay.js)
(function (root) {
'use strict';
const RGB = () => root.Spectrum.PAL.map(h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16)));
function screen(cv, s, o = {}) {
  const top = o.top || 0, rows = o.rows || 192 - top, pal = RGB();
  const ctx = cv.getContext('2d'), img = ctx.createImageData(256, rows), d = img.data;
  for (let y = top; y < top + rows; y++) {
    const row = ((y & 0xC0) << 5) | ((y & 7) << 8) | ((y & 0x38) << 2), at = 6144 + (y >> 3) * 32;
    let p = (y - top) * 256 * 4;
    for (let x = 0; x < 32; x++) {
      const a = s[at + x], bright = (a >> 3) & 8, bits = s[row + x];
      const ink = pal[(a & 7) | bright], paper = pal[((a >> 3) & 7) | bright];
      for (let k = 7; k >= 0; k--, p += 4) { const c = (bits >> k) & 1 ? ink : paper; d[p] = c[0]; d[p + 1] = c[1]; d[p + 2] = c[2]; d[p + 3] = 255; }
    }
  }
  ctx.putImageData(img, 0, 0);
}
// the tunes: the beeper's edges are sent to the model a frame of 48K time at a time as real time
// reaches it (a frame of the model is the 128's 70,908 T-states, so each edge's place in the 48K's
// 69,888 is scaled to the same place in it)
function tunes(el, data, list) {
  const FRAME = 69888, made = list.map(t => Object.assign({}, t, root.KLTunes.tune(data, t.at)));
  const bar = document.createElement('div'); bar.className = 'kl-tunes';
  const cv = document.createElement('canvas'); cv.width = 720; cv.height = 90; cv.className = 'kl-roll';
  const clock = document.createElement('span'); clock.className = 'kl-clock';
  let host = null, playing = -1, t0 = 0, sent = 0, frames = null;
  const buttons = made.map((t, i) => {
    const b = document.createElement('button'); b.type = 'button';
    b.textContent = '▶ ' + t.name + ' (' + (t.length / 3.5e6).toFixed(1) + ' s)';
    b.onclick = () => play(i); bar.appendChild(b); return b;
  });
  const stopB = document.createElement('button'); stopB.type = 'button'; stopB.textContent = '■ Stop'; stopB.onclick = () => stop();
  bar.appendChild(stopB); bar.appendChild(clock);
  el.appendChild(bar); el.appendChild(cv);
  function split(t) {
    const out = [], scale = root.SpectrumAY.FRAME_T / FRAME;
    for (const [at, v] of t.edges) {
      const f = Math.floor(at / FRAME);
      while (out.length <= f) out.push([]);
      out[f].push(Math.round((at - f * FRAME) * scale), 16, v);
    }
    const end = Math.ceil(t.length / FRAME) + 1;
    while (out.length < end) out.push([]);
    out[out.length - 1].push(0, 16, 0);
    return out;
  }
  function draw(i, now) {
    const t = made[i >= 0 ? i : 0], ctx = cv.getContext('2d'), W = cv.width, H = cv.height;
    ctx.fillStyle = '#2f3136'; ctx.fillRect(0, 0, W, H);
    const ps = t.notes.filter(n => n.pitch).map(n => Math.log2(n.hz)), lo = Math.min(...ps), hi = Math.max(...ps);
    for (const n of t.notes) {
      if (!n.pitch) continue;
      const x = W * n.t / t.length, w = Math.max(1, W * n.dur / t.length - 1);
      const y = H - 8 - (H - 16) * (Math.log2(n.hz) - lo) / Math.max(0.5, hi - lo);
      ctx.fillStyle = now !== undefined && now >= n.t && now < n.t + n.dur ? '#ffd54a' : '#8fc1ff';
      ctx.fillRect(x, y - 3, w, 6);
    }
    if (now !== undefined) { ctx.fillStyle = '#fff'; ctx.fillRect(W * now / t.length, 0, 2, H); }
  }
  async function play(i) {
    stop();
    if (!host) {
      try { host = await root.SpectrumAY.host({ gain: 0.5 }); } catch (e) { clock.textContent = 'No sound: ' + e.message; return; }
    }
    host.ctx.resume();
    playing = i; frames = split(made[i]); sent = 0; t0 = performance.now();
    buttons[i].classList.add('on');
    requestAnimationFrame(step);
  }
  function step(now) {
    if (playing < 0) return;
    const t = made[playing], el = (now - t0) / 1000, due = Math.min(frames.length, Math.floor(el * 3.5e6 / FRAME) + 3);
    if (due > sent) { host.push(frames.slice(sent, due)); sent = due; }
    const at = Math.min(t.length, el * 3.5e6);
    draw(playing, at);
    clock.textContent = el.toFixed(1) + ' s';
    if (sent >= frames.length && at >= t.length) { stop(); return; }
    requestAnimationFrame(step);
  }
  function stop() {
    if (playing >= 0) { buttons[playing].classList.remove('on'); if (host) host.push([[0, 16, 0]]); }
    playing = -1; clock.textContent = ''; draw(0);
  }
  draw(0);
  return { play, stop, tunes: made };
}
root.KLWidgets = { screen, tunes };
})(typeof window !== 'undefined' ? window : globalThis);
