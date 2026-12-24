// The interrupts: three raster handlers, each arming the next one's line and address in $FFFE, and
// two for CIA 2's timer B, by turns in $FFFA. The raster's place the twelve sprite objects on six
// hardware sprites (2-7); the timer's run the sound and count the frame. The cycles: 7 to take the
// interrupt, then each instruction's.
(function (root) {
'use strict';
const N = root.ArkanoidNames;
root.ArkanoidGroups.irq = function (P) {
  const M = P.M, io = P.io, t = P.tick;
  const vic = (r, v) => { t(4); io.vicWrite(r, v); };
  const cia2 = (r, v) => { t(6); io.cia2Write(r, v); };
  const vector = a => { t(12); P.setWord(N.irq_vector, a); };
  P.IRQS = { 0xF720: 'irq_frame_bottom', 0xF75E: 'irq_frame_top', 0xFBEE: 'irq_mux', 0xF855: 'nmi_frame_a', 0xF903: 'nmi_frame_end' };

  // line $F7, below the picture: the frame counted, the objects sorted and copied for the next one
  P.irq_frame_bottom = () => {
    t(24);
    vic(0x19, 0xFF); vector(0xF75E); t(2); vic(0x12, 0x14);
    t(6); M[N.frame_counter]++; if (!M[N.frame_counter]) M[N.frame_counter_hi]++;
    t(4); P.cli();
    P.mux_sort(); P.mux_count_active(); P.mux_copy_tables();
    t(4); vic(0x00, M[N.mux_x]); t(4); vic(0x02, M[N.mux_x_1]);
    t(22);
  };
  // line $14, above it: the timer set for the sound, and the first six sprites placed
  P.irq_frame_top = () => {
    t(22);
    vic(0x19, 0xFF); cia2(6, 0xA8); cia2(7, 0x07); cia2(15, 0x19); vector(0xFBEE);
    t(6); P.mux_first_six(); t(22);
  };
  // object x on hardware sprite 2 + y; page: the operand that says where the screen's pointers are
  const place = (x, y, page) => {
    t(30); io.vicWrite(0x29 + y, M[N.slot_colours + x]);
    t(9); M[((M[page] << 8 | 0xFA) + y) & 0xFFFF] = M[N.slot_shapes + x];
    const r = M[N.mux_sprite_offsets + y];
    t(13); io.vicWrite(r, M[N.mux_x + x]);
    t(8); io.vicWrite(r + 1, P.rb(N.mux_obj_y));
  };
  const less = a => (M[a] = P.rb(a) - 1) & 0x80;  // one less: past 0?
  const toBottom = () => { t(9); vic(0x12, 0xF7); vector(0xF720); };
  P.mux_first_six = () => {
    for (;;) {
      const x = M[N.mux_order + P.rb(N.mux_next)];
      M[N.mux_obj_y] = M[N.mux_y + x];
      const y = P.rb(N.mux_sprite);
      place(x, y, N.mux_first_ptr_page);
      t(12);
      if (less(N.mux_next)) break;
      if (less(N.mux_sprite)) {
        M[N.mux_sprite] = 5;
        const line = (M[N.mux_y + M[N.mux_order + P.rb(N.mux_next)]] - 0x0E) & 255;
        t(22);
        if (line >= 0xF0) break;
        vic(0x12, line); t(6);
        return;
      }
    }
    M[N.mux_sprite] = 5; M[N.mux_next] = 0x0B;
    toBottom(); t(6);
  };
  // the sprites the chip has finished with placed again further down, until the next is too far off
  P.irq_mux = () => {
    const flags = io.irqFlags ? io.irqFlags() : undefined;
    let c = flags === undefined ? 1 : flags & 1;   // the first subtraction borrows what the code interrupted left
    t(24); vic(0x19, 0xFF);
    for (;;) {
      const x = M[N.mux_order + P.rb(N.mux_next)];
      const top = M[N.mux_obj_y] = M[N.mux_y + x];
      let a = (top - 0x0E - (1 - c)) & 255;
      t(20);
      if (a >= io.vicRead(0x12)) {
        a = (a + 2) & 255;
        t(10);
        if (a < io.vicRead(0x12)) { t(6); io.vicWrite(0x12, (io.vicRead(0x12) + 1) & 255); t(22); return; }
        if (a >= 0xF0) break;
        vic(0x12, a); t(22);
        return;
      }
      place(x, P.rb(N.mux_sprite), N.mux_ptr_page);
      c = 0;
      t(12);
      if (less(N.mux_next)) break;
      if (less(N.mux_sprite)) M[N.mux_sprite] = 5;
    }
    M[N.mux_sprite] = 5; M[N.mux_next] = 0x0B;
    t(16);
    if (P.rb(N.irq_vector) !== 0x20) toBottom();
    t(22);
  };

  // ---- the objects in order down the screen: an insertion sort, the order kept from frame to frame
  P.mux_sort = () => {
    M[N.sort_moves] = 0;
    t(14);
    for (let x = 1; x < 12; x++) {
      const y = M[N.obj_order + x], last = M[N.obj_order + x - 1];
      t(26);
      if (M[N.obj_y + last] >= M[N.obj_y + y]) continue;
      const a = M[N.obj_y + y];
      M[N.sort_obj] = y; M[N.sort_from] = x;
      let k = x - 1;
      while (--k >= 0 && a > M[N.obj_y + M[N.obj_order + k]]) t(20);
      k++;
      M[N.sort_moves]++; M[N.sort_to] = k;
      for (let i = x; i !== k; i--) { M[N.obj_order + i] = M[N.obj_order + i - 1]; t(17); }
      M[N.obj_order + k] = y;
      t(50);
    }
    t(6);
  };
  P.mux_count_active = () => {
    let y = 0x0B;
    while (y >= 0 && !M[N.obj_y + M[N.obj_order + y]]) { y--; t(15); }
    M[N.mux_next] = Math.max(0, y);
    t(28);
  };
  P.mux_copy_tables = () => {
    for (let x = 0x0B; x >= 0; x--) {
      M[N.mux_y + x] = M[N.obj_y + x]; M[N.mux_x + x] = M[N.obj_x + x]; M[N.mux_order + x] = M[N.obj_order + x];
      t(32);
    }
    t(13);
  };
  P.mux_init = () => {
    for (let y = 0x0B; y >= 0; y--) { M[N.obj_order + y] = y; io.vicWrite(y, 0); }
    P.mux_sort(); P.mux_copy_tables(); P.mux_count_active();
  };

  // ---- the timer's
  P.nmi_frame_end = () => {
    t(12); io.cia2Read(13);                         // the serial port's bit, never seen set
    t(12); t(12); P.setWord(N.nmi_vector, 0xF855);
    cia2(7, 0x09); cia2(15, 0x19);
    t(6); M[N.nmi_phase] = 0; t(22);
  };
  P.nmi_frame_a = () => {
    t(12); io.cia2Read(13);
    t(20);
    if (!M[N.nmi_phase]) {
      cia2(6, 0xF8); cia2(7, 0x24); cia2(15, 0x19);
      M[N.nmi_phase] = 1;
      t(12); P.sound_tick(); t(25);
      return;
    }
    t(9); M[N.frame_ticks]++;
    t(8);
    if (M[N.tune_hold]) {
      t(12);
      if (M[N.tune_hold_kind] !== 2) M[N.tune_hold]--;
      else if (!P.busy()) M[N.tune_hold] = 0;
    }
    t(4);
    for (let r = 0x0A; r >= 0; r -= 2) { t(8); io.vicWrite(5 + r, 0); }
    t(10);
    if (P.rb(N.irq_vector) === 0xEE) {                 // the multiplexer had not finished: it ends here
      t(12); P.setWord(N.irq_vector, 0xF720);
      M[N.mux_next] = 0x0B;
      t(11); io.vicWrite(0x12, (io.vicRead(0x12) + 1) & 255);
    }
    t(12); P.setWord(N.nmi_vector, 0xF903);
    t(6);
    if (!M[N.drum_mode]) { t(6); P.sound_tick(); }
    t(28);
  };
  P.nmi_timer_init = () => {
    io.cia2Write(6, 0xA8); io.cia2Write(7, 0x0C); io.cia2Write(13, 0x7F); io.cia2Read(13); io.cia2Write(13, 0x8A);
    P.store(N.nmi_vector, 0x03); P.store(N.nmi_vector + 1, 0xF9);
  };
  P.irq_init = () => {
    P.sei();
    P.store(N.irq_vector, 0x20); P.store(N.irq_vector + 1, 0xF7);
    io.vicWrite(0x1A, 1); io.ciaWrite(13, 1); io.ciaRead(13);
    M[1] = 0x35;
    P.store(N.mux_sprite, 5);
    io.vicWrite(0x12, 0xF9);
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
