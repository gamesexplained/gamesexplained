// The speech: four samples of one bit, played by switching the SID's volume between 15 and 0 each
// time CIA 1's timer B runs out ($311A-$31F1). The timer counts timer A's nine-cycle turns.
(function (root) {
'use strict';
const N = root.FistNames;
root.FistGroups.speech = function (P) {
  const M = P.M, io = P.io;
  P.speech_irq = () => {
    const t = P.tick;                              // the game's cycles between its writes
    M[N.speech_volume] ^= 0x0F;
    t(17); io.sidWrite(0x18, M[N.speech_volume]);
    const v = M[P.word(N.speech_ptr)];
    t(20); io.ciaWrite(7, M[N.speech_period_hi + v]); t(8); io.ciaWrite(6, M[N.speech_period_lo + v]);
    P.setWord(N.speech_ptr, P.word(N.speech_ptr) + 1);
    t(20);
    if (P.word(N.speech_end) >= P.word(N.speech_ptr)) { t(15); io.ciaWrite(15, 0x59); t(10); }   // one more turn
    else { M[N.speech_state] = 0xFF; t(21); }
  };
  // sample n, from its start and end in the table at $F540, both counted from there
  P.speech_start = n => {
    if (M[N.speech_off]) return;
    io.ciaWrite(13, 0x7F);
    io.ciaWrite(14, 0x28); io.ciaWrite(15, 0x28);
    const from = 0xF540 + P.word(N.speech_sample_table + 4 * n), to = 0xF540 + P.word(N.speech_sample_table_2 + 4 * n);
    P.store(N.speech_ptr, from & 255); P.store(N.speech_ptr_hi, from >> 8);
    P.store(N.speech_end, to & 255); P.store(N.speech_end_hi, to >> 8);
    io.ciaWrite(4, 8); io.ciaWrite(5, 0);
    P.store(N.speech_state, 0);
    for (let r = 0x1C; r >= 0; r--) io.sidWrite(r, 0);
    P.store(N.speech_volume, 0x0F);
    io.ciaWrite(13, 0x82);
    io.ciaWrite(14, 0x51);
    io.ciaWrite(6, 0x40); io.ciaWrite(7, 0);
    io.ciaWrite(15, 0x59);
    io.ciaRead(13);
  };
  // x is the fighter the caller was at work on, which the game keeps here meanwhile
  [0, 1, 2, 3].forEach(n => { P['speech_say_' + n] = x => { M[N.speech_save_x] = x; P.speech_start(n); }; });
};
})(typeof window !== 'undefined' ? window : globalThis);
