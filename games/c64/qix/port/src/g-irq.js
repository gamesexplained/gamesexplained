// The interrupt handlers, one for each address the game puts in $FFFE: the play interrupt at raster
// line 252, the demonstration's, the title's chain of three that colour the menu's bar, and the one
// that only plays the tune at the end of a level.
(function (root) {
'use strict';
root.QixGroups.irq = function (P) {
  const M = P.M, io = P.io, t = P.tick;
  // The two handlers of the menu's bar count their own cycles, since what they write has to land on its
  // line; the others cost the page what they cost the game (../cost.json)
  const ENTER = 40, LEAVE = 26;
  P.TIMED = new Set(['irq_menu_band_top', 'irq_menu_band_bottom']);
  P.IRQS = { 0x8392: 'irq_play', 0xC4CC: 'irq_demo', 0x820A: 'irq_title_top', 0x825A: 'irq_menu_band_top', 0x82A2: 'irq_menu_band_bottom', 0x1688: 'irq_music' };
  const vector = a => { M[0xFFFE] = a & 255; M[0xFFFF] = a >> 8; };
  const arm = line => { io.vicWrite(0x11, io.vicRead(0x11) & 0x7F); io.vicWrite(0x12, line); io.vicWrite(0x19, 1); };
  const tail = () => { io.vicWrite(0x30, 0); io.ciaRead(0x0D); };
  const stick = () => (io.ciaRead(0) ^ io.ciaRead(1)) & 0x1F;

  P.irq_play_install = () => {
    P.sei();
    M[1] = 0x35; M[0] = 0x2F;
    io.vicWrite(0x20, 0); io.vicWrite(0x21, 0);
    M.fill(0, 0x04, 0x100); M.fill(0, 0x0202, 0x0300);
    P.irq_play_ports();
  };
  P.irq_play_ports = () => {                        // $842B, which clear_play_memory ends with too
    io.ciaWrite(2, 0); io.ciaWrite(3, 0); io.ciaWrite(0, 0xFF); io.ciaWrite(1, 0xFF);
    vector(0x8392); M[0x0314] = 0x97; M[0x0315] = 0x83;
    io.ciaWrite(0x0D, 0x7F); io.ciaWrite(0x0E, 0);
    io.vicWrite(0x11, io.vicRead(0x11) & 0x7F); io.vicWrite(0x12, 0xFC);
    io.vicWrite(0x1A, 0x81); io.vicWrite(0x19, 0x81);
    io.ciaRead(0x0D);
  };

  // ---- in play. A pause holds the whole game inside the interrupt: irq_play then returns the
  // generator that waits it out and does the rest
  P.irq_play = () => {
    if (P.read_runstop()) return P.pause_wait();
    P.irq_play_work();
  };
  P.irq_play_work = () => {
    P.sfx_update();
    if (P.irq(0x8813)) M[0x8813] = P.irq(0x8813) - 1;
    if (!(M[0x15C8] & 0x80)) { P.read_stick(); P.sprite_anim(); M[0xB2]--; M[0x5D]--; }
    io.vicWrite(0x15, io.vicRead(0x15));
    arm(0xFC);
    io.ciaRead(0x0D);
  };
  P.read_runstop = () => {                          // true while RUN/STOP is down
    io.ciaWrite(2, 0xFF); io.ciaWrite(3, 0); io.ciaWrite(0, 0x7F); io.ciaWrite(1, 0x7F);
    const down = io.runstop ? io.runstop() : !(io.ciaRead(1) & 0x80);
    io.ciaWrite(2, 0); io.ciaWrite(3, 0); io.ciaWrite(0, 0xFF); io.ciaWrite(1, 0xFF);
    return down;
  };
  const pausedStick = () => (io.pausedStick ? io.pausedStick() : io.ciaRead(0) ^ io.ciaRead(1));
  P.pause_wait = function* () {
    P.sei();
    yield* P.sound_off();
    while (P.read_runstop()) yield;
    yield* P.wait_frames(2);
    while (!pausedStick()) yield;
    P.cli();
    yield* P.wait_frames(2);
    P.irq_play_work();
  };
  // a diagonal is no way to go: the direction before it is kept, with the fire button as it is
  P.read_stick = () => {
    let v = stick();
    if ([6, 5, 9, 10].includes(v & 15)) v = v & 0x10 | M[0x840C];
    M[0x2E] = v;
    M[0x840C] = v & 15;
  };

  P.irq_demo = () => {
    P.sfx_update();
    M[0x1B96] = stick();
    if (P.irq(0x8813)) M[0x8813] = P.irq(0x8813) - 1;
    if (!(M[0x15C8] & 0x80)) { P.sprite_anim(); M[0xB2]--; M[0x5D]--; }
    io.vicWrite(0x15, io.vicRead(0x15));
    arm(0xFC);
    io.ciaRead(0x0D);
  };
  P.irq_title_top = () => {
    M[0x1881] = P.music_frame();
    M[0x1B96] = stick();
    vector(0x825A);
    arm(M[0x8257]);
    tail();
  };
  P.irq_menu_band_top = () => {
    t(ENTER);
    vector(0x82A2);
    nextLine();
    io.vicWrite(0x21, M[0x8256]);
    io.vicWrite(0x12, M[0x8258]); io.vicWrite(0x11, io.vicRead(0x11) & 0x7F); io.vicWrite(0x19, 1);
    tail(); t(LEAVE);
  };
  P.irq_menu_band_bottom = () => {
    t(ENTER);
    vector(0x820A);
    nextLine();
    io.vicWrite(0x21, M[0x8255]);
    io.vicWrite(0x12, 0xFB); io.vicWrite(0x11, io.vicRead(0x11) & 0x7F); io.vicWrite(0x19, 1);
    tail(); t(LEAVE);
  };
  const nextLine = () => { const n = io.vicRead(0x12); while (io.vicRead(0x12) === n) t(7); };
  P.irq_music = () => { M[0x1881] = P.music_frame(); arm(0xFB); tail(); };
};
})(typeof window !== 'undefined' ? window : globalThis);
