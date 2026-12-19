// A game's SID writes recorded ahead of time, for a page's player (site/lib/sid.js, mount) to play
// back: for a game with no music driver, whose routines write the chip themselves, a port's writes
// recorded for each effect (kit/skills/c64/steps, "The sound"). A port collects its writes in calls,
// each the writes [register, value, ...] of one period of the player's (its period option), and the
// player lands a call's writes at one instant, so only some of them change what it plays.
//
//   reduce(regs, calls)  the calls with only the writes the player hears. regs are the 25 registers
//                        $D400-$D418 as the recording starts. Of each register but a voice's control
//                        register, the call's last value, where it changes the register. Of a control
//                        register, the last value, after one with the gate off where the call turned
//                        the gate off and on again (the envelope starts again, and the player's
//                        display counts a note); and every change, in order, where the test bit is set
//                        in any of them (each rise resets the oscillator, each fall shifts voice 3's
//                        noise). test_sid_record.js holds the result to the unreduced calls, sample by
//                        sample, through the player
//   encode(calls)        the calls as a string, each write four hex digits, register then value, and
//                        the calls apart by commas: what a page embeds
//   decode(s)            the calls back from the string
//   driverSource         the text of replayDriver(data), a driver for C64Sid.mount, data { tunes:
//                        [{ regs, calls }] } with calls as encode gives them: a page writes it out
//                        as it is and passes it as mount's driver. The first call writes every register, then the recording's
//                        calls; after the last, and on Stop, a call turns the three gates and the
//                        volume to 0 and playing() is false from the call after
(function () {
  'use strict';
  const isCtrl = (r) => r < 21 && r % 7 === 4;

  function reduce(regs, calls) {
    const cur = Array.from(regs).slice(0, 25), out = [];
    for (const s of calls) {
      const last = new Map(), ctrl = [[], [], []];
      for (let i = 0; i + 1 < s.length; i += 2) {
        const r = s[i], v = s[i + 1];
        if (r > 24) continue;
        if (isCtrl(r)) ctrl[(r - 4) / 7].push(v);
        else last.set(r, v);
      }
      const w = [];
      for (const [r, v] of [...last].sort((a, b) => a[0] - b[0])) if (cur[r] !== v) { w.push(r, v); cur[r] = v; }
      ctrl.forEach((c, x) => {
        if (!c.length) return;
        const r = 4 + 7 * x, fin = c[c.length - 1];
        let seq;
        if ((cur[r] & 8) || c.some((v) => v & 8)) seq = c.filter((v, i) => i === 0 || v !== c[i - 1]);
        else {
          // the gate's runs, each its last value: the last three hold every edge that matters (an
          // attack, the last edge, a gate off before one on), and the last two where the gate ends on
          const runs = [];
          for (const v of c) if (runs.length && (runs[runs.length - 1] & 1) === (v & 1)) runs[runs.length - 1] = v; else runs.push(v);
          seq = runs.slice(fin & 1 ? -2 : -3);
        }
        // a first value the register holds already changes nothing, unless it turns the gate off
        // before a later value turns it on: the player's display counts a note there
        if (seq[0] === cur[r] && !(!(seq[0] & 1) && seq.slice(1).some((v) => v & 1))) seq.shift();
        for (const v of seq) { w.push(r, v); cur[r] = v; }
      });
      out.push(w);
    }
    return out;
  }

  const hex2 = (v) => (v < 16 ? '0' : '') + v.toString(16);
  const encode = (calls) => calls.map((s) => s.map(hex2).join('')).join(',');
  function decode(str) {
    return str.split(',').map((s) => { const w = []; for (let k = 0; k + 3 < s.length; k += 4) w.push(parseInt(s.substr(k, 2), 16), parseInt(s.substr(k + 2, 2), 16)); return w; });
  }

  // the page's driver: its text refers to nothing outside itself (sid.js runs it in the worklet)
  function replayDriver(data) {
    const sid = new Uint8Array(25), QUIET = [4, 0, 11, 0, 18, 0, 24, 0];
    let tune = null, i = 0, quiet = null;
    const d = { sid, writes: [],
      init(t) { tune = data.tunes[t]; tune.list = tune.list || tune.calls.split(','); i = 0; quiet = null; },
      stop() { if (tune || quiet) { tune = null; quiet = QUIET; } },
      playing() { return !!tune || !!quiet; },
      play() {
        let w = [];
        if (tune) {
          if (i === 0) for (let r = 0; r < 25; r++) w.push(r, tune.regs[r]);
          const s = tune.list[i++];
          for (let k = 0; k + 3 < s.length; k += 4) w.push(parseInt(s.substr(k, 2), 16), parseInt(s.substr(k + 2, 2), 16));
          if (i >= tune.list.length) { tune = null; quiet = QUIET; }
        } else if (quiet) { w = quiet; quiet = null; }
        for (let k = 0; k + 1 < w.length; k += 2) sid[w[k]] = w[k + 1];
        d.writes = w;
      } };
    return d;
  }

  const api = { reduce, encode, decode, replayDriver, driverSource: replayDriver.toString().replace(/\n  /g, '\n') };
  if (typeof module !== 'undefined') module.exports = api;
  else globalThis.SidRecord = api;
})();
