// Carrier Command's table for Fast CPU (site/lib/fast-cpu.js, kit/skills/core/70-minisite/fast-cpu.md):
// what Fast CPU knows about the game. The names are the game's routines (src/), the numbers places
// in its memory.
(function (root) {
'use strict';
// the moves the world's turn makes (plug-in point step, src/c-b6sim.js, glide), by the thing's
// number at $BD00 (0 to 23) and the part of its pose: x and z its place, y its height, p its pitch,
// h its heading; each 1/K a loop
const steps = {};
for (let n = 0; n < 24; n++) for (const what of 'xzyph') steps[what + n] = 'pace';
root.CC_FAST = {
  // the tick: one a frame of the 128, 70,908 T-states, a line before its interrupt (page/runtime.js
  // places the ticks; Fast CPU counts the time owed in the 128's T-states, 3,546,900 a second). The
  // game keeps its own speed in these frames: its frame limiter wants 7 of them a pass
  tick: 70908, hz: 3546900,
  // the most loops one refresh runs: 50 a second over 15, rounded up
  cap: 4,
  // the main loop in play (src/c-main.js, screen 5 and up): a loop starts at the wait for the
  // interrupt to show the view ($875C), and the stretches from its other checkpoints are its own work
  start: 0x875C, work: [0x8715, 0x873F, 0x8742, 0x874C, 0x874F, 0x8752, 0x8759, 0x875F, 0x8762, 0x8765, 0x876B,
    0x8771, 0x8777, 0x877A, 0x877D],
  // K, the ticks a step takes: the 7 frames a pass the game's frame limiter asks for. On the 128 a
  // pass in play is never that quick (9 frames in the emptiest view, the interrupt's copy of the
  // view to the screen taking most of a frame); a 128 with a much faster processor would make the
  // 7. One setting: the game is played at its own speed, and the page shows no Speed
  speeds: [{ name: '', K: 7 }],
  steps,
  // the keys for faster and slower (speed_keys, the keys at $B71C and $B71E): at the press, then
  // once a step while held. The keys 1, 2 and 3, clicks on the icons of screens $0B and $0F up:
  // once a press. Fire and the clicks come through the interrupt, which repeats them in its own
  // time, and are taken once from it; steering moves the rudder once a step (plug-in point once)
  repeats: ['faster', 'slower'], switches: ['icon32', 'icon56', 'icon80'],
};
})(typeof window !== 'undefined' ? window : globalThis);
