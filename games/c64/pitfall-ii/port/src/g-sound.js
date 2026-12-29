// The sound: silence ($9579), the tunes (start_tune $958E, restart_tune $9585, music_tick $95D2,
// sfx_owns_v3 $9688) and the effects on voice 3 (play_sfx $9697, sfx_tick $96D3).
(function (root) {
'use strict';
const G = root.PFGroups = root.PFGroups || {};
G.sound = function (P) {
  const M = P.M;
  const io = P.io;
  const sid = (r, v) => io.sidWrite(r, v & 255);
  const TUNE = 0x70, SFX = 0x71;

  P.silence = function () { sid(0x04, 0x10); sid(0x0B, 0x10); sid(0x12, 0x10); };
  // the tune in tune_no from its start: tempo, voice pointers, notes cleared
  function load() {
    const x = M[TUNE];
    M[0x6E] = (M[0x9E85 + x] - M[0x0C]) & 255;
    M[0x0D] = (x << 1) & 255;
    const b = (x * 6) & 255;
    for (let y = 0; y < 6; y++) M[0x68 + y] = M[0x9E6D + b + y];
    for (let k = 5; k >= 0; k--) M[0x5F + k] = 0;
  }
  P.restart_tune = function () { load(); };
  P.start_tune = function () {
    sid(0x13, 0x28); sid(0x14, 0x88); sid(0x12, 0);
    M[SFX] = 0;
    M[0x6F] = 0;
    load();
  };
  const owns = y => M[SFX] !== 0 && y === 2;
  P.sfx_owns_v3 = owns;
  // music_tick ($95D2)
  P.music_tick = function () {
    if ((M[0x4A] & 0x80) || M[0x49] || M[TUNE] >= 4 || (M[0x4B] & 0x80) || M[0x02] !== 0x80) { P.silence(); return; }
    M[0x6F] = (M[0x6F] - 1) & 255;
    if (!(M[0x6F] & 0x80)) return P.sfx_tick();
    M[0x6F] = M[0x6E];
    voices: for (;;) {
      for (let y = 0; y < 3; y++) {
        M[0x62 + y] = (M[0x62 + y] - 1) & 255;
        if (!(M[0x62 + y] & 0x80)) continue;
        M[0x0F] = y;
        M[0x0D] = y << 1;
        const v = y * 7;
        M[0x0E] = v;
        if (!(M[0x5F + y] & 0x20) && !owns(y)) sid(v + 4, 0x10);
        const x = M[0x0D];
        const ptr = () => M[(0x68 + x) & 255] | M[(0x69 + x) & 255] << 8;
        const step = () => {
          M[0x68 + x] = (M[0x68 + x] + 1) & 255;
          if (!M[0x68 + x]) M[0x69 + x] = (M[0x69 + x] + 1) & 255;
        };
        let a = M[ptr()];
        if (a & 0x80) {
          M[TUNE] = a & 7;
          if (M[0x4C] & 0x80) return P.sfx_tick();
          P.restart_tune();
          continue voices;
        }
        M[0x5F + y] = a;
        M[0x62 + y] = a & 0x1F;
        step();
        a = M[ptr()];
        M[0x65 + y] = a;
        step();
        M[0x10] = a >> 2;
        if (!owns(y)) { sid(v, (a & 3) << 6); sid(v + 1, M[0x10]); }
        if (!owns(y)) sid(v + 4, M[0x5F + y] & 0x40 ? 0x10 : 0x11);
      }
      break;
    }
    P.sfx_tick();
  };
  // play_sfx ($9697): effect a on voice 3; the jump (1) only when none plays
  P.play_sfx = function (a) {
    if (a === 1) {
      M[0x15] = a;
      if (M[SFX]) return;
    }
    M[SFX] = a;
    const x = a;
    sid(0x0E, M[0x9705 + x]); sid(0x0F, M[0x970B + x]);
    sid(0x13, M[0x9711 + x]); sid(0x14, M[0x9717 + x]);
    sid(0x12, 0x10);
    M[0x72] = M[0x9723 + x];
    M[0x73] = M[0x9729 + x];
  };
  // sfx_tick ($96D3)
  P.sfx_tick = function () {
    const x = M[SFX];
    if (!x) return;
    sid(0x12, M[0x971D + x]);
    M[0x72] = (M[0x72] - 1) & 255;
    if (!(M[0x72] & 0x80)) return;
    M[0x73] = (M[0x73] - 1) & 255;
    if (!(M[0x73] & 0x80)) {
      sid(0x0F, M[0x972F + M[0x73]]);
      M[0x72] = 3;
      return;
    }
    M[SFX] = 0;
    sid(0x12, 0);
    sid(0x13, 0x28); sid(0x14, 0x88);
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
