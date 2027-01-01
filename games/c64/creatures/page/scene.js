// The scenes on How it works and Discoveries: a piece of a stage's landscape, with Clyde, his
// shots and the stage's creatures moved over it by the engine's own routines, on the kit's 6502
// (C64Cpu) in a memory laid out as the game has it: the engine's listing with the level's over it.
// It needs crStage (levels.html's cr-map block) for the map. test_scenes.js runs it in node.
//
// crLand(m, stage) -> { width, pixels(out, W, x0, only) }: draws W by 192 pixels of the landscape
//   from map pixel x0 into out, a Uint8Array of colour numbers, with the character shapes as they
//   stand in m. With a Set of characters in only, the pixels of every other one get 16 added,
//   which crShow draws dimmed. solid(x, y) says whether Clyde can stand on the character there,
//   and colours(ch, x) gives [background, multicolour 1, multicolour 2, its own] where character
//   ch first comes in from map pixel x on.
// crShow(canvas, W) -> { out, paint() }: the picture out, W by 192, and its way onto the canvas.
// crLoop(el, frame, draw): 50 frames a second while el is on the screen.
// crLoad(...parts) -> a memory with those parts' listings laid over each other, in order.
// crPaint(out, W, m, sprites) puts sprites [{ ptr, x, y, colour, mc, wide, tall }] on top, the
//   first in front; x and y are pixels of the picture.
// crScenery(m, CPU, hook) -> frame(col): one frame of the level's own scenery routine (hook), as
//   the main loop calls it while the landscape scrolls a pixel, with the map column at the
//   screen's right edge in $1273.
// crWalker(m, CPU) -> step(air): the frame player_animate gives Clyde walking right, or in the air.
// crPlay(m, CPU, stage, left) -> a stretch of play with the landscape stopped at map pixel left.
const CR_H = 192;

function crLand(m, stage) {
  const width = stage.length, bands = [];
  for (const set of new Set(stage.sets)) {
    let cur = [0, 0, 0];
    bands[set] = [0, 1, 2, 3, 4, 5].map((b) => (cur = [0x8B97, 0x8BBB, 0x8BDF].map((t, j) => {
      const v = m[t + 6 * set + b]; return v & 0x80 ? cur[j] : v & 15;
    })));
  }
  // the character at column cx (0 up) and row cy (0-23) of the whole stage
  const charAt = (cx, cy) => m[0x8009 + 16 * m[stage.rows[cy >> 2] + stage.cols[cx >> 2]] + 4 * (cy & 3) + (cx & 3)];
  function pixels(out, W, x0, only) {
    for (let cx = x0 >> 3; cx * 8 < x0 + W; cx++) for (let cy = 0; cy < 24; cy++) {
      if (cx < 0 || cx >= width / 8) continue;
      const ch = charAt(cx, cy), col = m[0x8609 + ch], [mc1, mc2, bg] = bands[stage.sets[cx >> 2]][cy >> 2];
      const dim = only && !only.has(ch) ? 16 : 0, pal = [bg, mc1, mc2, col & 7];
      for (let y = 0; y < 8; y++) {
        const bits = m[0x5800 + 8 * ch + y], row = (cy * 8 + y) * W;
        for (let x = 0; x < 8; x++) {
          const X = cx * 8 + x - x0;
          if (X < 0 || X >= W) continue;
          out[row + X] = dim | (col & 8 ? pal[bits >> (6 - (x & 6)) & 3] : bits & (0x80 >> x) ? col & 15 : bg);
        }
      }
    }
  }
  const solid = (x, y) => y >= 0 && y < CR_H && x >= 0 && x < width && charAt(x >> 3, y >> 3) < m[0x8B96];
  function colours(ch, x) {
    for (let cx = x >> 3; cx < width / 8; cx++) for (let cy = 0; cy < 24; cy++)
      if (charAt(cx, cy) === ch) { const [a, b, bg] = bands[stage.sets[cx >> 2]][cy >> 2]; return [bg, a, b, m[0x8609 + ch] & 7]; }
    throw new Error('no character ' + ch + ' from ' + x);
  }
  return { width, charAt, pixels, solid, colours };
}

