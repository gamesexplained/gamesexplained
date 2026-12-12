// Manic Miner's whole program, ported routine by routine from the listing ($8400-$934B), on the
// game's own memory. One function per routine of the listing, named by its label, reading and
// writing the game's variables where the game keeps them, the operand draw_cavern writes into its
// own code ($8A9C) included. The game turns the interrupts off at its start and never turns them
// on again, so nothing but its own loops keeps time: the main program is a generator that yields
// where the game's program counter reaches a checkpoint (kit/spectrum/lockstep.js), and the loops
// that time a sound or a wait count their own T-states, as the game's instructions take them on an
// uncontended 48K, in P.T.
//
//   const P = MMPort.makePort(M, io)
//     M    the game's 64 KB (a Uint8Array(65536)): the game as its loader hands over at $8400, and
//          the ROM's font ($3D00-$3FFF), which print_char reads
//     io   in(port): a read of an I/O port (the keyboard's half-rows low in the port's high byte,
//          bits 0-4 a key each, 0 when held; port $1F the Kempston interface); out(port, v, T):
//          a write, T the T-states the port has counted (P.T) when the OUT starts
//   P.program(at)  the main program from at (default 'begin', $8400), a generator: it yields
//          { cp: address } where the game's program counter reaches a checkpoint (CHECKPOINTS),
//          and a bare yield for each turn of the pause's wait for a key
//   P.T    the T-states counted by the loops that time a sound or a wait: each OUT to the beeper
//          comes at its own T-state, and the page's clock moves on by them exactly
//   P.N    the counts of work whose cost varies (the page's pacing fits a cost to each): cpir, the
//          compares draw_cavern's CPIR makes; rows, the sprite rows DRWFIX draws; ldir, the bytes
//          moved by the block copies whose length varies; loops, the turns of the guardian and
//          item tables' loops; beam, the cells the solar beam crosses
(function (root) {
'use strict';

// the places the main program yields, each the address of an instruction the game's program
// counter reaches: LOOP's first (a pass starts there), and the CALLs of the main loop, the title
// screen, a cavern's start, a death, the game over and the air bonus
const CHECKPOINTS = [
  0x8606, 0x8633, 0x864B, 0x865E,                         // the title screen
  0x930F,                                                 // play_tune: each note's look at ENTER
  0x86AD, 0x86C6, 0x86D2, 0x86F9,                         // a cavern's start (NEWSHT)
  0x870E, 0x8727, 0x873C, 0x8755, 0x875C, 0x8763, 0x8766, 0x8769, 0x876C, 0x8774, 0x8784,
  0x878C, 0x8794, 0x879C, 0x879F, 0x87DC, 0x87E8, 0x87EB, // the main loop
  0x897C, 0x8987, 0x899E, 0x89DD, 0x89E9,                 // the game over (FEET)
  0x90B4, 0x90BD, 0x90C9,                                 // the air bonus
];
const LOOP = 0x870E;

// the game's variables
const SHEET = 0x8407, NOMEN = 0x8457, LIFE_FLASH = 0x8458, KEMP = 0x8459, DEMO = 0x845A;
const NOTE_COUNT = 0x845B, MUSIC = 0x845C, CHEAT = 0x845D, CHEATDT = 0x8460;
const HGHSCOR = 0x841F, SCORBUF = 0x8429;
const TILES = 0x8020, TILE_FLOOR = 0x8029, TILE_CRUMBLING = 0x8032, TILE_WALL = 0x803B;
const TILE_CONVEYOR = 0x8044, TILE_NASTY = 0x804D, TILE_NASTY2 = 0x8056;
const WILLY_Y = 0x8068, WILLY_FRAME = 0x8069, WILLY_DIR = 0x806A, WILLY_AIR = 0x806B;
const WILLY_CELL = 0x806C, JUMP_COUNT = 0x806E, CONV_DIR = 0x806F, CONV_ADDR = 0x8070;
const CONV_LEN = 0x8072, BORDER = 0x8073, ITEM_COLOUR = 0x8074, ITEMS = 0x8075;
const PORTAL_COLOUR = 0x808F, PORTAL_GFX = 0x8090, PORTAL_CELL = 0x80B0, PORTAL_SCR = 0x80B2;
const ITEM_GFX = 0x80B4, AIR = 0x80BC, CLOCK = 0x80BD, HGUARDIANS = 0x80BE, SPECIAL = 0x80DB;
const EUGHGT = 0x80DC, VGUARDIANS = 0x80DD;

const rotl = (v, n) => ((v << n) | (v >> (8 - n))) & 255;
const rotr = (v, n) => ((v >> n) | (v << (8 - n))) & 255;

// Willy is killed (kill_willy, $8D07): thrown from wherever the game drops its return addresses
// and jumps to $87A2
const KILL = { kill: true };

function makePort(M, io) {
  const P = { M, io, T: 0, N: { cpir: 0, rows: 0, ldir: 0, loops: 0, beam: 0 } };
  const w = a => M[a & 0xFFFF] | M[(a + 1) & 0xFFFF] << 8;
  const setw = (a, v) => { M[a & 0xFFFF] = v & 255; M[(a + 1) & 0xFFFF] = (v >> 8) & 255; };
  const inp = port => P.io.in(port & 0xFFFF) & 255;
  // LDIR: BC bytes from HL to DE (0 is 65,536)
  const ldir = (hl, de, bc) => { let n = bc & 0xFFFF || 0x10000; while (n--) { M[de] = M[hl]; hl = (hl + 1) & 0xFFFF; de = (de + 1) & 0xFFFF; } };
  // the block fill the game writes as LD (HL),n then LDIR from HL to HL + 1: BC + 1 bytes
  const fill = (hl, bc, v) => { M[hl] = v; ldir(hl, hl + 1, bc); };
  // the loops that time a sound: each OUT to port $FE at the T-state it starts, 11 T-states
  const out = v => { P.io.out(0xFE, v & 255, P.T); P.T += 11; };
  // DJNZ $ with B = n (0 is 256): 13 T-states a turn, 8 for the last
  const djnz = n => ((n & 255) || 256) * 13 - 5;

  // ---- drawing

  // DRWFIX ($8FF4): a 16 x 16 sprite, 32 bytes from DE, two a row, at the screen address HL, the
  // rows found as the Spectrum's screen lays them out. With bit 0 of C set, each byte is tested
  // against what is there first: any pixel in common stops the drawing and returns true (NZ);
  // otherwise the sprite is ORed in. With it clear the bytes are written over what is there.
  P.DRWFIX = function (hl, de, c) {
    let h = (hl >> 8) & 255, l = hl & 255;
    for (let b = 16; b; b--) {
      P.N.rows++;
      for (let k = 0; k < 2; k++) {
        const s = M[de], at = h << 8 | l;
        if (c & 1) { if (s & M[at]) return true; M[at] = s | M[at]; } else M[at] = s;
        de = (de + 1) & 0xFFFF;
        l = k ? (l - 1) & 255 : (l + 1) & 255;
      }
      h = (h + 1) & 255;
      if (!(h & 7)) {
        h = (h - 8) & 255; l = (l + 0x20) & 255;
        if (!(l & 0xE0)) h = (h + 8) & 255;
      }
    }
    return false;
  };
  // copy_rows ($92D5): B bytes from HL down a character cell at DE, one a pixel row
  P.copy_rows = function (hl, de, b) {
    let d = (de >> 8) & 255;
    const e = de & 255;
    for (let n = (b & 255) || 256; n; n--) { M[d << 8 | e] = M[hl]; hl = (hl + 1) & 0xFFFF; d = (d + 1) & 255; }
  };
  // print_char ($92CB): character A at DE, from the ROM's font: (A OR $80) x 8 + $3800
  P.print_char = function (a, de) { P.copy_rows(((0x0700 | a | 0x80) << 3) & 0xFFFF, de, 8); };
  // PMESS ($92BA): C characters from IX at DE, one a cell along (E alone counts on)
  P.PMESS = function (ix, de, c) {
    let d = (de >> 8) & 255, e = de & 255;
    do {
      P.print_char(M[ix], d << 8 | e);
      ix = (ix + 1) & 0xFFFF; e = (e + 1) & 255;
      c = (c - 1) & 255;
    } while (c);
  };
  // colour_sprite ($8E5F): A ORed with the background's paper ($8020 AND $F8) into the six
  // attribute cells from HL, two across and three down
  P.colour_sprite = function (hl, a) {
    M[hl] = a;
    a = (M[TILES] & 0xF8) | M[hl];
    M[hl] = a;
    for (const step of [1, 0x1F, 1, 0x1F, 1]) { hl = (hl + step) & 0xFFFF; M[hl] = a; }
  };

  // ---- the title screen

  // piano_key ($932B): the attribute address of the piano key for pitch A, on screen row 15
  P.piano_key = function (a) { return 0x5900 | (((~rotr((a - 8) & 255, 3)) & 255) | 0xE0); };
  // check_enter ($9337): true (NZ) when ENTER is pressed, or the Kempston fire when an interface
  // was found
  P.check_enter = function () {
    const kemp = M[KEMP];
    if (kemp && (inp(kemp << 8 | 0x1F) & 0x10)) return true;
    return (inp(0xBFFE) & 1) !== 1;
  };
  // play_tune ($92DC): the title tune from IY, three bytes a note: its length, then the two pitch
  // counts of the two square waves it mixes on the beeper. Each note lights its two piano keys,
  // and after each the game looks at ENTER (and the fire button), which ends the tune at once:
  // returns true (NZ) then, false (Z) at the tune's end ($FF)
  P.play_tune = function* (iy) {
    for (;;) {
      const n = M[iy];
      if (n === 0xFF) return false;
      let c = n, b = 0;
      let d = M[(iy + 1) & 0xFFFF];
      let hl = P.piano_key(d); M[hl] = 0x50;
      let e = M[(iy + 2) & 0xFFFF];
      hl = P.piano_key(e); M[hl] = 0x28;
      let a = hl & 255;                       // A is still the second key's address, low byte
      P.T += 248;                             // from LD A,(IY+0) to the loop: its instructions' T-states
      for (;;) {
        out(a);
        d = (d - 1) & 255; P.T += 4;
        if (d) P.T += 12; else { P.T += 7; d = M[(iy + 1) & 0xFFFF]; P.T += 19; a ^= 0x18; P.T += 7; }
        e = (e - 1) & 255; P.T += 4;
        if (e) P.T += 12; else { P.T += 7; e = M[(iy + 2) & 0xFFFF]; P.T += 19; a ^= 0x18; P.T += 7; }
        b = (b - 1) & 255;
        if (b) { P.T += 13; continue; }
        P.T += 8;
        c = (c - 1) & 255; P.T += 4;
        if (c) { P.T += 12; continue; }
        P.T += 7;
        break;
      }
      yield { cp: 0x930F };
      if (P.check_enter()) return true;
      // check_enter, RET NZ, the two keys put back and IY on: 333 T-states, 352 with a Kempston
      // interface found
      P.T += M[KEMP] ? 352 : 333;
      M[P.piano_key(M[(iy + 1) & 0xFFFF])] = 0x38;
      M[P.piano_key(M[(iy + 2) & 0xFFFF])] = 0x38;
      iy = (iy + 3) & 0xFFFF;
    }
  };

  // START ($85CC) to start_demo: the title screen, the tune, then the scrolling message; returns
  // when the game starts, by ENTER, or when the message has scrolled past and the demo starts
  P.START = function* () {
    M[SHEET] = 0; M[KEMP] = 0; M[DEMO] = 0; M[NOTE_COUNT] = 0; M[LIFE_FLASH] = 0;
    M[NOMEN] = 2;
    M[MUSIC] |= 1;
    fill(0x4000, 0x17FF, 0);
    ldir(0xA000, 0x4000, 0x1000);
    yield { cp: 0x8606 };
    P.DRWFIX(0x483D, 0x8240, 0);
    ldir(0xFC00, 0x5800, 0x0100);
    ldir(0x9E00, 0x5900, 0x0200);
    P.kempston_check();
    yield { cp: 0x8633 };
    if (yield* P.play_tune(0x846E)) return;
    // title_scroll ($8639)
    M[EUGHGT] = 0;
    for (;;) {
      yield { cp: 0x864B };
      P.PMESS(0x9D00 | M[EUGHGT], 0x5060, 0x20);
      yield { cp: 0x865E };
      P.DRWFIX(0x483D, 0x8200 | rotr(M[EUGHGT] & 6, 3), 0);
      P.T += 10 + 100 * (djnz(0) + 4 + 12) - 5;   // the wait: 100 x 256 turns of DJNZ
      if ((inp(0xBFFE) & 1) !== 1) return;
      const a = (M[EUGHGT] + 1) & 255;
      M[EUGHGT] = a;
      if (a === 0xE0) break;
    }
    M[DEMO] = 0x40;                                 // start_demo ($867F)
  };
  // kempston_check ($861C): port $1F read 256 times and the readings ORed; a Kempston interface
  // leaves bit 5 at 0 every time, where nothing on the port reads $FF
  P.kempston_check = function () {
    let a = 0, b = 0;
    do { a |= inp(b << 8 | 0x1F); b = (b - 1) & 255; } while (b);
    if (!(a & 0x20)) M[KEMP] = 1;
  };

  // ---- a cavern's start

  // new_game ($8684): the ten score digits set to '0'
  P.new_game = function () { fill(0x8425, 9, 0x30); };
  // NEWSHT ($8691): cavern SHEET from its 1 KB at $B000 + SHEET x $400: the colours to $5E00, the
  // rest to the cavern buffer at $8000; the cavern drawn, its name, AIR and the air bar, the score
  // line, the border
  P.NEWSHT = function* () {
    const src = ((M[SHEET] << 2) + 0xB0 & 255) << 8;
    ldir(src, 0x5E00, 0x200);
    ldir((src + 0x200) & 0xFFFF, 0x8000, 0x200);
    yield { cp: 0x86AD };
    P.draw_cavern();
    fill(0x5000, 0x07FF, 0);
    yield { cp: 0x86C6 };
    P.PMESS(0x8000, 0x5000, 0x20);
    yield { cp: 0x86D2 };
    P.PMESS(0x8418, 0x5020, 3);
    P.draw_air_bar();
    yield { cp: 0x86F9 };
    P.PMESS(0x842F, 0x5060, 0x20);
    P.io.out(0xFE, M[BORDER]);
    if (M[DEMO]) M[DEMO] = 0x40;
  };
  // draw_air_bar ($86D5): pixel rows 2 to 5 of screen row 17 filled with $FF from column 4 to the
  // air byte
  P.draw_air_bar = function () {
    for (let a = 0x52; a !== 0x56; a++) {
      const n = (M[AIR] - 0x24) & 255;
      M[a << 8 | 0x24] = 0xFF;
      ldir(a << 8 | 0x24, a << 8 | 0x25, n);
      P.N.ldir += n || 0x10000;
    }
  };
  // draw_cavern ($8A75): the cavern drawn into the background buffer at $7000 from the colours at
  // $5E00, one half at a time (draw_half), the page each half goes to written into draw_half's own
  // code ($8A9C)
  P.draw_cavern = function () {
    M[0x8A9C] = 0x70; P.draw_half(0x5E00);
    M[0x8A9C] = 0x78; P.draw_half(0x5F00);
  };
  // draw_half ($8A8A): 256 cells from IX: each cell's colour found among the cavern's tiles by
  // CPIR, which searches all 72 bytes from $8020, pictures and all; the 8 bytes after the byte it
  // stops at are the cell's picture. In The Final Barrier the top half is then the title's picture
  P.draw_half = function (ix) {
    for (let e = 0; e < 256; e++) {
      const a = M[(ix + e) & 0xFFFF];
      let hl = TILES, bc = 0x48;
      for (;;) { const hit = M[hl] === a; hl++; bc--; P.N.cpir++; if (hit || !bc) break; }
      let d = M[0x8A9C];
      for (let b = 0; b < 8; b++) { M[d << 8 | e] = M[hl]; hl++; d = (d + 1) & 255; }
    }
    if (M[SHEET] === 0x13) ldir(0xA000, 0x7000, 0x800);
  };

  // ---- the air

  // decrease_air ($8A3C): one tick of air: the clock down by 4, and at each wrap from 0 the air
  // byte down by one. Returns true (Z) when the air has run out; otherwise the bar's end is drawn
  // with as many pixels as the clock's top three bits say
  P.decrease_air = function () {
    let a = (M[CLOCK] - 4) & 255;
    M[CLOCK] = a;
    if (a === 0xFC) {
      a = M[AIR];
      if (a === 0x24) return true;
      M[AIR] = (a - 1) & 255;
      a = M[CLOCK];
    }
    let n = rotl(a & 0xE0, 3), e = 0;
    while (n) { e = rotr(e, 1) | 0x80; n--; }
    let h = 0x52;
    for (let b = 4; b; b--) { M[h << 8 | M[AIR]] = e; h++; }
    return false;
  };

  // ---- Willy

  // set_willy_cell ($8B82): Willy's top-left cell in the working attributes from his height A and the
  // column kept in $806C, stored at $806C; returns it
  P.set_willy_cell = function (a) {
    let l = a & 0xF0;
    const carry = l >> 7;
    l = (l << 1) & 255;
    const h = 0x5C + carry;
    l = (M[WILLY_CELL] & 0x1F) | l;
    setw(WILLY_CELL, h << 8 | l);
    return h << 8 | l;
  };
  // move_willy ($8ABB) and the routines it jumps to: one frame of Willy's movement
  P.move_willy = function () {
    if (M[WILLY_AIR] === 1) {
      // jumping: the height moves by (count AND $FE) - 8 half pixels
      const y = (M[WILLY_Y] + ((M[JUMP_COUNT] & 0xFE) - 8)) & 255;
      M[WILLY_Y] = y;
      const hl = P.set_willy_cell(y);
      const wall = M[TILE_WALL];
      if (wall === M[hl] || wall === M[(hl + 1) & 0xFFFF]) return P.hit_head();
      const jc = (M[JUMP_COUNT] + 1) & 255;
      M[JUMP_COUNT] = jc;
      let a = (jc - 8) & 255;
      if (a & 0x80) a = (-a) & 255;
      P.tone_jump(rotl((a + 1) & 255, 3));
      if (jc === 0x12) { M[WILLY_AIR] = 6; return; }            // jump_over ($8B96)
      if (jc !== 0x10 && jc !== 0x0D) return P.move_sideways();
    }
    return P.check_floor();
  };
  // the jump's note ($8AF0): 32 flips of the speaker, D turns of DJNZ apart
  P.tone_jump = function (d) {
    let a = M[BORDER];
    P.T += 7 + 13;
    for (let c = 0x20; c; c--) { out(a); a ^= 0x18; P.T += 7 + 4 + djnz(d) + 4 + (c > 1 ? 12 : 7); }
  };
  // check_floor ($8B10): on a cell boundary, the two cells under his feet
  P.check_floor = function () {
    if (M[WILLY_Y] & 0x0F) return P.not_on_floor();
    let hl = (w(WILLY_CELL) + 0x40) & 0xFFFF;
    for (let k = 0; k < 2; k++) {
      if (M[TILE_CRUMBLING] === M[hl]) P.crumble(hl);
      if (M[TILE_NASTY] === M[hl] || M[TILE_NASTY2] === M[hl]) return P.not_on_floor();
      if (!k) hl = (hl + 1) & 0xFFFF;
    }
    const bg = M[TILES];
    const right = M[hl];
    hl = (hl - 1) & 0xFFFF;
    if (bg !== right || bg !== M[hl]) return P.on_floor(hl);
    return P.not_on_floor();
  };
  // not_on_floor ($8B51): nothing under him
  P.not_on_floor = function () {
    let a = M[WILLY_AIR];
    if (a === 1) return P.move_sideways();
    M[WILLY_DIR] &= ~2;
    if (a === 0) { M[WILLY_AIR] = 2; return; }                // start_fall ($8B9C)
    a = (a + 1) & 255;
    M[WILLY_AIR] = a;
    P.tone_fall(rotl(a, 4));
    const y = (M[WILLY_Y] + 8) & 255;
    M[WILLY_Y] = y;
    P.set_willy_cell(y);
  };
  // the fall's note ($8B6B): 32 flips, D turns of DJNZ apart
  P.tone_fall = function (d) {
    let a = M[BORDER];
    P.T += 7 + 13;
    for (let c = 0x20; c; c--) { out(a); a ^= 0x18; P.T += 7 + 4 + djnz(d) + 4 + (c > 1 ? 12 : 7); }
  };
  // hit_head ($8BA2): down to the next cell boundary, falling (count 2), no longer walking
  P.hit_head = function () {
    const y = ((M[WILLY_Y] + 0x10) & 0xF0) & 255;
    M[WILLY_Y] = y;
    P.set_willy_cell(y);
    M[WILLY_AIR] = 2;
    M[WILLY_DIR] &= ~2;
  };
  // crumble ($8BBA): the crumbling floor cell at HL, its rows in the background buffer moved down
  // one, the top row cleared; once its last row is empty it becomes background in the clean
  // attributes
  P.crumble = function (hl) {
    const c = hl & 255;
    let b = (((hl >> 8) + 0x1B) | 7) & 255;
    do { b = (b - 1) & 255; const a = M[b << 8 | c]; M[((b + 1) & 255) << 8 | c] = a; } while (b & 7);
    M[b << 8 | c] = 0;
    b = (b + 7) & 255;
    if (M[b << 8 | c]) return;
    M[(hl + 0x200) & 0xFFFF] = M[TILES];
  };
  // on_floor ($8BDD): on the ground, HL his left foot's cell. A fall of 12 or more kills him. A
  // conveyor under either foot acts as a held direction; then the keys and the joystick
  P.on_floor = function (hl) {
    if (M[WILLY_AIR] >= 0x0C) throw KILL;                      // kill_willy_1
    let e = 0xFF;
    M[WILLY_AIR] = 0;
    const conv = M[TILE_CONVEYOR];
    if (conv === M[hl] || conv === M[(hl + 1) & 0xFFFF]) e = (M[CONV_DIR] - 3) & 255;
    e &= (inp(0xDFFE) & 0x1F) | 0x20;
    e &= rotl(inp(0xFBFE) & 0x1F, 1) | 1;
    e &= rotr(inp(0xF7FE), 1) | 0xF7;
    e &= inp(0xEFFE) | 0xFB;
    if (M[KEMP]) e &= (~(inp(0x001F) & 3)) & 255;
    // pick_direction ($8C34): 4 for left, 8 for right, both 12, with $806A into the table at $8408
    let c = 0;
    if ((e & 0x2A) !== 0x2A) c = 4;
    if ((e & 0x15) !== 0x15) c |= 8;
    M[WILLY_DIR] = M[(0x8408 + ((M[WILLY_DIR] + c) & 255)) & 0xFFFF];
    // check_jump ($8C57): the bottom row, 0 or 7, or the fire button
    let jump = (inp(0x7EFE) & 0x1F) !== 0x1F || (inp(0xEFFE) & 0x09) !== 0x09;
    if (!jump && M[KEMP]) jump = !!(inp(0x001F) & 0x10);
    if (jump) { M[JUMP_COUNT] = 0; M[WILLY_AIR] = 1; }
    return P.move_sideways();
  };
  // move_sideways ($8C83): a step of the walk, four frames inside a cell, then the next column
  // unless a wall is beside his head or body (or the cell below, between two rows)
  P.move_sideways = function () {
    if (!(M[WILLY_DIR] & 2)) return;
    if (!(M[WILLY_DIR] & 1)) return P.move_right();
    if (M[WILLY_FRAME]) { M[WILLY_FRAME] = (M[WILLY_FRAME] - 1) & 255; return; }
    let hl = (w(WILLY_CELL) - 1 + 0x20) & 0xFFFF;
    const wall = M[TILE_WALL];
    if (wall === M[hl]) return;
    if (M[WILLY_Y] & 0x0F) {
      if (wall === M[(hl + 0x20) & 0xFFFF]) return;
    }
    hl = (hl - 0x20) & 0xFFFF;
    if (wall === M[hl]) return;
    setw(WILLY_CELL, hl);
    M[WILLY_FRAME] = 3;
  };
  // move_right ($8CCA)
  P.move_right = function () {
    if (M[WILLY_FRAME] !== 3) { M[WILLY_FRAME] = (M[WILLY_FRAME] + 1) & 255; return; }
    let hl = (w(WILLY_CELL) + 2 + 0x20) & 0xFFFF;
    const wall = M[TILE_WALL];
    if (wall === M[hl]) return;
    if (M[WILLY_Y] & 0x0F) {
      if (wall === M[(hl + 0x20) & 0xFFFF]) return;
    }
    hl = (hl - 0x20) & 0xFFFF;
    if (wall === M[hl]) return;
    setw(WILLY_CELL, (hl - 1) & 0xFFFF);
    M[WILLY_FRAME] = 0;
  };
  // check_cells ($923A): Willy's six cells, two across and three down, then draw_willy
  P.check_cells = function () {
    let hl = w(WILLY_CELL);
    P.check_cell(hl, 0x0F);
    hl = (hl + 1) & 0xFFFF; P.check_cell(hl, 0x0F);
    hl = (hl + 0x1F) & 0xFFFF; P.check_cell(hl, 0x0F);
    hl = (hl + 1) & 0xFFFF; P.check_cell(hl, 0x0F);
    const c = M[WILLY_Y];
    hl = (hl + 0x1F) & 0xFFFF; P.check_cell(hl, c);
    hl = (hl + 1) & 0xFFFF; P.check_cell(hl, c);
    P.draw_willy();
  };
  // check_cell ($925F): a background cell takes white ink, unless C (his height) says he does not
  // reach it; a nasty kills him
  P.check_cell = function (hl, c) {
    if (M[TILES] === M[hl] && (c & 0x0F)) M[hl] = M[TILES] | 7;
    if (M[TILE_NASTY] === M[hl] || M[TILE_NASTY2] === M[hl]) throw KILL;   // kill_willy_2
  };
  // draw_willy ($927F): his frame ORed into the working screen buffer, the rows through the row
  // table at $8300 from his height
  P.draw_willy = function () {
    let ix = 0x8300 | M[WILLY_Y];
    let de = 0x8200 | (rotr(M[WILLY_DIR] & 1, 1) | rotr(M[WILLY_FRAME] & 3, 3));
    const c = M[WILLY_CELL] & 0x1F;
    for (let b = 16; b; b--) {
      let hl = M[(ix + 1) & 0xFFFF] << 8 | (M[ix] | c);
      M[hl] |= M[de]; hl = (hl + 1) & 0xFFFF; de = (de + 1) & 0xFFFF;
      M[hl] |= M[de];
      ix = (ix + 2) & 0xFFFF; de = (de + 1) & 0xFFFF;
    }
  };

  // ---- the guardians

  // move_hguardians ($8D0F): the horizontal guardians, seven bytes each from $80BE: a slow one
  // (bit 7 of its colour) moves on every other tick of the clock
  P.move_hguardians = function () {
    for (let iy = HGUARDIANS; ; iy += 7) {
      P.N.loops++;
      const a = M[iy];
      if (a === 0xFF) return;
      if (!a) continue;
      if (rotr(M[CLOCK] & 4, 3) & a) continue;
      const f = M[iy + 4];
      if (f === 3) {
        if (M[iy + 1] === M[iy + 6]) M[iy + 4] = 7;
        else { M[iy + 4] = 0; M[iy + 1] = (M[iy + 1] + 1) & 255; }
      } else if (f === 4) {
        if (M[iy + 1] === M[iy + 5]) M[iy + 4] = 0;
        else { M[iy + 4] = 7; M[iy + 1] = (M[iy + 1] - 1) & 255; }
      } else if (f > 4) M[iy + 4] = f - 1;
      else M[iy + 4] = f + 1;
    }
  };
  // draw_hguardians ($8DAA): each one's colour into its four cells, its frame from $8100 drawn with
  // the pixel test; touching Willy kills him. From The Menagerie on (but for Amoebatrons' Revenge
  // and Ore Refinery... caverns 9 and 15) the frames come from the second half of the table
  P.draw_hguardians = function () {
    for (let iy = HGUARDIANS; ; iy += 7) {
      P.N.loops++;
      let a = M[iy];
      if (a === 0xFF) return;
      if (!a) continue;
      let hl = M[iy + 2] << 8 | M[iy + 1];
      a &= 0x7F;
      M[hl] = a; hl = (hl + 1) & 0xFFFF; M[hl] = a; hl = (hl + 0x1F) & 0xFFFF; M[hl] = a;
      hl = (hl + 1) & 0xFFFF; M[hl] = a;
      let e = rotr(M[iy + 4], 3);
      const s = M[SHEET];
      if (s >= 7 && s !== 9 && s !== 0x0F) e |= 0x80;
      if (P.DRWFIX(M[iy + 3] << 8 | M[iy + 1], 0x8100 | e, 1)) throw KILL;   // kill_willy_1
    }
  };
  // move_vguardians ($8EF1): the vertical guardians, seven bytes each from $80DD: colour, frame,
  // height, column, speed (signed), top and bottom; each drawn with the pixel test and coloured
  P.move_vguardians = function () {
    for (let iy = VGUARDIANS; ; iy += 7) {
      P.N.loops++;
      if (M[iy] === 0xFF) return;
      M[iy + 1] = ((M[iy + 1] + 1) & 255) & ~4;
      const a = (M[iy + 2] + M[iy + 4]) & 255;
      if (a < M[iy + 5] || a >= M[iy + 6]) M[iy + 4] = (-M[iy + 4]) & 255;
      else M[iy + 2] = a;
      const y = M[iy + 2];
      const row = rotl(y & 0x7F, 1);
      const hl = M[0x8300 + row + 1] << 8 | (M[0x8300 + row] | M[iy + 3]);
      if (P.DRWFIX(hl, 0x8100 | rotr(M[iy + 1], 3), 1)) throw KILL;            // kill_willy_1
      P.colour_sprite((0x5C + (rotl(y & 0x40, 2))) << 8 | ((rotl(y, 2) & 0xE0) | M[iy + 3]), M[iy]);
    }
  };
  // skylabs ($8E75): the Skylabs, in the vertical guardians' table: each falls by its speed to its
  // landing height, then breaks up over eight frames and starts again eight columns on
  P.skylabs = function () {
    for (let iy = VGUARDIANS; ; iy += 7) {
      P.N.loops++;
      if (M[iy] === 0xFF) return;
      const a = M[iy + 2];
      if (a < M[iy + 6]) M[iy + 2] = (a + M[iy + 4]) & 255;
      else {
        M[iy + 1] = (M[iy + 1] + 1) & 255;
        if (M[iy + 1] === 8) {
          M[iy + 2] = M[iy + 5];
          M[iy + 3] = (M[iy + 3] + 8) & 0x1F;
          M[iy + 1] = 0;
        }
      }
      const y = M[iy + 2];
      const row = rotl(y, 1);
      const hl = M[(0x8300 | row) + 1 & 0xFFFF] << 8 | ((M[0x8300 | row] + M[iy + 3]) & 255);
      if (P.DRWFIX(hl, 0x8100 | rotr(M[iy + 1], 3), 1)) throw KILL;            // kill_willy
      P.colour_sprite((0x5C + (rotl(y & 0x40, 2))) << 8 | ((rotl(y, 2) & 0xE0) | M[iy + 3]), M[iy]);
    }
  };
  // eugene ($8DF8): Eugene at column 15, up and down while items are left; once they are all
  // taken he comes down to the portal and stays, his colour changing with the clock
  P.eugene = function () {
    let flip = false;
    if (M[ITEM_COLOUR] && M[SPECIAL]) {
      const a = (M[EUGHGT] - 1) & 255;
      if (!a) flip = true; else M[EUGHGT] = a;
    } else {
      const a = (M[EUGHGT] + 1) & 255;
      if (a === 0x58) flip = true; else M[EUGHGT] = a;
    }
    if (flip) M[SPECIAL] ^= 1;
    const row = rotl(M[EUGHGT] & 0x7F, 1);
    const hl = M[0x8300 + row + 1] << 8 | (M[0x8300 + row] | 0x0F);
    if (P.DRWFIX(hl, 0x80E0, 1)) throw KILL;                                   // kill_willy_1
    const a = rotl(M[EUGHGT] & 0x78, 1) | 7;
    const l = ((a << 1) | 1) & 255, h = 0x5C + (a >> 7);
    P.colour_sprite(h << 8 | l, M[ITEM_COLOUR] ? 7 : rotr(M[CLOCK], 2) & 7);
  };
  // kong_beast ($9135): the Kong Beast caverns. The left switch first, then while the right switch
  // is untouched the wall at the right opens a pixel row a frame; the right switch drops Kong
  P.kong_beast = function () {
    P.check_switch(0x5C06);
    if (M[SPECIAL] === 2) return;
    if (M[0x7506] === 0x10) return P.kong_standing();
    if (M[0x5F71]) {
      let hl = 0x7F71, found = false;
      for (;;) {
        if (M[hl]) { found = true; break; }
        hl -= 0x100;
        if ((hl >> 8) === 0x77) break;
      }
      if (found) {
        M[hl] = 0;
        hl = (((hl >> 8) ^ 7) << 8) | 0x91;
        M[hl] = 0;
      } else {
        M[0x5F71] = M[TILES]; M[0x5F91] = M[TILES];
        M[0x80CB] = 0x72;
      }
    }
    // right_switch ($9176)
    if (P.check_switch(0x5C12)) {
      M[EUGHGT] = 0;
      M[SPECIAL] = 1;
      M[0x5E4F] = M[TILES]; M[0x5E50] = M[TILES];
      for (let h = 0x70; h < 0x78; h++) { M[h << 8 | 0x4F] = 0; M[h << 8 | 0x50] = 0; }
    }
    // kong_falling ($919D)
    if (!M[SPECIAL]) return P.kong_standing();
    if (M[EUGHGT] === 0x64) { M[SPECIAL] = 2; return; }                        // kong_gone
    const c = (M[EUGHGT] + 4) & 255;
    M[EUGHGT] = c;
    P.tone_kong(c);
    const row = rotl(c, 1);
    const hl = M[(0x8300 | row) + 1 & 0xFFFF] << 8 | (M[0x8300 | row] | 0x0F);
    P.DRWFIX(hl, 0x8100 | ((M[CLOCK] & 0x20) | 0x40), 0);
    P.add_point(0x842C);
    const at = ((0x1700 | (M[EUGHGT] & 0x78)) << 2) & 0xFFFF;
    P.colour_sprite(at | 0x0F, 6);
  };
  // Kong's fall's note ($91B0): 16 flips, C turns of DJNZ apart
  P.tone_kong = function (c) {
    let a = M[BORDER];
    P.T += 7 + 13;
    for (let d = 0x10; d; d--) { out(a); a ^= 0x18; P.T += 7 + 4 + djnz(c) + 4 + (d > 1 ? 12 : 7); }
  };
  // kong_standing ($91F9): Kong at the top, one of two frames by the clock, with the pixel test
  P.kong_standing = function () {
    if (P.DRWFIX(0x600F, 0x8100 | (M[CLOCK] & 0x20), 1)) throw KILL;          // kill_willy_1
    M[0x5C2F] = 0x44; M[0x5C30] = 0x44; M[0x5C0F] = 0x44; M[0x5C10] = 0x44;
  };
  // check_switch ($921B): the switch at cell HL flips when Willy's top-left cell is at it (his
  // column plus one, rounded down to even) and it still shows its first picture: true (Z) then
  P.check_switch = function (hl) {
    if (((M[WILLY_CELL] + 1) & 0xFE) !== (hl & 255)) return false;
    if (M[WILLY_CELL + 1] !== (hl >> 8)) return false;
    let at = 0x7500 | (hl & 255);
    if (M[0x8065] !== M[at]) return false;
    M[at] = 8; at += 0x100; M[at] = 6; at += 0x100; M[at] = 6;
    return true;
  };
  // solar_beam ($8D73): the beam from row 0, column 23, down until floor or wall; a cell that is
  // not background turns it left (and back down again); on Willy (white ink, $27) it takes four
  // ticks of air
  P.solar_beam = function () {
    let hl = 0x5C17, de = 0x20;
    for (;;) {
      P.N.beam++;
      if (M[TILE_FLOOR] === M[hl] || M[TILE_WALL] === M[hl]) return;
      if (M[hl] === 0x27) { P.decrease_air(); P.decrease_air(); P.decrease_air(); P.decrease_air(); }
      else if (M[TILES] !== M[hl]) de = ((((de >> 8) ^ 0xFF) & 255) << 8) | ((de & 255) ^ 0xDF);
      M[hl] = 0x77;
      hl = (hl + de) & 0xFFFF;
    }
  };

  // ---- the items, the conveyor, the portal, the score

  // draw_items ($8F63): each item's colour stepped through four inks and its picture drawn; an item
  // whose cell has white ink (Willy is on it) is taken, 100 points. With none left the portal
  // flashes
  P.draw_items = function () {
    M[ITEM_COLOUR] = 0;
    for (let iy = ITEMS; ; iy += 5) {
      P.N.loops++;
      let a = M[iy];
      if (a === 0xFF) break;
      if (!a) continue;
      const de = M[iy + 2] << 8 | M[iy + 1];
      if ((M[de] & 7) === 7) { P.add_point(0x842C); M[iy] = 0; continue; }
      a = ((a & 0xF8) | 3) + (a & 3) & 255;
      M[iy] = a; M[de] = a; M[ITEM_COLOUR] = a;
      P.copy_rows(ITEM_GFX, M[iy + 3] << 8 | M[iy + 1], 8);
    }
    if (!M[ITEM_COLOUR]) M[PORTAL_COLOUR] |= 0x80;
  };
  // move_conveyor ($9105): the conveyor's top pixel row turned two bits one way and its third row
  // two bits the other, each from its first byte
  P.move_conveyor = function () {
    let hl = w(CONV_ADDR), de = hl;
    let b = M[CONV_LEN];
    let a, c;
    if (!M[CONV_DIR]) { a = rotl(M[hl], 2); hl = (hl + 0x200) & 0xFFFF; c = rotr(M[hl], 2); }
    else { a = rotr(M[hl], 2); hl = (hl + 0x200) & 0xFFFF; c = rotl(M[hl], 2); }
    let l = hl & 255, e = de & 255;
    const h = hl >> 8, d = de >> 8;
    for (let n = b || 256; n; n--) {
      P.N.ldir++;
      M[d << 8 | e] = a; M[h << 8 | l] = c;
      l = (l + 1) & 255; e = (e + 1) & 255;
    }
  };
  // check_portal ($8FC5): Willy's top-left cell on the portal's while it flashes: true, the next
  // cavern. Otherwise the portal is coloured and drawn (DRWFIX, no test)
  P.check_portal = function () {
    let hl = w(PORTAL_CELL);
    if (M[WILLY_CELL] === (hl & 255) && M[WILLY_CELL + 1] === (hl >> 8) && (M[PORTAL_COLOUR] & 0x80)) return true;
    const a = M[PORTAL_COLOUR];
    M[hl] = a; hl = (hl + 1) & 0xFFFF; M[hl] = a; hl = (hl + 0x1F) & 0xFFFF; M[hl] = a;
    hl = (hl + 1) & 0xFFFF; M[hl] = a;
    P.DRWFIX(w(PORTAL_SCR), PORTAL_GFX, 0);
    return false;
  };
  // add_point ($90FE) and carry_digit ($90EA): one added to the score digit at HL, a '9' carrying
  // to the digit before; a carry into the ten-thousands is an extra life, with the screen flash
  P.add_point = function (hl) {
    for (;;) {
      if (M[hl] !== 0x39) { M[hl] = (M[hl] + 1) & 255; return; }
      M[hl] = 0x30;
      hl = (hl - 1) & 0xFFFF;
      if ((hl & 255) === 0x2A) { M[LIFE_FLASH] = 8; M[NOMEN] = (M[NOMEN] + 1) & 255; }
    }
  };

  // ---- the main loop

  // one pass of LOOP ($870E): returns where the game goes next: 'LOOP', 'START', 'MANDEAD',
  // 'NXSHEET' or 'NEWSHT'
  P.pass = function* () {
    yield { cp: LOOP };
    let hl = 0x50A0;
    for (let b = M[NOMEN]; b; b = (b - 1) & 255) {
      yield { cp: 0x8727 };
      P.DRWFIX(hl, 0x8200 | (rotl(M[NOTE_COUNT], 3) & 0x60), 0);
      hl = (hl + 2) & 0xFFFF;
    }
    if (M[CHEAT] === 7) { yield { cp: 0x873C }; P.DRWFIX(hl, 0xBAE0, 0); }
    ldir(0x5E00, 0x5C00, 0x200);
    ldir(0x7000, 0x6000, 0x1000);
    try {
      yield { cp: 0x8755 }; P.move_hguardians();
      yield { cp: 0x875C }; if (!M[DEMO]) P.move_willy();
      yield { cp: 0x8763 }; if (!M[DEMO]) P.check_cells();
      yield { cp: 0x8766 }; P.draw_hguardians();
      yield { cp: 0x8769 }; P.move_conveyor();
      yield { cp: 0x876C }; P.draw_items();
      yield { cp: 0x8774 }; if (M[SHEET] === 4) P.eugene();
      if (M[SHEET] === 0x0D) P.skylabs();
      else {
        yield { cp: 0x8784 }; if (M[SHEET] >= 8) P.move_vguardians();
        yield { cp: 0x878C }; if (M[SHEET] === 7) P.kong_beast();
        yield { cp: 0x8794 }; if (M[SHEET] === 0x0B) P.kong_beast();
        yield { cp: 0x879C }; if (M[SHEET] === 0x12) P.solar_beam();
      }
      yield { cp: 0x879F }; if (P.check_portal()) return 'NXSHEET';
    } catch (e) {
      if (e !== KILL) throw e;
      M[WILLY_AIR] = 0xFF;                       // kill_willy ($8D07), then on at $87A2
    }
    ldir(0x6000, 0x4000, 0x1000);
    if (M[LIFE_FLASH]) {
      const a = (M[LIFE_FLASH] - 1) & 255;
      M[LIFE_FLASH] = a;
      fill(0x5C00, 0x1FF, rotl(a, 3) & 0x38);
    }
    ldir(0x5C00, 0x5800, 0x200);                 // show_frame ($87C8)
    yield { cp: 0x87DC }; P.PMESS(SCORBUF, 0x507A, 6);
    yield { cp: 0x87E8 }; P.PMESS(HGHSCOR, 0x506B, 6);
    yield { cp: 0x87EB }; if (P.decrease_air()) return 'MANDEAD';
    // check_break ($87F1): CAPS SHIFT and SPACE
    if (!((inp(0xFEFE) | inp(0x7FFE)) & 1)) return 'START';
    // check_pause ($8801): any key from A to G, then a key on any other row
    if ((inp(0xFDFE) & 0x1F) !== 0x1F) { while ((inp(0x02FE) & 0x1F) === 0x1F) yield; }
    if (M[WILLY_AIR] === 0xFF) return 'MANDEAD';                // check_dead ($8815)
    // check_music ($881D): H to ENTER switch the tune, a key held switching it once
    if ((inp(0xBFFE) & 0x1F) === 0x1F) M[MUSIC] &= ~1;
    else if (!(M[MUSIC] & 1)) M[MUSIC] ^= 3;
    if (!(M[MUSIC] & 2)) P.play_note();
    // NONOTE4 ($885F): in the demo, its count of frames, and any key or the fire button leaves it
    if (M[DEMO]) {
      const a = (M[DEMO] - 1) & 255;
      if (!a) return 'MANDEAD';
      M[DEMO] = a;
      if ((inp(0x00FE) & 0x1F) !== 0x1F) return 'START';
      if (M[KEMP] && inp(M[KEMP] << 8 | 0x1F)) return 'START';
    }
    // NODEM1 ($8884): with the cheat on, 6 and the binary keys 1 to 5 teleport
    if (!(inp(0xEFFE) & 0x10) && M[CHEAT] === 7) {
      const a = (~inp(0xF7FE)) & 0x1F;
      if (a < 0x14) { M[SHEET] = a; return 'NEWSHT'; }
    }
    P.check_cheat();
    return 'LOOP';
  };
  // play_note ($8836): the in-game tune's next note, counted by $845B, two passes a note, from the
  // table at $858C: 768 turns of a loop that flips the speaker every so many turns
  P.play_note = function () {
    const a = (M[NOTE_COUNT] + 1) & 255;
    M[NOTE_COUNT] = a;
    const hl = 0x858C + ((a & 0x7E) >> 1);
    let v = M[BORDER], e = M[hl];
    P.T += 13 + 4 + 13 + 7 + 4 + 4 + 7 + 10 + 11 + 13 + 7 + 10;
    for (let c = 3; c; c--) {
      for (let b = 256; b; b--) {
        out(v);
        e = (e - 1) & 255; P.T += 4;
        if (e) P.T += 12; else { P.T += 7 + 7 + 7; e = M[hl]; v ^= 0x18; }
        P.T += b > 1 ? 13 : 8;
      }
      P.T += 4 + (c > 1 ? 12 : 7);
    }
  };
  // CKCHEAT ($88A8): the next key of the cheat code 6031769, two rows a key from CHEATDT
  P.check_cheat = function () {
    const n = M[CHEAT];
    if (n === 7) return;
    const ix = CHEATDT + rotl(n, 1);
    let a = inp(0xF7FE) & 0x1F;
    if (a !== M[ix]) {
      if (a === 0x1F || a === M[ix - 2]) return;
      M[CHEAT] = 0; return;
    }
    a = inp(0xEFFE) & 0x1F;                       // CKNXCHT ($88D8)
    if (a !== M[ix + 1]) {
      if (a === 0x1F || a === M[ix - 1]) return;
      M[CHEAT] = 0; return;
    }
    M[CHEAT] = (n + 1) & 255;                     // INCCHT ($88F5)
  };

  // ---- the end of a life, of a cavern and of a game

  // MANDEAD ($88FF): in the demo the next cavern; otherwise the screen's colours step from white
  // ink to black, a falling tone with each, then a life is lost or the game is over
  P.MANDEAD = function* () {
    if (M[DEMO]) return 'NXSHEET';
    let a = 0x47;
    do {
      fill(0x5800, 0x1FF, a);
      P.tone_death(a);
      a = (a - 1) & 255;
    } while (a !== 0x3F);
    if (!M[NOMEN]) return yield* P.ENDGAM();
    M[NOMEN] = (M[NOMEN] - 1) & 255;
    return 'NEWSHT';
  };
  // the death's tone (TM21, $8928): C flips of the speaker (the colour rotated), D turns apart
  P.tone_death = function (e) {
    const d = (((~e) & 7) << 3) | 7;
    let a = 0;
    P.T += 21 + 4 + 4 + 7 + 8 + 8 + 4 + 8 + 8 + 8 + 7 + 4;
    for (let c = rotr(e, 3) || 256; c; c--) { out(a); a ^= 0x18; P.T += 7 + 4 + djnz(d) + 4 + (c > 1 ? 12 : 7); }
    P.T += 4 + 4 + 7 + 12;
  };
  // ENDGAM ($8944) and FEET ($8963): the high score kept, then the boot comes down on Willy, and
  // GAME OVER flashes; back to the title screen
  P.ENDGAM = function* () {
    let higher = true;
    for (let k = 0; k < 6; k++) {
      const s = M[SCORBUF + k], h = M[HGHSCOR + k];
      if (s < h) { higher = false; break; }
      if (s !== h) break;
    }
    if (higher) ldir(SCORBUF, HGHSCOR, 6);
    fill(0x4000, 0x0FFF, 0);
    M[EUGHGT] = 0;
    yield { cp: 0x897C }; P.DRWFIX(0x488F, 0x8240, 0);
    yield { cp: 0x8987 }; P.DRWFIX(0x48CF, 0xB6E0, 0);
    do {
      const y = M[EUGHGT];
      const l = M[0x8300 | y] | 0x0F, h = (M[(0x8300 | y) + 1 & 0xFFFF] - 0x20) & 255;
      yield { cp: 0x899E }; P.DRWFIX(h << 8 | l, 0xBAE0, 0);
      P.tone_boot((~M[EUGHGT]) & 255);
      fill(0x5800, 0x1FF, (rotl(M[EUGHGT] & 0x0C, 1) | 0x47) & 255);
      M[EUGHGT] = (M[EUGHGT] + 4) & 255;
    } while (M[EUGHGT] !== 0xC4);
    yield { cp: 0x89DD }; P.PMESS(0x844F, 0x40CA, 4);
    yield { cp: 0x89E9 }; P.PMESS(0x8453, 0x40D2, 4);
    // game_over_flash ($89EC): 6 x 256 steps, each a wait of 256 turns and the eight letters'
    // inks set from C
    P.T += 10 + 7;
    for (let d = 6; d; d--) {
      for (let c = 256; c; c--) {
        P.T += djnz(0);
        let a = c & 255;
        for (const at of [0x58CA, 0x58CB, 0x58CC, 0x58CD, 0x58D2, 0x58D3, 0x58D4, 0x58D5]) { M[at] = (a & 7) | 0x40; a = ((a & 7) | 0x40) + 1; }
        P.T += 4 + 7 + 7 + 13 + 7 * (4 + 7 + 7 + 13) + 4 + (c > 1 ? 12 : 7);
      }
      P.T += 4 + (d > 1 ? 12 : 7);
    }
    return 'START';
  };
  // the boot's tone (TM111, $89AA): 64 flips, E turns apart
  P.tone_boot = function (e) {
    let a = 0;
    P.T += 13 + 4 + 4 + 4 + 10;
    for (let c = 0x40; c; c--) { out(a); a ^= 0x18; P.T += 7 + 4 + djnz(e) + 4 + (c > 1 ? 12 : 7); }
  };

  // NXSHEET ($9028): the next cavern; after the twentieth, in a game (not the demo, not with the
  // cheat on), the ending first. Then the cavern's colours flash and, in a game, the air left is
  // counted into the score
  P.NXSHEET = function* () {
    let a = (M[SHEET] + 1) & 255;
    if (a === 0x14) {
      if (!M[DEMO] && M[CHEAT] !== 7) P.swordfish();
      a = 0;
    }
    // cavern_flash ($9091)
    M[SHEET] = a;
    for (let v = 0x3F; v; v--) {
      fill(0x5800, 0x1FF, v);
      P.T += 10 + 4 * (djnz(0) + 4 + 12) - 5;
    }
    if (M[DEMO]) return 'NEWSHT';
    // air_bonus ($90B4)
    for (;;) {
      yield { cp: 0x90B4 }; if (P.decrease_air()) return 'NEWSHT';
      yield { cp: 0x90BD }; P.add_point(0x842E);
      yield { cp: 0x90C9 }; P.PMESS(SCORBUF, 0x507A, 6);
      P.tone_bonus(rotl((~M[AIR]) & 0x3F, 1));
    }
  };
  // the air bonus's tone ($90CC): four cycles, D turns of DJNZ each half
  P.tone_bonus = function (d) {
    P.T += 7 + 13 + 4 + 7 + 8 + 4;
    for (let c = 4; c; c--) {
      P.T += 7; out(0); P.T += 4 + djnz(d) + 7; out(0x18); P.T += 4 + djnz(d) + 4 + (c > 1 ? 12 : 7);
    }
  };
  // swordfish ($903E): the ending: Willy by the house, the swordfish over the portal, their colours,
  // and the ending's tune
  P.swordfish = function () {
    P.DRWFIX(0x4053, 0x8260, 0);
    P.DRWFIX(0x40B3, 0xB2E0, 0);
    let hl = 0x5853;
    const put = v => { M[hl] = v; };
    put(0x2F); hl++; put(0x2F); hl += 0x1F; put(0x27); hl++; put(0x27);
    hl += 0x1F; hl++; hl += 0x1F; put(0x45); hl++; put(0x45); hl += 0x1F; put(0x46); hl++; put(0x47);
    hl += 0x1F; put(0); hl++; put(0);
    let a = 0;
    P.T += 10 + 7 + 4;
    for (let d = 0x32; d; d--) {
      for (let c = 256; c; c--) {
        out(a); a ^= 0x18;
        const b = ((c & 255) + 3 * d) & 255;
        P.T += 7 + 4 + 4 + 4 + 4 + 4 + 4 + 4 + djnz(b) + 4 + (c > 1 ? 12 : 7);
      }
      P.T += 4 + (d > 1 ? 12 : 7);
    }
  };

  // ---- the whole program

  // from $8400 (begin) or one of the places the game jumps back to: 'START', 'NEWSHT', 'LOOP'
  P.program = function* (at = 'begin') {
    let go = at === 'begin' ? 'START' : at;
    for (;;) {
      if (go === 'START') { yield* P.START(); P.new_game(); go = 'NEWSHT'; }
      else if (go === 'NEWSHT') { yield* P.NEWSHT(); go = 'LOOP'; }
      else if (go === 'LOOP') go = yield* P.pass();
      else if (go === 'MANDEAD') go = yield* P.MANDEAD();
      else if (go === 'NXSHEET') go = yield* P.NXSHEET();
      else throw new Error('the port went to ' + go);
    }
  };
  return P;
}

root.MMPort = { makePort, CHECKPOINTS, LOOP, KILL };
})(typeof window !== 'undefined' ? window : globalThis);
