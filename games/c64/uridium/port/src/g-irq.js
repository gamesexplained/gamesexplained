// The raster interrupts ($3F00-$3FD6): three down the picture in play, one that fires twice a frame
// everywhere else. The cycles: 7 to take the interrupt, then each instruction's, a store's write on
// its last.
(function (root) {
'use strict';
const N = root.UridiumNames;
root.UridiumGroups.irq = function (P) {
  const M = P.M, io = P.io, t = P.tick;
  const vic = (r, v) => { t(6); io.vicWrite(r, v); };
  const vector = a => { t(12); M[0xFFFE] = a & 255; M[0xFFFF] = a >> 8; };
  P.IRQS = { 0x3F00: 'irq_bottom', 0x3F38: 'irq_playfield', 0x3F73: 'irq_frame_start', 0x3F93: 'title_irq' };

  P.irq_bottom = () => {
    t(10);
    vic(0x16, 0xC0); vic(0x18, 0x2D); vic(0x19, 1); vic(0x12, 0x52); vic(0x11, 0x1B); vic(0x21, 0xF0);
    t(5); M[N.frame_flag]++;
    vector(0x3F38);
    t(16); P.sound_frame(); t(22);
  };
  P.irq_playfield = () => {
    t(43);
    t(3); vic(0x16, M[N.fine_scroll] & 7 | 0xD0); vic(0x18, M[0x3F4A]); t(1); vic(0x21, M[N.playfield_bg]);
    vic(0x19, 1); vic(0x12, 0x61); vic(0x11, 0x1B);
    t(5); M[N.frame_flag]++;
    vector(0x3F73);
    t(6); P.cassette_motor(); t(10);
  };
  P.irq_frame_start = () => {
    t(10);
    vic(0x19, 1); vic(0x12, 0xFC); vic(0x11, 0x1B);
    t(5); M[N.frame_flag] = 0;
    vector(0x3F00);
    t(10);
  };
  // the operand at $3FB0 is both the flag's value and the next line, 128 and 0 by turns
  P.title_irq = () => {
    t(48);
    vic(0x18, 0x2D); vic(0x21, 0xF0); vic(0x11, 0x1B); vic(0x16, 0xC8);
    const v = M[0x3FB0];
    t(5); M[N.frame_flag] = v;
    vic(0x19, 1); t(2); vic(0x12, v);
    t(6); M[0x3FB0] = v ^ 0x80;
    t(6); P.cassette_motor(); t(5);
    if (v) { t(16); P.sound_frame(); t(12); }
    t(10);
  };
  P.cassette_motor = () => {
    t(20);
    if (M[1] & 0x10) M[N.cassette_flag] = M[1] = M[1] | 0x20;
    else if (M[N.cassette_flag]) M[1] &= 0xDF;
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
