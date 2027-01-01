/* amc-scenes */
// Replays of the port for the How it works and Discoveries pages. A scene is a script of what the
// joystick, the keys and the cheats' pokes do, frame by frame from the tape's hand-over at $1000:
// the page runs the port (amc-play.js, the game's routines in JavaScript on the game's own memory)
// up to the scene's first frame at once, then in time with the C64's clock, drawing each frame
// through the site's model of the video chip and playing the port's SID writes through its model.
// Nothing here runs 6502 code; test_scenes.js runs every scene in node and checks that it shows
// what its page says.
//
// AmcScenes.SCENES[name] = { steps, from, to, about }
//   steps   [frames, joy, pokes] in order: joy as AmcPlay's (0 a pressed line: up 1, down 2,
//           left 4, right 8, fire 16), or 'dodge' (the ship's stick in the hyperwarp, steered by
//           dodge() below, fire held otherwise); pokes, [address, value] pairs, go in before the
//           step's first frame
//   from    the first frame shown; to the last
// AmcScenes.player(D, { canvas, out, labels, say, overlay }) gives { play(name, opts), to(name,
// frame), stop(), stats, S }: D is C64.load's, canvas the screen, out an element for the readout,
// labels() whether to name the sprites over the picture, say(S, frame, stats) the readout's text
// in place of the usual one, made(S) called with each new run of the port before it starts, overlay(ctx, S, frame) drawing over each frame. stats counts the
// bullets that reached a camel's top half (bullets) and those that scored a hit (scored), in all and
// with the camel at camel_x 128 or more when the bullet first reached it (bulletsRight,
// scoredRight). play's opts: sound (start the SID's
// model; the call must come from a click), from and to (a window of the scene), speed (1 is the
// C64's), done (called at its end), still (stop at the first frame). to() runs a scene to a frame
// and shows it, without sound.
globalThis.AmcScenes = (function () {
  'use strict';
  const FRAME = 19656, CLOCK = 985248;
  // the cheats (cheats.md): one camel left, and every camel one hit from losing its last shield
  const LAST = [[0x69, 1]];
  for (let n = 1; n <= 6; n++) LAST.push([0x22DF + n, 1], [0x22E7 + n, 1]);
  // the title page, fire, the turn's sweep (PLAY PLAYER ONE) and a dive to line 145
  const START = [[160, 0x1F], [10, 0x0F], [290, 0x1F], [8, 0x0D]];
  const SCENES = {
    title: { steps: [[420, 0x1F]], from: 0, to: 420 },
    // flying right, then fire alone: camel 1 comes into view and stops at the left of the screen
    // as the ship slows; it is hit, its shield falls a level every 16 hits, and its bolts take
    // the ship's four shields one by one, the last destroying it
    fight: { steps: START.concat([[120, 0x07], [420, 0x0F]]), from: 480, to: 878 },
    // the same flight stopped 20 frames sooner: camel 1 stops on the right of the screen
    far: { steps: START.concat([[100, 0x07], [600, 0x0F]]), from: 480, to: 1058 },
    // flying left, then fire alone: the ship slows and waits at the right of the screen, facing
    // left, and camel 6 comes in from the left and walks right up to it, from camel_x 6 to 191
    near: { steps: START.concat([[330, 0x1B], [800, 0x0F]]), from: 790, to: 1040 },
    // the hyperwarp: camel 1 under fire with the cheats' pokes, so that the next hit destroys it
    // and clears the sector; then the rockets, dodged, and the arrival in sector 2
    warp: { steps: START.concat([[120, 0x07], [100, 0x0F], [1, 0x0F, LAST], [900, 'dodge']]), from: 700, to: 1580 },
    // no input after the start: the camels march across the scanner until one gets through
    through: { steps: [[150, 0x1F], [10, 0x0F], [3700, 0x1F]], from: 3560, to: 3860 },
    // a game with no input, the leading camel's sign moved on to column 36 of the scanner during
    // the turn's sweep (camel_columns, $22DD), so that it gets through a minute sooner: the game
    // ends with no points and the high score LLAMA becomes 0000000
    llama: { steps: [[150, 0x1F], [10, 0x0F], [140, 0x1F], [1, 0x1F, [[0x22DD, 36]]], [900, 0x1F]], from: 760, to: 970 },
    // the next bolt a nasty one (cheats.md, $5B)
    nasty: { steps: START.concat([[120, 0x07], [80, 0x0F], [1, 0x0F, [[0x5B, 1]]], [200, 0x0F]]), from: 680, to: 880 },
  };

  // the hyperwarp's stick: move off the rocket's line while it is coming and near it
  function dodge(S, st) {
    const M = S.M, V = S.vic;
    if (M[0x55] !== 0x80) return 0x0F;
    const rx = V[4] + ((V[0x10] >> 2 & 1) << 8), ry = V[5], sx = V[0] + ((V[0x10] & 1) << 8), sy = M[0x19];
    if (st.dir) {
      if ((st.dir === 0x1E && sy < 90) || (st.dir === 0x1D && sy > 200) || Math.abs(ry - sy) > 32) st.dir = 0;
      else return st.dir;
    }
    const dx = sx - rx;
    if (dx > 0 && dx < 140 && Math.abs(ry - sy) < 32) { st.dir = sy > 150 ? 0x1E : 0x1D; return st.dir; }
    return 0x1F;
  }
  // a script's joystick and pokes for each frame, 1 on
  function inputs(scene) {
    const list = [];
    for (const [n, joy, pokes] of scene.steps)
      for (let i = 0; i < n; i++) list.push({ joy, pokes: i === 0 ? pokes : null });
    return list;
  }
  // what each sprite is, from the shape the game gave it
  function shapeName(p, M) {
    if (p === 0xCA || p === 0xCB) return 'ship';
    if (p === 0xCC) return 'bullet';
    if (p === 0xD0 || p === 0xD7 || p === 0xD8) return M[0x55] === 0xFF ? 'nasty bolt' : 'bolt';
    if (p >= 0xDB && p <= 0xDE) return 'rocket';
    if (p === 0xC0) return 'camel: back';
    if (p === 0xC1 || p === 0xD9 || p === 0xDA || p === 0xD5 || p === 0xD6) return 'camel: front';
    if (p >= 0xC2 && p <= 0xC5) return 'back legs';
    if (p >= 0xC6 && p <= 0xC9) return 'front legs';
    if (p === 0xD1) return 'scanner box';
    if (p >= 0xD2 && p <= 0xD4) return 'debris';
    if (p >= 0xDF && p <= 0xE2) return 'logo';
    return '';
  }

  function player(D, o) {
    const cv = o.canvas;
    let S = null, keep = {}, list = [], f = 0, live = false, last = 0, target = 0, raf = 0, timer = 0, scene = null, st = {}, host = null, away = false, done = null, speed = 1;
    // the bullets that reached a camel's top half, and those that scored: all of them, and those
    // with the camel at camel_x 128 or more when the bullet first reached it
    const stats = { bullets: 0, scored: 0, bulletsRight: 0, scoredRight: 0 };
    let shot = null;
    function make() {
      keep = {};
      S = AmcPlay.create({ M: D.ram.slice(), groups: globalThis.AMC_GROUPS, keep });
      // each bullet as launch_bullet sends it, and the bullet's test on every step (move_bullet,
      // through mid_jump_entry): whether the sample has it on the camel's top half (sprite 3 or 4),
      // and whether that counted as a hit
      const P = S.P, read = P.mid_jump_entry, launch = P.launch_bullet;
      P.launch_bullet = function () { shot = { on: false, right: false }; return launch.apply(this, arguments); };
      P.mid_jump_entry = function () {
        const a = read.apply(this, arguments);
        if (S.M[0x23] >= 1 && S.M[0x23] <= 6 && (a & 2) && (a & 0x18)) {
          if (!shot) shot = { on: false, right: false };
          if (!shot.on) { shot.on = true; shot.right = S.M[0x42] >= 128; stats.bullets++; if (shot.right) stats.bulletsRight++; }
          if ((a & 0x7A) === 0x0A || (a & 0x7A) === 0x12) { stats.scored++; if (shot.right) stats.scoredRight++; }
        }
        return a;
      };
      if (o.made) o.made(S);
    }
    function next() {
      const i = list[f] || { joy: 0x1F };
      if (i.pokes) for (const [a, v] of i.pokes) S.M[a] = v;
      S.joy = i.joy === 'dodge' ? dodge(S, st) : i.joy;
      S.run((++f) * FRAME);
    }
    function draw() {
      const F = S.shown;
      if (!F) return;
      C64.drawFrame(cv, { lines: 312, cycles: 63, vic: F.vic, cia2: F.cia2, writes: F.writes, mem: F.mem, colourMem: F.colour, keep }, 2);
      if (o.overlay) o.overlay(cv.getContext('2d'), S, f);
      if (o.labels && o.labels()) {
        const ctx = cv.getContext('2d'), v = F.vic, M = S.M;
        ctx.font = '600 13px "IBM Plex Mono", monospace'; ctx.textBaseline = 'bottom';
        const placed = [];   // the labels drawn so far: a label that would cover one moves a row further out
        for (let n = 0; n < 8; n++) {
          if (!(v[0x15] >> n & 1)) continue;
          const name = shapeName(M[0x07F8 + n], M);
          if (!name) continue;
          const x = (v[n * 2] + ((v[0x10] >> n & 1) << 8) + 8) * 2, y = (v[n * 2 + 1] - 16) * 2;
          const w = 24 * (v[0x1D] >> n & 1 ? 2 : 1) * 2, h = 21 * (v[0x17] >> n & 1 ? 2 : 1) * 2;
          if (x > 768 || y > 544 || x + w < 0 || y + h < 0) continue;
          ctx.strokeStyle = 'rgba(255,240,120,.9)'; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
          // the legs' and the scanner box's names below their boxes, the rest above
          const tw = ctx.measureText(name).width + 8, below = n >= 5 && n <= 7;
          let ty = below ? y + h + 18 : y;
          for (let k = 0; k < 4 && placed.some(r => x < r.x + r.w && r.x < x + tw && ty - 18 < r.y && r.y - 18 < ty); k++) ty += below ? 18 : -18;
          placed.push({ x, y: ty, w: tw });
          ctx.fillStyle = 'rgba(20,20,20,.8)'; ctx.fillRect(x, ty - 18, tw, 18);
          ctx.fillStyle = '#fff3a0'; ctx.fillText(name, x + 4, ty - 2);
        }
      }
    }
    function say() {
      if (!o.out) return;
      if (o.say) { o.out.textContent = o.say(S, f, stats); return; }
      const M = S.M;
      let t = 'frame ' + f;
      if ((M[0x0314] | M[0x0315] << 8) === 0x1AA8) {
        t += ' · sector ' + M[0x6F] + ' · jets ' + M[0x6C] + ' · ship shields ' + M[0x61];
        // $23 is the camel in view, 1 to 6; $FF with none, and $10 in the hyperwarp
        if (M[0x23] >= 1 && M[0x23] <= 6) t += ' · camel ' + M[0x23] + ' at camel_x ' + M[0x42] + ', shield level ' + M[0x22E7 + M[0x23]] + ', ' + M[0x22DF + M[0x23]] + ' hits to the next';
      }
      o.out.textContent = t;
    }
    function sound(push) {
      const slices = [];
      for (const fr of S.sound.splice(0)) for (const s of fr) slices.push(s);
      if (push && host && slices.length) host.push(slices);
    }
    // a scene is silent while its picture is off the screen (site/lib/sound.js)
    if (typeof Sound !== 'undefined') Sound.watch(o.canvas, (seen) => { away = !seen; if (host) { if (away) host.ctx.suspend(); else host.ctx.resume(); } });
    function frame(t) {
      raf = 0;
      if (!live) return;
      try {
        const dt = last ? Math.min(0.1, (t - last) / 1000) : 0;
        last = t;
        target += dt * CLOCK * speed;
        while (f * FRAME < target && f < scene.to) next();
        sound(true);
        draw(); say();
        if (f >= scene.to) { stop(); if (done) done(); return; }
      } catch (e) { console.error(e); stop(); if (o.out) o.out.textContent = 'The port stopped: ' + e.message; return; }
      raf = requestAnimationFrame(frame);
    }
    function stop() {
      live = false;
      if (raf) cancelAnimationFrame(raf); raf = 0;
      if (timer) clearTimeout(timer); timer = 0;
      if (host) host.push([[0x18, 0, 0x04, 0, 0x0B, 0, 0x12, 0]]);
    }
    // run the scene: to its first frame at once (in slices, so the page stays responsive), then live
    async function play(name, opts) {
      stop();
      if (!SCENES[name]) throw new Error('no scene ' + name);
      // a window of the scene: opts.from and opts.to, when given, in place of the scene's own
      scene = Object.assign({}, SCENES[name]);
      if (opts && opts.from !== undefined) scene.from = opts.from;
      if (opts && opts.to !== undefined) scene.to = opts.to;
      done = opts && opts.done;
      speed = (opts && opts.speed) || 1;
      if (opts && opts.sound && !host) {
        try { host = await C64Sid.host({ live: true, gain: 0.5, period: FRAME / AmcPlay.SLICES }); } catch (e) { host = null; }
      }
      if (host && !away) host.ctx.resume();
      make(); list = inputs(scene); f = 0; st = {}; shot = null; for (const k in stats) stats[k] = 0;
      if (o.out) o.out.textContent = 'Running the game to the scene…';
      await new Promise((ok) => {
        const slice = () => {
          const end = Math.min(scene.from, f + 150);
          while (f < end) { S.track = f >= scene.from - 3; next(); }
          if (o.out && scene.from) o.out.textContent = 'Running the game to the scene… ' + Math.round(f / scene.from * 100) + ' %';
          if (f < scene.from) timer = setTimeout(slice, 0); else ok();
        };
        timer = setTimeout(slice, 0);
      });
      // the counts cover the frames shown
      for (const k in stats) stats[k] = 0;
      sound(false); draw(); say();
      if (opts && opts.still) return;
      // the SID as the port has it, all 25 registers, before the scene's own writes
      if (host) { const all = []; for (let r = 0; r < 25; r++) all.push(r, S.sid[r]); host.push([all]); }
      live = true; last = 0; target = f * FRAME;
      raf = requestAnimationFrame(frame);
    }
    // run a scene to a frame without showing it, for a still
    function to(name, frame) {
      stop(); scene = SCENES[name]; make(); list = inputs(scene); f = 0; st = {}; shot = null;
      while (f < frame) { S.track = f >= frame - 3; next(); }
      sound(false); draw(); say();
    }
    // speed can change while a scene plays: the next frame runs at the new one
    return { play, stop, to, stats, get S() { return S; }, get frame() { return f; }, get playing() { return live; },
      get speed() { return speed; }, set speed(v) { speed = v; } };
  }
  return { SCENES, player, inputs, dodge, shapeName, LAST, START };
})();
if (typeof module !== 'undefined') module.exports = globalThis.AmcScenes;
