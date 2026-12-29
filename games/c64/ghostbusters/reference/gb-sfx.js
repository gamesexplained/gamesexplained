// Ghostbusters (C64, Activision 1984): the sound-effect player on voice 3, sfx_start $3D24 and
// sfx_tick $3BE9, ported to JavaScript routine by routine for site/lib/sid.js. No dependencies.
// data: { base, mem, freqHi, loops } with mem the game's bytes from base ($3D5C) to $3EBA: the wait
// lengths, the waveforms, the five scripts and the two frequency tables, as listing.json has them.
// init(n) starts effect n (0-4) as sfx_start does; play() is one call of sfx_tick, once a frame
// from the raster interrupt ($8FBD). The game leaves the master volume ($D418) to the music, so
// this player sets it to 15 when an effect starts: the page plays the effects on their own.
// test_sfx.js holds this port to the game's own code on kit/cpu/cpu6502.js, write for write.
function createSfxDriver(data) {
  'use strict';
  const BASE = data.base, MEM = data.mem;
  const rd = a => MEM[(a - BASE) & 0xFFFF];
  const DURATIONS = 0x3D5C, WAVEFORMS = 0x3D74, SCRIPT_LO = 0x3DB4, SCRIPT_HI = 0x3DB9;
  const FREQ_HI = 0x3DFA, FREQ_LO = 0x3E5A;
  const sid = new Uint8Array(25), writes = [];
  const W = (r, v) => { sid[r] = v & 0xFF; writes.push(r, v & 0xFF); };
  // the player's variables, by the game's names
  // sfx_start leaves the frequency's high byte ($EA83) and the loop count ($EA7F) as the last effect
  // left them; data.freqHi and data.loops are their values as the game loads (listing.json)
  let ptr = 0, duration = 0, release = 0, control = 0, wobble = 0, sweep = 0, command = 0;
  let freqHi = data.freqHi || 0, loops = data.loops || 0;
  let busy = 0;

  function fetch() { const v = rd(ptr); ptr = (ptr + 1) & 0xFFFF; return v; }          // $3C61
  const hi4 = a => a >> 4;
  function cmdWait(a) { duration = rd(DURATIONS + hi4(a)); }                         // $3C72
  function cmdNote() {                                                               // $3C8D
    const n = fetch();
    W(0x0E, rd(FREQ_LO + n)); W(0x0F, rd(FREQ_HI + n)); freqHi = rd(FREQ_HI + n);
  }
  function sub(a) {                                                                  // $3CA4
    switch (hi4(a) & 7) {
      case 0: W(0x13, fetch()); W(0x14, fetch()); break;                             // $3CB8 ADSR
      case 1: sweep = command; break;                                                // $3CC5 slide
      case 2: {                                                                      // $3CCC loop
        const off = fetch();
        loops = (loops - 1) & 0xFF;
        if (loops !== 0) ptr = (ptr + off - 0x100) & 0xFFFF;                         // a negative offset
        break;
      }
      default: break;                                                                // $3D5B
    }
  }
  function run() {                                                                   // $3C31 sfx_run
    for (;;) {
      command = fetch();
      const c = command & 0x0F;
      if (c === 0) { duration = 0; ptr &= 0xFF; busy = 0; return; }                 // $3C53: the end (the high byte)
      const a = command;
      switch (c) {
        case 1: cmdWait(a); break;
        case 2: cmdWait(a); W(0x12, control | 1); cmdNote(); break;                  // $3C8A gate + note
        case 5: sub(a); break;
        case 6: cmdNote(); break;
        case 7: wobble = hi4(a); break;                                              // $3CE0 trill
        case 0x0A: loops = hi4(a); break;                                            // $3CE8 count
        case 0x0B: W(0x11, hi4(a)); W(0x10, fetch()); break;                         // $3CF0 pulse
        case 0x0C: { const w = rd(WAVEFORMS + hi4(a)); W(0x12, w); control = w & 0xFE; break; }  // $3CFE
        case 0x0D: { let d = hi4(a); if (a & 0x80) d |= 0xF0; freqHi = (freqHi + d) & 0xFF; W(0x0F, freqHi); break; }  // $3D0F
        default: break;                                                              // $3D5B: 3, 4, 8, 9, E, F
      }
      if (c < 4) return;                                                             // $3C4E: 1-3 wait
    }
  }
  function tick() {                                                                  // $3BE9 sfx_tick
    if ((ptr >> 8) === 0) return;
    duration = (duration - 1) & 0xFF;
    if (duration === 0) run();
    else if (duration === release) W(0x12, control);
    if (wobble !== 0) {
      const a = wobble ^ 0xFF;
      wobble = (a + 1) & 0xFF;
      W(0x0F, (a + freqHi + 1) & 0xFF);
    }
    if (sweep !== 0) {
      freqHi = (sweep & 0x80 ? freqHi - 1 : freqHi + 1) & 0xFF;
      W(0x0F, freqHi);
    }
  }
  return {
    sid, writes,
    init(n) {                                                                        // $3D24 sfx_start
      writes.length = 0; sid.fill(0);
      W(0x18, 0x0F);
      duration = 1;
      W(0x13, 0); W(0x14, 0); W(0x11, 0); W(0x10, 0); W(0x12, 0);
      control = 0; wobble = 0; sweep = 0; busy = 0xFF; release = 0xFF;
      ptr = rd(SCRIPT_LO + n) | rd(SCRIPT_HI + n) << 8;
    },
    stop() { writes.length = 0; ptr = 0; busy = 0; W(0x12, 0); },
    play() { writes.length = 0; tick(); },
    playing() { return (ptr >> 8) !== 0; },
    voice(x) { return x === 2 ? { wait: duration, step: ptr ? '$' + ptr.toString(16).toUpperCase() : '-' } : {}; },
    state() { return { ptr, duration, release, control, wobble, sweep, freqHi, loops, busy }; },
  };
}
if (typeof module !== 'undefined') module.exports = { createSfxDriver };
