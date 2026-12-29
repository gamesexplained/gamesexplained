// Shared C64 rendering helpers for game pages. No dependencies. Exposes C64 (window.C64 on a
// page; globalThis.C64 in node or JavaScriptCore, where kit/c64/frame.py tests renderFrame).
// Data comes from the game's listing.json (every byte the game uses) via C64.load().
globalThis.C64 = (function () {
  const PAL = ['#000000', '#ffffff', '#813338', '#75cec8', '#8e3c97', '#56ac4d', '#2e2c9b', '#edf171',
               '#8e5029', '#553800', '#c46c71', '#4a4a4a', '#7b7b7b', '#a9ff9f', '#706deb', '#b2b2b2'];

  // Listings fetched so far, by URL: a page whose widgets load the same listing fetches and
  // parses it once. Each call still gets ram and has of its own, which a widget may change; the
  // listing object is shared, and nothing should change it.
  const listings = new Map();
  // A listing the build embedded in the page (kit/scripts/build.py, embed_listings), for a game
  // whose listing the site withholds: the pieces of it the page names, in <script
  // type="application/json" data-listing="url">. Before the build fills it in the tag holds only
  // the list of pieces, and is passed over. Every other listing is fetched whole, one file the
  // browser caches for all of a game's tabs.
  function embedded(url) {
    if (typeof document === 'undefined') return null;
    for (const s of document.querySelectorAll('script[type="application/json"][data-listing]'))
      if (s.getAttribute('data-listing') === url) { const L = JSON.parse(s.textContent); return Array.isArray(L) ? null : L; }
    return null;
  }
  function fetched(url) {
    return fetch(url).then(r => { if (r.ok === false) throw new Error(url + ': ' + r.status); return r.json(); })
      .catch(e => { globalThis.loadFailed?.(); throw e; });   // the page's load-late text shows (kit/scripts/build.py, LOAD_FAILED)
  }
  // A page of a withheld game opened with ?listing-reads in its address gets the whole listing
  // behind its pieces, with what it reads checked against them (listing-reads.js).
  const READS = typeof document !== 'undefined' && document.currentScript && /[?&]listing-reads(?:[=&]|$)/.test(location.search)
    ? new URL('listing-reads.js', document.currentScript.src).href : null;
  let reads;
  function watched(url, got) {
    if (!READS || !embedded(url)) return got;
    reads = reads || (globalThis.ListingReads ? Promise.resolve() : new Promise((ok, no) => {
      const s = document.createElement('script'); s.src = READS; s.onload = ok; s.onerror = no; document.head.appendChild(s); }));
    return reads.then(() => ListingReads.watch(url, got));
  }
  // Text a widget writes into a canvas stays in the font it was drawn in. A listing in the page,
  // or one the browser has cached, is in hand before the page's fonts have loaded, so a listing
  // is handed over when they have, or after three seconds if they never do.
  function fontsIn() {
    if (typeof document === 'undefined' || !document.fonts || !document.body) return Promise.resolve();
    void document.body.offsetHeight;          // lays the page out, which asks for its fonts
    return Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 3000))]);
  }
  // Rebuild a 64 KB image from listing.json records. Bytes the game does not use stay 0 and has[a] is false.
  async function load(url) {
    url = url || 'listing.json';
    if (!listings.has(url))
      listings.set(url, Promise.all([embedded(url) || fetched(url), fontsIn()]).then(([L]) => L)
        .catch(e => { listings.delete(url); throw e; }));
    const L = await listings.get(url);
    const ram = new Uint8Array(0x10000), has = new Uint8Array(0x10000);
    for (const r of L.records) {
      if (!r.b) continue;
      for (let i = 0; i < r.b.length; i++) { ram[r.a + i] = r.b[i]; has[r.a + i] = 1; }
    }
    const names = new Map(L.records.filter(r => r.l).map(r => [r.a, r.l]));
    const byName = new Map(L.records.filter(r => r.l).map(r => [r.l, r.a]));
    return watched(url, { ram, has, names, byName, listing: L,
             bytes: (a, n) => ram.subarray(a, a + n),
             sym: n => { if (!byName.has(n)) throw new Error('no symbol ' + n); return byName.get(n); } });
  }

  // One 8x8 glyph from an 8-byte-per-glyph character set at charset[code*8..].
  function drawGlyph(ctx, charset, code, px, py, s, colour, bg) {
    const o = code * 8;
    if (bg) { ctx.fillStyle = bg; ctx.fillRect(px, py, 8 * s, 8 * s); }
    ctx.fillStyle = colour;
    for (let y = 0; y < 8; y++) {
      const row = charset[o + y];
      for (let x = 0; x < 8; x++) if (row & (0x80 >> x)) ctx.fillRect(px + x * s, py + y * s, s, s);
    }
  }

  // Multicolour glyph: 4x8 double-width pixels, colours [bg, d022, d023, cell colour & 7].
  function drawGlyphMC(ctx, charset, code, px, py, s, cols) {
    const o = code * 8;
    for (let y = 0; y < 8; y++) {
      const row = charset[o + y];
      for (let x = 0; x < 4; x++) {
        const v = (row >> (6 - 2 * x)) & 3;
        if (!v && !cols[0]) continue;
        ctx.fillStyle = cols[v]; ctx.fillRect(px + x * 2 * s, py + y * s, 2 * s, s);
      }
    }
  }

  // A whole 40x25 text screen: screen codes, colour nibbles, charset, background colour index.
  function drawScreen(ctx, { screen, colour, charset, s = 2, bg = 6, cols = 40, rows = 25, invertHi = true }) {
    ctx.fillStyle = PAL[bg & 15]; ctx.fillRect(0, 0, cols * 8 * s, rows * 8 * s);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      drawGlyph(ctx, charset, screen[i], c * 8 * s, r * 8 * s, s, PAL[colour ? colour[i] & 15 : 1]);
    }
  }

  // A 24x21 hires sprite from 63 bytes.
  function drawSprite(ctx, data, px, py, s, colour, expandX = 1, expandY = 1) {
    ctx.fillStyle = colour;
    for (let y = 0; y < 21; y++) for (let bx = 0; bx < 3; bx++) {
      const row = data[y * 3 + bx];
      for (let x = 0; x < 8; x++) if (row & (0x80 >> x))
        ctx.fillRect(px + (bx * 8 + x) * s * expandX, py + y * s * expandY, s * expandX, s * expandY);
    }
  }

  // A 24x21 multicolour sprite from 63 bytes: each pair of bits is one double-wide pixel, %01 the
  // first shared colour ($D025), %10 the sprite's own ($D027 + n), %11 the second shared ($D026),
  // %00 transparent. Colours are CSS strings (PAL[n]).
  function drawSpriteMC(ctx, data, px, py, s, colour, mc1, mc2, expandX = 1, expandY = 1) {
    const cols = [null, mc1, colour, mc2];
    for (let y = 0; y < 21; y++) for (let bx = 0; bx < 3; bx++) {
      const row = data[y * 3 + bx];
      for (let x = 0; x < 4; x++) {
        const c = cols[(row >> (6 - 2 * x)) & 3];
        if (!c) continue;
        ctx.fillStyle = c;
        ctx.fillRect(px + (bx * 8 + 2 * x) * s * expandX, py + y * s * expandY, 2 * s * expandX, s * expandY);
      }
    }
  }

  // A grid of every glyph in a charset, n glyphs, `per` per row.
  function drawCharset(ctx, charset, n = 256, per = 32, s = 2, colour = PAL[1], bg = PAL[6]) {
    for (let i = 0; i < n; i++) drawGlyph(ctx, charset, i, (i % per) * 9 * s, Math.floor(i / per) * 9 * s, s, colour, bg);
  }

  // Sized canvas with crisp pixels.
  function canvas(el, w, h) {
    el.width = w; el.height = h; el.style.imageRendering = 'pixelated';
    const ctx = el.getContext('2d'); ctx.imageSmoothingEnabled = false; return ctx;
  }

  const bytes64 = s => typeof s === 'string' ? Uint8Array.from(atob(s), c => c.charCodeAt(0)) : Uint8Array.from(s);

  // One frame recorded by kit/c64/frame.py, drawn line by line and cycle by cycle with the state
  // in force when the beam got there: the video chip's registers, CIA 2's port A (the video bank)
  // and the sprite pointers as the frame began and at every write, and memory as it began.
  //   F.vic     the 47 registers $D000-$D02E        F.cia2    [$DD00, $DD02]
  //   F.writes  [[line, cycle, address, value, stored], ...] in the order they happened: value is
  //             as the chip reads it back, which the drawing uses; stored, what the game stored
  //             (frame.py; null where it could not tell; absent from a Play page's), is not read
  //             here. The address is a register,
  //             $DD00 or $DD02, RAM (a sprite pointer; on a Play page any byte the chip
  //             reads), RAM under the chips, $D000-$DFFF, as $20000 plus its address (which a
  //             game that shows bank 3 can draw in), or colour RAM as $1D800 plus its index;
  //             cycle 1 is the one in which the
  //             raster line steps, and a write in cycle c shows from the picture's 8-pixel
  //             column c - 13
  //   F.ram     RAM as the frame began, as base64 regions [{a, b}]: all 64 KB, or the bytes
  //             the drawing reads (kit/c64/frame.py trim)   F.colour  the 1024 colour nibbles
  //   F.charrom the 4 KB character ROM, when a band shows it: kit/c64/frame.py supplies it for
  //             its own checks, and a page never embeds it
  //   F.ultimax the 4 KB an Ultimax cartridge (GAME held low, EXROM not: Commodore's MAX
  //             Machine games) shows the video chip at $3000-$3FFF of every bank, the top of its
  //             ROM ($F000-$FFFF to the processor); frame.py records it, and a page may embed
  //             it, being the game's own. Where the character ROM shows the chip in this
  //             configuration has not been measured: the rule above is kept for it
  // Modelled: character, bitmap and extended colour modes, multicolour, both scrolls, 24/25 rows
  // and 38/40 columns with the border flip-flops (so an opened border stays open), bad lines,
  // among them one that a write to $D011 starts late in its line (VSP: every row after it starts
  // as many places further on as the line had fetch cycles left), the idle pattern, and sprites
  // with expansion, multicolour, priority and reuse within the frame. The frame is run twice and
  // the second drawn, so that what crosses the frame boundary (the border, a sprite) is as the
  // steady state leaves it. Not followed to the pixel: the few pixels after a mid-line change of
  // a mode bit or the scroll, and the grey pixel VICE draws where a colour register changes.
  // Not modelled: sprite collisions (collide.js works them out); the characters on a late bad
  // line and on the lines after it up to the next bad line, which the chip shows from the row's
  // first character on, starting where its display came on, and this draws each in its own
  // column (VSP games hide those lines in the top border, where it does not matter); and a bad
  // line condition that comes and goes before cycle 14, which turns the display on in VICE.
  // For a live display (a Play page) three more fields save the work of a recording:
  //   F.mem     a 64 KB Uint8Array used in place of F.ram     F.colourMem  1024 bytes, for F.colour
  //             (both as the frame began, with the changes after in F.writes: videoMemory below)
  //   F.keep    an object kept from frame to frame: the chip's state carries over from the last
  //             call, so the frame is run once, not twice. A keep with no state yet runs it twice;
  //             a caller that runs frames it does not draw deletes F.keep.S, or the state is stale
  // Returns {w, h, px, x0, line0, reads, romReads}: px holds w * h colour indices of VICE's
  // visible area (PAL raster lines 16-287, NTSC 28-262 and 0-11; sprite X -8 to 375); reads marks each RAM address the
  // drawing read.
  function renderFrame(F) {
    const LINES = F.lines || 312, CYC = F.cycles || 63;
    // the PAL chip (6569: 312 lines of 63 cycles) or the NTSC one (6567R8: 263 lines of 65); VICE
    // shows 272 lines from 16 on PAL and 247 from 28 on NTSC, the last of them lines 0-11 of the
    // next frame, drawn here from this one's
    const NTSC = LINES === 263 && CYC === 65;
    if (!NTSC && (LINES !== 312 || CYC !== 63))
      throw new Error('renderFrame models the PAL chip (312 lines of 63 cycles) and the NTSC 6567R8 (263 of 65)');
    const W = 384, H = NTSC ? 247 : 272, LINE0 = NTSC ? 28 : 16, X0 = -8, SPR0 = NTSC ? 60 : 58;
    // VICE's NTSC frame begins where its picture ends, at line 12 (frame.py records it as
    // capture.frame_ended_on_line): the registers in F.vic are those at that line, and the writes
    // on lines 0-11 come at the end of the frame, so the lines are run from there round
    const FIRST = NTSC ? ((F.capture && F.capture.frame_ended_on_line) || 12) : 0;
    let start = F.mem;
    if (!start) { start = new Uint8Array(0x10000); for (const r of F.ram) start.set(bytes64(r.b), r.a); }
    const colour = F.colourMem || bytes64(F.colour), rom = F.charrom ? bytes64(F.charrom) : null;
    const ult = F.ultimax ? bytes64(F.ultimax) : null;
    const K = F.keep || null;
    const px = K ? (K.px = K.px || new Uint8Array(W * H)) : new Uint8Array(W * H);
    const reads = K ? (K.reads = K.reads || new Uint8Array(0x10000)) : new Uint8Array(0x10000);
    let romReads = 0;
    const byLine = [];
    for (const w of F.writes) (byLine[w[0]] = byLine[w[0]] || []).push(w);
    // in cycle order within each line: a Play page logs a memory change after the register writes
    // made since the clock last moved (videoMemory), though it was made before them
    for (const ws of byLine) if (ws) ws.sort((a, b) => a[1] - b[1]);
    // what the chip keeps between lines, and between the two runs of the frame
    const settled = !!(K && K.S);              // a keep's first frame is run twice, as without one
    const S = settled ? K.S : { vcbase: 0, vc: 0, rc: 0, display: false, den30: false, vborder: true, mborder: true,
      spr: [0, 1, 2, 3, 4, 5, 6, 7].map(() => ({ dma: false, on: false, mcbase: 0, mc: 0, ff: true,
        row: [0, 0, 0], rowOn: false, next: [0, 0, 0], nextOn: false })),
      seq: { byte: 0, code: 0, cc: 0, idx: 8 } };   // the graphics shift register
    if (K) K.S = S;
    for (let pass = settled ? 1 : 0; pass < 2; pass++) {
      const draw = pass === 1;
      const R = F.vic.slice(), mem = start.slice(), col = colour.slice();
      let pra = F.cia2[0], ddra = F.cia2[1];
      // the mode bits reach the chip later than a colour does: $D011's extended colour and bitmap
      // bits and $D016's X scroll a cycle later, $D016's multicolour bit half a cycle (measured
      // against VICE)
      let lag11 = R[0x11], lag16 = R[0x16];
      const buf = new Uint8Array(40), cbuf = new Uint8Array(40);
      const gfx = new Uint8Array(40), gcode = new Uint8Array(40), gcol = new Uint8Array(40);
      const vmem = a => {                       // the video chip's view: 14 bits within its bank
        const bank = 3 - ((pra | ~ddra) & 3);
        a &= 0x3FFF;
        if (ult && a >= 0x3000) return ult[a & 0xFFF];
        if ((bank & 1) === 0 && a >= 0x1000 && a < 0x2000) { romReads++; return rom ? rom[a & 0xFFF] : 0; }
        const x = bank << 14 | a;
        reads[x] = 1;
        return mem[x];
      };
      for (let yi = 0; yi < LINES; yi++) {
        const y = (yi + FIRST) % LINES, ws = byLine[y] || [];
        let wi = 0, badline = false, slot = -1, gn = 0;
        const vis = y >= LINE0 ? y - LINE0 : y + LINES - LINE0;
        const out = vis < H ? vis * W : -1;
        if (y === 0) { S.vcbase = 0; S.den30 = false; }
        for (let c = 1; c <= CYC; c++) {
          // the chip's half of cycle c, before the processor's write in it
          const m11 = lag11, m16 = lag16;
          lag11 = R[0x11]; lag16 = R[0x16];
          if (y === 0x30 && (R[0x11] & 0x10)) S.den30 = true;
          if (c === 14) {
            badline = y >= 0x30 && y <= 0xF7 && (y & 7) === (R[0x11] & 7) && S.den30;
            S.vc = S.vcbase;
            if (badline) { S.rc = 0; S.display = true; }
          }
          // a bad line condition that arises after cycle 14 (VSP: $D011's Y scroll made to match the
          // line late) turns on the display state there, without reloading VC or resetting RC; the
          // g-accesses left in the line still count VC up, and cycle 58 makes that count VCBASE
          if (c > 14 && c <= 55 && !badline && y >= 0x30 && y <= 0xF7 && (y & 7) === (m11 & 7) && S.den30) {
            badline = true; S.display = true;
          }
          for (let n = 0; n < 8; n++) {
            const s = S.spr[n], ye = R[0x17] >> n & 1;
            if (!ye) s.ff = true;
            if (c === 15 && s.dma && s.ff) s.mcbase += 2;
            if (c === 16 && s.dma) {
              if (s.ff) s.mcbase += 1;
              if (s.mcbase >= 63) { s.dma = false; s.on = false; }
            }
            if (c === 55 && ye) s.ff = !s.ff;
            if ((c === 55 || c === 56) && !s.dma && (R[0x15] >> n & 1) && R[2 * n + 1] === (y & 0xFF)) {
              s.dma = true; s.mcbase = 0; if (ye) s.ff = false;
            }
            if (c === 58) { s.mc = s.mcbase; if (s.dma && R[2 * n + 1] === (y & 0xFF)) s.on = true; }
            // pointer and data: sprites 0-2 at the end of this line, 3-7 early in the next
            if (c === (n < 3 ? SPR0 + 2 * n : 2 * n - 5)) {
              const sp = n < 3 ? 'next' : 'row';
              if (s.dma) {
                const ptr = vmem((R[0x18] >> 4) * 0x400 + 0x3F8 + n) * 64;
                for (let i = 0; i < 3; i++) s[sp][i] = vmem(ptr + ((s.mc + i) & 63));
                s.mc += 3;
              }
              if (n < 3) s.nextOn = s.dma && s.on; else s.rowOn = s.dma && s.on;
            }
          }
          if (c >= 15 && c <= 54 && badline) {
            const i = c - 15;
            buf[i] = vmem((R[0x18] >> 4) * 0x400 + ((S.vc + i) & 0x3FF));
            cbuf[i] = col[(S.vc + i) & 0x3FF] & 15;
          }
          if (c >= 16 && c <= 55) {
            const i = c - 16, ecm = m11 & 0x40, bmm = m11 & 0x20;
            if (S.display) {
              const vci = (S.vc + i) & 0x3FF;
              gfx[i] = bmm ? vmem((R[0x18] & 0x08) << 10 | vci << 3 | S.rc)
                : vmem((R[0x18] & 0x0E) << 10 | (ecm ? buf[i] & 0x3F : buf[i]) << 3 | S.rc);
              gcode[i] = buf[i]; gcol[i] = cbuf[i]; gn++;
            } else {
              gfx[i] = vmem(ecm ? 0x39FF : 0x3FFF); gcode[i] = 0; gcol[i] = 0;
            }
          }
          if (c === 58) {
            if (S.rc === 7) { S.vcbase = (S.vc + gn) & 0x3FF; if (!badline) S.display = false; }
            if (S.display) S.rc = (S.rc + 1) & 7;
          }
          if (c === CYC) {
            const rsel = R[0x11] & 8;
            if (y === (rsel ? 251 : 247)) S.vborder = true;
            if (y === (rsel ? 51 : 55) && (R[0x11] & 0x10)) S.vborder = false;
            for (let n = 0; n < 3; n++) { const s = S.spr[n]; s.row = s.next.slice(); s.rowOn = s.nextOn; }
          }
          // the picture's 8-pixel column c - 14, with the state before this cycle's write
          const k = c - 14;
          if (k >= 0 && k < W / 8) {
            const csel = R[0x16] & 8, rsel = R[0x11] & 8, left = csel ? 24 : 31, right = csel ? 344 : 335;
            const ecm = m11 & 0x40, bmm = m11 & 0x20, q = S.seq;
            for (let p = 0; p < 8; p++) {
              const mcm = (p < 4 ? m16 : R[0x16]) & 0x10, xs = m16 & 7;
              const x = 8 * k + p, X = x + X0;
              // each 8-pixel slot delivers its own column's byte (column i in the slot at X = 24 + 8i)
              // to the shift register at the pixel whose low three bits equal the X scroll, once;
              // a slot whose moment a scroll change skips loses its column, and after eight pixels
              // without a load the register shows background
              const col = (X >> 3) - 3;
              if (col >= 0 && col < 40 && col !== slot && (X & 7) === xs) {
                q.byte = gfx[col]; q.code = gcode[col]; q.cc = gcol[col]; q.idx = 0; slot = col;
              }
              const bit = q.idx, d = bit < 8 ? q.byte : 0;
              q.idx++;
              if (X === right) S.mborder = true;
              if (X === left) {
                if (y === (rsel ? 251 : 247)) S.vborder = true;
                if (y === (rsel ? 51 : 55) && (R[0x11] & 0x10)) S.vborder = false;
                if (!S.vborder) S.mborder = false;
              }
              if (!draw || out < 0) continue;
              if (S.mborder) { px[out + x] = R[0x20] & 15; continue; }
              // the graphics
              const code = q.code, cc = q.cc, pair = bit < 8 ? d >> (6 - (bit & 6)) & 3 : 0;
              const on = bit < 8 ? d >> (7 - bit) & 1 : 0;
              let g, fg;
              if (!bmm && !mcm) {
                fg = !!on; g = on ? cc : ecm ? R[0x21 + (code >> 6)] & 15 : R[0x21] & 15;
              } else if (!bmm) {
                if (cc & 8) { fg = pair >= 2; g = [R[0x21] & 15, R[0x22] & 15, R[0x23] & 15, cc & 7][pair]; }
                else { fg = !!on; g = on ? cc & 7 : R[0x21] & 15; }
              } else if (!mcm) { fg = !!on; g = on ? code >> 4 : code & 15; }
              else { fg = pair >= 2; g = [R[0x21] & 15, code >> 4, code & 15, cc][pair]; }
              if (ecm && (bmm || mcm)) g = 0;             // the invalid modes show black
              // the sprites: the lowest number in front, behind the graphics where $D01B says
              let sc = -1, sn = -1;
              for (let n = 0; n < 8 && sc < 0; n++) {
                const s = S.spr[n];
                if (!s.rowOn) continue;
                const sx = R[2 * n] | (R[0x10] >> n & 1) << 8, xe = R[0x1D] >> n & 1;
                if (sx >= 504) continue;
                const dx = ((X - sx) % 504 + 504) % 504;
                if (dx >= (xe ? 48 : 24)) continue;
                const b = xe ? dx >> 1 : dx, byte = s.row[b >> 3];
                if (R[0x1C] >> n & 1) {
                  const q = byte >> (6 - (b & 6)) & 3;
                  if (q) { sc = q === 1 ? R[0x25] & 15 : q === 2 ? R[0x27 + n] & 15 : R[0x26] & 15; sn = n; }
                } else if (byte >> (7 - (b & 7)) & 1) { sc = R[0x27 + n] & 15; sn = n; }
              }
              px[out + x] = sc >= 0 && !(fg && (R[0x1B] >> sn & 1)) ? sc : g;
            }
          }
          // the processor's half: this cycle's writes
          while (wi < ws.length && ws[wi][1] <= c) {
            const [, , a, v] = ws[wi++];
            if (a >= 0xD000 && a <= 0xD02E) R[a - 0xD000] = v;
            else if (a === 0xDD00) pra = v;
            else if (a === 0xDD02) ddra = v;
            else if (a >= 0x20000) mem[a - 0x20000] = v;
            else if (a >= 0x1D800) col[a - 0x1D800] = v;
            else mem[a] = v;
          }
        }
      }
    }
    return { w: W, h: H, px, x0: X0, line0: LINE0, reads, romReads };
  }

  // A Play page's memory for renderFrame. The page runs the game on chips of its own, on a clock,
  // and draws each whole frame once it has run; the video chip reads memory as the beam meets it.
  // So a frame is drawn over memory as it began, with each later change applied where the game made
  // it: a change made after the beam has passed shows in the next frame, one made before it in this
  // one. Drawn over memory as it stood at either end of the frame instead, a game that moves text a
  // character in memory and a pixel in the fine scroll, or that fills a row just before the beam
  // reaches it, shows the text a character out for a frame. The page's port writes the game's
  // memory directly, so the changes are found by comparison:
  //   const vm = videoMemory(M, colour, o)   M the game's 64 KB, colour its 1024 colour nibbles;
  //       o.keep    the object the page gives renderFrame as F.keep: only the bytes the chip has
  //                 read in the frames drawn so far are compared at every line, and a change to
  //                 any other shows from the next frame on. Without it all 64 KB are compared,
  //                 which costs a node test nothing it notices and a page too much
  //       o.frames  how many frames' copies are kept at once (2)
  //       o.lines, o.cycles   PAL's 312 of 63 unless NTSC's 263 of 65 are given
  //   vm.at(t, writes)         each time the clock moves: t the clock in cycles from the first
  //                            frame's first cycle, writes the list of the frame the clock was in
  //                            before it moved. Once the clock has left the line it stood on, the
  //                            memory is compared with what was last seen, and each change goes in
  //                            writes where the clock stood before it moved: the port runs a stretch
  //                            of code at once and then moves the clock by its cost, so that is where
  //                            the code ran. Every bank is compared, not only the one on show: a game
  //                            that changes banks within the frame writes the next band's memory
  //                            while another band's is shown, and a change found only once its bank
  //                            is on show again would be logged after the beam has drawn it (a
  //                            bank given after writes, as the first pages give it, is not used)
  //   vm.begin()               on the first cycle of each frame, after at(): {mem, colour}, copies
  //                            of both as the frame begins, for F.mem and F.colourMem
  function videoMemory(M, colour, o = {}) {
    const n = o.frames || 2, cycles = o.cycles || 63, frame = (o.lines || 312) * cycles;
    const seen = M.slice(), seenC = colour.slice(), ring = [];
    for (let i = 0; i < n; i++) ring.push({ mem: new Uint8Array(0x10000), colour: new Uint8Array(0x400) });
    // compared four bytes at a time
    const words = a => a.byteOffset % 4 ? null : new Uint32Array(a.buffer, a.byteOffset, a.length >> 2);
    const live = words(M), was = words(seen), liveC = words(colour), wasC = words(seenC);
    if (!live || !liveC) throw new Error('videoMemory needs memory that starts on a multiple of 4 bytes');
    let k = 0, last = -1, watch = null;
    // each byte of word x that differs, logged at [line, cycle] as address to + its index and taken as
    // seen; RAM under the chips as $20000 plus its address, so that renderFrame does not take a byte
    // a game draws at $D000-$D02E, $DD00 or $DD02 in bank 3 for a write to the chip's register
    function log(a, b, x, writes, line, cycle, to) {
      for (let j = x * 4; j < x * 4 + 4; j++) if (a[j] !== b[j]) {
        b[j] = a[j];
        writes.push([line, cycle, to === 0 && j >= 0xD000 && j < 0xE000 ? 0x20000 + j : to + j, a[j]]);
      }
    }
    function at(t, writes) {
      const t0 = last;
      last = t;
      if (t0 < 0 || Math.floor(t0 / cycles) === Math.floor(t / cycles)) return;
      const line = Math.floor((t0 % frame) / cycles), cycle = t0 % cycles + 1;
      if (watch) {
        for (let i = 0; i < watch.length; i++) {
          const x = watch[i];
          if (live[x] !== was[x]) log(M, seen, x, writes, line, cycle, 0);
        }
      } else {
        for (let x = 0; x < 0x4000; x++) if (live[x] !== was[x]) log(M, seen, x, writes, line, cycle, 0);
      }
      for (let x = 0; x < 0x100; x++) if (liveC[x] !== wasC[x]) log(colour, seenC, x, writes, line, cycle, 0x1D800);
    }
    function begin() {
      const f = ring[k = (k + 1) % n];
      f.mem.set(M); f.colour.set(colour); seen.set(M); seenC.set(colour);
      const r = o.keep && o.keep.reads;
      if (r) {
        const R = words(r), w = [];
        for (let x = 0; x < 0x4000; x++) if (R[x]) w.push(x);
        watch = Int32Array.from(w);
      }
      return f;
    }
    return { at, begin };
  }

  // A recorded frame drawn into a canvas with PAL, s pixels a pixel.
  function drawFrame(el, F, s = 1) {
    const r = renderFrame(F), ctx = canvas(el, r.w * s, r.h * s);
    const img = ctx.createImageData(r.w * s, r.h * s), rgb = PAL.map(h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16)));
    for (let y = 0; y < r.h * s; y++) for (let x = 0; x < r.w * s; x++) {
      const c = rgb[r.px[(y / s | 0) * r.w + (x / s | 0)]], o = (y * r.w * s + x) * 4;
      img.data[o] = c[0]; img.data[o + 1] = c[1]; img.data[o + 2] = c[2]; img.data[o + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return r;
  }

  const hex = (n, w = 4) => '$' + n.toString(16).toUpperCase().padStart(w, '0');
  return { PAL, load, drawGlyph, drawGlyphMC, drawScreen, drawSprite, drawSpriteMC, drawCharset, canvas, hex,
           renderFrame, drawFrame, videoMemory };
})();
