// The sprites in play. The interrupts: play's IRQ (irq_play: CIA 1's timers A and B, which move
// sprite pairs 0 and 1 down the screen, and the raster chain), its NMI (nmi_play: CIA 2's timers,
// pairs 2 and 3), each going on through a JMP whose operand the handlers rewrite; the raster chain's
// handlers, which stop and restart the timers each frame, show the panel and the playfield, and copy
// the shadow registers into the video chip; and their installation (play_irq_install,
// sprites_init). Then the main program's side: each figure's frame built from packed pieces into
// its sprite buffers (frame_build, piece_place, piece_unpack, half_copy).
(function (root) {
'use strict';
const G = root.SWGroups = root.SWGroups || {};
G.sprites = function (P) {
  const M = P.M, io = P.io, N = root.SWNames;
  const need = names => names.map(n => {
    if (N[n] === undefined) throw new Error('g-sprites: ' + n + ' is not in port/src/names.js (node port/scripts/names.js)');
    return N[n];
  });
  const [frame_top_left, frame_top_right, frame_top_third, frame_mid_left, frame_mid_right, frame_mid_third,
    frame_bottom_left, frame_bottom_right, frame_bottom_third, pair_mirror, band_timer_low, band_timer_high,
    timer_periods, pair_pointer_offset, pair_x_register, pair_y_register, pair_colour_register, pair_sprite_bits,
    x_high_bits, pair_first_pointer, pair_second_pointer, pair_colour, buffer_block_low, buffer_block_high,
    piece_cache, piece_cache_flip, mirror_index] = need(['frame_top_left', 'frame_top_right', 'frame_top_third',
    'frame_mid_left', 'frame_mid_right', 'frame_mid_third', 'frame_bottom_left', 'frame_bottom_right',
    'frame_bottom_third', 'pair_mirror', 'band_timer_low', 'band_timer_high', 'timer_periods', 'pair_pointer_offset',
    'pair_x_register', 'pair_y_register', 'pair_colour_register', 'pair_sprite_bits', 'x_high_bits',
    'pair_first_pointer', 'pair_second_pointer', 'pair_colour', 'buffer_block_low', 'buffer_block_high', 'piece_cache',
    'piece_cache_flip', 'mirror_index']);
  const hex = a => '$' + a.toString(16).toUpperCase().padStart(4, '0');
  const word = a => M[a] | M[a + 1] << 8;

  // --- the interrupts ---
  // Where each self-modified JMP can lead: the handler's name, or null for the code that only goes
  // on (the JMP's own next instruction, or the plain return).
  const PAIR0 = { 0x4084: null, 0x40B4: 'pair0_band_half', 0x40CD: 'pair0_band_end', 0x40E5: 'pair0_top' };
  const PAIR1 = { 0x408B: null, 0x4103: 'pair1_band_half', 0x4116: 'pair1_band_end', 0x412D: 'pair1_top' };
  const PAIR2 = { 0x40A8: null, 0x4145: 'pair2_band_half', 0x4159: 'pair2_band_end', 0x4171: 'pair2_top' };
  const PAIR3 = { 0x40AF: null, 0x418A: 'pair3_band_half', 0x419D: 'pair3_band_end', 0x41B4: 'pair3_top' };
  const RASTER = { 0x408B: null, 0x41D1: 'frame_top_irq', 0x43F1: 'timers_start_irq', 0x44BB: 'panel_irq',
    0x4499: 'playfield_irq', 0x453F: 'shadows_copy_irq', 0x4582: 'sprites_hide_irq', 0x447B: 'panel_end_irq' };
  // the routine at the JMP's operand (at), by its address
  const go = (to, at, who) => {
    const a = word(at), name = to[a];
    if (name === undefined) throw new Error(who + ': no routine the port knows at ' + hex(a) + ' (the operand at ' + hex(at) + ')');
    if (name) P[name]();
  };

  // irq_play ($4076): play's IRQ. When CIA 1 raised it ($DC0D bit 7): timer A runs sprite pair 0's
  // handler (timer_a_jump), which goes on to pair 1's when timer B fired too; without timer A,
  // pair 1's (timer_b_jump). Otherwise, when the video chip raised it ($D019 bit 7), the raster
  // interrupt is acknowledged and the raster chain's handler runs (raster_jump).
  P.irq_play = function () {
    P.inIrq++;
    try {
      const f = io.ciaRead(0x0D);
      if (f & 0x80) {
        if (f & 1) P.timer_a_jump({ a: f >> 1 });
        else P.timer_b_jump();
      } else if (io.vicRead(0x19) & 0x80) {
        io.vicWrite(0x19, 0x01);
        P.raster_jump();
      }
    } finally { P.inIrq--; }
    return {};
  };
  // timer_a_jump ($4081): the JMP to sprite pair 0's handler through its operand ($4082-$4083),
  // part of irq_play. Every pair 0 handler goes on at $4084, which takes back the flags irq_play
  // pushed (A, $DC0D shifted right once) and runs timer_b_jump when timer B fired too.
  P.timer_a_jump = function (r) {
    go(PAIR0, 0x4082, 'timer_a_jump');
    if (r.a & 1) P.timer_b_jump();
    return {};
  };
  // timer_b_jump ($4088): the JMP to sprite pair 1's handler through its operand ($4089-$408A),
  // part of irq_play; the handlers end the interrupt.
  P.timer_b_jump = function () { go(PAIR1, 0x4089, 'timer_b_jump'); return {}; };
  // raster_jump ($4097): the JMP to the raster chain's next handler through its operand
  // ($4098-$4099), part of irq_play.
  P.raster_jump = function () { go(RASTER, 0x4098, 'raster_jump'); return {}; };

  // nmi_play ($409A): play's NMI. When CIA 2 raised it ($DD0D bit 7): timer A runs sprite pair 2's
  // handler (nmi_pair2_go), which goes on to pair 3's when timer B fired too; without timer A,
  // pair 3's (timer2b_jump).
  P.nmi_play = function () {
    P.inIrq++;
    try {
      const f = io.cia2Read(0x0D);
      if (f & 0x80) {
        if (f & 1) P.nmi_pair2_go({ a: f >> 1 });
        else P.timer2b_jump();
      }
    } finally { P.inIrq--; }
    return {};
  };
  // nmi_pair2_go ($40A4): part of nmi_play: the flags (A, $DD0D shifted right once) kept on the
  // stack, then timer2a_jump.
  P.nmi_pair2_go = function (r) { return P.timer2a_jump(r); };
  // timer2a_jump ($40A5): the JMP to sprite pair 2's handler through its operand ($40A6-$40A7),
  // part of nmi_play. Every pair 2 handler goes on at $40A8, which takes back the flags and runs
  // timer2b_jump when timer B fired too.
  P.timer2a_jump = function (r) {
    go(PAIR2, 0x40A6, 'timer2a_jump');
    if (r.a & 1) P.timer2b_jump();
    return {};
  };
  // timer2b_jump ($40AC): the JMP to sprite pair 3's handler through its operand ($40AD-$40AE),
  // part of nmi_play; the handlers end the interrupt.
  P.timer2b_jump = function () { go(PAIR3, 0x40AD, 'timer2b_jump'); return {}; };
  // rti_reset ($40B3): a lone RTI, where play points the RESET vector.
  P.rti_reset = function () { return {}; };

  // The four pairs' band handlers. Pair n is sprites 2n and 2n+1, with its pointers at $2BF8 + 2n
  // and $2FF8 + 2n (both playfield screens), its Y registers at $D001 + 4n and $D003 + 4n, its band
  // count at $18 + n, and its timer: CIA 1's A, CIA 1's B, CIA 2's A, CIA 2's B.
  const PAIRS = [
    { ptr: 0x2BF8, y: 0x01, count: 0x18, cr: v => io.ciaWrite(0x0E, v), op: 0x4082 },
    { ptr: 0x2BFA, y: 0x05, count: 0x19, cr: v => io.ciaWrite(0x0F, v), op: 0x4089 },
    { ptr: 0x2BFC, y: 0x09, count: 0x1A, cr: v => io.cia2Write(0x0E, v), op: 0x40A6 },
    { ptr: 0x2BFE, y: 0x0D, count: 0x1B, cr: v => io.cia2Write(0x0F, v), op: 0x40AD },
  ];
  // both sprites' pointers on by one block in both screens
  const pointersOn = p => {
    for (const a of [p.ptr, p.ptr + 0x400, p.ptr + 1, p.ptr + 0x401]) M[a] = (M[a] + 1) & 255;
  };
  // both sprites 21 lines further down: the first's Y as the chip holds it, plus 21
  const bandDown = p => {
    const v = (io.vicRead(p.y) + 0x15) & 255;
    io.vicWrite(p.y, v);
    io.vicWrite(p.y + 2, v);
  };
  // the next handler: its address's low byte, and its high byte where the handler writes it
  const next = (p, lo, hi) => { M[p.op] = lo; if (hi !== undefined) M[p.op + 1] = hi; };
  // half way down a band: the pointers on, so the rest of the band reads the next block; next time
  // the band's end
  const bandHalf = (p, lo, hi) => { pointersOn(p); next(p, lo, hi); return {}; };
  // the end of a band: the pointers on, and one band fewer; at none left the timer stops (and the
  // next handler stays this one), otherwise the sprites move down a band and next time is the half
  const bandEnd = (p, lo, hi) => {
    pointersOn(p);
    M[p.count] = (M[p.count] - 1) & 255;
    if (!M[p.count]) { p.cr(0x00); return {}; }
    bandDown(p);
    next(p, lo, hi);
    return {};
  };
  // the first timer interrupt, near the figure's top: the timer restarted free-running from its
  // latch (the band-half period timers_start_irq left there), the sprites down a band, and next
  // time the half
  const bandTop = (p, lo, hi) => { p.cr(0x11); bandDown(p); next(p, lo, hi); return {}; };

  // pair0_band_half ($40B4), pair0_band_end ($40CD), pair0_top ($40E5): sprite pair 0's (figure
  // 0's) handlers, on CIA 1's timer A.
  P.pair0_band_half = function () { return bandHalf(PAIRS[0], 0xCD, 0x40); };
  P.pair0_band_end = function () { return bandEnd(PAIRS[0], 0xB4, 0x40); };
  P.pair0_top = function () { return bandTop(PAIRS[0], 0xB4, 0x40); };
  // pair1_band_half ($4103), pair1_band_end ($4116), pair1_top ($412D): pair 1's, on CIA 1's timer
  // B; they rewrite only the operand's low byte.
  P.pair1_band_half = function () { return bandHalf(PAIRS[1], 0x16); };
  P.pair1_band_end = function () { return bandEnd(PAIRS[1], 0x03); };
  P.pair1_top = function () { return bandTop(PAIRS[1], 0x03); };
  // pair2_band_half ($4145), pair2_band_end ($4159), pair2_top ($4171): pair 2's, on CIA 2's timer
  // A (an NMI); low byte only.
  P.pair2_band_half = function () { return bandHalf(PAIRS[2], 0x59); };
  P.pair2_band_end = function () { return bandEnd(PAIRS[2], 0x45); };
  P.pair2_top = function () { return bandTop(PAIRS[2], 0x45); };
  // pair3_band_half ($418A), pair3_band_end ($419D), pair3_top ($41B4): pair 3's, on CIA 2's timer
  // B; the half rewrites the low byte only.
  P.pair3_band_half = function () { return bandHalf(PAIRS[3], 0x9D); };
  P.pair3_band_end = function () { return bandEnd(PAIRS[3], 0x8A, 0x41); };
  P.pair3_top = function () { return bandTop(PAIRS[3], 0x8A, 0x41); };

  // frame_top_irq ($41D1, line $FC): the four timers stopped and both CIAs' flags read; the frame
  // counted in $16 for the main loop; the scroll moved (scroll_step); each pair's timer pointed at
  // its first handler; no sprite expanded; then for each pair, from its figure's variables (X $1C,
  // X high $20, Y $24, priority $2C, by pair) and its colour (pair_colour): its X, Y, colour and
  // first pointers in the shadow registers ($273C-$2756; pair 3's straight into the chip and the
  // screens), its X high bits and priority gathered ($2748, $2750), its timer loaded with the
  // cycles from line $13 to its top (band_timer_low/high by its Y, less 10 on CIA 1) and its band
  // count set to 2. Then the next interrupt at line $12 (timers_start_irq) and, with interrupts
  // on again, the screens flipped when a column is due (scroll_flip).
  P.frame_top_irq = function () {
    io.ciaWrite(0x0E, 0); io.ciaWrite(0x0F, 0); io.cia2Write(0x0E, 0); io.cia2Write(0x0F, 0);
    io.ciaRead(0x0D); io.cia2Read(0x0D);
    M[0x16] = (M[0x16] + 1) & 255;
    P.scroll_step();
    M[0x4082] = 0xE5; M[0x4083] = 0x40;
    M[0x4089] = 0x2D; M[0x408A] = 0x41;
    M[0x40A6] = 0x71; M[0x40A7] = 0x41;
    M[0x40AD] = 0xB4; M[0x40AE] = 0x41;
    io.vicWrite(0x1D, 0); io.vicWrite(0x17, 0);
    M[0x2748] = 0; M[0x2750] = 0;
    const timer = [v => { io.ciaWrite(0x04, v[0]); io.ciaWrite(0x05, v[1]); },
      v => { io.ciaWrite(0x06, v[0]); io.ciaWrite(0x07, v[1]); },
      v => { io.cia2Write(0x04, v[0]); io.cia2Write(0x05, v[1]); }];
    // the X high bits of a pair's two sprites: its X high byte's bit 0, then the carry from the
    // second sprite's X (24 pixels on)
    const xHigh = (n, carry) => {
      const k = ((M[0x20 + n] & 1) << 1) | carry;
      M[0x2748] |= M[x_high_bits + k] & M[pair_sprite_bits + n];
    };
    for (let n = 0; n < 3; n++) {
      M[0x2751 + 2 * n] = M[pair_first_pointer + n];
      M[0x2752 + 2 * n] = M[pair_second_pointer + n];
      const y = M[0x24 + n];
      M[0x273D + 4 * n] = y; M[0x273F + 4 * n] = y;
      let lo = M[band_timer_low + y], hi = M[band_timer_high + y];
      if (n < 2) { const t = lo - 0x0A; lo = t & 255; hi = (hi - (t < 0 ? 1 : 0)) & 255; }
      timer[n]([lo, hi]);
      const c = M[pair_colour + n];
      M[0x2749 + 2 * n] = c; M[0x274A + 2 * n] = c;
      M[0x18 + n] = 2;
      M[0x2750] |= M[0x2C + n] & M[pair_sprite_bits + n];
      const x = M[0x1C + n], s = x + 0x18;
      M[0x273C + 4 * n] = x; M[0x273E + 4 * n] = s & 255;
      xHigh(n, s > 255 ? 1 : 0);
    }
    // pair 3, straight into both screens' pointers and the chip, through the pair tables
    let y = M[pair_pointer_offset + 3];
    M[0x2B00 + y] = M[0x2F00 + y] = M[pair_first_pointer + 3];
    y = (y + 1) & 255;
    M[0x2B00 + y] = M[0x2F00 + y] = M[pair_second_pointer + 3];
    y = M[pair_y_register + 3];
    const y3 = M[0x27];
    io.write(0xD000 + y, y3);
    io.write(0xD000 + ((y + 2) & 255), y3);
    io.cia2Write(0x06, M[band_timer_low + y3]); io.cia2Write(0x07, M[band_timer_high + y3]);
    y = M[pair_colour_register + 3];
    io.write(0xD000 + y, M[pair_colour + 3]); io.write(0xD001 + y, M[pair_colour + 3]);
    M[0x1B] = 2;
    M[0x2750] |= M[0x2F] & M[pair_sprite_bits + 3];
    const x3 = M[0x1F], s3 = x3 + 0x18;
    y = M[pair_x_register + 3];
    io.write(0xD000 + y, x3); io.write(0xD002 + y, s3 & 255);
    xHigh(3, s3 > 255 ? 1 : 0);
    io.vicWrite(0x11, io.vicRead(0x11) | 0x90);
    io.vicWrite(0x12, 0x12);
    M[0x4098] = 0xF1; M[0x4099] = 0x43;
    P.cli();
    P.scroll_flip();
    return {};
  };
  // timers_start_irq ($43F1, line $12): waits for line $13, starts the four timers together as
  // one-shots from the counts frame_top_irq loaded, then sets each timer's latch to the band-half
  // period (timer_periods: CIA 1's at $444F/$4451, CIA 2's at $4453/$4455) for when its pair's
  // first handler restarts it free-running. Next: line $28, panel_irq.
  P.timers_start_irq = function () {
    do P.count('timers_start_wait'); while (io.vicRead(0x12) !== 0x13);
    io.ciaWrite(0x0E, 0x19); io.ciaWrite(0x0F, 0x19); io.cia2Write(0x0E, 0x19); io.cia2Write(0x0F, 0x19);
    const t = timer_periods;
    io.ciaWrite(0x04, M[t]); io.ciaWrite(0x05, M[t + 2]);
    io.ciaWrite(0x06, M[t]); io.ciaWrite(0x07, M[t + 2]);
    io.cia2Write(0x04, M[t + 4]); io.cia2Write(0x05, M[t + 6]);
    io.cia2Write(0x06, M[t + 4]); io.cia2Write(0x07, M[t + 6]);
    io.vicWrite(0x11, io.vicRead(0x11) & 0x7F);
    io.vicWrite(0x12, 0x28);
    M[0x4098] = 0xBB; M[0x4099] = 0x44;
    return {};
  };
  // panel_end_irq ($447B, line $EA, below the playfield): the panel's screen and font again ($D018 =
  // $98), no fine scroll or multicolour; next: line $FC, frame_top_irq.
  P.panel_end_irq = function () {
    M[0x4098] = 0xD1; M[0x4099] = 0x41;
    io.vicWrite(0x16, io.vicRead(0x16) & 0xE8);
    io.vicWrite(0x18, 0x98);
    io.vicWrite(0x12, 0xFC);
    return {};
  };
  // playfield_irq ($4499, the line in $E8, under the message window): the playfield's screen
  // ($D018 from $BA) in multicolour with the fine scroll $BB; next: line $7A, shadows_copy_irq.
  P.playfield_irq = function () {
    io.vicWrite(0x18, M[0xBA]);
    io.vicWrite(0x16, (io.vicRead(0x16) & 0xF8) | M[0xBB] | 0x10);
    io.vicWrite(0x12, 0x7A);
    M[0x4098] = 0x3F; M[0x4099] = 0x45;
    return {};
  };
  // panel_irq ($44BB, line $28): the portrait, six sprites in a 2 x 3 block at the top left
  // (blocks $30-$35 in all three screens' pointers, blue), the next interrupt at the line in $E8
  // (playfield_irq); then, with interrupts on again, a frame of sound (music_tick) and the hidden
  // screen's copy (screen_prepare).
  P.panel_irq = function () {
    io.vicWrite(0x15, 0xFF);
    for (let x = 0, a = 0x30; x < 6; x++, a++) { M[0x2BF8 + x] = a; M[0x2FF8 + x] = a; M[0x27F8 + x] = a; }
    for (const r of [0x00, 0x02, 0x04]) io.vicWrite(r, 0x2A);
    for (const r of [0x06, 0x08, 0x0A]) io.vicWrite(r, 0x42);
    io.vicWrite(0x10, 0); io.vicWrite(0x1B, 0);
    io.vicWrite(0x01, 0x3C); io.vicWrite(0x07, 0x3C);
    io.vicWrite(0x03, 0x51); io.vicWrite(0x09, 0x51);
    io.vicWrite(0x05, 0x66); io.vicWrite(0x0B, 0x66);
    for (let r = 0x27; r <= 0x2C; r++) io.vicWrite(r, 0x06);
    io.vicWrite(0x12, M[0xE8]);
    M[0x4098] = 0x99; M[0x4099] = 0x44;
    P.cli();
    P.music_tick();
    P.screen_prepare();
    return {};
  };
  // shadows_copy_irq ($453F, line $7A): the shadow registers of sprites 0-5 (pairs 0-2) into the
  // chip (X and Y, colours) and both screens' pointers, then the X high bits and the priority;
  // next: line $E4, sprites_hide_irq.
  P.shadows_copy_irq = function () {
    for (let x = 0; x < 6; x++) {
      io.vicWrite(0x00 + x, M[0x273C + x]);
      io.vicWrite(0x06 + x, M[0x2742 + x]);
      io.vicWrite(0x27 + x, M[0x2749 + x]);
      M[0x2BF8 + x] = M[0x2FF8 + x] = M[0x2751 + x];
    }
    io.vicWrite(0x10, M[0x2748]);
    io.vicWrite(0x1B, M[0x2750]);
    io.vicWrite(0x12, 0xE4);
    M[0x4098] = 0x82; M[0x4099] = 0x45;
    return {};
  };
  // sprites_hide_irq ($4582, line $E4): all eight sprites pointed at block $99 (blank) in all three
  // screens, for the panel below; next: line $EA, panel_end_irq.
  P.sprites_hide_irq = function () {
    for (let x = 0; x < 8; x++) M[0x2BF8 + x] = M[0x2FF8 + x] = M[0x27F8 + x] = 0x99;
    io.vicWrite(0x12, 0xEA);
    M[0x4098] = 0x7B; M[0x4099] = 0x44;
    return {};
  };

  // --- their installation ---
  // play_irq_install ($3FA0): the four CIA timers stopped, only their timer A and B interrupts let
  // in (CIA 1's as IRQs, CIA 2's as NMIs), the sprites set up (sprites_init); then, interrupts off,
  // the NMI vector at nmi_play, RESET at rti_reset, the IRQ at irq_play, and the raster chain
  // started at line $FC with frame_top_irq, the raster interrupt on.
  P.play_irq_install = function () {
    io.ciaWrite(0x0E, 0); io.ciaWrite(0x0F, 0); io.cia2Write(0x0E, 0); io.cia2Write(0x0F, 0);
    io.ciaWrite(0x0D, 0x7F); io.cia2Write(0x0D, 0x7F);
    io.ciaRead(0x0D); io.cia2Read(0x0D);
    io.ciaWrite(0x0D, 0x83); io.cia2Write(0x0D, 0x83);
    const r = P.sprites_init();
    P.sei();
    M[0xFFFA] = 0x9A; M[0xFFFB] = 0x40;
    M[0xFFFC] = 0xB3; M[0xFFFD] = 0x40;
    M[0xFFFE] = 0x76; M[0xFFFF] = 0x40;
    io.vicWrite(0x12, 0xFC);
    io.vicWrite(0x11, io.vicRead(0x11) & 0x7F);
    P.store(0x4098, 0xD1); P.store(0x4099, 0x41);
    io.vicWrite(0x1A, 0x01); io.vicWrite(0x19, 0x01);
    return { a: 0x01, x: r.x, y: r.y };
  };
  // sprites_init ($4006): all eight sprites on, multicolour (shared colours white and black), the
  // playfield's font at $3000 ($D018 bits 4-7 = $C), no fine scroll; the four figures' sprite
  // pairs off the right edge (X $C8, X high 1, Y $89), light blue, built empty (frame $CE, the
  // first set of pieces, no third column); the panel's portrait built as frame $22.
  P.sprites_init = function () {
    io.vicWrite(0x15, 0xFF); io.vicWrite(0x1C, 0xFF);
    io.vicWrite(0x25, 0x01); io.vicWrite(0x26, 0x00);
    io.vicWrite(0x18, (io.vicRead(0x18) & 0x0F) | 0xC0);
    io.vicWrite(0x16, io.vicRead(0x16) & 0xF0);
    for (let x = 0; x < 4; x++) {
      P.store(0x20 + x, 0x01);
      P.store(0x1C + x, 0xC8);
      P.store(0x24 + x, 0x89);
      M[pair_colour + x] = 0x0E;
    }
    M[0x39] = 0; M[0x3A] = 0;
    for (const x of [0, 2, 4, 6]) P.fig_frame_build({ a: 0xCE, x, y: 0 });
    return P.portrait_frame_build({ a: 0x22, x: 8, y: 0 });
  };

  // --- the shapes ---
  // fig_frame_build ($45A9): frame A built into a figure's buffer columns X and X + 1 (Y = 1
  // mirrored), with the joining blocks the bands need (frame_build, $38 = 0).
  P.fig_frame_build = function (r) {
    M[0x35] = r.a;
    return P.frame_build({ a: 0, x: r.x, y: r.y });
  };
  // portrait_frame_build ($45B0): frame A built into the portrait's buffers (X = 8), without the
  // joining blocks (frame_build, $38 = 1).
  P.portrait_frame_build = function (r) {
    M[0x35] = r.a;
    return P.frame_build({ a: 1, x: r.x, y: r.y });
  };
  // frame_build ($45B4): frame $35, three columns of three pieces (the nine frame_* tables), into
  // buffer columns X ($36) and X + 1: the right-hand column into X + 1 and the left into X, or the
  // other way round mirrored (Y, $37). A ($38) leaves out the joining blocks. With $3A the second
  // set of pieces ($1900/$1B00) and frame $35 + $7E (kept in $35). With $39 the third column goes
  // into buffer column 2 (3 mirrored), figure 3's pair, and its neighbour there is built empty.
  P.frame_build = function (r) {
    M[0x38] = r.a; M[0x36] = r.x; M[0x37] = r.y;
    M[0x3B] = 0; M[0x3D] = 0;
    M[0x3C] = 0x18; M[0x3E] = 0x1A;
    if (M[0x3A]) {
      M[0x3C] = (M[0x3C] + 1) & 255; M[0x3E] = (M[0x3E] + 1) & 255;
      M[0x35] = (M[0x35] + 0x7E) & 255;
    }
    const pieces = (top, mid, bottom) => {
      const f = M[0x35];
      M[0x32] = M[top + f]; M[0x33] = M[mid + f]; M[0x34] = M[bottom + f];
    };
    if (!M[0x37]) M[0x36] = (M[0x36] + 1) & 255;
    pieces(frame_top_right, frame_mid_right, frame_bottom_right);
    let o = P.piece_place({ y: M[0x35] });
    M[0x36] = (M[0x36] + (M[0x37] ? 1 : -1)) & 255;
    pieces(frame_top_left, frame_mid_left, frame_bottom_left);
    o = P.piece_place({ a: o.a, y: M[0x35] });
    if (!M[0x39]) return { a: 0, x: o.x, y: o.y };
    M[0x36] = M[0x37] ? 3 : 2;
    pieces(frame_top_third, frame_mid_third, frame_bottom_third);
    o = P.piece_place({ a: o.a, y: M[0x35] });
    M[0x36] = (M[0x36] + (M[0x37] ? -1 : 1)) & 255;
    M[0x32] = M[0x33] = M[0x34] = 0;
    return P.piece_place(o);
  };
  // piece_place ($464F): pieces $32, $33 and $34 (top, middle, bottom) into blocks 0, 2 and 4 of
  // buffer column $36, each unpacked (piece_unpack) unless the block holds that piece already the
  // same way round (piece_cache and piece_cache_flip, one table of ten for each block; the flip is
  // written only when the piece is the same). For a figure ($38 clear), blocks 1 and 3 are built
  // from their neighbours (half_copy), since the multiplexer moves the pointer on half way through
  // a band.
  P.piece_place = function (r) {
    let a = r ? r.a : undefined, x, y = r ? r.y : undefined;
    // block k (0, 1, 2 for rows 0, 2, 4) of the column, piece p
    const block = (k, p) => {
      x = M[0x36];
      const cache = piece_cache + 10 * k, flip = piece_cache_flip + 10 * k;
      a = M[cache + x];
      if (a === p) {
        a = M[0x37];
        if (a === M[flip + x]) return;
        M[flip + x] = a;
      }
      M[0x30] = M[buffer_block_low + 40 * k + x];
      M[0x31] = M[buffer_block_high + 40 * k + x];
      a = p;
      M[cache + x] = a;
      ({ a, x, y } = P.piece_unpack({ a }));
    };
    // the joining block of row j (1 or 3): from the rows above and below
    const join = j => {
      x = M[0x36];
      const row = (n, lo, hi) => { M[lo] = M[buffer_block_low + 20 * n + x]; M[hi] = M[buffer_block_high + 20 * n + x]; };
      row(j, 0x30, 0x31);
      row(j - 1, 0x4823, 0x4824);
      row(j + 1, 0x482D, 0x482E);
      ({ a, x, y } = P.half_copy());
    };
    block(0, M[0x32]);
    block(1, M[0x33]);
    a = M[0x38];
    if (!a) join(1);
    block(2, M[0x34]);
    a = M[0x38];
    if (!a) join(3);
    const out = { a, x };
    if (y !== undefined) out.y = y;
    return out;
  };
  // piece_unpack ($4715): piece A unpacked into the sprite block at ($30), from the address in the
  // piece tables at ($3B) and ($3D) (low and high bytes), written into the routine's own operands.
  // A byte below $80 is a count of bytes that follow, copied; $80 + n repeats the next byte n
  // times; until 63 bytes. Mirrored ($37), piece_unpack_flip.
  P.piece_unpack = function (r) {
    let y = r.a;
    if (M[0x37]) return P.piece_unpack_flip({ y });
    const lo = M[P.ind(0x3B, y)], hi = M[P.ind(0x3D, y)];
    M[0x4749] = M[0x4758] = M[0x476C] = lo;
    M[0x474A] = M[0x4759] = M[0x476D] = hi;
    M[0x475B] = M[0x4774] = M[0x30];
    M[0x475C] = M[0x4775] = M[0x31];
    const src = lo | hi << 8, dst = M[0x30] | M[0x31] << 8;
    let a, x = 0;
    y = 0;
    while (y !== 0x3F) {
      P.count('piece_unpack_runs');
      a = M[(src + x) & 0xFFFF];
      if (a & 0x80) {
        let n = a & 0x7F;
        M[0x02] = n;
        x = (x + 1) & 255;
        a = M[(src + x) & 0xFFFF];
        x = (x + 1) & 255;
        M[0x03] = x;
        P.count('piece_unpack_fill', n || 256);
        do { M[(dst + y) & 0xFFFF] = a; y = (y + 1) & 255; n = (n - 1) & 255; } while (n);
        x = M[0x03];
      } else {
        M[0x02] = a;
        x = (x + 1) & 255;
        const end = (y + a) & 255;
        M[0x4760] = end;
        P.count('piece_unpack_copy', a || 256);
        do {
          a = M[(src + x) & 0xFFFF];
          M[(dst + y) & 0xFFFF] = a;
          x = (x + 1) & 255; y = (y + 1) & 255;
        } while (y !== M[0x4760]);
      }
    }
    return { a, x, y };
  };
  // piece_unpack_flip ($4780): piece_unpack for a mirrored frame, piece Y: each byte through
  // pair_mirror ($1D00), which reverses a multicolour byte's four pixels, to its mirrored place in
  // its row (mirror_index).
  P.piece_unpack_flip = function (r) {
    let y = r.y;
    const lo = M[P.ind(0x3B, y)], hi = M[P.ind(0x3D, y)];
    M[0x47AF] = M[0x47C9] = M[0x47F4] = lo;
    M[0x47B0] = M[0x47CA] = M[0x47F5] = hi;
    M[0x47D4] = M[0x4802] = M[0x30];
    M[0x47D5] = M[0x4803] = M[0x31];
    const src = lo | hi << 8, dst = M[0x30] | M[0x31] << 8;
    let a, x = 0;
    y = 0;
    while (y !== 0x3F) {
      P.count('piece_unpack_flip_runs');
      a = M[(src + x) & 0xFFFF];
      if (a & 0x80) {
        const n = a & 0x7F;
        M[0x02] = n;
        M[0x04] = y;
        M[0x4806] = (y + n) & 255;
        x = (x + 1) & 255;
        a = M[pair_mirror + M[(src + x) & 0xFFFF]];
        x = (x + 1) & 255;
        M[0x03] = x;
        y = M[0x04];
        P.count('piece_unpack_flip_fill', n || 256);
        do { x = M[mirror_index + y]; M[(dst + x) & 0xFFFF] = a; y = (y + 1) & 255; } while (y !== M[0x4806]);
        x = M[0x03];
      } else {
        M[0x02] = a;
        x = (x + 1) & 255;
        M[0x03] = x;
        M[0x04] = y;
        y = (y + M[0x02] - 1) & 255;
        M[0x47DB] = M[mirror_index + y];
        do {
          P.count('piece_unpack_flip_copy');
          x = M[0x03];
          y = M[(src + x) & 0xFFFF];
          a = M[pair_mirror + y];
          x = M[0x04];
          y = M[mirror_index + x];
          M[(dst + y) & 0xFFFF] = a;
          M[0x03] = (M[0x03] + 1) & 255;
          M[0x04] = (M[0x04] + 1) & 255;
        } while (y !== M[0x47DB]);
        x = M[0x03]; y = M[0x04];
      }
    }
    return { a, x, y };
  };
  // half_copy ($480E): a joining block at ($30): its last 10 lines (bytes 33-62) from the block
  // whose address is the operand at $4823, its first 11 (bytes 0-32) from the one at $482D.
  P.half_copy = function () {
    M[0x4826] = M[0x4830] = M[0x30];
    M[0x4827] = M[0x4831] = M[0x31];
    const dst = M[0x30] | M[0x31] << 8, s1 = word(0x4823), s2 = word(0x482D);
    let a, y = 0x3E, x = 0x1E;
    do { a = M[(s1 + y) & 0xFFFF]; M[(dst + y) & 0xFFFF] = a; y--; x--; } while (x);
    do { a = M[(s2 + y) & 0xFFFF]; M[(dst + y) & 0xFFFF] = a; y = (y - 1) & 255; } while (!(y & 0x80));
    return { a, x, y };
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
