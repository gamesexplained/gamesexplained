// The Music tab's sound effects: the game's own effect code, run on the kit's 6502 over the
// listing's bytes. An effect is started the way play starts it, then the frame's sound routine
// (sound_update, $7D09) is called once a frame, as the game's interrupt calls it. The game's random
// bytes ($6E68, read from the CIA timers) come from a small generator here instead.
//   0 a diamond picked up   run $7529-$7536: the shadow registers for voice 1 from $7522
//   1 a diamond falling     call $71C0: the table at $7524 with a random pitch
//   2 a boulder thud        call $71EE: the shadow registers from $71E7
//   3 an explosion          call $7129: voice 2 straight from $713D, sound lockout $9811 = 80
//   4 the quota reached     call $741F: voice 3 from $7418 for $21 frames
//   5 the low-time beeps    call $7424 once a second with the last time digit at 3, 2 and 1
//   6 the amoeba's hum      zpa_94 (in play) and zpa_43 (the amoeba found room) set: sound_update
//                           gives voice 3 a random pitch every frame ($7D3C)
//   7 steps and digging     a_9808 = $35 (into space) eight times, then $A5 (into dirt) eight times,
//                           one every four frames, as try_enter_cell ($7555) sets it; sound_update
//                           plays it on voice 2 ($7DE5), every other frame at most (a_980A = 2)
//   8 the magic wall        zpa_8D = 1: magic_wall_animation ($7E77) every frame, as frame_update
//                           calls it; its tick plays a random note on voice 3 on odd frames
//   9 the time bonus        time_bonus_tally from $8BF0 with 45 seconds left: tally_blip ($8B5F)
//                           plays fifteen rising notes for each second, timed by its own delay loop,
//                           so the writes carry the cycle they land on (times). The frame's
//                           interrupt is left out, so the count runs a little faster than in play
// Checked by test_sfx.js.
var BDSFX = { createDriver: function (data, C64Cpu) {
  'use strict';
  let FRAMES = [60, 60, 60, 120, 60, 170, 100, 66, 100, 0], FRAME = 19656;
  let mem, cpu, id = -1, frame = 0, seed = 0x5A;
  const sid = new Uint8Array(25), writes = [], times = [];
  let rec = null, tally = null, base = 0;               // rec: where the time bonus's writes go
  const io = {
    read: () => 0,
    write: (a, v) => {
      if (a < 0xD400 || a >= 0xD419) return;
      if (rec) { rec.push(a - 0xD400, v, cpu.cycles - base); return; }
      sid[a - 0xD400] = v; writes.push(a - 0xD400, v);
    },
  };
  const hooks = { 0x6E68: c => { seed = (seed * 109 + 89) & 0xFF; c.a = seed; c.z = !seed; c.n = !!(seed & 0x80); c.rts(); } };
  function lowTime(digit) { mem[0xAB] = 0; mem[0xAC] = 0; mem[0xAD] = digit; cpu.call(0x7424, {}, { hooks, maxSteps: 1e4 }); }
  return {
    sid, writes, times,
    init(tune) {
      mem = new Uint8Array(65536);
      for (const [a, b64] of data.blocks) { const s = atob(b64); for (let i = 0; i < s.length; i++) mem[a + i] = s.charCodeAt(i); }
      cpu = new C64Cpu.CPU(mem, { port: 0x35, io });
      id = tune; frame = 0; seed = 0x5A; writes.length = 0; times.length = 0; tally = null;
      if (tune === 9) {                                  // the whole count, kept with its cycles
        mem[0xAB] = 0; mem[0xAC] = 4; mem[0xAD] = 5; rec = []; base = cpu.cycles;
        cpu.pc = 0x8BF0; cpu.run({ until: 0x8C24, hooks, maxSteps: 1e7 });
        tally = rec; rec = null; FRAMES[9] = Math.ceil(tally[tally.length - 1] / FRAME) + 25;
      }
      else if (tune === 6) { mem[0x94] = 1; mem[0x43] = 1; }
      else if (tune === 7) mem[0x980A] = 2;
      else if (tune === 8) mem[0x8D] = 1;
      else if (tune === 0) { cpu.pc = 0x7529; cpu.run({ until: 0x7537, hooks, maxSteps: 1e4 }); }
      else if (tune === 5) lowTime(3);
      else cpu.call([0, 0x71C0, 0x71EE, 0x7129, 0x741F][tune], {}, { hooks, maxSteps: 1e4 });
    },
    stop() { id = -1; },
    play() {
      writes.length = 0;
      if (id < 0) return;
      times.length = 0;
      if (id === 9) {                                    // this frame's share of the count
        for (let i = 0; i < tally.length; i += 3) {
          const t = tally[i + 2] - frame * FRAME;
          if (t >= 0 && t < FRAME) { sid[tally[i]] = tally[i + 1]; writes.push(tally[i], tally[i + 1]); times.push(t); }
        }
        if (++frame >= FRAMES[id]) id = -1;
        return;
      }
      if (id === 5 && (frame === 50 || frame === 100)) lowTime(3 - frame / 50);
      if (id === 7 && frame % 4 === 0 && frame < 64) mem[0x9808] = frame < 32 ? 0x35 : 0xA5;
      if (id === 8) {
        if (frame === FRAMES[8] - 1) mem[0x8D] = 2;      // the wall used up: sound_update silences voice 3
        mem[0xC0] = mem[0xC2] = frame;
        cpu.call(0x7E77, {}, { hooks, maxSteps: 1e5 });
      }
      cpu.call(0x7D09, {}, { hooks, maxSteps: 1e5 });
      if (++frame >= FRAMES[id]) id = -1;
    },
    playing() { return id >= 0; },
  };
} };
if (typeof module === 'object' && module.exports) module.exports = BDSFX;
