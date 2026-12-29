/* discoveries-demos */
// The live demonstrations on Discoveries, built on mission-scene.js. Exposes missionDiscoveries for
// the page's browser check.
(function () {
  'use strict';
  const S = globalThis.MissionScene, $ = (id) => document.getElementById(id), out = globalThis.missionDiscoveries = {};
  const tell = (id, text) => { if ($(id).textContent !== text) $(id).textContent = text; };
  const start = (kit, n) => kit.D.ram[0x2212 + n];
  const ballAt = (vic) => ({ x: vic[0] + (vic[0x10] & 1 ? 256 : 0), y: vic[1] });

  // The ball meets a robot. Room $0C, by the door on the right, where the ball's way to him leads
  // through a robot.
  function ball(kit) {
    const s = kit.scene($('dv-ball'), { room: 0x0C, side: 1, drag: true, entropy: false,
      setup(t) { t.gone = 0; t.last = null; },
      ready(t) { t.last = ballAt(t.play.vic); },
      tick(t) {
        const M = t.M;
        if (M[0x43]) { t.gone = 0; tell('dv-ball-say', 'The ball reached him first. The room starts again, and the ball comes back.'); return; }
        if (M[0x6D] === 0xFF) { if (!t.gone) t.where = t.last; t.gone++; tell('dv-ball-say', 'The ball touched a robot and is gone. It stays away until he leaves the room or dies.'); } else { t.gone = 0; t.last = ballAt(t.play.vic); tell('dv-ball-say', 'The ball is on its way to him. Drag him so that a robot stands between the two.'); }
      },
      draw(ctx, t) { if (t.gone && t.gone < 60) { ctx.strokeStyle = '#ffd54a'; ctx.lineWidth = 1.5; ctx.globalAlpha = 1 - t.gone / 60; ctx.beginPath(); ctx.arc(t.where.x + 12, t.where.y + 9, 8 + t.gone / 2, 0, 7); ctx.stroke(); } } });
    $('dv-ball-again').onclick = () => s.start();
    S.stick($('dv-ball-stick'), s); S.sound($('dv-ball-sound'), s);
    out.ball = s;
  }

  // Up held on open floor, with a robot that follows him.
  function alive(kit) {
    const b = $('dv-hold');
    let hold = true, held = 0;
    const s = kit.scene($('dv-alive'), { room: 0x1C, crop: [32, 152, 320, 84], keys: false,
      scripts: [16, 16, 16, 5].map((n) => start(kit, n)), setup() { held = 0; }, ready(t) { t.stand(255, 214); },
      before(t) { t.held = hold ? S.UP : 0; },
      tick(t) {
        const M = t.M;
        if (M[0x43] && hold) { held++; tell('dv-alive-say', `The robot has killed him, and he has stood there for ${(held / 50.125).toFixed(1)} seconds since. Let go of the stick, and he dies.`); } else if (M[0x43]) { tell('dv-alive-say', 'He dies.'); t.dying = true; } else if (t.dying) { t.dying = false; hold = true; show(); s.start(); } else tell('dv-alive-say', hold ? 'A robot is coming for him, and the stick is held up.' : 'A robot is coming for him, and the stick is not held.');
      } });
    const show = () => { b.setAttribute('aria-pressed', String(hold)); b.textContent = hold ? 'Let go of the stick' : 'Hold the stick up'; };
    b.onclick = () => { hold = !hold; show(); };
    show();
    out.alive = { s, get held() { return held; } };
  }

  // Asleep: a robot he walks through, and a ball that kills him.
  function asleep(kit) {
    const lane = (id, o) => {
      const s = kit.scene($(id), Object.assign({ keys: false, crop: [32, 176, 320, 60],
        before(t) { t.M[0x47] = t.M[0x43] ? t.M[0x47] : 0x40; const x = t.at().x; if (x > 290) t.way = S.LEFT; else if (x < 40) t.way = S.RIGHT; t.held = t.way; },
        tick(t) { if (t.M[0x43]) t.dying = true; else if (t.dying) { t.dying = false; t.deaths = (t.deaths || 0) + 1; t.start(); } } }, o));
      return s;
    };
    out.robot = lane('dv-robot', { room: 0x1C, scripts: [16, 16, 16, 16].map((n) => start(kit, n)), ready(t) { t.stand(255, 214); t.way = S.LEFT; } });
    out.sleeper = lane('dv-sleeper', { room: 0x0C, side: 1, ready(t) { t.play.vic[0] = 168; t.play.vic[0x10] &= 0xFE; t.play.vic[1] = 217; t.stand(290, 214); t.way = S.LEFT; } });
  }

  // The zap and the ball are one sprite.
  function shared(kit) {
    const dealt = S.robots(kit.D.ram, 0x0A), pick = () => document.querySelector('input[name=dv-zap]:checked').value === 'zap';
    const s = kit.scene($('dv-shared'), { room: 0x0A, side: 1, keys: false, get scripts() { return pick() ? [3, 3, 3].map((n) => start(kit, n)) : dealt.map(() => start(kit, 21)); }, ready(t) { t.play.vic[0] = 200; t.play.vic[0x10] &= 0xFE; t.play.vic[1] = 80; },
      tick(t) {
        if (t.M[0x43]) t.dying = true; else if (t.dying) { t.dying = false; t.start(); return; }
        const zap = t.M[0x43F8] >= 0x14 && t.M[0x43F8] <= 0x17; t.zapped = t.zapped || zap;
        tell('dv-shared-say', pick() ? (t.M[0x6D] === 0xFF ? 'The first shot took the ball\'s sprite, and the ball is gone.' : zap ? 'A robot has taken the ball\'s sprite for its zap, so the ball itself has turned into lightning.' : 'The robots are about to fire.') : 'The robots patrol, and the ball flies as it should.');
      } });
    for (const r of document.querySelectorAll('input[name=dv-zap]')) r.onchange = () => { s.zapped = false; s.start(); };
    out.shared = s;
  }

  // What a copy that slipped past the loader meets.
  function protection(kit) {
    const s = kit.scene($('dv-guard'), { room: 0x1C, keys: false, scripts: [22, 23, 22, 23].map((n) => start(kit, n)), ready(t) { t.stand(30, 70); } });
    const stop = (what) => () => { s.paused = true; tell('dv-guard-say', what); };
    $('dv-colour').onclick = stop('The interrupt found the wrong colour in the next frame and ran the byte $02, which stops the processor. The picture stays, the robots stand still, and only the power switch helps.');
    $('dv-rts').onclick = stop('The next time the game waited for a frame, it called the chip\'s register and found an instruction that does not return. The program ran off into other memory and crashed.');
    $('dv-right').onclick = () => { s.paused = false; s.start(); tell('dv-guard-say', 'Both values are right, and the game runs.'); };
    out.guard = s;
  }

  // The line that is never spoken.
  function ah(kit) {
    const cv = $('dv-ah'), c = cv.getContext('2d'), levels = globalThis.say(kit.D.ram.slice(), 6), W = cv.width, H = cv.height;
    let ac = null, src = null, t0 = 0, dur = 0;
    function draw(at) {
      c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
      let v = 7; const per = levels.length / W;
      for (let x = 0; x < W; x++) { let lo = 15, hi = 0; for (let i = Math.floor(x * per); i < Math.max((x + 1) * per, Math.floor(x * per) + 1); i++) { if (levels[i] >= 0) v = levels[i]; lo = Math.min(lo, v); hi = Math.max(hi, v); }
        c.fillStyle = x / W < at ? '#ffd54a' : '#75cec8'; c.fillRect(x, H - 8 - (hi + 1) * (H - 16) / 16, 1, Math.max(2, (hi - lo + 1) * (H - 16) / 16)); }
    }
    $('dv-ah-play').onclick = () => {
      ac = ac || new (globalThis.AudioContext || globalThis.webkitAudioContext)(); ac.resume();
      if (src) { try { src.stop(); } catch (e) { /* it was over */ } }
      ({ src, t0, dur } = globalThis.speechPlay(ac, levels, S.CLOCK / 101));
      out.played = (out.played || 0) + 1;
      (function go() { const at = (ac.currentTime - t0) / dur; draw(Math.max(0, Math.min(1, at))); if (at < 1) requestAnimationFrame(go); })();
    };
    draw(0);
    out.levels = levels;
  }

  S.page().then((kit) => { S.each([ball, alive, asleep, shared, protection, ah], kit); out.ready = true; }).catch(S.fail);
})();