function crPaint(out, W, m, sprites) {
  const H = out.length / W;
  for (let i = sprites.length - 1; i >= 0; i--) {
    const q = sprites[i], d = 0x4000 + 64 * q.ptr, xw = q.wide ? 2 : 1, yh = q.tall ? 2 : 1;
    for (let r = 0; r < 21 * yh; r++) for (let x = 0; x < 24 * xw; x++) {
      const px = x / xw | 0, v = m[d + 3 * (r / yh | 0) + (px >> 3)];
      let c;
      if (q.mc) { const b = v >> (6 - (px & 6)) & 3; if (!b) continue; c = b === 1 ? 0x0B : b === 2 ? q.colour : 0x07; }
      else { if (!(v & (0x80 >> (px & 7)))) continue; c = q.colour; }
      const X = q.x + x, Y = q.y + r;
      if (X >= 0 && X < W && Y >= 0 && Y < H) out[Y * W + X] = c;
    }
  }
}

function crMachine(m, CPU) {
  const cpu = new CPU(m, { port: 0x35, io: { read(a, c) {
    const line = Math.floor(c.cycles / 63) % 312;
    return a === 0xDC00 ? 0xFF : a === 0xD012 ? line & 255 : a === 0xD011 && line > 255 ? 0x80 : 0;
  }, write() {} } });
  return (a, r) => cpu.call(a, r || {}, { maxSteps: 300000 });
}

function crScenery(m, CPU, hook) {
  const call = crMachine(m, CPU);
  m[0x1270] = 0; m[0x1216] = 0; m[0x22FB] = 1;            // scrolling, a pixel a frame
  return (col) => { m[0x1273] = col; call(0x1CE1); call(hook); };
}

function crWalker(m, CPU) {
  const call = crMachine(m, CPU);
  m[0x1280] = 0x45; m[0x128A] = 10; m[0x1286] = 7; m[0x128D] = 0x0F; m[0x128F] = 0x0F; m[0x122D] = 0;
  return (air) => {
    m[0x1227] = 1; m[0x122A] = air ? 1 : 0;
    call(0x2E82);                                         // crScenery's step has moved frame_divider's flags on
    return { ptr: m[0x1287], colour: 10, mc: 1 };
  };
}

