// A tape loading live on a game page: a 48K Spectrum, just switched on, types LOAD "" and plays the
// first part of the game's own tape, with the tape's sound and the border's stripes in step. Exposes
// SpectrumTape (window.SpectrumTape on a page, globalThis.SpectrumTape in node, for the builder and
// the tests). A page loads lib/z80.js, lib/spectrum-machine.js (the kit's Z80 and 48K machine, which
// the build serves from kit/spectrum/) and lib/spectrum.js before it.
//
// What runs. The page carries an excerpt of the tape, from its start to a cut the game's page chooses
// before the game's own code, and the bytes of the ROM that the loaders run (kit/spectrum/tapeload.js
// makes both from the tape image and the emulator's ROM, which stay in the game's work/ folder). Where a
// loader reads the tape, the page runs that loader's own code on the kit's machine, contention and all:
// the ROM's LD-BYTES for a block at the ROM's speed, a game's loader for its own blocks. Each such live
// stretch starts from the machine's state as the builder recorded it on the whole ROM. Between them the
// ROM's BASIC and its printing run, which the page cannot run without the whole ROM, so the page replays
// what the builder recorded them doing: each write to the ULA's port and each change to screen memory,
// at its T-state. kit/spectrum/tapeload.js checks that the page's run gives every ULA write and every
// screen the builder's run gave, and a game's test holds its page to the same hashes.
//
// The data (a JSON object, in a <script type="application/json"> on the page):
//   model   48, or 128 for a tape that loads on the Spectrum 128: then the machine is the 128 (its
//           frame, its clock of 3.5469 MHz, its eight banks and two ROMs), the tape's T-states are
//           scaled from the TZX's 3.5 MHz to it, and the addresses below are as noted for the 128
//   tape    the excerpt as blocks, in the TZX's own terms: { pilot: [length, count], sync: [a, b],
//           bits: [zero, one], last, pause, data } for a block with a pilot tone (TZX blocks $10 and
//           $11), { bits, last, pause, data } for pure data ($14), { tone: [length, count] } ($12),
//           { pulses: [...] } ($13) and { pause } ($20). Lengths in T-states, pauses in milliseconds,
//           data in base64, last the bits used of the last byte.
//   cut     where the tape stops, in T-states from its start: no edge after it is played
//   start   the machine's T-state at the page's first frame (T-states since it was switched on)
//   tapeAt  the T-state at which the tape starts to play; end, the T-state at which the page stops
//   screen  the 6,912 bytes of screen memory at start, base64 (on the 128, of the bank shown); border,
//           its border colour; paging, on the 128, the value of $7FFD then
//   events  what the ROM's BASIC does between the live stretches, flattened in threes: the T-states
//           since the previous event, an address and a value. Address 0 is a write to the ULA's port
//           (the border in bits 0-2, the speaker in bit 4); any other is a change to screen memory.
//           On the 128, address 1 is a change to the paging, its new value of $7FFD, and a screen address is the
//           bank's number times $4000 plus the offset in it: $14000 up is bank 5, $1C000 up bank 7
//   live    the live stretches: { at, regs, ram, stop }: the T-state at which it starts, the processor's
//           registers then (kit/spectrum/machine.js's save() names), the bytes of memory it reads that
//           it did not write itself, as [address, base64] runs, and the address at which it ends, or
//           null for one that lasts to end. On the 128 it has paging too, the value of $7FFD then, and
//           an address is a bank's number times $4000 plus the offset in it, as for the events
//   rom     { excerpt: [[address, hex], ...], about }: the ROM's bytes the live stretches run and read,
//           on the 128 at their offset in its two ROMs, ROM 0 then ROM 1; and blank, [[from, to], ...]
//           (to not included), the ROM's bytes a live stretch reads only to copy into the ROM itself,
//           where the write is lost, which the page reads as 0,
//           and which ROM they come from (its name, its file's SHA-1, the address ranges)
//   about   which tape the excerpt comes from (its file's name and SHA-256) and where it is cut
//
// SpectrumTape.player({ canvas, go, stop, status, sound, crt, data }) puts it on a page: the canvas shows
// the machine, go starts the load (and loads it again once it has ended), stop stops it and switches the
// machine back on, status counts the time, sound is the page's Sound switch (lib/sound.js) and crt its
// CRT screen switch (lib/crt.js, which the page loads too), the "🔊 Sound" and "📺 CRT screen" buttons
// every game page has.
globalThis.SpectrumTape = (function () {
  'use strict';
  // Each machine's clock, frame, line and the T-state of the screen's first pixel in its frame.
  const MODEL = {
    48: { TPS: 3.5e6, FRAME: 69888, LINE: 224, TOP: 64 * 224 },
    128: { TPS: 3546900, FRAME: 70908, LINE: 228, TOP: 63 * 228 },
  };
  const { TPS, FRAME } = MODEL[48];
  const model = (D) => MODEL[D.model === 128 ? 128 : 48];

  function unbase64(s) {
    if (typeof atob === 'function') return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
    return new Uint8Array(Buffer.from(s, 'base64'));
  }
  const unhex = (s) => Uint8Array.from(s.match(/../g) || [], (h) => parseInt(h, 16));

  // The tape's signal: the T-states, from the tape's start, at which its level turns over. The level
  // is low before the first edge. Each pulse of a block starts with an edge; a block's pause starts
  // with one that ends its last pulse, and after a millisecond the level goes low (TZX 1.20, "Pause").
  // With a cut, the tape stops there, which ends the pulse it was playing: the last edge is the cut's.
  function signal(blocks, cut = Infinity) {
    const edges = []; let t = 0, level = 0;
    const pulse = (len) => { edges.push(t); level ^= 1; t += len; };
    for (const b of blocks) {
      if (b.pilot) { for (let i = 0; i < b.pilot[1]; i++) pulse(b.pilot[0]); pulse(b.sync[0]); pulse(b.sync[1]); }
      if (b.tone) for (let i = 0; i < b.tone[1]; i++) pulse(b.tone[0]);
      if (b.pulses) for (const p of b.pulses) pulse(p);
      if (b.data) {
        const d = typeof b.data === 'string' ? unbase64(b.data) : b.data;
        for (let i = 0; i < d.length; i++) {
          const n = i === d.length - 1 ? b.last : 8;
          for (let j = 7; j > 7 - n; j--) { const len = (d[i] >> j) & 1 ? b.bits[1] : b.bits[0]; pulse(len); pulse(len); }
        }
      }
      if (b.pause) {
        edges.push(t); level ^= 1; t += 3500;
        if (level) { edges.push(t); level = 0; }
        t += (b.pause - 1) * 3500;
      }
    }
    const kept = edges.filter((e) => e < cut);
    if (cut < Infinity) kept.push(cut);            // the tape stops there, which ends the pulse it was playing
    return { edges: Float64Array.from(kept), end: Math.min(t, cut) };
  }

  // The tape's edges in the machine's T-states, from the tape's start: the TZX counts at 3.5 MHz, and
  // the 128 runs at 3.5469.
  function tapeEdges(blocks, cut, m = 48) {
    const k = MODEL[m === 128 ? 128 : 48].TPS / 3.5e6, E = signal(blocks, cut).edges;
    return k === 1 ? E : E.map((e) => Math.round(e * k));
  }

  // The events, unflattened: T-states made absolute.
  function events(D) {
    const n = D.events.length / 3, T = new Float64Array(n), A = new Int32Array(n), V = new Uint8Array(n);
    let t = D.start;
    for (let i = 0; i < n; i++) { t += D.events[3 * i]; T[i] = t; A[i] = D.events[3 * i + 1]; V[i] = D.events[3 * i + 2]; }
    return { T, A, V, n };
  }

  // The machine and its timeline. advance(t) runs it to T-state t; ula holds the ULA writes since the
  // last trim, [T-state, value], and screen() is the screen memory shown, 6,912 bytes.
  class Load {
    constructor(D, M = globalThis.SpectrumMachine) {
      this.D = D; this.M = M;
      this.is128 = D.model === 128;
      this.tape = { edges: tapeEdges(D.tape, D.cut, D.model) };
      this.ev = events(D);
      this.rom = new Uint8Array(this.is128 ? 0x8000 : 0x4000); this.ranges = [];
      for (const [a, h] of D.rom.excerpt) { const b = unhex(h); this.rom.set(b, a); this.ranges.push([a, a + b.length]); }
      for (const [f, t] of D.rom.blank || []) this.ranges.push([f, t]);   // read as 0
      this.reset();
    }
    reset() {
      const D = this.D;
      this.m = new this.M.Machine({ ram: new Uint8Array(0x10000), rom: this.rom, romRanges: this.ranges, regs: { pc: 0 },
        model: this.is128 ? 128 : 48, edNop: true });
      const m = this.m, cpu = m.cpu, inner = m.portIn.bind(m), out = m.portOut.bind(m);
      m.portIn = (port) => { const v = inner(port); return port & 1 ? v : (v & ~0x40) | (this.level(cpu.tstates) << 6); };
      m.portOut = (port, v) => { if (!(port & 1)) this.ula.push([cpu.tstates, v]); out(port, v); };
      if (this.is128) this.page(D.paging || 0);
      this.screen().set(unbase64(D.screen));
      this.T = D.start; this.ula = []; this.before = D.border;   // before: the port's value before ula's first write
      this.e = 0; this.li = 0; this.seg = null; this.edge = 0; this.done = false;
    }
    // The screen shown, as a view of its memory.
    screen() { return this.is128 ? this.m.bank(this.m.screen).subarray(0, 6912) : this.m.ram.subarray(0x4000, 0x5B00); }
    // Write $7FFD on the 128, lock or not: the state it is set to was the machine's.
    page(v) { this.m.paging &= ~0x20; this.m.page(v); }
    // A byte of memory by its address in the data: the 128's are a bank's number times $4000 plus the offset.
    poke(a, v) { if (this.is128) this.m.bank(a >> 14)[a & 0x3FFF] = v; else this.m.ram[a] = v; }
    // The tape's level at T-state t: the edges before it, counted. t only grows between resets.
    level(t) {
      t -= this.D.tapeAt;
      const E = this.tape.edges;
      if (t < 0) return 0;
      while (this.edge < E.length && E[this.edge] <= t) this.edge++;
      return this.edge & 1;
    }
    begin(s) {
      const m = this.m, cpu = m.cpu, { tstates, bus, intPending, ...regs } = s.regs;
      if (this.is128) this.page(s.paging);
      for (const [a, b64] of s.ram) {
        const b = unbase64(b64);
        if (this.is128) for (let i = 0; i < b.length; i++) this.poke(a + i, b[i]); else m.ram.set(b, a);
      }
      cpu.setRegs(regs); cpu.tstates = tstates; cpu.bus = bus; m.intPending = !!intPending;
      m.hooks = {};
      if (s.stop !== null) m.hooks[s.stop] = () => true;
      this.seg = s;
    }
    advance(t) {
      const D = this.D, m = this.m, cpu = m.cpu, ev = this.ev;
      t = Math.min(t, D.end);
      while (this.T < t) {
        if (this.seg) {
          let stopped = false;
          while (cpu.tstates < t) if (!m.step()) { stopped = true; break; }
          this.T = cpu.tstates;
          if (stopped) this.seg = null;
          continue;
        }
        const nextLive = this.li < D.live.length ? D.live[this.li].at : Infinity;
        const nextEv = this.e < ev.n ? ev.T[this.e] : Infinity;
        if (nextEv <= t && nextEv < nextLive) {
          const a = ev.A[this.e], v = ev.V[this.e];
          if (a === 0) this.ula.push([nextEv, v]); else if (a === 1) this.page(v); else this.poke(a, v);
          this.T = Math.max(this.T, nextEv); this.e++;
        } else if (nextLive <= t) {
          this.begin(D.live[this.li++]); this.T = Math.max(this.T, cpu.tstates);
        } else this.T = t;
      }
      if (this.T >= D.end) this.done = true;
    }
    // Forget the ULA writes before T-state t, keeping the value they left.
    trim(t) {
      let k = 0;
      while (k < this.ula.length && this.ula[k][0] < t) this.before = this.ula[k++][1];
      if (k) this.ula.splice(0, k);
    }
  }

  // Frame k as RGBA pixels: the screen as it stands, and the border as the ULA drew it line by line,
  // each write to the port taking effect from its T-state: on the 48K a frame of 69,888 T-states, 224
  // to a line, the screen's first pixel at T-state 14,336 (on the 128, 70,908, 228 and 14,364), and a
  // pixel half a T-state wide. border is the number of border pixels around the screen. The ULA's
  // writes must run to the frame's end.
  let RGB = null;
  function framePixels(load, k, border = 32) {
    const S = globalThis.Spectrum, { FRAME, LINE, TOP } = model(load.D), F = k * FRAME;
    RGB = RGB || S.PAL.map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));
    load.trim(F);
    let mem = load.m.ram;
    if (load.is128) { mem = load.scr || (load.scr = new Uint8Array(0x5B00)); mem.set(load.screen(), 0x4000); }
    const img = S.screenPixels(mem, { border, borderColour: load.before & 7, phase: (k >> 4) & 1 });
    const { width, height, data } = img, W = load.ula;
    let i = 0, colour = load.before & 7;
    for (let y = 0; y < height; y++) {
      const inside = y >= border && y < border + 192, row = F + TOP + (y - border) * LINE;
      for (let x = 0; x < width; x++) {
        if (inside && x === border) x += 256;
        const t = row + ((x - border) >> 1);
        while (i < W.length && W[i][0] <= t) colour = W[i++][1] & 7;
        const v = RGB[colour], o = (y * width + x) * 4;
        data[o] = v[0]; data[o + 1] = v[1]; data[o + 2] = v[2];
      }
    }
    return img;
  }

  // The sound from start to end, at rate samples a second: the tape's signal, which a 48K's speaker
  // plays too, and the speaker's own bit (bit 4 of the ULA's port) as the ROM's BASIC sets it in the
  // events, as the ROM clicks for a key. The live stretches leave the speaker alone (the builder checks).
  // Each sample is the average of the two square waves over its time, then a gentle low-pass.
  function audio(D, rate) {
    const { TPS } = model(D), n = Math.ceil((D.end - D.start) / TPS * rate), out = new Float32Array(n), step = TPS / rate;
    const add = (edges, high, amp) => {        // edges: absolute T-states at which the wave turns over
      let level = high ? 1 : -1, e = 0;
      while (e < edges.length && edges[e] <= D.start) { level = -level; e++; }
      for (let i = 0; i < n; i++) {
        const a = D.start + i * step, b = a + step;
        let acc = 0, at = a;
        while (e < edges.length && edges[e] < b) { acc += (edges[e] - at) * level; at = edges[e]; level = -level; e++; }
        out[i] += amp * (acc + (b - at) * level) / step;
      }
    };
    const tape = tapeEdges(D.tape, D.cut, D.model).map((t) => t + D.tapeAt);
    add(tape, 0, 0.3);
    const ev = events(D), speaker = []; let bit = 0;
    for (let i = 0; i < ev.n; i++) if (ev.A[i] === 0 && ((ev.V[i] >> 4) & 1) !== bit) { bit ^= 1; speaker.push(ev.T[i]); }
    add(Float64Array.from(speaker), 0, 0.3);
    let x1 = 0, y1 = 0, lp = 0;                  // a DC blocker, then a one-pole low-pass near 5 kHz
    const k = 1 - Math.exp(-2 * Math.PI * 5000 / rate);
    for (let i = 0; i < n; i++) { const y = out[i] - x1 + 0.995 * y1; x1 = out[i]; y1 = y; lp += k * (y - lp); out[i] = lp; }
    return out;
  }

  const clock = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');

  function player({ canvas, go, stop, status, sound, crt, data: D }) {
    const load = new Load(D), ctx2d = canvas.getContext('2d'), { TPS, FRAME } = model(D);
    canvas.style.imageRendering = 'pixelated';
    let raf = 0, shown = -1, ac = null, gain = null, src = null, buf = null, t0 = 0, playing = false, soundOn = false;
    const total = (D.end - D.start) / TPS;
    const paint = (k) => {
      const img = framePixels(load, k);
      if (canvas.width !== img.width) canvas.width = img.width;
      if (canvas.height !== img.height) canvas.height = img.height;
      const id = ctx2d.createImageData(img.width, img.height); id.data.set(img.data); ctx2d.putImageData(id, 0, 0);
      shown = k;
    };
    // The time into the load, in seconds: the sound's own clock while it plays, so the pictures keep step.
    const now = () => ac && src ? ac.currentTime - t0 - (ac.outputLatency || ac.baseLatency || 0) : (performance.now() - t0) / 1000;
    const say = (s) => { if (status) status.textContent = s; };
    const tick = () => {
      const T = D.start + Math.max(0, now()) * TPS, k = Math.floor(T / FRAME) - 1;
      if (k > shown) {
        try { load.advance((k + 1) * FRAME); } catch (e) { halt(); say('The machine stopped: ' + e.message); return; }
        paint(k);
      }
      if (load.done) { halt(); say('Loaded to the cut: ' + clock(total) + '.'); if (go) go.textContent = 'Load it again'; return; }
      say(clock(Math.max(0, T - D.start) / TPS) + ' of ' + clock(total));
      raf = requestAnimationFrame(tick);
    };
    const halt = () => { cancelAnimationFrame(raf); raf = 0; playing = false; if (src) { try { src.stop(); } catch (e) { /* already ended */ } src = null; } };
    const reset = () => { halt(); load.reset(); paint(Math.floor(D.start / FRAME)); say(''); if (go) go.textContent = 'Load'; };
    // The sound from `at` seconds into the load, starting a tenth of a second from now, after which
    // its clock is the load's: at Load, or when the switch is turned on during one. Called inside
    // the viewer's click, where a browser lets a page start sound.
    const listen = (at) => {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AC || !soundOn) return;
      try {
        ac = ac || new AC(); gain = gain || ac.createGain(); gain.connect(ac.destination); gain.gain.value = 1;
        if (ac.state === 'suspended') ac.resume();
        if (!buf) { const pcm = audio(D, ac.sampleRate); buf = ac.createBuffer(1, pcm.length, ac.sampleRate); buf.getChannelData(0).set(pcm); }
        const s = ac.createBufferSource(), when = ac.currentTime + 0.1;
        s.buffer = buf; s.connect(gain); s.start(when, at);
        src = s; t0 = when - at;
      } catch (e) { src = null; }
    };
    const start = () => {
      halt(); load.reset(); shown = -1; playing = true;
      listen(0);
      if (!src) t0 = performance.now() + 100;
      raf = requestAnimationFrame(tick);
    };
    if (go) go.addEventListener('click', start);
    if (stop) stop.addEventListener('click', reset);
    // the switch starts on, unlike other demonstrations' (Sound.attach's on, site/lib/sound.js): the load
    // is there to be heard, and is silent until the viewer presses Load
    if (sound && globalThis.Sound) soundOn = Sound.attach(sound, (on) => {
      soundOn = on;
      if (gain) gain.gain.value = on ? 1 : 0;
      if (on && playing && !src) {           // a load already under way, so far in silence
        listen(Math.max(0, now()) + 0.1);
      }
      return true;
    }, { widget: true, on: true }).on;
    if (crt && globalThis.CRT) CRT.attach(canvas, { button: crt });   // before the first frame, which it then draws
    reset();
    return { start, reset, load, seconds: total };
  }

  return { TPS, FRAME, MODEL, model, signal, tapeEdges, events, Load, framePixels, audio, player, unbase64 };
})();
