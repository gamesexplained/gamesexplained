// Vermin's rules that the pages let a reader try, as the program has them (test_rules.js holds each
// to the game's own code). Holes are numbered 1 to 5 from the left.
//   verminStepTicks(score, gameB)        the ticks in a step (set_step_length)
//   verminStepSeconds(ticks)            about how long that step lasts, in seconds
//   verminPickHole(draw, busy, gameB)    draw 0-3, the random number; busy[hole] true when its mole
//                                        is not at home; { hole, tried: [holes looked at] } (choose_mole)
//   verminWaves(gameB)                   { gap, left, wait, step() }: step() is one step of the game,
//                                        true when a mole starts in it (next_mole)
//   VERMIN_REACH[place]                  the two holes the hammers reach from the left, middle, right
const VERMIN_REACH = [[1, 3], [2, 4], [5, 3]];
function verminStepTicks(score, gameB) {
  const h = Math.floor(score / 100), t = Math.floor(score / 10) % 10;
  if (h >= 5) return 27 + 9 - h;
  if (h) return 27 + 5 + 2 * (4 - h) + (t < 5 ? 2 : 1);
  if (t >= 5) return 50;
  return t || gameB ? 60 : 96;
}
function verminStepSeconds(ticks) { return 0.05 + ticks * 0.0095; }
function verminPickHole(draw, busy, gameB) {
  const order = gameB ? [1, 3, 4, 2, 5] : [1, 4, 2, 5], tried = [];
  for (let i = order.indexOf([1, 2, 4, 5][draw]); tried.length < 5; i = (i + 1) % order.length) {
    tried.push(order[i]);
    if (!busy[order[i]]) return { hole: order[i], tried };
  }
  return { hole: 0, tried };
}
function verminWaves(gameB) {
  const SIZE = gameB ? [8, 4, 4, 1] : [4, 2, 8, 4];     // the moles in a wave of gap 0, 1, 2, 3
  const w = { gap: 3, left: gameB ? 4 : 10, wait: 0, step() {
    if (w.wait) w.wait--;
    if (w.wait) return false;
    if (--w.left === 0) { w.gap = w.gap ? w.gap - 1 : 3; w.left = SIZE[w.gap]; }
    w.wait = w.gap;
    return true;
  } };
  return w;
}
if (typeof module !== 'undefined') module.exports = { VERMIN_REACH, verminStepTicks, verminStepSeconds, verminPickHole, verminWaves };