function crPlay(m, CPU, stage, left) {
  const call = crMachine(m, CPU), land = crLand(m, stage);
  const IDLE = 0x45;                                      // $1280 is zero while fire is down
  m[0xC056] = 0; m[0xC000] = m[0xC001] = m[0xC002] = 0; m[0xC006] = m[0xC007] = m[0xC008] = 0;
  m[0x1280] = IDLE; m[0x128A] = 10; m[0x1286] = 7; m[0x128D] = 0x0F; m[0x128F] = 0x0F;
  m[0x122D] = 0; m[0x1241] = 0; m[0x120F] = 39; m[0x120C] = 0; m[0x22FB] = 0; m[0x1DE5] = 1;
  call(0xC6C1);                                           // objects_reset
  // both screens hold the landscape on show, so that shots stop at walls and ground
  for (let r = 0; r < 24; r++) for (let c = 0; c < 40; c++)
    m[0x4400 + 40 * r + c] = m[0x4800 + 40 * r + c] = land.charAt((left >> 3) + c, r);
  // the creatures from spawn record a, read as the last pixels of landscape scroll past
  function spawn(first, pixels) {
    m[0x1FC2] = 0xFF; m[0x1FC3] = first & 255; m[0x1FC4] = first >> 8;
    for (let i = 0; i < pixels; i++) {
      if (m[0x1FC2] < 0xFE && m[0x1FC2]) m[0x1FC2]--;
      call(0x1CF3); objects(); call(0x1FC6); call(0x1CE1);
    }
  }
  const objects = () => { call(0xC45F); call(0xC764); call(0xC826); };  // move, animate, colour
  function arm(weapon, grade) {
    m[0xB419 + weapon] = grade;
    call(0x3102, { x: weapon, y: weapon }); call(0xB464, { y: weapon });
  }
  function frame(fire) {
    m[0x1280] = fire ? 0 : IDLE; m[0x1227] = 0;
    call(0x1CE1); call(0x31CA); call(0x2E82);
    objects();
    call(0x3DFC, { x: 0 }); call(0x3DFC, { x: 2 });
  }
  const shots = () => (m[0x128D] !== 0x0F ? 1 : 0) + (m[0x128F] !== 0x0F ? 1 : 0);
  // sprite x 24 and y 50 are the picture's first pixel; Clyde and his shots are in front
  function sprites() {
    const hi = m[0x1241] | m[0x1259] | m[0x125B], wide = m[0xC056], out = [];
    const put = (bit, ptr, x, y, colour) => out.push({ ptr, x: x + (hi & bit ? 256 : 0) - 24, y: y - 50,
      colour: colour & 15, mc: m[0x1286] & bit, wide: wide & bit, shot: bit > 1 });
    put(1, m[0x1287], m[0x1281], m[0x1282], m[0x128A]);
    if (m[0x128D] !== 0x0F) put(2, m[0x128D], m[0x1290], m[0x1291], m[0x1295]);
    if (m[0x128F] !== 0x0F) put(4, m[0x128F], m[0x1292], m[0x1293], m[0x1297]);
    for (let i = 0; i < 15; i++) {
      const band = i / 5 | 0, bit = 8 << i % 5;
      if (!m[0xC24C + i] || m[0xC16A + i] === 0x0F) continue;
      out.push({ ptr: m[0xC16A + i], x: m[0xC25F + 2 * i] + (m[0xC25B + band] & bit ? 256 : 0) - 24, y: m[0xC260 + 2 * i] - 50,
        colour: m[0xC11D + i] & 15, mc: m[0xC000 + band] & bit, tall: m[0xC006 + band] & bit });
    }
    return out;
  }
  return { m, call, land, spawn, arm, frame, shots, sprites,
    stand(x, y) { m[0x1281] = x + 24; m[0x1282] = y + 50; } };
}

const CR_RGB = ['#000000', '#ffffff', '#813338', '#75cec8', '#8e3c97', '#56ac4d', '#2e2c9b', '#edf171',
  '#8e5029', '#553800', '#c46c71', '#4a4a4a', '#7b7b7b', '#a9ff9f', '#706deb', '#b2b2b2']
  .map((c) => [1, 3, 5].map((j) => parseInt(c.substr(j, 2), 16)));

function crShow(canvas, W, H = CR_H) {
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d'), img = ctx.createImageData(W, H), out = new Uint8Array(W * H);
  return { out, ctx, paint() {
    for (let i = 0; i < out.length; i++) {
      const c = CR_RGB[out[i] & 15], dim = out[i] & 16, q = 4 * i;
      for (let j = 0; j < 3; j++) img.data[q + j] = dim ? 30 + c[j] * 0.2 : c[j];
      img.data[q + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  } };
}

function crLoop(el, frame, draw) {
  let seen = true, last = 0, owed = 0;
  if ('IntersectionObserver' in window) new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; }).observe(el);
  const loop = (t) => {
    const dt = last ? Math.min(t - last, 100) : 0; last = t;
    if (seen) {
      owed += dt / 20;
      let n = 0;
      while (owed >= 1 && n++ < 5) { frame(); owed -= 1; }
      if (n) draw();
    }
    requestAnimationFrame(loop);
  };
  draw();
  requestAnimationFrame(loop);
}

async function crLoad(...parts) {
  const m = new Uint8Array(0x10000);
  for (const L of await Promise.all(parts.map((p) => C64.load('parts/' + p + '/listing.json'))))
    for (let a = 0; a < 0x10000; a++) if (L.has[a]) m[a] = L.ram[a];
  return m;
}
