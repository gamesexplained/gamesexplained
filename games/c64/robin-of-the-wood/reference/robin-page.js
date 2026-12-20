'use strict';
// Robin of the Wood's pages: the game's own code run on the listing's bytes. Two ways:
//
// - RW.machine(L) starts the game in a whole machine (lib/c64-machine.js), from its first
//   instruction at $4000 to the title menu, presses 4 and runs until the play loop at $8E90 has
//   begun, so a widget shows what the game itself draws, sprites, sound and all, and the
//   scenes below set the stage with the game's own bytes and let it run.
// - RW.draw(L) calls the screen routines alone on the processor (lib/cpu6502.js): screen_setup
//   at $8D31 once, then draw_screen at $918F for each screen asked for, and RW.pixels turns the
//   bitmap at $2000, the screen matrix at $0400 and colour RAM into the colours the video chip
//   shows. That is quick enough for all 320 screens of the map.
//
// A page loads lib/cpu6502.js, lib/sid.js, lib/c64.js, lib/c64-machine.js and lib/c64-screen.js
// before this file. In node, test_scenes.js loads it with kit/c64/machine.js.
(function (root) {
  const RW = {};
  const word = (ram, a) => ram[a] | ram[a + 1] << 8;
  RW.word = word;

  // ---- the whole machine ------------------------------------------------------------------
  // The listing's bytes are the game as it stood in play, and the game writes into its own code as
  // it runs: an operand it fills before it reads, a table pointer it steps on as it builds a table at
  // start-up. A start from $4000 on those bytes would build its tables from where the last run left
  // them (the hedgehog's row, one row too low), so the machine first puts back these 86 bytes as
  // they were at the hand-over to $4000, address: bytes. Every other byte of $4000-$CFFF is the same
  // in both.
  RW.HANDOVER = '4020:00 4110:00 419D:BBBB 4225:00 4236:BBBB 42EF:BB 4306:BB 439E:00 43A4:2F ' +
    '8CC2:00000000000000000000 8CFE:BB 90A8:BBBB 90EE:BB 92D9:BB 9311:00 937E:0B 9380:0C 9382:2B ' +
    '9384:2C 9387:0B 9389:0C 938B:2B 938D:2C 95CE:BB 95DA:BBBB 9684:BB 9695:BB 969B:BB 98C6:BBBB ' +
    '9A02:BBBB A12C:07A3 A147:07A3 A169:00 A679:0900 A7D4:00 A91F:00 AA7D:00 B0B1:3419 B0B9:B419 ' +
    'B0C1:341A B285:BB B377:00 B379:00 B408:BB B44B:BBBB B483:BB B489:BB B499:BB B5A7:BB B5D4:BB ' +
    'B80A:BB B897:BB B947:BB BC50:BB BC71:BB BC84:BB BCBF:BB BCE1:BBBB C047:00 C312:BB C337:BB ' +
    'C3C7:BB C403:BB';
  // The game from $4000: the title menu ($A8A0) waits for a key, 4 starts a game, and the play
  // loop's first pass ($8E90) comes once the first screen has been wiped in.
  RW.machine = function (L, Machine) {
    Machine = Machine || root.C64Machine.Machine;
    const ram = L.ram.slice();
    for (const w of RW.HANDOVER.split(' ')) {
      const [a, b] = w.split(':');
      for (let i = 0; i < b.length; i += 2) ram[parseInt(a, 16) + i / 2] = parseInt(b.substr(i, 2), 16);
    }
    const m = new Machine({ ram, pc: 0x4000, port: { dir: 0x2F, data: 0x37 }, cia: true });
    m.cpu.sp = 0xFF;
    let menu = -1, playing = false;
    m.hooks[0xA8A0] = () => { menu = m.frames; return false; };
    m.hooks[0x8E90] = () => { playing = true; return false; };
    for (let f = 0; f < 2000 && (menu < 0 || m.frames < menu + 60); f++) m.runFrames(1);
    m.press('4'); m.runFrames(4); m.release('4');
    for (let f = 0; f < 3000 && !playing; f++) m.runFrames(1);
    delete m.hooks[0xA8A0]; delete m.hooks[0x8E90];
    if (!playing) throw new Error('the game did not reach its play loop');
    return m;
  };

  // Robin put on a screen of the map at x, y of the play area, the way a step over an edge puts
  // him there: the map column $87 and row $88, his place $75/$76 and the step's own copies of it
  // $8C/$8D, then $8F, which the play loop's redraw_if_asked ($8F01) answers with draw_screen.
  // Runs until the new screen is up and the loop is going again.
  RW.goto = function (m, row, col, x = 0x50, y = 0x42) {
    const r = m.ram;
    r[0x87] = col; r[0x88] = row; r[0x75] = x; r[0x76] = y; r[0x8C] = x; r[0x8D] = y;
    let drawn = false;
    m.hooks[0x8F0D] = () => { drawn = true; return false; };      // after draw_screen returns
    r[0x8F] = 1;
    for (let f = 0; f < 1500 && !drawn; f++) m.runFrames(1);
    delete m.hooks[0x8F0D];
    m.runFrames(2);
    return drawn;
  };

  // One of the game's routines run in the machine between two frames, as if it took no time: the
  // registers, the stack pointer and the cycle count are put back after it, so the game goes on
  // where it was. For the routines that draw what a scene has just poked in (the carried list,
  // the weapon panel).
  RW.call = function (m, addr) {
    const c = m.cpu, keep = { pc: c.pc, a: c.a, x: c.x, y: c.y, p: c.p, sp: c.sp, cycles: c.cycles };
    c.call(addr, { sp: (c.sp - 8) & 0xFF }, { maxSteps: 2e6 });
    c.pc = keep.pc; c.a = keep.a; c.x = keep.x; c.y = keep.y; c.p = keep.p; c.sp = keep.sp; c.cycles = keep.cycles;
  };

  // ---- scenes ---------------------------------------------------------------------------------
  // Each takes a machine restored from the one RW.machine started, sets the stage with the bytes
  // the game itself keeps, puts Robin on a screen through RW.goto, and leaves the stick as the
  // scene wants it. From there the game runs as it would: nothing below moves a sprite or draws a
  // pixel. The screen most of them use is map row 16, column 1, a clearing on the path.
  const SLOTS = [0x1BB4, 0x1BB8, 0x1BBC];
  const HOME = [16, 1];
  // the three characters and the row's hedgehog sent to other columns of the map, so they are not
  // on this screen; a scene that wants one brings it back
  function clear(m, row, col) {
    for (const a of SLOTS) if ((m.ram[a] & 15) === col) m.ram[a] = (m.ram[a] & 0xF0) | ((col + 5) & 15);
    m.ram[0x1B44 + 2 * row] = 0; m.ram[0x1B45 + 2 * row] = 0x80 | ((col + 8) & 15);
  }
  // the first character (a soldier with a crossbow, kind 4) into Robin's column at x, walking right
  function soldier(m, col, x) {
    m.ram[SLOTS[0]] = (m.ram[SLOTS[0]] & 0xF0) | col; m.ram[SLOTS[0] + 1] = x; m.ram[SLOTS[0] + 2] |= 1;
    m.ram[SLOTS[0] + 3] = 4;
  }
  // what Robin carries: the weapon byte $A9 (bit 0 the sword, bit 1 the bow), the quiver $D7, the
  // charmed arrows $D6, and the carried list $1C84 (kind 4 is a bag of gold, 1 to 3 flowers),
  // each drawn into the panel by the game's own routines
  function carry(m, o) {
    if (o.weapon !== undefined) { m.ram[0xA9] = o.weapon; RW.call(m, 0xCA7B); }
    if (o.arrows !== undefined) { m.ram[0xD7] = o.arrows; RW.call(m, 0xC7C0); }
    if (o.charmed !== undefined) { m.ram[0xD6] = o.charmed; RW.call(m, 0xC705); }
    if (o.list) { for (let i = 0; i < 8; i++) m.ram[0x1C84 + i] = o.list[i] || 0; RW.call(m, 0xCB51); }
  }
  RW.carry = carry;
  RW.scene = {
    // Fire held, with the staff (0), the sword (1) or the bow (2), facing right (1) or left (2),
    // on the path (y 66, the default) or up the bank (46). With a soldier, one walks in from the left.
    swing(m, o) {
      const [row, col] = HOME;
      clear(m, row, col);
      if (o.soldier) soldier(m, col, 0x18);
      RW.goto(m, row, col, 0x60, o.y || 0x42);
      carry(m, { weapon: o.weapon, arrows: o.weapon === 2 ? 10 : 0 });
      m.ram[0x981B] = o.face;
      m.ram[0xF7] = 0x26;
      m.joy = 0x0F;
    },
    // the block the swing paints, as strike_block_origin ($9E29) places it: rows (y >> 3) + 1 to
    // + 5, two columns from (x - 8) >> 2, five further on when he faces right
    block(m) {
      const x = m.ram[0x75], y = m.ram[0x76];
      return { row: (y >> 3) + 1, col: ((x - 8) >> 2) + (m.ram[0x981B] === 2 ? 0 : 5), rows: 5, cols: 2 };
    },
    // Robin stands still on the path; a soldier walks in from the left and fires, or the row's
    // hedgehog walks through him
    hurt(m, what) {
      const [row, col] = HOME;
      clear(m, row, col);
      if (what === 'soldier') soldier(m, col, 0x08);
      else { m.ram[0x1B44 + 2 * row] = 0x8F; m.ram[0x1B45 + 2 * row] = 0x80 | ((col + 15) & 15); }
      RW.goto(m, row, col, what === 'soldier' ? 0x60 : 0x30, 0x42);
      m.ram[0x981B] = 2;
      m.joy = 0x1F;
    },
    // Three bags of gold carried up to the Ent: the sword first, then the bow, then a charmed
    // arrow, whatever Robin already holds being what the shop's gates ask for
    shop(m, item) {
      // seller_box_test's band is forty wide from 20 times the low three bits of $9387
      const row = m.ram[0x20], col = m.ram[0x21], bags = [4, 4, 4], x = 20 * (m.ram[0x9387] & 7) + 20;
      clear(m, row, col);
      RW.goto(m, row, col, x, 0x50);
      if (item === 'sword') carry(m, { weapon: 0, arrows: 0, charmed: 0, list: bags });
      if (item === 'bow') carry(m, { weapon: 1, arrows: 0, charmed: 0, list: bags });
      if (item === 'charmed') carry(m, { weapon: 3, arrows: 10, charmed: 1, list: bags });
      m.joy = 0x1E;
    },
    // the Witch armed on one of her six screens, map row 7, column 4 (arm_witch_screen picks one
    // of them by chance), with Robin walking onto it carrying n flowers and one bag of gold
    witch(m, n) {
      const row = 7, col = 4;
      clear(m, row, col);
      const list = [];
      for (let i = 0; i < n; i++) list.push(1 + (i % 3));
      list.push(4);
      carry(m, { weapon: 1, arrows: 0, list });
      m.ram[0xA7] = row; m.ram[0xA6] = col;
      RW.goto(m, row, col, 0x2C, 0x42);
      m.joy = 0x1F;
    },
    // the Bishop and his guard: the pair's row ($1D17) and the screen to the left of the one they
    // walk on, which they come into from the right edge; Robin waits there with the sword, facing
    // them, the fire button held
    bishop(m) {
      const row = m.ram[0x1D17], col = ((m.ram[0x1BCC] & 15) + 15) & 15;
      clear(m, row, col);
      RW.goto(m, row, col, 0x78, 0x42);
      carry(m, { weapon: 1, arrows: 0, list: [] });
      m.ram[0x981B] = 1;
      m.joy = 0x0F;
    },
    // the hut ($22/$23) with the Hermit home on its screen ($1C8D), Robin below the door with
    // the sword, the bow and ten points of energy, the stick held up into hermit_box_test's band
    // (forty wide from 20 times the low three bits of the hut's first cell, $937E)
    hermit(m) {
      const row = m.ram[0x22], col = m.ram[0x23], x = 20 * (m.ram[0x937E] & 7) + 20;
      clear(m, row, col);
      m.ram[0x1C8D] = (m.ram[0x1C8D] & 0xF0) | col; m.ram[0x1C8E] = 0x40;
      RW.goto(m, row, col, x, 0x50);
      carry(m, { weapon: 3, arrows: 10, list: [] });
      m.ram[0xF7] = 10; RW.call(m, 0xCC69);
      m.joy = 0x1E;
    },
    // the special screen ($FD20/$FD21, one of the eight at $BE20): Robin walks on with the sword
    // and the fire button held, and draw_special_figure paints the crowned figure beside him
    king(m) {
      const row = m.ram[0xFD20], col = m.ram[0xFD21];
      clear(m, row, col);
      RW.goto(m, row, col, 0x30, 0x42);
      carry(m, { weapon: 1, arrows: 0 });
      m.ram[0x981B] = 1;
      m.joy = 0x0F;
    },
    // three charmed arrows carried into the room at map row 7, column 9
    win(m) {
      carry(m, { weapon: 3, arrows: 10, charmed: 3 });
      RW.goto(m, 7, 9, 0x50, 0x42);
      m.joy = 0x1F;
    },
  };

  // ---- the screen routines on the processor alone -------------------------------------------
  // screen_setup builds the tables draw_screen reads (the mirror tables at $0200/$0300, the
  // picture lists at $1294, the row tables); the machine's random numbers do not come into it.
  RW.draw = function (L, CPU) {
    CPU = CPU || root.C64Cpu.CPU;
    const base = L.ram.slice(), colour = new Uint8Array(1024);
    const io = {
      read(a) { if (a >= 0xD800 && a < 0xDC00) return colour[a - 0xD800]; return a >= 0xDC00 ? 0xFF : 0; },
      write(a, v) { if (a >= 0xD800 && a < 0xDC00) colour[a - 0xD800] = v & 15; },
    };
    new CPU(base, { port: 0x35, io }).call(0x8D31, {}, { maxSteps: 5e7 });
    for (let i = 0x2000; i < 0x4000; i++) base[i] = 0;
    for (let i = 0x0400; i < 0x0800; i++) base[i] = 0;
    // the three landmarks (the start screen's, the hut and the Ent) go where random_spot puts them
    // once a game; $FF in their screen records keeps them off every screen
    for (let i = 0x20; i < 0x26; i++) base[i] = 0xFF;
    return {
      base,
      // one screen of the map; null where the game's own drawing does not come back (the two
      // cells of the map that read $FF, which send it into data at $958D)
      screen(row, col, extra) {
        const ram = base.slice(); colour.fill(0);
        const cpu = new CPU(ram, { port: 0x35, io });
        ram[0x87] = col; ram[0x88] = row;
        if (extra) extra(ram);
        try { cpu.call(0x918F, {}, { maxSteps: 3e6 }); } catch (e) { return null; }
        return { ram, colour: colour.slice() };
      },
      // the same drawing seen block by block: draw_picture_block ($8FC7) draws each block into the
      // bitmap and its colours into the two shadows ($1394 for the screen matrix, $1664 for colour
      // RAM) that draw_screen copies out at the end, so each step is drawn from those
      steps(row, col) {
        const ram = base.slice(), out = [];
        const cpu = new CPU(ram, { port: 0x35, io });
        ram[0x87] = col; ram[0x88] = row;
        const grab = () => out.push(RW.pixels({ ram, matrix: ram.subarray(0x1394, 0x1394 + 1000), colour: ram.subarray(0x1664, 0x1664 + 1000) }, 2, 16));
        try { cpu.call(0x918F, {}, { maxSteps: 3e6, hooks: { 0x8FC7: () => { grab(); return false; } } }); } catch (e) { return null; }
        grab();
        return out;
      },
    };
  };

  // The multicolour bitmap as the video chip shows it: each cell's pixel pairs %01 and %10 take
  // the high and low nibble of its screen matrix byte, %11 its colour RAM nibble, %00 the
  // background ($D021, black in play). rows: the character rows wanted, from row0.
  RW.pixels = function (s, row0 = 0, rows = 25) {
    const out = new Uint8Array(160 * rows * 8);
    for (let r = 0; r < rows; r++) for (let c = 0; c < 40; c++) {
      const cell = (row0 + r) * 40 + c, mx = s.matrix ? s.matrix[cell] : s.ram[0x0400 + cell];
      const cs = [0, mx >> 4, mx & 15, s.colour[cell] & 15];
      for (let l = 0; l < 8; l++) {
        const b = s.ram[0x2000 + cell * 8 + l];
        for (let p = 0; p < 4; p++) out[(r * 8 + l) * 160 + c * 4 + p] = cs[(b >> (6 - 2 * p)) & 3];
      }
    }
    return out;
  };

  // px (160 fat pixels a line) into a canvas context at scale s (each fat pixel 2s by s)
  RW.paint = function (ctx, px, s, x0 = 0, y0 = 0) {
    const h = px.length / 160, img = ctx.createImageData(320 * s, h * s), d = img.data;
    const PAL = root.C64.PAL.map((v) => [1, 3, 5].map((i) => parseInt(v.substr(i, 2), 16)));
    for (let y = 0; y < h * s; y++) for (let x = 0; x < 320 * s; x++) {
      const c = PAL[px[((y / s) | 0) * 160 + ((x / s / 2) | 0)]], o = (y * 320 * s + x) * 4;
      d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
    }
    ctx.putImageData(img, x0, y0);
  };

  // ---- pictures ---------------------------------------------------------------------------
  // A sprite pair as the game uses it: 128 bytes, the upper sprite's 21 rows of three bytes at 0
  // and the lower one's at 64 (byte 63 is never shown). Multicolour: %01 is $D025, %10 the
  // sprite's own colour, %11 $D026; the wood's shared pair is $D025 = 9 and $D026 = 10 ($9A7D,
  // $9A82). Draws at (px, py), each pixel pair 2s wide and s tall.
  RW.pair = function (ctx, win, px, py, s, own, mc0 = 9, mc1 = 10) {
    const PAL = root.C64.PAL;
    for (let y = 0; y < 42; y++) for (let b = 0; b < 3; b++) {
      const v = win[(y < 21 ? 3 * y : 64 + 3 * (y - 21)) + b];
      for (let k = 0; k < 4; k++) {
        const bits = (v >> (6 - 2 * k)) & 3;
        if (!bits) continue;
        ctx.fillStyle = PAL[bits === 1 ? mc0 : bits === 2 ? own : mc1];
        ctx.fillRect(px + (b * 4 + k) * 2 * s, py + y * s, 2 * s, s);
      }
    }
  };
  // A picture put into a pair's window the way the game copies it: walk pictures 96 bytes at
  // window byte 32 ($99F3 to $0820), a character's 104 bytes at byte 24 after 24 zeros ($B44A),
  // an attack picture's 128 bytes over the whole window ($9E17).
  RW.window = function (ram, pic, at, n) {
    const w = new Uint8Array(128);
    w.set(ram.subarray(pic, pic + n), at);
    return w;
  };

  // A block of bitmap cells: rows of cells, each cell eight bytes one after another, a row
  // `cells` cells wide; colours [matrix byte, colour RAM nibble] for every cell, or a function
  // (row, cell) giving them. Draws at (px, py), scale s.
  RW.cells = function (ctx, bytes, cells, rows, colours, px, py, s, xor) {
    const PAL = root.C64.PAL;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cells; c++) {
      const [mx, cr] = typeof colours === 'function' ? colours(r, c) : colours;
      const cs = [null, PAL[mx >> 4], PAL[mx & 15], PAL[cr & 15]];
      for (let l = 0; l < 8; l++) {
        const v = bytes[(r * cells + c) * 8 + l];
        for (let k = 0; k < 4; k++) {
          const bits = (v >> (6 - 2 * k)) & 3;
          if (!bits) continue;
          ctx.fillStyle = cs[bits];
          ctx.fillRect(px + (c * 4 + k) * 2 * s, py + (r * 8 + l) * s, 2 * s, s);
        }
      }
    }
  };

  if (typeof module === 'object' && module.exports) module.exports = RW;
  root.RW = RW;
})(typeof globalThis !== 'undefined' ? globalThis : this);
