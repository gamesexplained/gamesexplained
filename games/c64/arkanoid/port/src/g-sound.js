// Martin Galway's sound driver ($2615-$3429). Three voices, each with a sequencer that reads the
// tune (seq0_tick ...), an instrument it loads, and the effects that run a note on: its gate, its
// pulse width and its pitch (fx0_tick ...). The game has the code three times over, once a voice;
// here a voice is a set of addresses, V, and the routines take it. filter_tick sweeps the filter.
(function (root) {
'use strict';
const N = root.ArkanoidNames;
root.ArkanoidGroups.sound = function (P) {
  const M = P.M, io = P.io, t = P.tick;
  const sid = (r, v) => { t(6); io.sidWrite(r, v); };
  // ins: the instrument (29 bytes), st: the state (35), ptr: the sequence, wait: ticks to its next
  // note, idx: the stack's index, lo, hi, rep: the stack, tr: the transpose, pw and freq: the running
  // pulse width and pitch, vec: the command vectors, d2 and f0: the operands commands $D2 and $F0 write
  const V = [0, 1, 2].map(v => ({ v, sid: 7 * v, ins: [N.v1_instr, N.v2_instr, N.v3_instr][v], st: [N.v1_state, N.v2_state, N.v3_state][v],
    playing: N.v1_playing + v, ptr: N.v1_seq_ptr + 2 * v, wait: N.v1_note_wait + v, idx: N.v1_stack_index + v, tr: N.v1_transpose + v,
    lo: [N.v1_stack_lo, N.v2_stack_lo, N.v3_stack_lo][v], hi: [N.v1_stack_hi, N.v2_stack_hi, N.v3_stack_hi][v], rep: [N.v1_repeat, N.v2_repeat, N.v3_repeat][v],
    pw: N.v1_pw + 2 * v, freq: N.v1_freq + 2 * v, op: [0x2C3B, 0x2D92, 0x2EEB][v], vec: [0x00, 0x32, 0x64][v],
    d2: [0x2876, 0x2976, 0x2AA9][v], f0: [0x28AB, 0x29AB, 0x2ADE][v] }));
  // offsets into the state
  const S = { step1: 0, step3: 4, step4: 6, plen: 8, plen3: 10, plen4: 11, pdelay: 12, pmode: 13, wlen: 14, wdelay: 16, wmode: 17, wstep: 18,
    pw: 22, note: 24, ctrl: 26, gate: 27, life: 28, pcount: 29, wcount: 33 };
  const busy = rd => rd(N.v1_playing) | rd(N.v2_playing) | rd(N.v3_playing) | rd(N.v1_life_timer) | rd(N.v2_life_timer) | rd(N.v3_life_timer);
  // non-zero while anything sounds: read once by the main program, and turn by turn by an interrupt
  // or a loop that waits (busy)
  P.sound_busy = () => busy(P.rb);
  P.busy = () => busy(a => M[a]);

  P.sound_reset = () => {
    for (let r = 0x16; r >= 0; r--) { t(4); sid(r, 8); t(2); sid(r, 0); }
    for (const a of [N.v1_life_timer, N.v2_life_timer, N.v3_life_timer, N.filter_mode, N.v1_playing, N.v2_playing, N.v3_playing]) P.store(a, 0);
    P.store(N.filter_voice, 0xFF);
    t(40); sid(0x17, 0xF0); P.store(N.sample_filter_bits, 0x0F); t(6); sid(0x18, 0x0F);
  };
  // tune n of the table is y = 7n + 5
  P.music_start_tune = y => {
    const head = M[N.tune_table + 1 + y], tempo = head & 15;
    M[N.tune_header] = head; M[0x2686] = tempo;
    M[N.voice_tmp] = 2; M[N.pair_tmp] = 4;
    y--;
    for (let v = 2; v >= 0; v--, y -= 2) {
      const lo = M[N.tune_table + y], hi = M[N.tune_table + 1 + y], w = V[v];
      if (lo | hi) {
        P.store(w.ptr, lo); P.store(w.ptr + 1, hi);
        P.store(N.sfx_ptr, y);
        P.store(w.tr, 0); P.store(w.ins + 13, 0); P.store(w.ins + 17, 0);
        P.store(w.idx, 7); P.store(w.wait, 1); P.store(w.playing, 1);
        t(80);
      }
      M[N.pair_tmp] -= 2; M[N.voice_tmp]--;
      t(40);
    }
    // the first length is under the tempo's own nibble times 1 to 32
    let a = 0;
    for (let x = 0; x < 32; x++) { a = (a + tempo) & 255; M[N.note_lengths + x] = a; t(14); }
  };
  // one voice of a sound effect: 31 bytes at a, on voice x, whatever that voice was playing
  P.sound_effect_start = (x, a) => {
    const w = V[x], p = k => M[(a + k) & 0xFFFF], r = M[N.sfx_sid_offset + x];
    P.store(N.sfx_ptr, a); P.store(N.sfx_ptr_hi, a >> 8);
    M[N.voice_tmp] = x;
    t(20); sid(0x17, 0); t(2); sid(0x18, 0x0F);
    M[0x2755] = r;
    t(14); io.sidWrite(2 + r, 8);
    t(4);
    for (let k = 4; k >= 0; k--) { t(10); io.sidWrite(r + k, p(0x16 + k)); t(4); }
    t(14); io.sidWrite(r - 2, p(0x1D)); t(12); io.sidWrite(r - 1, p(0x1E));
    const s = w.st, set = (k, v) => P.store(s + k, v);
    set(0x19, p(0x1E)); set(0x18, p(0x1D)); set(0x1C, p(0x1C)); set(0x1B, p(0x1B)); set(0x1A, p(0x18));
    t(90);
    for (let k = 0x17; k >= 0; k--) { set(k, p(k)); t(17); }
    if (x === 0) { if (M[s + S.wmode]) pulseRestart(w); freqRestart(w); } else {
      if (M[s + S.wmode]) pulseRestart(w);
      if (M[s + S.pmode]) freqRestart(w);
    }
    t(20);
  };
  // the three voices of an effect lie one after the other
  P.effect = a => { for (let x = 0; x < 3; x++) { t(12); P.sound_effect_start(x, a + 31 * x); } };

  // ---- the running pulse width and pitch, started again or gone round once more
  function pulseReload(w) {
    P.store(w.st + S.wcount, M[w.st + S.wlen]); P.store(w.st + S.wcount + 1, M[w.st + S.wlen + 1]); t(34);
  }
  function pulseRestart(w) {
    P.store(w.pw, M[w.st + S.pw]); P.store(w.pw + 1, M[w.st + S.pw + 1]); t(14); pulseReload(w);
  }
  function freqReload(w) { for (let k = 3; k >= 0; k--) P.store(w.st + S.pcount + k, M[w.st + S.plen + k]); t(44); }
  function freqRestart(w) {
    P.store(w.freq, M[w.st + S.note]); P.store(w.freq + 1, M[w.st + S.note + 1]); t(14); freqReload(w);
  }

  // ---- a tick: twice a frame in play, once on the title
  P.sound_tick = () => {
    P.cli(); t(8);
    if (M[N.drum_mode] & 0x80) { t(6); P.drum_script_step(); }
    t(42);
    P.filter_tick(); P.seq0_tick(); P.seq1_tick(); P.seq2_tick(); P.fx0_tick(); P.fx1_tick(); P.fx2_tick();
    t(6);
  };
  P.seq0_tick = () => sequence(V[0]);
  P.seq1_tick = () => sequence(V[1]);
  P.seq2_tick = () => sequence(V[2]);
  P.fx0_tick = () => effects(V[0]);
  P.fx1_tick = () => effects(V[1]);
  P.fx2_tick = () => effects(V[2]);

  function sequence(w) {
    t(12);
    if (!M[w.playing]) return;
    t(8);
    if (--M[w.wait]) return;
    for (;;) {
      const p = P.word(w.ptr), b = M[p];
      t(12);
      if (b < 0xC0) { note(w, b); return; }
      M[w.op] = b - 0xC0 + w.vec;
      t(18);
      const n = command(w, b, k => M[(p + k) & 0xFFFF]);
      if (n < 0) return;
      if (n) P.setWord(w.ptr, p + n);
      t(18);
    }
  }
  const push = (w, back) => {
    const x = M[w.idx], p = P.word(w.ptr) + back;
    M[(w.lo + x) & 255] = p; M[(w.hi + x) & 255] = p >> 8;
    M[w.idx]--;
    return x;
  };
  // A command of a sequence, g(k) its k-th byte: returns the bytes to go on by, 0 when it has set
  // the pointer itself, or -1 when the voice has ended
  function command(w, b, g) {
    const v = w.v, st = w.st, ins = w.ins, to = P.word(w.ptr), src = k => g(k) | g(k + 1) << 8;
    t(40);
    switch (b) {
      case 0xC0: {                                 // return, or the end of the voice
        const x = M[w.idx];
        if (x === 7) { M[w.playing]--; return -1; }
        M[w.idx]++;
        P.setWord(w.ptr, M[w.lo + 1 + x] | M[w.hi + 1 + x] << 8);
        return 0;
      }
      case 0xC2: push(w, 3); P.setWord(w.ptr, src(1)); return 0;          // call
      case 0xC4: P.setWord(w.ptr, src(1)); return 0;                      // jump
      case 0xC6: if (v === 1) break; M[w.tr] = g(1); push(w, 4); P.setWord(w.ptr, src(2)); return 0;   // transpose and call
      case 0xCA: M[ins + g(1)] = g(2); return 3;
      case 0xCC: M[(w.rep + push(w, 2)) & 255] = g(1); return 2;          // repeat
      case 0xCE: {                                 // and its end
        const x = M[w.idx];
        if (--M[(w.rep + 1 + x) & 255]) { P.setWord(w.ptr, M[w.lo + 1 + x] | M[w.hi + 1 + x] << 8); return 0; }
        M[w.idx]++;
        return 1;
      }
      case 0xD2: M[w.d2] = g(2); M[w.d2 + 1] = g(3); for (let k = g(1); k >= 0; k--) { M[ins + k] = M[src(2) + k]; t(14); } return 4;   // load an instrument
      case 0xD4: P.setWord(N.cmd_ptr, src(1)); for (let k = 4; k >= 0; k--) M[ins + 24 + k] = M[src(1) + k]; t(80); return 3;           // its envelope
      case 0xD6: M[st + g(1)] = g(2); return 3;
      case 0xD8: if (v !== 2) break; P.setWord(N.cmd_ptr, src(1)); native(src(1)); return 3;
      case 0xDC: if (v === 0) break; M[ins + g(1)] = g(2); M[ins + 1 + g(1)] = g(3); return 4;
      case 0xDE: M[st + g(1)] = g(2); M[st + 1 + g(1)] = g(3); return 4;
      case 0xE0: if (v !== 2) break; sid(0x17, 0xF4); M[N.filter_voice] = 2; sid(0x18, 0x1F); return 1;                               // the filter on
      case 0xE2: if (v !== 2) break; M[0x2A8E] = g(1); M[0x2A8F] = g(2); for (let k = 15; k >= 0; k--) M[N.filter_preset + k] = M[src(1) + k]; t(220); return 3;
      case 0xF0: M[w.f0] = g(1); M[w.f0 + 1] = g(2); for (let k = 13; k >= 0; k--) M[ins + k] = M[src(1) + k]; t(196); return 3;       // a pitch program
    }
    throw new Error('no command $' + b.toString(16) + ' for voice ' + v + ' at $' + to.toString(16));
  }
  // the title tune's two calls of code of its own
  function native(a) {
    if (a === N.title_filter_bit_on) { M[N.sample_filter_bits] = 0x10; return; }
    if (a === N.title_filter_bits_off) { M[N.sample_filter_bits] = 0; sid(0x17, 0); M[N.filter_voice] = 0; return; }
    throw new Error('no code at $' + a.toString(16));
  }
  function note(w, b) {
    const { v, ins, st } = w;
    M[N.note_byte] = b;
    let n = b >= 0x60 ? b - 0x60 : b;
    t(16);
    if (n !== 0x5F) {
      if (!(v === 2 && n === 0x50)) n = (n + M[w.tr]) & 255;
      t(8); sid(w.sid + 4, 8);
      t(6);
      if (M[N.filter_voice] === v) { M[N.cmd_ptr] = n; P.filter_start(); }
      const lo = M[N.freq_lo + n], hi = M[N.freq_hi + n], pwLo = M[ins + 22], pwHi = M[ins + 23];
      M[st + S.note] = lo; M[st + S.note + 1] = hi;
      t(16); sid(w.sid, lo); sid(w.sid + 1, hi);
      t(8); sid(w.sid + 2, pwLo); sid(w.sid + 3, pwHi);
      sid(w.sid + 5, M[ins + 25]); sid(w.sid + 6, M[ins + 26]);
      M[st + S.ctrl] = M[ins + 24];
      t(8); sid(w.sid + 4, M[ins + 24] & 0xF7);
      t(12);
      if ((M[st + S.wmode] = M[ins + 17])) {
        M[st + S.pw] = pwLo; M[st + S.pw + 1] = pwHi; M[w.pw] = pwLo; M[w.pw + 1] = pwHi;
        for (let k = 0; k < 4; k++) M[st + S.wstep + k] = M[ins + 18 + k];
        M[st + S.wdelay] = M[ins + 16];
        for (let k = 0; k < 2; k++) M[st + S.wlen + k] = M[st + S.wcount + k] = M[ins + 14 + k];
        t(82);
      }
      t(12);
      const mode = M[st + S.pmode] = M[ins + 13];
      if (mode) {
        for (let k = 0; k <= 12; k++) M[st + k] = M[ins + k];
        t(106);
        // the arpeggio (mode bit 3) keeps the note in place of the third length
        const third = mode & 8 ? (b >= 0x60 ? b - 0x5F + M[w.tr] + 1 : b + M[w.tr]) & 255 : 0;
        if (mode & 8) M[st + S.plen3] = third;
        if (!third) freqRestart(w);
      }
      M[st + S.gate] = M[ins + 27]; M[st + S.life] = M[ins + 28];
      t(16);
    }
    const len = M[(P.word(w.ptr) + 1) & 0xFFFF];
    M[w.wait] = b >= 0x60 ? len : M[N.pair_tmp + len];
    P.setWord(w.ptr, P.word(w.ptr) + 2);
    t(40);
  }

  const add = (w, x, k) => (x + (M[w.st + k] | M[w.st + k + 1] << 8)) & 0xFFFF;
  function effects(w) {
    const { v, st } = w;
    t(14);
    if (!M[st + S.life]) return;
    // the gate: let go after its time, the voice silenced after its life
    let gate = true;
    t(14);
    if (M[st + S.ctrl] & 8) {
      if (M[w.wait] >= M[st + S.gate]) gate = false; else {
        M[st + S.gate] = 0; M[st + S.ctrl] &= 0xF6;
        if (M[st + S.ctrl]) { sid(w.sid + 4, M[st + S.ctrl]); gate = false; }
      }
    }
    if (gate) {
      t(12);
      if (M[st + S.gate]) {
        if (M[st + S.gate] !== 0xFF && --M[st + S.gate] === 0) sid(w.sid + 4, M[st + S.ctrl] & 0xF6);
      } else if (M[st + S.life] !== 0xFF && --M[st + S.life] === 0) {
        for (let r = 6; r >= 0; r--) { t(4); sid(w.sid + r, 0); }
        if (M[N.filter_voice] === v) M[N.filter_mode] = 0;
        return;
      }
    }
    const silent = v === 2 && !(M[w.freq] | M[w.freq + 1]);
    t(8);
    // the pulse width: two steps by turns, each for its count of ticks
    if (M[st + S.wmode] && !silent) {
      t(8);
      if (M[st + S.wdelay]) M[st + S.wdelay]--; else {
        let x;
        for (;;) {
          x = P.word(w.pw);
          t(22);
          if (M[st + S.wcount]) { M[st + S.wcount]--; x = add(w, x, S.wstep); t(24); break; }
          t(6);
          if (M[st + S.wcount + 1]) { M[st + S.wcount + 1]--; x = add(w, x, S.wstep + 2); t(24); break; }
          const m = M[st + S.wmode] & 0x81;
          if (!m) break;
          if (m & 0x80) pulseRestart(w); else pulseReload(w);
        }
        P.setWord(w.pw, x);
        t(4); sid(w.sid + 2, x & 255); sid(w.sid + 3, x >> 8);
      }
    }
    // the pitch: four
    t(8);
    if (!M[st + S.pmode]) return;
    if (v === 1 && M[st + S.pmode] & 8) { arpeggio(w); return; }
    if (silent) return;
    let x = P.word(w.freq);
    t(14);
    if (M[st + S.pdelay]) {
      M[st + S.pdelay]--;
      t(12);
      if (!(M[st + S.pmode] & 2)) return;
      x = add(w, x, S.step4);
    } else {
      for (;;) {
        let k = 0;
        while (k < 4 && !M[st + S.pcount + k]) { k++; t(7); }
        if (k < 4) { M[st + S.pcount + k]--; x = add(w, x, S.step1 + 2 * k); t(28); break; }
        const m = M[st + S.pmode] & 0x81;
        if (!m) break;
        if (m & 0x80) { freqRestart(w); x = P.word(w.freq); } else freqReload(w);
      }
    }
    sid(w.sid, x & 255); sid(w.sid + 1, x >> 8);
    P.setWord(w.freq, x);
    t(14);
  }
  // voice 2's: every step4 ticks the next note of a list, from its end to its start
  function arpeggio(w) {
    const st = w.st;
    t(8);
    if (--M[st + S.step3]) return;
    M[st + S.step3] = M[st + S.step4];
    let y = M[st + S.pdelay];
    if (y & 0x80) y = M[st + S.plen4];
    P.setWord(N.cmd_ptr, M[st + S.plen] | M[st + S.plen + 1] << 8);
    const n = (M[st + S.plen3] + M[(P.word(N.cmd_ptr) + y) & 0xFFFF]) & 255;
    M[st + S.pdelay] = y - 1;
    t(50); sid(w.sid, M[N.freq_lo + n]); sid(w.sid + 1, M[N.freq_hi + n]);
  }

  // ---- the filter: a sweep of four steps
  const cutoff = x => {
    t(8); sid(0x15, x & 7);
    M[N.cutoff_tmp] = x >> 2 & 255;
    // the shifts leave the cutoff's bits 2-9 in memory and 3-10 in the register
    t(44); sid(0x16, x >> 3 & 255);
  };
  P.filter_restart = () => { M[N.filter_cutoff] = M[N.filter_start_lo]; M[N.filter_cutoff_hi] = M[N.filter_start_hi]; t(16); P.filter_reload(); };
  P.filter_reload = () => { for (let k = 0; k < 4; k++) M[N.filter_count1 + k] = M[N.filter_len1 + k]; t(44); };
  P.filter_start = () => {
    for (let x = 7; x >= 0; x--) { M[N.filter_steps + x] = M[N.filter_preset + x]; M[N.filter_len1 + x] = M[N.filter_preset_b + x]; t(23); }
    P.filter_restart();
    cutoff(P.word(N.filter_cutoff));
  };
  P.filter_tick = () => {
    t(12);
    if (!M[N.filter_mode]) return;
    let x = P.word(N.filter_cutoff);
    const step = k => (x + P.word(N.filter_steps + 2 * k)) & 0xFFFF;
    t(14);
    if (M[N.filter_delay]) {
      M[N.filter_delay]--;
      t(12);
      if (!(M[N.filter_mode] & 2)) return;
      x = step(3);
    } else {
      for (;;) {
        let k = 0;
        while (k < 4 && !M[N.filter_count1 + k]) { k++; t(7); }
        if (k < 4) { M[N.filter_count1 + k]--; x = step(k); t(28); break; }
        const m = M[N.filter_mode] & 0x81;
        if (!m) break;
        if (m & 0x80) { P.filter_restart(); x = P.word(N.filter_cutoff); } else P.filter_reload();
      }
    }
    P.setWord(N.filter_cutoff, x);
    t(8); cutoff(x);
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
